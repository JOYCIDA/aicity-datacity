import { Router } from 'express';
import * as auth from '../controllers/auth.controller.js';
import { verifierJwt } from '../middlewares/auth.middleware.js';
import { limiter } from '../middlewares/rateLimit.middleware.js';

export const authRouter = Router();

// Freine les attaques par essais répétés sur l'inscription et la connexion.
const limiteur = limiter(30, 15);

authRouter.post('/inscription', limiteur, auth.inscription);
authRouter.post('/connexion', limiteur, auth.connexion);
authRouter.get('/moi', verifierJwt, auth.moi);
