import type { Position } from '../utils/position';
import { API_URL } from '../config';
import { Langue, TEXTES } from '../i18n';
import { MotifSignalement } from '../types/signalement';

// Formes renvoyées par le backend (backend/src/services/recommandation.service.ts, utils/dto.ts).
export type SourceOffre = 'ENTREPRISE' | 'OPENAGENDA' | 'DATA_GOUV' | 'PARIS_OPEN_DATA';

export type OffreApi = {
  id: string;
  titre: string;
  description: string | null;
  lieu: string;
  adresse: string | null;
  latitude: number;
  longitude: number;
  debut: string;
  fin: string | null;
  horaires: string | null;
  dureeMinutes: number;
  prix: number | null;
  gratuit: boolean;
  photoUrl: string | null;
  photoCredit?: string | null;
  photoAlt?: string | null;
  photos?: { id: string; url: string }[]; // envoyées par l'entreprise, la couverture est photoUrl
  langue?: 'FR' | 'EN';
  traduit?: boolean; // false : titre, description ou lieu restés en français malgré langue=EN
  source: SourceOffre;
  sourceUrl: string | null;
  creeLe: string;
  majLe: string;
  categorie: { code: string; libelleFr: string; libelleEn: string; picto: string | null };
  entreprise: { id: string; nom: string } | null;
  // Avec une position (PR #46) : distance à vol d'oiseau et trajet à pied, calculés par le backend.
  distanceM?: number;
  trajetMinutes?: number;
  // Mise en avant décidée par l'administration (offre sponsorisée), à signaler comme telle.
  misEnAvant?: boolean;
};

// Synthèse par catégorie des offres autour d'un point (GET /citoyen/offres/synthese).
export type SyntheseApi = {
  total: number;
  categories: {
    code: string;
    libelleFr: string;
    libelleEn: string;
    picto: string | null;
    nombre: number;
    gratuites: number;
    prixMoyen: number | null; // moyenne des offres payantes ; null si aucune
    proches: number; // offres à moins de 500 m
  }[];
};

export type ResultatApi = {
  rang: number;
  score: number;
  scoreMax: number;
  explication: string;
  distanceM: number;
  trajetMinutes: number;
  offre: OffreApi;
};

export type ReponseRecommandations = {
  rechercheId: string | null;
  elargie: boolean;
  rayonM: number;
  resultats: ResultatApi[];
};

// backend/src/config/questions.ts
export type Libelle = { FR: string; EN: string };

export type QuestionApi = {
  id: 'tempsLibreMinutes' | 'budgetMax' | 'categories';
  libelle: Libelle;
  choixMultiple: boolean;
  choix: { valeur: number | string | null; libelle: Libelle }[];
  saisieLibre?: { min: number; max: number; pas: number; unite: string; libelle: Libelle };
};

export type Criteres = {
  latitude: number;
  longitude: number;
  tempsLibreMinutes: number;
  budgetMax: number | null;
  categories: string[];
  rayonM?: number;
};

export class ErreurApi extends Error {
  constructor(public statut: number, public code: string, message: string) {
    super(message);
  }
}

// Le jeton reste en mémoire seulement : il disparaît quand l'appli se ferme.
let jeton: string | null = null;
// Compte citoyen facultatif (téléphone uniquement) : quand il est ouvert, il remplace la session anonyme.
let jetonCompte: string | null = null;
let surCompteExpire: (() => void) | null = null;
let langue: Langue = 'FR';

// Langue des réponses du backend (explications) et des messages d'erreur.
export function definirLangue(l: Langue) {
  langue = l;
}

async function requete<T>(chemin: string, init: RequestInit = {}): Promise<T> {
  let reponse: Response;
  try {
    reponse = await fetch(`${API_URL}${chemin}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...((jetonCompte ?? jeton) ? { Authorization: `Bearer ${jetonCompte ?? jeton}` } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new ErreurApi(0, 'RESEAU', TEXTES[langue].erreurs.reseau);
  }

  const corps = await reponse.json().catch(() => null);
  if (!reponse.ok) {
    const erreur = corps?.erreur;
    // Les messages du backend sont en français : en anglais, on affiche un message générique.
    const message = langue === 'FR' && erreur?.message ? erreur.message : TEXTES[langue].erreurs.generique;
    throw new ErreurApi(reponse.status, erreur?.code ?? 'INCONNUE', message);
  }
  return corps as T;
}

// Fin de session : on oublie le jeton (le backend ne garde rien d'une session anonyme).
export function oublierSession() {
  jeton = null;
}

export async function ouvrirSessionAnonyme(): Promise<void> {
  jeton = null;
  const session = await requete<{ jeton: string; expireLe: string }>('/citoyen/sessions/anonyme', {
    method: 'POST',
    body: JSON.stringify({ langue }),
  });
  jeton = session.jeton;
}

// Ouvre une session si besoin, et la rouvre une fois si le jeton a expiré (401).
// Avec un compte connecté, c'est lui qui sert ; s'il a expiré, on prévient l'appli et on continue sans compte.
async function avecSession<T>(appel: () => Promise<T>): Promise<T> {
  if (jetonCompte) {
    try {
      return await appel();
    } catch (e) {
      if (!(e instanceof ErreurApi && e.statut === 401)) throw e;
      jetonCompte = null;
      surCompteExpire?.();
    }
  }
  if (!jeton) await ouvrirSessionAnonyme();
  try {
    return await appel();
  } catch (e) {
    if (e instanceof ErreurApi && e.statut === 401) {
      await ouvrirSessionAnonyme();
      return appel();
    }
    throw e;
  }
}

export async function chargerQuestions(): Promise<QuestionApi[]> {
  const { questions } = await requete<{ questions: QuestionApi[] }>('/citoyen/questions');
  return questions;
}

// Le texte n'est jamais enregistré par le backend : seule l'interprétation revient.
export type Interpretation = { tempsLibreMinutes?: number; budgetMax?: number; categories: string[] };

export async function interpreter(texte: string): Promise<Interpretation> {
  const { interpretation } = await requete<{ interpretation: Interpretation }>('/citoyen/interpretations', {
    method: 'POST',
    body: JSON.stringify({ texte }),
  });
  return interpretation;
}

// Vue Catégories : le backend compte les offres du cercle par catégorie, en une seule requête
// (avant : jusqu'à 10 pages de 500 offres à télécharger et compter ici).
export function chargerSynthese(latitude: number, longitude: number, rayonM: number): Promise<SyntheseApi> {
  return requete<SyntheseApi>(
    `/citoyen/offres/synthese?latitude=${latitude}&longitude=${longitude}&rayonM=${rayonM}&langue=${langue}`,
  );
}

// Accueil « À découvrir » : une seule page d'offres autour d'un point.
export async function chargerOffresDecouverte(latitude: number, longitude: number, rayonM = 3000): Promise<OffreApi[]> {
  const r = await requete<{ elements: OffreApi[] }>(
    `/citoyen/offres?latitude=${latitude}&longitude=${longitude}&rayonM=${rayonM}&taille=200&page=1&langue=${langue}`,
  );
  return r.elements;
}

// Vue « Cette semaine » : toutes les offres du cercle, 500 par page au plus (5 pages au maximum, par sécurité).
// Avec une position, le backend les trie par distance et non par date : on lit donc toutes les pages
// jusqu'au total, et c'est l'écran qui garde les 7 prochains jours.
export async function chargerOffresSemaine(latitude: number, longitude: number): Promise<OffreApi[]> {
  const toutes: OffreApi[] = [];
  for (let page = 1; page <= 5; page++) {
    const r = await requete<{ elements: OffreApi[]; total: number }>(
      `/citoyen/offres?latitude=${latitude}&longitude=${longitude}&rayonM=3000&taille=500&page=${page}&langue=${langue}`,
    );
    toutes.push(...r.elements);
    if (r.elements.length < 500 || toutes.length >= r.total) break;
  }
  return toutes;
}

// Ouverture d'une fiche : le backend compte une vue anonyme (statistiques des entreprises dans
// AiCity Pro). Appel discret : un échec ne bloque jamais l'affichage de la fiche.
export function signalerVue(offreId: string): void {
  // Route dédiée (PR #46) : sans corps, réponse 204. L'ancien GET de la fiche comptait aussi la vue.
  requete(`/citoyen/offres/${encodeURIComponent(offreId)}/vue`, { method: 'POST' }).catch(() => {});
}

// « Comment y aller » : temps de trajet calculés par le backend (la clé du service d'itinéraires reste
// sur le serveur). La position de départ sert au calcul et n'est pas enregistrée.
export type ModeTrajet = 'TRANSPORTS' | 'VOITURE' | 'VELO' | 'PIED';
export type EtapeTrajet = { type: string; ligne?: string; couleur?: string; direction?: string; minutes: number };
export type TrajetApi = { mode: ModeTrajet; minutes: number; distanceM?: number; etapes?: EtapeTrajet[] };

export async function chargerTrajets(depart: Position, arrivee: Position): Promise<TrajetApi[]> {
  const point = (p: Position) => `${p.latitude.toFixed(5)},${p.longitude.toFixed(5)}`;
  const r = await avecSession(() =>
    requete<{ trajets: TrajetApi[] }>(`/citoyen/trajets?depart=${point(depart)}&arrivee=${point(arrivee)}`),
  );
  return Array.isArray(r?.trajets) ? r.trajets.filter((x) => Number.isFinite(x.minutes)) : [];
}

// Signalement d'un problème sur une offre : anonyme (compte, borne ou session anonyme), lu par l'administration.
export function signalerOffre(offreId: string, motif: MotifSignalement, commentaire: string): Promise<void> {
  return avecSession(() =>
    requete<unknown>('/citoyen/signalement', {
      method: 'POST',
      body: JSON.stringify({ offreId, motif, ...(commentaire ? { commentaire } : {}) }),
    }),
  ).then(() => undefined);
}

export function recommander(criteres: Criteres): Promise<ReponseRecommandations> {
  return avecSession(() =>
    requete<ReponseRecommandations>('/citoyen/recommandations', {
      method: 'POST',
      body: JSON.stringify({ ...criteres, langue }),
    }),
  );
}

// ——— Compte citoyen facultatif ———

export type CompteCitoyen = { id: string; email: string; role: 'CITOYEN' | 'ENTREPRISE' | 'ADMIN'; langue: Langue };

export function definirJetonCompte(valeur: string | null) {
  jetonCompte = valeur;
}

export function quandCompteExpire(rappel: () => void) {
  surCompteExpire = rappel;
}

// Mêmes règles que le backend (backend/src/schemas/auth.schema.ts).
export function inscrireCitoyen(email: string, motDePasse: string): Promise<{ token: string; utilisateur: CompteCitoyen }> {
  return requete('/auth/inscription', {
    method: 'POST',
    body: JSON.stringify({ role: 'CITOYEN', email, motDePasse, langue }),
  });
}

export function connecterCitoyen(email: string, motDePasse: string): Promise<{ token: string; utilisateur: CompteCitoyen }> {
  return requete('/auth/connexion', { method: 'POST', body: JSON.stringify({ email, motDePasse }) });
}

// Préférences du compte : centres d'intérêt et budget (null = sans limite, 0 = gratuit).
export type PreferencesApi = { categories: string[]; budgetMax: number | null };

export async function chargerPreferences(): Promise<PreferencesApi> {
  const r = await requete<{ preferences: PreferencesApi }>('/citoyen/preferences');
  return { categories: r.preferences.categories, budgetMax: r.preferences.budgetMax };
}

export async function enregistrerPreferences(p: PreferencesApi): Promise<PreferencesApi> {
  const r = await requete<{ preferences: PreferencesApi }>('/citoyen/preferences', { method: 'PUT', body: JSON.stringify(p) });
  return { categories: r.preferences.categories, budgetMax: r.preferences.budgetMax };
}

// Favoris du compte, du plus récent au plus ancien. disponible : l'offre est encore proposée au public.
export type FavoriApi = { ajouteLe: string; disponible: boolean; offre: OffreApi };

export async function chargerFavoris(): Promise<FavoriApi[]> {
  const r = await requete<{ favoris: FavoriApi[] }>(`/citoyen/favoris?langue=${langue}`);
  return r.favoris;
}

export async function ajouterFavori(offreId: string): Promise<FavoriApi> {
  const r = await requete<{ favori: FavoriApi }>('/citoyen/favoris', { method: 'POST', body: JSON.stringify({ offreId }) });
  return r.favori;
}

export async function retirerFavori(offreId: string): Promise<void> {
  await requete(`/citoyen/favoris/${encodeURIComponent(offreId)}`, { method: 'DELETE' });
}

// Export RGPD de tout ce que contient le compte (favoris, préférences, recherches).
export function mesDonnees(): Promise<unknown> {
  return requete('/citoyen/mes-donnees');
}

// Droit à l'effacement : le mot de passe confirme la demande (403 s'il est faux).
export async function supprimerCompte(motDePasse: string): Promise<void> {
  await requete('/citoyen/compte', { method: 'DELETE', body: JSON.stringify({ motDePasse }) });
}

// Compte du jeton donné (vérifié à l'ouverture de l'appli).
export async function lireCompte(valeur: string): Promise<CompteCitoyen> {
  const r = await requete<{ utilisateur: CompteCitoyen }>('/auth/moi', { headers: { Authorization: `Bearer ${valeur}` } });
  return r.utilisateur;
}
