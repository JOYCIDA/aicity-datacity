// Voiture, vélo et marche : OpenRouteService (clé gratuite). La clé voyage dans l'en-tête
// « Authorization », jamais dans l'adresse (elle finirait dans les journaux).
import type { Fetch } from '../adapters/source.adapter.js';
import { env } from '../config/env.js';
import type { Point, Trajet } from '../types/trajet.js';

export const PROFILS = { VOITURE: 'driving-car', VELO: 'cycling-regular', PIED: 'foot-walking' } as const;
export type ModeOrs = keyof typeof PROFILS;

type Resume = { duration?: number; distance?: number };
type ReponseOrs = {
  features?: { properties?: { summary?: Resume } }[];
  routes?: { summary?: Resume }[];
};

/** null : mode indisponible (clé absente, quota, aucun itinéraire possible, API lente ou en panne). */
export async function trajetOrs(mode: ModeOrs, depart: Point, arrivee: Point, fetchImpl: Fetch = fetch): Promise<Trajet | null> {
  if (!env.ORS_API_KEY) return null;
  try {
    const url = new URL(`${env.ORS_API_URL.replace(/\/$/, '')}/v2/directions/${PROFILS[mode]}`);
    // ORS attend « longitude,latitude ».
    url.searchParams.set('start', `${depart.longitude},${depart.latitude}`);
    url.searchParams.set('end', `${arrivee.longitude},${arrivee.latitude}`);
    const reponse = await fetchImpl(url.toString(), {
      headers: { Accept: 'application/json, application/geo+json', Authorization: env.ORS_API_KEY },
      signal: AbortSignal.timeout(5000),
    });
    if (!reponse.ok) return null;
    const corps = (await reponse.json()) as ReponseOrs;
    const resume = corps.features?.[0]?.properties?.summary ?? corps.routes?.[0]?.summary;
    if (typeof resume?.duration !== 'number' || typeof resume.distance !== 'number') return null;
    return { mode, minutes: Math.max(1, Math.round(resume.duration / 60)), distanceM: Math.round(resume.distance) };
  } catch {
    return null;
  }
}
