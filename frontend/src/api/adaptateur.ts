import { OffreApi, QuestionApi, ResultatApi } from './client';
import { Activite } from '../types/activite';
import { Choix, Questions } from '../types/questions';
import { Langue, TEXTES } from '../i18n';
import { formaterDate, formaterHoraires, protegerUnites } from '../utils/format';
import { distanceM as distanceEntre, minutesAPied, Position } from '../utils/position';

export function versQuestions(api: QuestionApi[], langue: Langue): Questions {
  const question = (id: QuestionApi['id']) => {
    const q = api.find((x) => x.id === id);
    if (!q) throw new Error(`Question ${id} absente de la réponse du backend`);
    return q;
  };
  const choix = <T,>(q: QuestionApi) =>
    q.choix.map((c) => ({ valeur: c.valeur as T, libelle: c.libelle[langue] })) as Choix<T>[];

  const budget = question('budgetMax');
  return {
    durees: choix<number>(question('tempsLibreMinutes')),
    budgets: choix<number | null>(budget),
    budgetLibre: budget.saisieLibre ? { ...budget.saisieLibre, libelle: budget.saisieLibre.libelle[langue] } : null,
    categories: choix<string>(question('categories')),
  };
}

export function versActivite({ offre, distanceM, trajetMinutes, explication }: ResultatApi, langue: Langue): Activite {
  return activiteDepuisOffre(offre, distanceM, trajetMinutes, explication, langue);
}

// Offre ouverte hors recherche (« À découvrir », « Cette semaine ») : distance et trajet du backend.
// Calcul local, avec la même règle, seulement si le backend ne les a pas fournis.
export function versActiviteOffre(offre: OffreApi, position: Position, explication: string, langue: Langue): Activite {
  const distance = offre.distanceM ?? Math.round(distanceEntre(position, { latitude: offre.latitude, longitude: offre.longitude }));
  return activiteDepuisOffre(offre, distance, offre.trajetMinutes ?? minutesAPied(distance), explication, langue);
}

// La couverture d'abord, puis les autres photos envoyées par l'entreprise (sans doublon).
function toutesLesPhotos(offre: OffreApi): string[] {
  const autres = (offre.photos ?? []).map((p) => p.url).filter((u) => u !== offre.photoUrl);
  return offre.photoUrl ? [offre.photoUrl, ...autres] : autres;
}

function activiteDepuisOffre(
  offre: OffreApi,
  distanceM: number,
  trajetMinutes: number,
  explication: string,
  langue: Langue,
): Activite {
  const t = TEXTES[langue];
  return {
    id: offre.id,
    titre: offre.titre,
    categorie: offre.categorie.code,
    categorieLibelle: langue === 'FR' ? offre.categorie.libelleFr : offre.categorie.libelleEn,
    description: offre.description,
    photo_url: offre.photoUrl,
    photos: toutesLesPhotos(offre),
    photo_credit: offre.photoCredit ?? null,
    photo_alt: offre.photoAlt ?? null,
    non_traduit: langue === 'EN' && offre.traduit === false,
    sponsorise: offre.misEnAvant === true,
    lieu: offre.lieu,
    adresse: offre.adresse,
    lat: offre.latitude,
    lng: offre.longitude,
    horaires: protegerUnites(formaterHoraires(offre.horaires, offre.debut, offre.fin, t)),
    debut_iso: offre.debut,
    fin_iso: offre.fin,
    duree_min: offre.dureeMinutes,
    prix: offre.gratuit ? 0 : offre.prix,
    distance_m: distanceM,
    trajet_min: trajetMinutes,
    source: t.sources[offre.source] ?? offre.source,
    source_url: offre.sourceUrl,
    date_maj: formaterDate(offre.majLe, t),
    explication: protegerUnites(explication),
  };
}
