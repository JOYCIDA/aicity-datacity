import { env } from '../config/env.js';
import { creerStockageLocal } from './local.js';
import { creerStockageSupabase } from './supabase.js';
import type { Stockage } from './types.js';

export type { Acces, Stockage } from './types.js';

export const stockage: Stockage =
  env.STOCKAGE_FOURNISSEUR === 'supabase'
    ? creerStockageSupabase({
        url: env.SUPABASE_URL!,
        cleService: env.SUPABASE_SERVICE_KEY!,
        bucketPublic: env.SUPABASE_BUCKET_PHOTOS,
        bucketPrive: env.SUPABASE_BUCKET_JUSTIFICATIFS,
      })
    : creerStockageLocal(env.UPLOAD_DIR, env.PUBLIC_API_URL);
