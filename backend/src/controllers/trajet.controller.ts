import type { RequestHandler } from 'express';
import { trajetsSchema } from '../schemas/citoyen.schema.js';
import * as trajetService from '../services/trajet.service.js';

/** Monté après `citoyenOuSession` : compte CITOYEN, session de borne ou session anonyme. */
export const lister: RequestHandler = async (req, res) => {
  const { depart, arrivee } = trajetsSchema.parse(req.query);
  // La réponse dépend de la position de l'usager : jamais conservée par un cache intermédiaire.
  res.set('Cache-Control', 'no-store');
  res.json({ trajets: await trajetService.calculerTrajets(depart, arrivee) });
};
