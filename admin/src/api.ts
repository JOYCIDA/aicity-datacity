// Accès à l'API AiCity (backend/). Toutes les erreurs arrivent sous la forme
// { erreur: { code, message, details } } : on les transforme en ErreurApi.

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api';
// Jeton distinct de celui d'AiCity Pro : les deux espaces ne partagent pas leur session.
const CLE_JETON = 'aicity-admin-jeton';

export type Role = 'CITOYEN' | 'ENTREPRISE' | 'ADMIN';
export type StatutCompte = 'EN_ATTENTE' | 'ACTIF' | 'REFUSE' | 'SUSPENDU';

export type Utilisateur = {
  id: string;
  email: string;
  role: Role;
  langue: 'FR' | 'EN';
  creeLe?: string;
  entreprise?: { id: string; nom: string; statut: StatutCompte; motifRefus: string | null } | null;
};

export type Entreprise = {
  id: string;
  nom: string;
  typeActivite: string;
  adresse: string;
  email: string;
  statut: StatutCompte;
  motifRefus: string | null;
  creeLe: string;
  justificatifFourni: boolean;
  // SIRET facultatif. La vérification dans l'annuaire public est indicative : l'administration
  // compare le nom officiel avant de valider le compte.
  siret: string | null;
  siretVerifie: boolean;
  siretNomOfficiel: string | null;
};

// Décisions de l'administration sur un compte (backend/src/schemas/admin.schema.ts).
// Valider ou refuser une demande, suspendre un compte actif, réactiver un compte suspendu.
export type DecisionEntreprise = 'VALIDE' | 'REFUSE' | 'SUSPENDU' | 'REACTIVE';

export type StatutOffre = 'EN_ATTENTE' | 'VALIDE' | 'REFUSE' | 'EN_PAUSE' | 'EXPIREE';

export type Offre = {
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
  photoCredit: string | null;
  photoAlt: string | null;
  // La modération a refusé la photo : il faut la remplacer ou la retirer avant de renvoyer l'offre.
  photoRefusee: boolean;
  // Mise en avant (« Sponsorisé ») décidée par l'administration, éventuellement jusqu'à une date.
  misEnAvant?: boolean;
  misEnAvantJusqu?: string | null;
  // Photos envoyées par l'entreprise (5 au plus) ; la couverture est photoUrl.
  photos?: { id: string; url: string }[];
  entreprise?: { id: string; nom: string } | null; // vue administration
  titreEn: string | null;
  descriptionEn: string | null;
  lieuEn: string | null;
  statut: StatutOffre;
  motifRefus: string | null;
  creeLe: string;
  majLe: string;
  categorie: { code: string; libelleFr: string; libelleEn: string };
};

export type Page<T> = { elements: T[]; total: number; page: number; taille: number };

// Bornes de la ville (backend/src/services/borne.service.ts).
export type StatutBorne = 'ACTIVE' | 'HORS_LIGNE' | 'DESACTIVEE';

export type DonneesBorne = { nom: string; emplacement: string; latitude: number; longitude: number };

export type Borne = DonneesBorne & {
  id: string;
  statut: StatutBorne;
  dernierPing: string | null;
  sessionsEnCours: number;
  silenceSecondes: number | null; // depuis le dernier signal (supervision)
};

export type SupervisionBornes = {
  seuilSilenceSecondes: number;
  resume: Record<StatutBorne, number> & { sessionsEnCours: number };
  bornes: Borne[]; // hors ligne d'abord
};

// Imports des données publiques (backend/src/services/import.service.ts).
export type CodeSource = 'parisopendata' | 'openagenda' | 'datagouv';
export type SourceImport = 'PARIS_OPEN_DATA' | 'OPENAGENDA' | 'DATA_GOUV';
export type StatutImport = 'EN_COURS' | 'TERMINE' | 'ECHEC';

export type RapportImport = {
  id: string;
  source: SourceImport;
  debutLe: string;
  finLe: string | null;
  statut: StatutImport;
  message: string | null; // résumé (reçus, ignorés, rejets) ou cause de l'échec
  nbCrees: number;
  nbMisAJour: number;
  nbRejetes: number;
};

// État d'une source : alerte si non configurée, dernier import en échec ou aucun succès depuis 26 h.
export type EtatSourceImport = {
  code: CodeSource;
  source: SourceImport;
  configuree: boolean;
  alerte: string | null;
  dernier: RapportImport | null;
  dernierSucces: RapportImport | null;
};

// Une décision du journal de modération (backend/src/services/moderation.service.ts).
// Offre ou entreprise supprimée depuis : null, la décision reste au journal.
export type EntreeJournal = {
  id: string;
  decision: DecisionEntreprise;
  motif: string | null;
  creeLe: string;
  admin: { id: string; email: string };
  offre: { id: string; titre: string } | null;
  entreprise: { id: string; nom: string } | null;
};

// Signalement anonyme d'un habitant sur une offre (backend/src/services/signalement.service.ts).
export type MotifSignalement =
  | 'HORAIRES_ERRONES'
  | 'PRIX_ERRONE'
  | 'LIEU_INCORRECT'
  | 'ANNULEE'
  | 'OFFRE_EXPIREE'
  | 'INFORMATION_ERRONEE'
  | 'CONTENU_INAPPROPRIE'
  | 'AUTRE';

export type Signalement = {
  id: string;
  motif: MotifSignalement;
  commentaire: string | null;
  traite: boolean;
  creeLe: string;
  offre: { id: string; titre: string; statut: StatutOffre };
};

type ReponseAuth = { token: string; utilisateur: Utilisateur };

export class ErreurApi extends Error {
  constructor(
    message: string,
    readonly statut: number,
    readonly code?: string,
    // Erreurs de validation : champ concerné → message (ex. { email: 'Adresse e-mail invalide' })
    readonly champs: Record<string, string> = {},
  ) {
    super(message);
  }
}

// Le jeton est gardé dans le navigateur pour rester connecté entre deux visites (7 jours côté serveur).
export const jeton = {
  lire: () => {
    try {
      return localStorage.getItem(CLE_JETON);
    } catch {
      return null;
    }
  },
  ecrire: (valeur: string) => {
    try {
      localStorage.setItem(CLE_JETON, valeur);
    } catch {
      // Stockage indisponible (navigation privée) : la session ne durera que le temps de la page.
    }
  },
  effacer: () => {
    try {
      localStorage.removeItem(CLE_JETON);
    } catch {
      // rien à faire
    }
  },
};

// Session expirée : prévenu par l'AuthProvider, qui renvoie vers la connexion.
let surSessionExpiree: (() => void) | null = null;
export function quandSessionExpire(rappel: () => void) {
  surSessionExpiree = rappel;
}

async function requete<T>(chemin: string, options: RequestInit = {}): Promise<T> {
  const entetes = new Headers(options.headers);
  if (options.body && !(options.body instanceof FormData)) entetes.set('Content-Type', 'application/json');
  const valeur = jeton.lire();
  if (valeur) entetes.set('Authorization', `Bearer ${valeur}`);

  let reponse: Response;
  try {
    reponse = await fetch(`${API_URL}${chemin}`, { ...options, headers: entetes });
  } catch {
    throw new ErreurApi('Impossible de joindre le serveur. Vérifiez votre connexion et réessayez.', 0, 'RESEAU');
  }

  if (reponse.status === 204) return undefined as T;
  const corps = await reponse.json().catch(() => null);
  if (reponse.ok) return corps as T;

  const erreur = corps?.erreur ?? {};
  if (reponse.status === 401 && valeur && surSessionExpiree) surSessionExpiree();
  const champs: Record<string, string> = {};
  if (Array.isArray(erreur.details)) {
    for (const d of erreur.details) {
      const cle = Array.isArray(d.path) ? d.path.join('.') : undefined;
      if (cle && !champs[cle]) champs[cle] = d.message;
    }
  }
  throw new ErreurApi(erreur.message ?? 'Une erreur est survenue. Réessayez dans quelques instants.', reponse.status, erreur.code, champs);
}

// Connexion : même route que les entreprises ; seul un compte ADMIN ouvre une session ici.
export const api = {
  connexion: (email: string, motDePasse: string) =>
    requete<ReponseAuth>('/auth/connexion', { method: 'POST', body: JSON.stringify({ email, motDePasse }) }),

  moi: () => requete<{ utilisateur: Utilisateur }>('/auth/moi').then((r) => r.utilisateur),
};

// Routes /admin du backend, réservées au rôle ADMIN.
export const admin = {
  // Les plus anciennes demandes d'abord.
  entreprises: (q: { statut: StatutCompte; page: number; taille: number }) =>
    requete<Page<Entreprise>>(`/admin/entreprises?${new URLSearchParams({ statut: q.statut, page: String(q.page), taille: String(q.taille) })}`),

  entreprise: (id: string) => requete<{ entreprise: Entreprise }>(`/admin/entreprises/${id}`).then((r) => r.entreprise),

  // Motif obligatoire pour un refus ou une suspension (5 à 1000 caractères).
  deciderEntreprise: (id: string, decision: DecisionEntreprise, motif?: string) =>
    requete<{ entreprise: Entreprise }>(`/admin/entreprises/${id}/decision`, {
      method: 'PATCH',
      body: JSON.stringify(motif ? { decision, motif } : { decision }),
    }).then((r) => r.entreprise),

  // File de modération : offres des entreprises, les plus anciennes modifications d'abord.
  offres: (q: { statut: StatutOffre; page: number; taille: number }) =>
    requete<Page<Offre>>(`/admin/offres?${new URLSearchParams({ statut: q.statut, page: String(q.page), taille: String(q.taille) })}`),

  // Refus : motif obligatoire ; photo = true si c'est la photo qui est en cause (à remplacer).
  deciderOffre: (id: string, decision: 'VALIDE' | 'REFUSE', motif?: string, photo?: boolean) =>
    requete<{ offre: Offre }>(`/admin/offres/${id}/decision`, {
      method: 'PATCH',
      body: JSON.stringify({ decision, ...(motif ? { motif } : {}), ...(photo ? { photo: true } : {}) }),
    }).then((r) => r.offre),

  // Mise en avant (« Sponsorisé »), éventuellement jusqu'à une date ; false la retire.
  mettreEnAvant: (id: string, misEnAvant: boolean, jusqu?: string | null) =>
    requete<{ offre: Offre }>(`/admin/offres/${id}/mise-en-avant`, {
      method: 'PATCH',
      body: JSON.stringify({ misEnAvant, ...(misEnAvant && jusqu ? { jusqu } : {}) }),
    }).then((r) => r.offre),

  // Bornes : état, dernier signal et sessions en cours.
  supervisionBornes: () => requete<SupervisionBornes>('/admin/bornes/supervision'),

  // La clé n'est renvoyée qu'à la création (ou au renouvellement) : elle ne pourra plus être relue.
  creerBorne: (d: DonneesBorne) =>
    requete<{ borne: Borne; cle: string }>('/admin/bornes', { method: 'POST', body: JSON.stringify(d) }),

  // Désactiver ferme aussi les sessions en cours de la borne.
  modifierBorne: (id: string, d: Partial<DonneesBorne> & { statut?: StatutBorne }) =>
    requete<{ borne: Borne }>(`/admin/bornes/${id}`, { method: 'PATCH', body: JSON.stringify(d) }).then((r) => r.borne),

  // Nouvelle clé : l'ancienne cesse aussitôt de fonctionner.
  renouvelerCleBorne: (id: string) => requete<{ borne: Borne; cle: string }>(`/admin/bornes/${id}/cle`, { method: 'POST' }),

  // Journal de modération, les plus récentes décisions d'abord ; du / au en ISO.
  journal: (q: { decision: DecisionEntreprise | null; du: string | null; au: string | null; page: number; taille: number }) => {
    const p = new URLSearchParams({ page: String(q.page), taille: String(q.taille) });
    if (q.decision) p.set('decision', q.decision);
    if (q.du) p.set('du', q.du);
    if (q.au) p.set('au', q.au);
    return requete<Page<EntreeJournal>>(`/admin/journal?${p}`);
  },

  // Signalements des habitants, les plus récents d'abord.
  signalements: (q: { traite: boolean; page: number; taille: number }) =>
    requete<Page<Signalement>>(`/admin/signalements?${new URLSearchParams({ traite: String(q.traite), page: String(q.page), taille: String(q.taille) })}`),

  // Marque un signalement comme traité (ou le remet à traiter).
  traiterSignalement: (id: string, traite: boolean) =>
    requete<{ signalement: Signalement }>(`/admin/signalements/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ traite }),
    }).then((r) => r.signalement),

  // Imports : dernier rapport de chaque source, dans l'ordre de l'import nocturne.
  derniersImports: () => requete<{ sources: EtatSourceImport[] }>('/admin/imports/derniers').then((r) => r.sources),

  // Historique des imports, les plus récents d'abord.
  imports: (q: { source: SourceImport | null; page: number; taille: number }) => {
    const p = new URLSearchParams({ page: String(q.page), taille: String(q.taille) });
    if (q.source) p.set('source', q.source);
    return requete<Page<RapportImport>>(`/admin/imports?${p}`);
  },

  // Répond tout de suite (202) : l'import continue sur le serveur. 409 si la source n'est pas
  // configurée ou si un import de cette source est déjà en cours.
  lancerImport: (code: CodeSource) =>
    requete<{ rapport: RapportImport }>(`/admin/imports/${code}/lancer`, { method: 'POST' }).then((r) => r.rapport),

  // Le justificatif est protégé par le jeton : on le télécharge, puis on l'ouvre depuis la mémoire du navigateur.
  justificatif: async (id: string): Promise<Blob> => {
    const entetes = new Headers();
    const valeur = jeton.lire();
    if (valeur) entetes.set('Authorization', `Bearer ${valeur}`);
    let reponse: Response;
    try {
      reponse = await fetch(`${API_URL}/admin/entreprises/${id}/justificatif`, { headers: entetes, cache: 'no-store' });
    } catch {
      throw new ErreurApi('Impossible de joindre le serveur. Vérifiez votre connexion et réessayez.', 0, 'RESEAU');
    }
    if (!reponse.ok) {
      const corps = await reponse.json().catch(() => null);
      throw new ErreurApi(corps?.erreur?.message ?? 'Le justificatif n’a pas pu être ouvert.', reponse.status, corps?.erreur?.code);
    }
    return reponse.blob();
  },
};
