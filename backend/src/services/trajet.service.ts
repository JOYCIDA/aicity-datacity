// GET /citoyen/trajets : transports en commun (PRIM) + voiture, vélo, marche (OpenRouteService).
// RGPD : la position n'est jamais enregistrée ni journalisée. Elle est arrondie avant tout appel
// externe, ce qui sert aussi de clé à la mémoire temporaire (quotas des fournisseurs).
import type { Fetch } from '../adapters/source.adapter.js';
import { trajetOrs } from '../clients/ors.client.js';
import { trajetTransports } from '../clients/prim.client.js';
import { env } from '../config/env.js';
import type { Point, Trajet } from '../types/trajet.js';

/** 3 décimales ≈ 80 m pour le départ (position de l'usager), 4 ≈ 10 m pour l'arrivée (une offre). */
const DECIMALES_DEPART = 3;
const DECIMALES_ARRIVEE = 4;
const ENTREES_MAX = 2000;

const arrondir = (v: number, decimales: number) => Number(v.toFixed(decimales));
export const arrondirPoint = (p: Point, decimales: number): Point => ({
  latitude: arrondir(p.latitude, decimales),
  longitude: arrondir(p.longitude, decimales),
});

type Entree = { expireLe: number; trajet: Promise<Trajet | null> };
const memoire = new Map<string, Entree>();

/** Vide la mémoire temporaire (tests). */
export const viderMemoire = () => memoire.clear();

function purger(maintenant: number) {
  for (const [cle, e] of memoire) if (e.expireLe <= maintenant) memoire.delete(cle);
  // Plafond de sécurité : on retire les plus anciennes (la Map garde l'ordre d'insertion).
  while (memoire.size >= ENTREES_MAX) memoire.delete(memoire.keys().next().value as string);
}

/**
 * Un seul calcul par mode et par trajet pendant la durée de la mémoire ; les appels simultanés
 * partagent la même promesse. Un échec (null) n'est pas conservé : le mode sera retenté.
 */
function memoise(cle: string, calcul: () => Promise<Trajet | null>): Promise<Trajet | null> {
  const dureeMs = env.TRAJETS_CACHE_MINUTES * 60_000;
  if (dureeMs === 0) return calcul();
  const maintenant = Date.now();
  const existante = memoire.get(cle);
  if (existante && existante.expireLe > maintenant) return existante.trajet;
  purger(maintenant);
  const trajet = calcul().then((t) => {
    if (!t && memoire.get(cle)?.trajet === trajet) memoire.delete(cle);
    return t;
  });
  memoire.set(cle, { expireLe: maintenant + dureeMs, trajet });
  return trajet;
}

/** Modes disponibles, dans l'ordre : TRANSPORTS, VOITURE, VELO, PIED. Un mode muet est omis. */
export async function calculerTrajets(depart: Point, arrivee: Point, fetchImpl: Fetch = fetch): Promise<Trajet[]> {
  const d = arrondirPoint(depart, DECIMALES_DEPART);
  const a = arrondirPoint(arrivee, DECIMALES_ARRIVEE);
  const cle = (mode: string) => `${mode}|${d.latitude},${d.longitude}|${a.latitude},${a.longitude}`;
  const resultats = await Promise.all([
    memoise(cle('TRANSPORTS'), () => trajetTransports(d, a, fetchImpl)),
    memoise(cle('VOITURE'), () => trajetOrs('VOITURE', d, a, fetchImpl)),
    memoise(cle('VELO'), () => trajetOrs('VELO', d, a, fetchImpl)),
    memoise(cle('PIED'), () => trajetOrs('PIED', d, a, fetchImpl)),
  ]);
  return resultats.filter((t): t is Trajet => t !== null);
}
