// GET /api/citoyen/trajets : routes sans base de données (session anonyme, aucun accès Prisma).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { fournisseurs } from '../helpers/trajets.js';

// Tout accès à la base ferait échouer le test : la position et les trajets ne s'y enregistrent jamais.
vi.mock('../../src/prisma/client.js', () => ({
  prisma: new Proxy({}, { get: (_cible, propriete) => { throw new Error(`accès base interdit : ${String(propriete)}`); } }),
}));

const { createApp } = await import('../../src/app.js');
const { env } = await import('../../src/config/env.js');
const { signerJetonAnonyme, signerToken } = await import('../../src/utils/jwt.js');
const { viderMemoire } = await import('../../src/services/trajet.service.js');

const app = createApp();
const reglages = env as { PRIM_API_KEY?: string; ORS_API_KEY?: string };
const bearer = (jeton: string) => ({ Authorization: `Bearer ${jeton}` });
const chemin = '/api/citoyen/trajets?depart=48.8566,2.3522&arrivee=48.9062,2.4386';

let appels: ReturnType<typeof fournisseurs>['appels'];

beforeEach(() => {
  reglages.PRIM_API_KEY = 'cle-prim-de-test';
  reglages.ORS_API_KEY = 'cle-ors-de-test';
  viderMemoire();
  const faux = fournisseurs();
  appels = faux.appels;
  vi.stubGlobal('fetch', faux.fetch);
});
afterEach(() => {
  reglages.PRIM_API_KEY = undefined;
  reglages.ORS_API_KEY = undefined;
  vi.unstubAllGlobals();
});

describe('GET /api/citoyen/trajets', () => {
  it('répond avec une session anonyme : les quatre modes, la position n’est ni stockée ni mise en cache publique', async () => {
    const res = await request(app).get(chemin).set(bearer(signerJetonAnonyme(3600)));
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body).toEqual({
      trajets: [
        {
          mode: 'TRANSPORTS',
          minutes: 32,
          etapes: [
            { type: 'PIED', minutes: 4 },
            { type: 'METRO', ligne: '7', couleur: '#F2A4B7', direction: 'La Courneuve - 8 Mai 1945', minutes: 21 },
            { type: 'PIED', minutes: 7 },
          ],
        },
        { mode: 'VOITURE', minutes: 18, distanceM: 9100 },
        { mode: 'VELO', minutes: 26, distanceM: 7800 },
        { mode: 'PIED', minutes: 95, distanceM: 7400 },
      ],
    });
    // Aucune clé ne fuit dans la réponse.
    expect(JSON.stringify(res.body)).not.toContain('cle-');
  });

  it('accepte aussi un compte citoyen, et refuse sans jeton (401) ou avec un autre rôle (403)', async () => {
    const citoyen = signerToken({ id: 'u1', role: 'CITOYEN' });
    expect((await request(app).get(chemin).set(bearer(citoyen))).status).toBe(200);
    expect((await request(app).get(chemin)).status).toBe(401);
    expect((await request(app).get(chemin).set(bearer(signerToken({ id: 'e1', role: 'ENTREPRISE' })))).status).toBe(403);
  });

  it('renvoie une liste vide, sans erreur, quand aucune clé n’est configurée', async () => {
    reglages.PRIM_API_KEY = undefined;
    reglages.ORS_API_KEY = undefined;
    const res = await request(app).get(chemin).set(bearer(signerJetonAnonyme(3600)));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ trajets: [] });
    expect(appels).toHaveLength(0);
  });

  it('une seconde demande identique ne refait aucun appel externe', async () => {
    const jeton = signerJetonAnonyme(3600);
    await request(app).get(chemin).set(bearer(jeton));
    expect(appels).toHaveLength(4);
    const res = await request(app).get(chemin).set(bearer(jeton));
    expect(res.body.trajets).toHaveLength(4);
    expect(appels).toHaveLength(4);
  });

  it.each([
    ['sans paramètres', '/api/citoyen/trajets'],
    ['sans arrivée', '/api/citoyen/trajets?depart=48.85,2.35'],
    ['format incorrect', '/api/citoyen/trajets?depart=paris&arrivee=48.9,2.4'],
    ['latitude hors limites', '/api/citoyen/trajets?depart=91,2.35&arrivee=48.9,2.4'],
    ['longitude hors limites', '/api/citoyen/trajets?depart=48.85,181&arrivee=48.9,2.4'],
    ['trois valeurs', '/api/citoyen/trajets?depart=48.85,2.35,5&arrivee=48.9,2.4'],
  ])('refuse une requête invalide (%s) par un 422, sans appel externe', async (_nom, url) => {
    const res = await request(app).get(url).set(bearer(signerJetonAnonyme(3600)));
    expect(res.status).toBe(422);
    expect(res.body.erreur).toBeDefined();
    expect(appels).toHaveLength(0);
  });
});
