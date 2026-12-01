import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';
import { TYPES_JUSTIFICATIF } from '../middlewares/upload.middleware.js';
import * as entrepriseService from '../services/entreprise.service.js';
import { stockage } from '../storage/index.js';

/** À monter après `televerserJustificatif`, qui garantit la présence et le type de req.file. */
export const justificatif: RequestHandler = async (req, res) => {
  const fichier = req.file!;
  const cle = `justificatifs/${randomUUID()}${TYPES_JUSTIFICATIF[fichier.mimetype]!.ext}`; // nom d'origine jamais réutilisé
  await stockage.enregistrer(cle, fichier.buffer, fichier.mimetype, 'prive');
  try {
    const entreprise = await entrepriseService.enregistrerJustificatif(req.utilisateur!.id, cle);
    res.status(201).json({ entreprise });
  } catch (err) {
    // Pas de fichier orphelin si l'enregistrement échoue.
    await stockage.supprimer(cle, 'prive');
    throw err;
  }
};
