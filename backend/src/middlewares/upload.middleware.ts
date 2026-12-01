import type { RequestHandler } from 'express';
import multer from 'multer';
import { env } from '../config/env.js';
import { badRequest, tooLarge, unsupportedMediaType } from '../utils/errors.js';

export const TAILLE_MAX_JUSTIFICATIF = 5 * 1024 * 1024;

// Type MIME accepté → extension enregistrée et signature attendue en tête de fichier.
export const TYPES_JUSTIFICATIF: Record<string, { ext: string; signature: (b: Buffer) => boolean }> = {
  'application/pdf': { ext: '.pdf', signature: (b) => b.subarray(0, 5).toString('latin1') === '%PDF-' },
  'image/jpeg': { ext: '.jpg', signature: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  'image/png': {
    ext: '.png',
    signature: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  },
  'image/webp': {
    ext: '.webp',
    signature: (b) => b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP',
  },
};

const TYPES_PHOTO = new Set(['image/jpeg', 'image/png', 'image/webp']);

/** Réception en mémoire (5 Mo au plus) : le fichier part ensuite vers le service de stockage. */
function recepteur(champ: string, tailleMax: number, accepte: (type: string) => boolean, messageType: string, messageTaille: string): RequestHandler {
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: tailleMax, files: 1 },
    fileFilter: (_req, file, cb) => {
      if (accepte(file.mimetype)) cb(null, true);
      else cb(unsupportedMediaType(messageType));
    },
  }).single(champ);

  return (req, res, next) => {
    upload(req, res, (err: unknown) => {
      if (err instanceof multer.MulterError) {
        next(err.code === 'LIMIT_FILE_SIZE' ? tooLarge(messageTaille) : badRequest(`Envoi invalide : ${err.message}`));
        return;
      }
      if (err) {
        next(err);
        return;
      }
      if (!req.file) {
        next(badRequest(`Fichier « ${champ} » manquant (multipart/form-data)`));
        return;
      }
      next();
    });
  };
}

const recevoirJustificatif = recepteur(
  'justificatif',
  TAILLE_MAX_JUSTIFICATIF,
  (type) => type in TYPES_JUSTIFICATIF,
  'Justificatif attendu au format PDF, JPEG, PNG ou WebP',
  'Le justificatif dépasse 5 Mo',
);

/** Le type MIME vient du client : on contrôle aussi les premiers octets du fichier. */
const verifierSignature: RequestHandler = (req, _res, next) => {
  const fichier = req.file!;
  if (!TYPES_JUSTIFICATIF[fichier.mimetype]!.signature(fichier.buffer.subarray(0, 12))) {
    next(unsupportedMediaType('Le contenu du fichier ne correspond pas à son type'));
    return;
  }
  next();
};

export const televerserJustificatif = [recevoirJustificatif, verifierSignature];

/** Une photo par envoi ; le contenu est contrôlé et nettoyé par `nettoyerPhoto`. */
export const televerserPhoto: RequestHandler = (req, res, next) =>
  recepteur(
    'photo',
    Math.round(env.PHOTO_TAILLE_MAX_MO * 1024 * 1024),
    (type) => TYPES_PHOTO.has(type),
    'Photo attendue au format JPEG, PNG ou WebP',
    `La photo dépasse ${env.PHOTO_TAILLE_MAX_MO} Mo`,
  )(req, res, next);
