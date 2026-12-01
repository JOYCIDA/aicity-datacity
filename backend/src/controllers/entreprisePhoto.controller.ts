import type { RequestHandler } from 'express';
import * as photoService from '../services/photo.service.js';

/** À monter après `televerserPhoto`, qui garantit la présence et le type de req.file. */
export const ajouter: RequestHandler<{ id: string }> = async (req, res) => {
  const offre = await photoService.ajouter(req.utilisateur!.id, req.params.id, req.file!.buffer);
  res.status(201).json({ offre });
};

export const retirer: RequestHandler<{ id: string; photoId: string }> = async (req, res) => {
  res.json({ offre: await photoService.retirer(req.utilisateur!.id, req.params.id, req.params.photoId) });
};
