// Transports en commun : calculateur d'itinéraires d'Île-de-France Mobilités (PRIM, technologie Navitia).
// Authentification par l'en-tête « apikey » ; la clé ne vient que du .env.
import type { Fetch } from '../adapters/source.adapter.js';
import { env } from '../config/env.js';
import type { EtapeTrajet, Point, Trajet, TypeEtape } from '../types/trajet.js';

type SectionNavitia = {
  type?: string;
  mode?: string;
  duration?: number;
  transfer_type?: string;
  display_informations?: {
    code?: string;
    color?: string;
    direction?: string;
    physical_mode?: string;
    commercial_mode?: string;
    links?: Lien[];
  };
  links?: Lien[];
};
type Lien = { type?: string; id?: string };
type ReponseNavitia = { journeys?: { duration?: number; sections?: SectionNavitia[] }[] };

const minutes = (secondes: number) => Math.round(secondes / 60);

/** Mode physique Navitia (« physical_mode:Metro ») → type d'étape de l'application. */
const TYPES: Record<string, TypeEtape> = {
  Metro: 'METRO',
  RapidTransit: 'RER',
  LocalTrain: 'TRAIN',
  Train: 'TRAIN',
  LongDistanceTrain: 'TRAIN',
  Tramway: 'TRAM',
  Bus: 'BUS',
  Coach: 'BUS',
  Funicular: 'FUNICULAIRE',
};

/** Repli sur le libellé (« Métro », « Tramway »…) quand l'identifiant du mode physique est absent. */
const parLibelle = (libelle: string): TypeEtape => {
  const l = libelle.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (l.includes('metro')) return 'METRO';
  if (l.includes('rer') || l.includes('rapid')) return 'RER';
  if (l.includes('tram')) return 'TRAM';
  if (l.includes('bus') || l.includes('car')) return 'BUS';
  if (l.includes('funic') || l.includes('cable')) return 'FUNICULAIRE';
  if (l.includes('train') || l.includes('transilien')) return 'TRAIN';
  return 'TRANSPORT';
};

function typeTransport(section: SectionNavitia): TypeEtape {
  const info = section.display_informations;
  const liens = [...(section.links ?? []), ...(info?.links ?? [])];
  const id = liens.find((l) => l.type === 'physical_mode')?.id?.replace('physical_mode:', '');
  if (id && TYPES[id]) return TYPES[id];
  return parLibelle(info?.physical_mode ?? info?.commercial_mode ?? '');
}

/** « La Courneuve - 8 Mai 1945 (La Courneuve) » → « La Courneuve - 8 Mai 1945 » : on retire la commune entre parenthèses. */
const nettoyerDirection = (d: string) => d.replace(/\s*\([^)]*\)\s*$/, '').trim();

const estMarche = (s: SectionNavitia) =>
  ((s.type === 'street_network' || s.type === 'crow_fly') && (s.mode ?? 'walking') === 'walking') ||
  (s.type === 'transfer' && (s.transfer_type ?? 'walking') === 'walking');

/** Étapes lisibles : la marche (y compris les correspondances) est regroupée, l'attente est ignorée. */
export function etapesDe(sections: SectionNavitia[]): EtapeTrajet[] {
  const etapes: EtapeTrajet[] = [];
  const ajouterMarche = (duree: number) => {
    const precedente = etapes.at(-1);
    if (precedente?.type === 'PIED') precedente.minutes += minutes(duree);
    else etapes.push({ type: 'PIED', minutes: minutes(duree) });
  };
  for (const s of sections) {
    const duree = s.duration ?? 0;
    if (s.type === 'public_transport') {
      const info = s.display_informations ?? {};
      const etape: EtapeTrajet = { type: typeTransport(s), minutes: minutes(duree) };
      if (info.code) etape.ligne = info.code;
      if (info.color) etape.couleur = `#${info.color.replace('#', '').toUpperCase()}`;
      if (info.direction) etape.direction = nettoyerDirection(info.direction);
      etapes.push(etape);
    } else if (estMarche(s)) {
      ajouterMarche(duree);
    }
  }
  return etapes.filter((e) => e.type !== 'PIED' || e.minutes > 0);
}

/**
 * null : aucun trajet (clé absente, quota dépassé, API en panne ou trop lente, aucun itinéraire) :
 * le mode est alors simplement omis de la réponse.
 */
export async function trajetTransports(depart: Point, arrivee: Point, fetchImpl: Fetch = fetch): Promise<Trajet | null> {
  if (!env.PRIM_API_KEY) return null;
  try {
    const url = new URL(`${env.PRIM_API_URL.replace(/\/$/, '')}/journeys`);
    // Navitia attend « longitude;latitude ».
    url.searchParams.set('from', `${depart.longitude};${depart.latitude}`);
    url.searchParams.set('to', `${arrivee.longitude};${arrivee.latitude}`);
    url.searchParams.set('max_nb_journeys', '1');
    const reponse = await fetchImpl(url.toString(), {
      headers: { Accept: 'application/json', apikey: env.PRIM_API_KEY },
      signal: AbortSignal.timeout(5000),
    });
    if (!reponse.ok) return null;
    const trajet = ((await reponse.json()) as ReponseNavitia).journeys?.[0];
    if (!trajet || typeof trajet.duration !== 'number') return null;
    return { mode: 'TRANSPORTS', minutes: minutes(trajet.duration), etapes: etapesDe(trajet.sections ?? []) };
  } catch {
    return null;
  }
}
