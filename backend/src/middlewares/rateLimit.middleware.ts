import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';
import { traduireMessage, veutAnglais } from '../utils/langueErreur.js';

/** Limite par adresse IP (la valeur n'est pas conservée au-delà de la fenêtre). Inactif en test. */
export const limiter = (limit: number, fenetreMinutes: number) =>
  rateLimit({
    windowMs: fenetreMinutes * 60 * 1000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: () => env.NODE_ENV === 'test',
    handler: (req, res) => {
      res.status(429).json({
        erreur: {
          code: 'TROP_DE_REQUETES',
          message: veutAnglais(req) ? traduireMessage('Trop de requêtes, réessayez plus tard') : 'Trop de requêtes, réessayez plus tard',
        },
      });
    },
  });
