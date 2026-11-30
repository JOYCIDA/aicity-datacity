import { afterEach, describe, expect, it } from 'vitest';
import { env } from '../../src/config/env.js';
import { verifierSiret } from '../../src/clients/siret.client.js';
import { siretValide } from '../../src/utils/siret.js';
import { traduireMessage, veutAnglais } from '../../src/utils/langueErreur.js';
import type { Fetch } from '../../src/adapters/source.adapter.js';
import { fauxFetch } from '../helpers/faux-fetch.js';

const SIRET = '73282932000074'; // numéro de test à la clé de Luhn valide

describe('siretValide', () => {
  it('accepte un numéro à la clé de Luhn valide', () => expect(siretValide(SIRET)).toBe(true));
  it('refuse une clé fausse, une longueur ou des lettres', () => {
    expect(siretValide('73282932000075')).toBe(false);
    expect(siretValide('1234')).toBe(false);
    expect(siretValide('7328293200007A')).toBe(false);
  });
});

describe('verifierSiret', () => {
  afterEach(() => {
    (env as { SIRET_FOURNISSEUR: string }).SIRET_FOURNISSEUR = 'aucun';
  });
  const activer = () => {
    (env as { SIRET_FOURNISSEUR: string }).SIRET_FOURNISSEUR = 'annuaire';
  };

  it('ne fait aucun appel quand le fournisseur est désactivé', async () => {
    const { fetch, appels } = fauxFetch(() => ({ results: [] }));
    expect(await verifierSiret(SIRET, fetch)).toBeNull();
    expect(appels).toHaveLength(0);
  });

  it('vérifie un établissement en activité et renvoie le nom officiel', async () => {
    activer();
    const { fetch, appels } = fauxFetch(() => ({
      results: [{ nom_complet: 'ACME SAS', siege: { siret: SIRET, etat_administratif: 'A' } }],
    }));
    expect(await verifierSiret(SIRET, fetch)).toEqual({ verifie: true, nom: 'ACME SAS' });
    expect(appels[0]!.url.searchParams.get('q')).toBe(SIRET);
  });

  it('numéro inconnu ou établissement fermé : non vérifié', async () => {
    activer();
    expect(await verifierSiret(SIRET, fauxFetch(() => ({ results: [] })).fetch)).toEqual({ verifie: false, nom: null });
    const ferme = fauxFetch(() => ({ results: [{ nom_complet: 'X', siege: { siret: SIRET, etat_administratif: 'F' } }] }));
    expect((await verifierSiret(SIRET, ferme.fetch))?.verifie).toBe(false);
  });

  it('API en panne : null (pas un refus)', async () => {
    activer();
    expect(await verifierSiret(SIRET, (async () => new Response('', { status: 503 })) as Fetch)).toBeNull();
    expect(await verifierSiret(SIRET, (async () => { throw new Error('réseau'); }) as Fetch)).toBeNull();
  });
});

describe('langue des erreurs', () => {
  it('traduit les messages connus, y compris dynamiques, et laisse les autres', () => {
    expect(traduireMessage('Offre introuvable')).toBe('Offer not found');
    expect(traduireMessage('Route GET /x introuvable')).toBe('Route GET /x not found');
    expect(traduireMessage('Message inconnu')).toBe('Message inconnu');
  });
  it('choisit l’anglais via Accept-Language ou ?langue=EN', () => {
    expect(veutAnglais({ headers: { 'accept-language': 'en-GB,en;q=0.8' }, query: {} })).toBe(true);
    expect(veutAnglais({ headers: { 'accept-language': 'fr-FR' }, query: {} })).toBe(false);
    expect(veutAnglais({ headers: { 'accept-language': 'fr' }, query: { langue: 'EN' } })).toBe(true);
    expect(veutAnglais({ headers: {}, query: {} })).toBe(false);
  });
});
