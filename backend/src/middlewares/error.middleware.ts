import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError, notFound } from '../utils/errors.js';
import { env } from '../config/env.js';
import { traduireMessage, veutAnglais } from '../utils/langueErreur.js';

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(notFound(`Route ${req.method} ${req.path} introuvable`));
};

/** Traduit le message dans la langue de la requête (anglais sur demande, français par défaut). */
const dire = (req: Parameters<typeof veutAnglais>[0], message: string) => (veutAnglais(req) ? traduireMessage(message) : message);

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  if (err instanceof ZodError) {
    res.status(422).json({
      erreur: { code: 'VALIDATION', message: dire(req, 'Données invalides'), details: err.issues },
    });
    return;
  }
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      erreur: { code: err.code, message: dire(req, err.message), details: err.details },
    });
    return;
  }
  if (env.NODE_ENV !== 'test') console.error(err);
  res.status(500).json({
    erreur: { code: 'ERREUR_INTERNE', message: dire(req, 'Erreur interne du serveur') },
  });
};
