import { z } from 'zod';
import { siretValide } from '../utils/siret.js';

const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email('Adresse e-mail invalide'));
const motDePasse = z
  .string()
  .min(8, 'Le mot de passe doit contenir au moins 8 caractères')
  .max(72, 'Le mot de passe est trop long (72 caractères maximum)');
const langue = z.enum(['FR', 'EN']).default('FR');
/** SIRET saisi avec ou sans espaces : 14 chiffres, clé de Luhn valide. */
export const siret = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s.]/g, ''))
  .pipe(z.string().regex(/^\d{14}$/, 'Le SIRET contient 14 chiffres').refine(siretValide, 'Numéro SIRET invalide'));

export const inscriptionSchema = z.discriminatedUnion('role', [
  z.object({
    role: z.literal('CITOYEN'),
    email,
    motDePasse,
    langue,
  }),
  z.object({
    role: z.literal('ENTREPRISE'),
    email,
    motDePasse,
    langue,
    entreprise: z.object({
      nom: z.string().trim().min(2).max(120),
      typeActivite: z.string().trim().min(2).max(120),
      adresse: z.string().trim().min(5).max(250),
      siret, // obligatoire : première vérification avant l'envoi du justificatif
    }),
  }),
]);

export const connexionSchema = z.object({
  email,
  motDePasse: z.string().min(1, 'Mot de passe requis').max(200),
});

export type InscriptionDto = z.infer<typeof inscriptionSchema>;
export type ConnexionDto = z.infer<typeof connexionSchema>;
