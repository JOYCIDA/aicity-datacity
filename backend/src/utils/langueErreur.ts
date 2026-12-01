// Messages d'erreur en anglais : l'en-tête Accept-Language (« en… ») ou ?langue=EN choisit la langue.
// Les codes d'erreur restent identiques ; seul `message` est traduit (les inconnus restent en français).
import type { Request } from 'express';

const EXACT: Record<string, string> = {
  'Données invalides': 'Invalid data',
  'Erreur interne du serveur': 'Internal server error',
  'Trop de requêtes, réessayez plus tard': 'Too many requests, please try again later',
  'Offre introuvable': 'Offer not found',
  'Entreprise introuvable': 'Company not found',
  'Compte introuvable': 'Account not found',
  'Borne introuvable': 'Kiosk not found',
  'Signalement introuvable': 'Report not found',
  'Aucune entreprise rattachée à ce compte': 'No company is linked to this account',
  'Aucun justificatif fourni': 'No supporting document provided',
  'Identifiants invalides': 'Invalid credentials',
  'Mot de passe incorrect': 'Incorrect password',
  'Jeton invalide ou expiré': 'Invalid or expired token',
  'Session expirée': 'Session expired',
  'Compte supprimé': 'Account deleted',
  'Session de borne requise': 'Kiosk session required',
  'Clé de borne invalide': 'Invalid kiosk key',
  'Clé de borne manquante (en-tête X-Borne-Key)': 'Missing kiosk key (X-Borne-Key header)',
  'Borne désactivée': 'Kiosk disabled',
  'Cette adresse e-mail est déjà utilisée': 'This email address is already in use',
  'Ce numéro SIRET est déjà rattaché à un compte': 'This SIRET number is already linked to an account',
  'Catégorie inconnue': 'Unknown category',
  'SIRET inconnu ou établissement fermé': 'Unknown SIRET or closed establishment',
  'Cette offre appartient à une autre entreprise': 'This offer belongs to another company',
  'Cette session appartient à un autre jeton': 'This session belongs to another token',
  'Indiquez un prix ou cochez « gratuit »': 'Enter a price or tick “free”',
  'La fin doit être postérieure au début': 'The end must be after the start',
  'Une offre expirée ne peut plus être modifiée': 'An expired offer can no longer be edited',
  'Impossible de valider un compte sans justificatif': 'Cannot approve an account without a supporting document',
  'L’offre a changé de statut pendant la modification, réessayez': 'The offer changed status while editing, please try again',
  'La photo a été refusée : remplacez-la ou retirez-la avant de renvoyer l’offre':
    'The photo was rejected: replace or remove it before resubmitting the offer',
  'Photo introuvable': 'Photo not found',
  'Le fichier du justificatif est introuvable': 'Supporting document file not found',
  'Photo attendue au format JPEG, PNG ou WebP': 'Photo must be a JPEG, PNG or WebP image',
  'Photo attendue au format JPEG, PNG ou WebP, lisible et de taille raisonnable': 'Photo must be a readable JPEG, PNG or WebP image of reasonable size',
  'Cette offre n’a pas de photo à refuser': 'This offer has no photo to reject',
  'Fichier « justificatif » manquant (multipart/form-data)': 'Missing “justificatif” file (multipart/form-data)',
};

const MOTIFS: [RegExp, (m: RegExpMatchArray) => string][] = [
  [/^Route (\S+) (.+) introuvable$/, (m) => `Route ${m[1]} ${m[2]} not found`],
  [/^Offre déjà traitée \(statut (.+)\)$/, (m) => `Offer already processed (status ${m[1]})`],
  [/^Action réservée aux comptes validés \(statut actuel : (.+)\)$/, (m) => `Action reserved for approved accounts (current status: ${m[1]})`],
  [/^Décision (\S+) impossible : le compte est (.+)$/, (m) => `Decision ${m[1]} not possible: the account is ${m[2]}`],
  [/^Un import (.+) est déjà en cours$/, (m) => `An import of ${m[1]} is already running`],
  [/^Envoi invalide : (.+)$/, (m) => `Invalid upload: ${m[1]}`],
];

export function traduireMessage(message: string): string {
  const exact = EXACT[message];
  if (exact) return exact;
  for (const [motif, remplacer] of MOTIFS) {
    const m = message.match(motif);
    if (m) return remplacer(m);
  }
  return message;
}

export function veutAnglais(req: Pick<Request, 'headers' | 'query'>): boolean {
  const demande = typeof req.query?.langue === 'string' ? req.query.langue.toUpperCase() : null;
  if (demande) return demande === 'EN';
  const entete = req.headers['accept-language'];
  return typeof entete === 'string' && /^\s*en\b/i.test(entete);
}
