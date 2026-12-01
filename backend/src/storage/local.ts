import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { Stockage } from './types.js';

/** Dossier du serveur : pour le développement, ou un hébergeur avec disque persistant. */
export function creerStockageLocal(dossier: string, urlApi: string): Stockage {
  const racine = path.resolve(dossier);
  // Une clé ne sort jamais du dossier de stockage.
  const chemin = (cle: string) => {
    const complet = path.resolve(racine, cle);
    if (!complet.startsWith(racine + path.sep)) throw new Error('Clé de stockage invalide');
    return complet;
  };
  return {
    async enregistrer(cle, donnees) {
      const cible = chemin(cle);
      await mkdir(path.dirname(cible), { recursive: true });
      await writeFile(cible, donnees);
    },
    async lire(cle) {
      return readFile(chemin(cle)).catch((err: NodeJS.ErrnoException) => {
        if (err.code === 'ENOENT') return null;
        throw err;
      });
    },
    async supprimer(cle) {
      await unlink(chemin(cle)).catch(() => {});
    },
    // Servi par `app.ts` (dossier photos seulement, jamais les justificatifs).
    urlPublique: (cle) => `${urlApi.replace(/\/$/, '')}/uploads/${cle}`,
  };
}
