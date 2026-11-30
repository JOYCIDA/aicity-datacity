import type { RequestHandler } from 'express';
import { carteSchema, decouvertesSchema, requeteLangueSchema } from '../schemas/citoyen.schema.js';
import * as decouverteService from '../services/decouverte.service.js';
import * as offreService from '../services/offre.service.js';

export const lister: RequestHandler = async (req, res) => {
  const q = carteSchema.parse(req.query);
  res.json(await offreService.listerPubliques({ ...q, langue: q.langue ?? req.sessionBorne?.langue }));
};

/** Compte une vue sans renvoyer la fiche (le frontend l'a déjà) : 204, ou 404 si l'offre n'est pas visible. */
export const compterVue: RequestHandler<{ id: string }> = async (req, res) => {
  await offreService.enregistrerVue(req.params.id);
  res.status(204).end();
};

export const detail: RequestHandler<{ id: string }> = async (req, res) => {
  const { langue } = requeteLangueSchema.parse(req.query);
  res.json({ offre: await offreService.detailPublique(req.params.id, langue ?? req.sessionBorne?.langue) });
};

export const decouvertes: RequestHandler = async (req, res) => {
  const q = decouvertesSchema.parse(req.query);
  res.json(await decouverteService.decouvertes({ ...q, langue: q.langue ?? req.sessionBorne?.langue }));
};

export const synthese: RequestHandler = async (req, res) => {
  res.json(await decouverteService.synthese(decouvertesSchema.parse(req.query)));
};
