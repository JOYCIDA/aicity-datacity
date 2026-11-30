import { prisma } from '../prisma/client.js';
import type { DecouvertesDto } from '../schemas/citoyen.schema.js';
import { offrePubliqueDto, selectionOffre } from '../utils/dto.js';
import { boiteEnglobante, distanceMetres, minutesAPied } from '../utils/geo.js';
import { whereVisible } from './offre.service.js';

const LIMITE_LECTURE = 1000;
const RAYON_PROCHES_M = 500;

/** Offres visibles, dans le cercle si une position est donnée (avec distance et trajet à pied). */
async function visibles(q: DecouvertesDto, select: typeof selectionOffre) {
  const position =
    q.latitude !== undefined && q.longitude !== undefined ? { latitude: q.latitude, longitude: q.longitude } : null;
  const zone = position ? boiteEnglobante(position, q.rayonM) : null;
  const offres = await prisma.offre.findMany({
    where: {
      ...whereVisible(),
      ...(zone && {
        latitude: { gte: zone.latMin, lte: zone.latMax },
        longitude: { gte: zone.lonMin, lte: zone.lonMax },
      }),
    },
    select,
    orderBy: { creeLe: 'desc' },
    take: LIMITE_LECTURE,
  });
  return offres.flatMap((offre) => {
    if (!position) return [{ offre, distance: null as number | null }];
    const distance = distanceMetres(position, offre);
    return distance <= q.rayonM ? [{ offre, distance }] : [];
  });
}

/**
 * Accueil : « mis en avant » (sponsorisées), « nouveautés », « gratuites » et « proches » (avec
 * position), chaque rubrique limitée à `taille` offres. Calculé côté serveur pour que l'application
 * ne télécharge pas toute la carte.
 */
export async function decouvertes(q: DecouvertesDto) {
  const langue = q.langue ?? 'FR';
  const maintenant = new Date();
  const toutes = await visibles(q, selectionOffre);
  const mettre = (liste: typeof toutes) =>
    liste.slice(0, q.taille).map(({ offre, distance }) => ({
      ...offrePubliqueDto(offre, langue),
      ...(distance === null ? {} : { distanceM: Math.round(distance), trajetMinutes: minutesAPied(distance) }),
    }));

  const sponsorisees = toutes.filter(
    ({ offre }) => offre.misEnAvant && (offre.misEnAvantJusqu === null || offre.misEnAvantJusqu >= maintenant),
  );
  const gratuites = toutes.filter(({ offre }) => offre.gratuit);
  const proches = toutes
    .filter((o): o is { offre: (typeof toutes)[number]['offre']; distance: number } => o.distance !== null)
    .sort((a, b) => a.distance - b.distance);
  return {
    misEnAvant: mettre(sponsorisees),
    nouveautes: mettre(toutes), // déjà triées de la plus récente à la plus ancienne
    gratuites: mettre(gratuites),
    proches: mettre(proches),
  };
}

/** Totaux par catégorie pour l'écran « catégories » : nombre, gratuites, prix moyen, offres à 500 m. */
export async function synthese(q: DecouvertesDto) {
  const offres = await visibles(q, selectionOffre);
  const parCode = new Map<string, { code: string; libelleFr: string; libelleEn: string; picto: string | null; offres: typeof offres }>();
  for (const o of offres) {
    const c = o.offre.categorie;
    const groupe = parCode.get(c.code) ?? { ...c, offres: [] };
    groupe.offres.push(o);
    parCode.set(c.code, groupe);
  }
  const categories = [...parCode.values()]
    .map((g) => {
      const payantes = g.offres.filter(({ offre }) => !offre.gratuit && offre.prix !== null);
      return {
        code: g.code,
        libelleFr: g.libelleFr,
        libelleEn: g.libelleEn,
        picto: g.picto,
        nombre: g.offres.length,
        gratuites: g.offres.filter(({ offre }) => offre.gratuit).length,
        prixMoyen: payantes.length
          ? Math.round((payantes.reduce((s, { offre }) => s + Number(offre.prix), 0) / payantes.length) * 100) / 100
          : null,
        proches: g.offres.filter(({ distance }) => distance !== null && distance <= RAYON_PROCHES_M).length,
      };
    })
    .sort((a, b) => b.nombre - a.nombre || a.code.localeCompare(b.code));
  return { total: offres.length, categories };
}
