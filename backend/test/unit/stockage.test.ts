import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { creerStockageLocal } from '../../src/storage/local.js';
import { creerStockageSupabase } from '../../src/storage/supabase.js';
import type { Fetch } from '../../src/adapters/source.adapter.js';

describe('stockage local', () => {
  const dossier = mkdtempSync(path.join(tmpdir(), 'aicity-stockage-'));
  afterAll(() => rmSync(dossier, { recursive: true, force: true }));
  const s = creerStockageLocal(dossier, 'http://api.test/');

  it('enregistre, lit, supprime (sans erreur si déjà supprimé)', async () => {
    await s.enregistrer('photos/o1/a.webp', Buffer.from('abc'), 'image/webp', 'public');
    expect((await s.lire('photos/o1/a.webp', 'public'))?.toString()).toBe('abc');
    await s.supprimer('photos/o1/a.webp', 'public');
    expect(await s.lire('photos/o1/a.webp', 'public')).toBeNull();
    await expect(s.supprimer('photos/o1/a.webp', 'public')).resolves.toBeUndefined();
  });

  it('bâtit l’adresse publique et refuse une clé qui sort du dossier', async () => {
    expect(s.urlPublique('photos/o1/a.webp')).toBe('http://api.test/uploads/photos/o1/a.webp');
    await expect(s.enregistrer('../evasion.txt', Buffer.from('x'), 'text/plain', 'prive')).rejects.toThrow();
    await expect(s.lire('../../etc/passwd', 'prive')).rejects.toThrow();
  });
});

describe('stockage Supabase', () => {
  const config = { url: 'https://projet.supabase.co/', cleService: 'cle-secrete', bucketPublic: 'photos', bucketPrive: 'justificatifs' };
  const appels: { url: string; init?: RequestInit }[] = [];
  const faux = (statut = 200, corps = 'contenu'): Fetch =>
    (async (url, init) => {
      appels.push({ url: String(url), init });
      return new Response(corps, { status: statut });
    }) as Fetch;

  it('envoie une photo dans le bucket public avec la clé de service', async () => {
    appels.length = 0;
    const s = creerStockageSupabase(config, faux());
    await s.enregistrer('photos/o 1/a.webp', Buffer.from('x'), 'image/webp', 'public');
    expect(appels[0]!.url).toBe('https://projet.supabase.co/storage/v1/object/photos/photos/o%201/a.webp');
    expect(appels[0]!.init?.method).toBe('POST');
    expect((appels[0]!.init?.headers as Record<string, string>).Authorization).toBe('Bearer cle-secrete');
    expect(s.urlPublique('photos/o1/a.webp')).toBe('https://projet.supabase.co/storage/v1/object/public/photos/photos/o1/a.webp');
  });

  it('lit un justificatif privé avec authentification ; 404 donne null', async () => {
    appels.length = 0;
    const lu = await creerStockageSupabase(config, faux()).lire('justificatifs/a.pdf', 'prive');
    expect(lu?.toString()).toBe('contenu');
    expect(appels[0]!.url).toBe('https://projet.supabase.co/storage/v1/object/authenticated/justificatifs/justificatifs/a.pdf');
    expect(await creerStockageSupabase(config, faux(404, '{}')).lire('justificatifs/a.pdf', 'prive')).toBeNull();
  });

  it('un envoi refusé lève une erreur ; une suppression échouée est silencieuse', async () => {
    const s = creerStockageSupabase(config, faux(500));
    await expect(s.enregistrer('photos/a.webp', Buffer.from('x'), 'image/webp', 'public')).rejects.toThrow('500');
    await expect(s.supprimer('photos/a.webp', 'public')).resolves.toBeUndefined();
  });
});
