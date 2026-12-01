import sharp from 'sharp';
import { unsupportedMediaType } from './errors.js';

const FORMATS = new Set(['jpeg', 'png', 'webp']);
const COTE_MAX = 1600; // pixels, sur le plus grand côté
const PIXELS_MAX = 40_000_000; // refuse les images « bombes » (petit fichier, énorme une fois décodé)

/**
 * Prépare une photo avant publication : rotation selon l'orientation, redimensionnement, puis
 * ré-encodage en WebP **sans aucune métadonnée** (position GPS, appareil, date…). Le format est
 * lu dans le contenu et non dans le type annoncé par le client.
 */
export async function nettoyerPhoto(donnees: Buffer): Promise<Buffer> {
  try {
    const image = sharp(donnees, { limitInputPixels: PIXELS_MAX, failOn: 'error' });
    const { format } = await image.metadata();
    if (!format || !FORMATS.has(format)) throw new Error('format non accepté');
    // sharp retire les métadonnées de la sortie sauf demande contraire (withMetadata/withExif).
    return await image
      .rotate()
      .resize({ width: COTE_MAX, height: COTE_MAX, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
  } catch {
    throw unsupportedMediaType('Photo attendue au format JPEG, PNG ou WebP, lisible et de taille raisonnable');
  }
}
