import type { Fetch } from '../adapters/source.adapter.js';
import type { Acces, Stockage } from './types.js';

export interface ConfigSupabase {
  url: string;
  cleService: string;
  bucketPublic: string;
  bucketPrive: string;
}

/**
 * Supabase Storage par son API REST (sans SDK). Le bucket des photos doit être **public**, celui
 * des justificatifs **privé** ; la clé « service_role » reste côté serveur, jamais dans une appli.
 */
export function creerStockageSupabase(config: ConfigSupabase, fetchImpl: Fetch = fetch): Stockage {
  const base = `${config.url.replace(/\/$/, '')}/storage/v1/object`;
  const bucket = (acces: Acces) => (acces === 'public' ? config.bucketPublic : config.bucketPrive);
  const chemin = (cle: string) => cle.split('/').map(encodeURIComponent).join('/');
  const entetes = { Authorization: `Bearer ${config.cleService}`, apikey: config.cleService };

  return {
    async enregistrer(cle, donnees, type, acces) {
      const reponse = await fetchImpl(`${base}/${bucket(acces)}/${chemin(cle)}`, {
        method: 'POST',
        headers: { ...entetes, 'Content-Type': type, 'Cache-Control': 'max-age=31536000' },
        body: new Uint8Array(donnees),
      });
      if (!reponse.ok) throw new Error(`Supabase Storage : envoi refusé (${reponse.status})`);
    },
    async lire(cle, acces) {
      const reponse = await fetchImpl(`${base}/authenticated/${bucket(acces)}/${chemin(cle)}`, { headers: entetes });
      if (reponse.status === 404 || reponse.status === 400) return null;
      if (!reponse.ok) throw new Error(`Supabase Storage : lecture refusée (${reponse.status})`);
      return Buffer.from(await reponse.arrayBuffer());
    },
    async supprimer(cle, acces) {
      await fetchImpl(`${base}/${bucket(acces)}/${chemin(cle)}`, { method: 'DELETE', headers: entetes }).catch(() => {});
    },
    urlPublique: (cle) => `${base}/public/${config.bucketPublic}/${chemin(cle)}`,
  };
}
