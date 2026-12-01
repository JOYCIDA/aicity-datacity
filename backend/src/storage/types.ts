/**
 * Stockage des fichiers envoyés (justificatifs, photos). Le code métier ne connaît que cette
 * interface : le dossier local sert en développement, Supabase Storage en ligne (les hébergeurs
 * effacent le disque du serveur à chaque mise à jour).
 *
 * Clés : `justificatifs/<uuid>.<ext>` (privé, lisible seulement par l'API) et
 * `photos/<offreId>/<uuid>.webp` (public).
 */
export type Acces = 'public' | 'prive';

export interface Stockage {
  enregistrer(cle: string, donnees: Buffer, type: string, acces: Acces): Promise<void>;
  /** null si le fichier n'existe pas. */
  lire(cle: string, acces: Acces): Promise<Buffer | null>;
  /** Sans erreur si le fichier n'existe déjà plus. */
  supprimer(cle: string, acces: Acces): Promise<void>;
  /** Adresse publique d'un fichier public. */
  urlPublique(cle: string): string;
}
