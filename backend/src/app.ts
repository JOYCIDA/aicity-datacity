import path from 'node:path';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { apiRouter } from './routes/index.js';
import { errorHandler, notFoundHandler } from './middlewares/error.middleware.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  // Derrière Nginx : lit l'adresse du visiteur dans X-Forwarded-For (limites par IP).
  if (env.TRUST_PROXY > 0) app.set('trust proxy', env.TRUST_PROXY);
  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGINS }));
  app.use(express.json({ limit: '1mb' }));

  // Photos en stockage local (développement) : dossier « photos » seulement, jamais les justificatifs.
  // Les photos sont lues par les autres sites (appli, Pro) : on lève la restriction d'origine de Helmet.
  if (env.STOCKAGE_FOURNISSEUR === 'local') {
    app.use(
      '/uploads/photos',
      express.static(path.resolve(env.UPLOAD_DIR, 'photos'), {
        immutable: true,
        maxAge: '365d',
        index: false,
        dotfiles: 'deny',
        setHeaders: (res) => res.set('Cross-Origin-Resource-Policy', 'cross-origin'),
      }),
    );
  }

  app.use('/api', apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
