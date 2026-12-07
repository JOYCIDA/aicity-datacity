import 'dotenv/config';
import cron from 'node-cron';
import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL est obligatoire'),
  CORS_ORIGINS: z
    .string()
    .default('http://localhost:5173')
    .transform((v) => v.split(',').map((s) => s.trim()).filter(Boolean)),
  UPLOAD_DIR: z.string().default('uploads'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET doit faire au moins 32 caractères'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  BCRYPT_COST: z.coerce.number().int().min(4).max(15).default(12),

  // --- Import des données publiques (lot L3) ---
  IMPORT_PLANIFIE: z
    .enum(['true', 'false'])
    .default('true')
    .transform((v) => v === 'true'),
  CRON_IMPORT: z
    .string()
    .default('0 3 * * *')
    .refine((v) => cron.validate(v), 'CRON_IMPORT n’est pas une expression cron valide'),
  OPENAGENDA_API_KEY: z.string().optional(),
  OPENAGENDA_AGENDAS: z
    .string()
    .default('')
    .transform((v) => v.split(',').map((s) => s.trim()).filter(Boolean)),
  // --- Limites par adresse IP (routes publiques sans compte) ---
  // Nombre d'ouvertures de session anonyme par IP et par fenêtre de 15 minutes. Large par défaut :
  // un Wi-Fi d'école ou un opérateur 4G fait partager une même IP à beaucoup d'usagers.
  SESSIONS_ANONYMES_MAX: z.coerce.number().int().min(1).default(300),
  // Signalements d'offres par IP et par heure.
  SIGNALEMENTS_MAX: z.coerce.number().int().min(1).default(20),
  // Vues d'offres comptées par IP et par fenêtre de 15 minutes (une par fiche ouverte ; large pour une IP partagée).
  VUES_MAX: z.coerce.number().int().min(1).default(1000),
  // Nombre de proxys de confiance devant l'API (0 : aucun). Derrière Nginx, mettre 1 : sans cela,
  // tous les visiteurs auraient l'adresse de Nginx et partageraient la même limite.
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),

  // --- Itinéraires (GET /citoyen/trajets) ---
  // Clés à ne mettre que dans ce fichier .env : jamais dans le code ni sur GitHub.
  // PRIM (Île-de-France Mobilités, calculateur Navitia) : transports en commun. Absente : mode TRANSPORTS omis.
  PRIM_API_KEY: z.string().optional(),
  PRIM_API_URL: z.string().default('https://prim.iledefrance-mobilites.fr/marketplace/v2/navitia'),
  // OpenRouteService (clé gratuite) : voiture, vélo et marche. Absente : ces trois modes sont omis.
  ORS_API_KEY: z.string().optional(),
  ORS_API_URL: z.string().default('https://api.heigit.org/openrouteservice'),
  // Durée de la mémoire temporaire d'un trajet (minutes) : protège les quotas des deux fournisseurs.
  TRAJETS_CACHE_MINUTES: z.coerce.number().min(0).max(120).default(10),
  // Calculs de trajets par IP et par fenêtre de 15 minutes (une demande = jusqu'à 4 appels externes).
  TRAJETS_MAX: z.coerce.number().int().min(1).default(120),
  // --- Traduction anglaise des offres importées ---
  // 'aucun' : les offres sans version anglaise restent en français (repli automatique).
  TRADUCTION_FOURNISSEUR: z.enum(['aucun', 'deepl']).default('aucun'),
  DEEPL_API_KEY: z.string().optional(),
  // URL de l'API DeepL ; par défaut déduite de la clé (« :fx » = offre gratuite).
  DEEPL_API_URL: z.string().optional(),
  // Plafond de caractères envoyés au traducteur par exécution (quota mensuel du fournisseur).
  TRADUCTION_MAX_CARACTERES: z.coerce.number().int().min(0).default(100_000),
  // --- Contrôle du SIRET des entreprises (annuaire public, sans clé) ---
  // 'aucun' : le numéro est seulement contrôlé (14 chiffres, clé de Luhn), jamais vérifié en ligne.
  SIRET_FOURNISSEUR: z.enum(['aucun', 'annuaire']).default('annuaire'),
  SIRET_API_URL: z.string().default('https://recherche-entreprises.api.gouv.fr'),
  // --- Stockage des fichiers envoyés (justificatifs, photos) ---
  // 'local' : dossier UPLOAD_DIR du serveur (développement). 'supabase' : Supabase Storage (en ligne,
  // car les hébergeurs effacent le disque à chaque mise à jour).
  STOCKAGE_FOURNISSEUR: z.enum(['local', 'supabase']).default('local'),
  SUPABASE_URL: z.string().optional(),
  SUPABASE_SERVICE_KEY: z.string().optional(),
  SUPABASE_BUCKET_PHOTOS: z.string().default('photos'), // bucket public
  SUPABASE_BUCKET_JUSTIFICATIFS: z.string().default('justificatifs'), // bucket privé
  // Adresse publique de l'API : sert à bâtir l'adresse des photos en stockage local.
  PUBLIC_API_URL: z.string().default('http://localhost:4000'),
  // Photos d'une offre : nombre maximal et poids maximal d'un envoi (en Mo).
  PHOTOS_MAX_PAR_OFFRE: z.coerce.number().int().min(1).max(20).default(5),
  PHOTO_TAILLE_MAX_MO: z.coerce.number().min(0.1).max(20).default(5),
  // Par défaut : « Événements de GPSO publiés sur Open Agenda » (Grand Paris Seine Ouest).
  DATAGOUV_DATASET: z.string().default('5de6fab49ce2e726bfb62c09'),
  DATAGOUV_RESSOURCE: z.string().default('f3e3c20e-4f57-4647-8185-83ade400b490'),
})
  .refine((v) => v.TRADUCTION_FOURNISSEUR !== 'deepl' || !!v.DEEPL_API_KEY, {
    message: 'DEEPL_API_KEY est obligatoire avec TRADUCTION_FOURNISSEUR=deepl',
    path: ['DEEPL_API_KEY'],
  })
  .refine((v) => v.STOCKAGE_FOURNISSEUR !== 'supabase' || (!!v.SUPABASE_URL && !!v.SUPABASE_SERVICE_KEY), {
    message: 'SUPABASE_URL et SUPABASE_SERVICE_KEY sont obligatoires avec STOCKAGE_FOURNISSEUR=supabase',
    path: ['SUPABASE_URL'],
  });

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('Configuration invalide :');
  for (const issue of parsed.error.issues) {
    console.error(`  - ${issue.path.join('.')} : ${issue.message}`);
  }
  process.exit(1);
}

export const env = parsed.data;
