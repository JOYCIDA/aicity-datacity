import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { trajetOrs } from '../../src/clients/ors.client.js';
import { etapesDe, trajetTransports } from '../../src/clients/prim.client.js';
import { env } from '../../src/config/env.js';
import { arrondirPoint, calculerTrajets, viderMemoire } from '../../src/services/trajet.service.js';
import type { Fetch } from '../../src/adapters/source.adapter.js';
import { fauxFetch, reponseJson } from '../helpers/faux-fetch.js';
import { fournisseurs, navitiaMetro } from '../helpers/trajets.js';

const reglages = env as { PRIM_API_KEY?: string; ORS_API_KEY?: string; TRAJETS_CACHE_MINUTES: number };
const DEPART = { latitude: 48.8566, longitude: 2.3522 };
const ARRIVEE = { latitude: 48.9062, longitude: 2.4386 };

beforeEach(() => {
  reglages.PRIM_API_KEY = 'cle-prim-de-test';
  reglages.ORS_API_KEY = 'cle-ors-de-test';
  reglages.TRAJETS_CACHE_MINUTES = 10;
  viderMemoire();
});
afterEach(() => {
  reglages.PRIM_API_KEY = undefined;
  reglages.ORS_API_KEY = undefined;
  viderMemoire();
});

describe('PRIM (transports en commun)', () => {
  it('traduit le trajet Navitia : marche, ligne de métro avec couleur et direction, marche', async () => {
    const { fetch, appels } = fournisseurs();
    expect(await trajetTransports(DEPART, ARRIVEE, fetch)).toEqual({
      mode: 'TRANSPORTS',
      minutes: 32,
      etapes: [
        { type: 'PIED', minutes: 4 },
        { type: 'METRO', ligne: '7', couleur: '#F2A4B7', direction: 'La Courneuve - 8 Mai 1945', minutes: 21 },
        { type: 'PIED', minutes: 7 },
      ],
    });
    // Navitia attend « longitude;latitude » et la clé dans l'en-tête apikey, jamais dans l'adresse.
    expect(appels[0]!.url.searchParams.get('from')).toBe('2.3522;48.8566');
    expect(appels[0]!.url.searchParams.get('to')).toBe('2.4386;48.9062');
    expect((appels[0]!.init!.headers as Record<string, string>).apikey).toBe('cle-prim-de-test');
    expect(appels[0]!.url.toString()).not.toContain('cle-prim-de-test');
  });

  it('regroupe les correspondances à pied et reconnaît RER, tram et bus', () => {
    const etapes = etapesDe([
      { type: 'street_network', mode: 'walking', duration: 120 },
      { type: 'transfer', transfer_type: 'walking', duration: 180 },
      {
        type: 'public_transport',
        duration: 600,
        display_informations: { code: 'B', color: '3c91dc' },
        links: [{ type: 'physical_mode', id: 'physical_mode:RapidTransit' }],
      },
      { type: 'public_transport', duration: 300, display_informations: { code: 'T3b', physical_mode: 'Tramway' } },
      { type: 'public_transport', duration: 300, display_informations: { code: '215', commercial_mode: 'Bus' } },
    ]);
    expect(etapes.map((e) => [e.type, e.minutes])).toEqual([['PIED', 5], ['RER', 10], ['TRAM', 5], ['BUS', 5]]);
  });

  it('renvoie null sans clé (aucun appel), sur erreur HTTP, sur panne réseau et sans itinéraire', async () => {
    reglages.PRIM_API_KEY = undefined;
    const sansCle = fournisseurs();
    expect(await trajetTransports(DEPART, ARRIVEE, sansCle.fetch)).toBeNull();
    expect(sansCle.appels).toHaveLength(0);

    reglages.PRIM_API_KEY = 'cle';
    const refus: Fetch = async () => new Response('quota', { status: 429 });
    const panne: Fetch = async () => {
      throw new TypeError('fetch failed');
    };
    const vide: Fetch = async () => reponseJson({ error: { id: 'no_solution' } });
    expect(await trajetTransports(DEPART, ARRIVEE, refus)).toBeNull();
    expect(await trajetTransports(DEPART, ARRIVEE, panne)).toBeNull();
    expect(await trajetTransports(DEPART, ARRIVEE, vide)).toBeNull();
  });
});

describe('OpenRouteService (voiture, vélo, marche)', () => {
  it('choisit le profil, envoie « longitude,latitude » et la clé dans l’en-tête Authorization', async () => {
    const { fetch, appels } = fournisseurs();
    expect(await trajetOrs('VOITURE', DEPART, ARRIVEE, fetch)).toEqual({ mode: 'VOITURE', minutes: 18, distanceM: 9100 });
    expect(await trajetOrs('VELO', DEPART, ARRIVEE, fetch)).toEqual({ mode: 'VELO', minutes: 26, distanceM: 7800 });
    expect(await trajetOrs('PIED', DEPART, ARRIVEE, fetch)).toEqual({ mode: 'PIED', minutes: 95, distanceM: 7400 });
    expect(appels.map((a) => a.url.pathname)).toEqual([
      '/v2/directions/driving-car',
      '/v2/directions/cycling-regular',
      '/v2/directions/foot-walking',
    ]);
    expect(appels[0]!.url.searchParams.get('start')).toBe('2.3522,48.8566');
    expect(appels[0]!.url.searchParams.get('end')).toBe('2.4386,48.9062');
    expect((appels[0]!.init!.headers as Record<string, string>).Authorization).toBe('cle-ors-de-test');
    expect(appels[0]!.url.toString()).not.toContain('cle-ors-de-test');
  });

  it('accepte aussi le format JSON (routes[].summary) et arrondit au minimum à 1 minute', async () => {
    const json: Fetch = async () => reponseJson({ routes: [{ summary: { duration: 10, distance: 12.4 } }] });
    expect(await trajetOrs('PIED', DEPART, ARRIVEE, json)).toEqual({ mode: 'PIED', minutes: 1, distanceM: 12 });
  });

  it('renvoie null sans clé, sur erreur HTTP, panne réseau ou réponse inexploitable', async () => {
    reglages.ORS_API_KEY = undefined;
    const sansCle = fournisseurs();
    expect(await trajetOrs('VOITURE', DEPART, ARRIVEE, sansCle.fetch)).toBeNull();
    expect(sansCle.appels).toHaveLength(0);

    reglages.ORS_API_KEY = 'cle';
    expect(await trajetOrs('VELO', DEPART, ARRIVEE, async () => new Response('', { status: 404 }))).toBeNull();
    expect(await trajetOrs('VELO', DEPART, ARRIVEE, async () => {
      throw new TypeError('fetch failed');
    })).toBeNull();
    expect(await trajetOrs('VELO', DEPART, ARRIVEE, async () => reponseJson({ features: [] }))).toBeNull();
  });
});

describe('calculerTrajets', () => {
  it('renvoie les quatre modes dans l’ordre TRANSPORTS, VOITURE, VELO, PIED', async () => {
    const { fetch } = fournisseurs();
    const trajets = await calculerTrajets(DEPART, ARRIVEE, fetch);
    expect(trajets.map((t) => t.mode)).toEqual(['TRANSPORTS', 'VOITURE', 'VELO', 'PIED']);
    expect(trajets[0]).toMatchObject({ minutes: 32, etapes: expect.any(Array) });
    expect(trajets[1]).toEqual({ mode: 'VOITURE', minutes: 18, distanceM: 9100 });
  });

  it('omet simplement un mode qui ne répond pas', async () => {
    const { fetch } = fauxFetch(() => navitiaMetro());
    // Seul PRIM répond : les trois appels ORS reçoivent une réponse sans itinéraire.
    const mixte: Fetch = async (url, init) =>
      new URL(url).pathname.endsWith('/journeys') ? fetch(url, init) : new Response('', { status: 503 });
    expect((await calculerTrajets(DEPART, ARRIVEE, mixte)).map((t) => t.mode)).toEqual(['TRANSPORTS']);
    viderMemoire();
    reglages.PRIM_API_KEY = undefined;
    reglages.ORS_API_KEY = undefined;
    expect(await calculerTrajets(DEPART, ARRIVEE, mixte)).toEqual([]);
  });

  it('arrondit les coordonnées avant tout appel externe (3 décimales au départ, 4 à l’arrivée)', async () => {
    const { fetch, appels } = fournisseurs();
    await calculerTrajets({ latitude: 48.856614, longitude: 2.352222 }, { latitude: 48.90621, longitude: 2.43859 }, fetch);
    const prim = appels.find((a) => a.url.pathname.endsWith('/journeys'))!;
    expect(prim.url.searchParams.get('from')).toBe('2.352;48.857');
    expect(prim.url.searchParams.get('to')).toBe('2.4386;48.9062');
    expect(arrondirPoint({ latitude: 1.23456, longitude: -2.98765 }, 2)).toEqual({ latitude: 1.23, longitude: -2.99 });
  });

  it('garde chaque mode en mémoire : une seconde demande, même légèrement décalée, ne rappelle personne', async () => {
    const { fetch, appels } = fournisseurs();
    const premier = await calculerTrajets(DEPART, ARRIVEE, fetch);
    expect(appels).toHaveLength(4);
    // 20 m plus loin : mêmes coordonnées arrondies au départ → même entrée de mémoire.
    const second = await calculerTrajets({ latitude: 48.8567, longitude: 2.3523 }, ARRIVEE, fetch);
    expect(appels).toHaveLength(4);
    expect(second).toEqual(premier);
    // Un autre départ (> 100 m) ou une autre offre = nouveaux calculs.
    await calculerTrajets({ latitude: 48.87, longitude: 2.3523 }, ARRIVEE, fetch);
    expect(appels).toHaveLength(8);
  });

  it('partage le calcul entre deux demandes simultanées', async () => {
    const { fetch, appels } = fournisseurs();
    await Promise.all([calculerTrajets(DEPART, ARRIVEE, fetch), calculerTrajets(DEPART, ARRIVEE, fetch)]);
    expect(appels).toHaveLength(4);
  });

  it('ne garde pas un échec : le mode est retenté à la demande suivante', async () => {
    let panne = true;
    const { fetch, appels } = fournisseurs();
    const capricieux: Fetch = async (url, init) => {
      if (panne && new URL(url).pathname.endsWith('/driving-car')) return new Response('', { status: 500 });
      return fetch(url, init);
    };
    expect((await calculerTrajets(DEPART, ARRIVEE, capricieux)).map((t) => t.mode)).toEqual(['TRANSPORTS', 'VELO', 'PIED']);
    panne = false;
    const apres = await calculerTrajets(DEPART, ARRIVEE, capricieux);
    expect(apres.map((t) => t.mode)).toEqual(['TRANSPORTS', 'VOITURE', 'VELO', 'PIED']);
    // Seul le mode en échec a été rappelé (les trois autres viennent de la mémoire).
    expect(appels.filter((a) => a.url.pathname.endsWith('/driving-car'))).toHaveLength(1);
  });

  it('ne garde rien en mémoire quand TRAJETS_CACHE_MINUTES vaut 0', async () => {
    reglages.TRAJETS_CACHE_MINUTES = 0;
    const { fetch, appels } = fournisseurs();
    await calculerTrajets(DEPART, ARRIVEE, fetch);
    await calculerTrajets(DEPART, ARRIVEE, fetch);
    expect(appels).toHaveLength(8);
  });
});

