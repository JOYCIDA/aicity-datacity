// Photos d'offre : envoi, nettoyage des métadonnées, quota, suppression, modération (base réelle).
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { baseDisponible, preparerBase, prismaTest as prisma } from '../helpers/base-reelle.js';
import { jpegAvecGps, metadonnees } from '../helpers/images.js';
import { siretDeTest } from '../helpers/siret.js';

const dossierUploads = mkdtempSync(path.join(tmpdir(), 'aicity-photos-'));
process.env.UPLOAD_DIR = dossierUploads;

vi.mock('../../src/prisma/client.js', () => ({ prisma }));

const { createApp } = await import('../../src/app.js');
const app = createApp();
const auth = (jeton: string) => ({ Authorization: `Bearer ${jeton}` });

describe.skipIf(!baseDisponible)('photos des offres', () => {
  let jeton: string;
  let autreJeton: string;
  let idOffre: string;
  let image: Buffer;

  const envoyer = (id: string, jetonCompte: string, contenu: Buffer, nom = 'photo.jpg', type = 'image/jpeg') =>
    request(app).post(`/api/entreprise/offres/${id}/photos`).set(auth(jetonCompte)).attach('photo', contenu, { filename: nom, contentType: type });

  async function creerOffre(statut: 'VALIDE' | 'EN_ATTENTE' = 'EN_ATTENTE', extra: object = {}) {
    const entreprise = await prisma.entreprise.findFirstOrThrow({ where: { nom: 'Galerie A' } });
    return (
      await prisma.offre.create({
        data: {
          titre: 'Expo', lieu: 'Galerie', latitude: 48.85, longitude: 2.35, debut: new Date(Date.now() + 86400_000),
          dureeMinutes: 30, gratuit: true, statut, source: 'ENTREPRISE', entrepriseId: entreprise.id,
          categorieId: (await prisma.categorie.findFirstOrThrow()).id, ...extra,
        },
      })
    ).id;
  }

  beforeAll(async () => {
    await preparerBase();
    await prisma.categorie.create({ data: { code: 'culture', libelleFr: 'Culture', libelleEn: 'Culture' } });
    const inscrire = async (nom: string, email: string, n: number) => {
      const res = await request(app).post('/api/auth/inscription').send({
        role: 'ENTREPRISE', email, motDePasse: 'motdepasse123',
        entreprise: { nom, typeActivite: 'Art', adresse: '1 rue de Paris, Paris', siret: siretDeTest(100 + n) },
      });
      expect(res.status).toBe(201);
      return res.body.token as string;
    };
    jeton = await inscrire('Galerie A', 'a@photos.test', 1);
    autreJeton = await inscrire('Galerie B', 'b@photos.test', 2);
    await prisma.entreprise.updateMany({ data: { statut: 'ACTIF' } });
    image = await jpegAvecGps();
    idOffre = await creerOffre();
  }, 60_000);

  afterAll(async () => {
    await prisma.$disconnect();
    rmSync(dossierUploads, { recursive: true, force: true });
  });

  it('envoie une photo : métadonnées GPS effacées, couverture définie, fichier servi', async () => {
    const res = await envoyer(idOffre, jeton, image);
    expect(res.status).toBe(201);
    expect(res.body.offre.photos).toHaveLength(1);
    const { url } = res.body.offre.photos[0];
    expect(res.body.offre.photoUrl).toBe(url); // la première photo sert de couverture

    const stockee = await prisma.offrePhoto.findFirstOrThrow({ where: { offreId: idOffre } });
    const fichier = path.join(dossierUploads, stockee.cle);
    expect(existsSync(fichier)).toBe(true);

    const servi = await request(app).get(new URL(url).pathname).buffer(true).parse((r, cb) => {
      const morceaux: Buffer[] = [];
      r.on('data', (c: Buffer) => morceaux.push(c));
      r.on('end', () => cb(null, Buffer.concat(morceaux)));
    });
    expect(servi.status).toBe(200);
    expect(servi.headers['content-type']).toBe('image/webp');
    expect(servi.headers['cross-origin-resource-policy']).toBe('cross-origin');
    const meta = await metadonnees(servi.body as Buffer);
    expect(meta.exif).toBeUndefined();
    expect((servi.body as Buffer).includes(Buffer.from('TelephoneDeTest'))).toBe(false);
  });

  it('ne sert jamais les justificatifs', async () => {
    expect((await request(app).get('/uploads/justificatifs/x.pdf')).status).toBe(404);
  });

  it('refuse un mauvais type, un faux contenu, un fichier trop lourd ou absent', async () => {
    const id = await creerOffre();
    expect((await envoyer(id, jeton, Buffer.from('%PDF-1.4'), 'a.pdf', 'application/pdf')).status).toBe(415);
    expect((await envoyer(id, jeton, Buffer.from('ceci n’est pas une image'), 'a.jpg')).status).toBe(415);
    const lourd = await envoyer(id, jeton, Buffer.concat([image, Buffer.alloc(5 * 1024 * 1024)]));
    expect(lourd.status).toBe(413);
    expect((await request(app).post(`/api/entreprise/offres/${id}/photos`).set(auth(jeton))).status).toBe(400);
    expect(await prisma.offrePhoto.count({ where: { offreId: id } })).toBe(0);
  });

  it('réserve l’offre à son propriétaire (403) et exige un compte (401)', async () => {
    expect((await envoyer(idOffre, autreJeton, image)).status).toBe(403);
    expect((await request(app).post(`/api/entreprise/offres/${idOffre}/photos`).attach('photo', image, 'a.jpg')).status).toBe(401);
  });

  it('limite à 5 photos par offre, même avec des envois simultanés', async () => {
    const id = await creerOffre();
    for (let i = 0; i < 3; i++) expect((await envoyer(id, jeton, image)).status).toBe(201);
    const simultanes = await Promise.all([1, 2, 3].map(() => envoyer(id, jeton, image)));
    expect(simultanes.map((r) => r.status).sort()).toEqual([201, 201, 409]);
    expect(await prisma.offrePhoto.count({ where: { offreId: id } })).toBe(5);
    const sixieme = await envoyer(id, jeton, image);
    expect(sixieme.status).toBe(409);
    expect(sixieme.body.erreur.message).toBe('Une offre accepte 5 photos au plus');
    // Les envois refusés ne laissent aucun fichier orphelin.
    const { readdirSync } = await import('node:fs');
    expect(readdirSync(path.join(dossierUploads, 'photos', id))).toHaveLength(5);
  });

  it('retirer la couverture donne la place à la suivante ; la dernière photo vide la couverture', async () => {
    const id = await creerOffre();
    const a = (await envoyer(id, jeton, image)).body.offre.photos[0];
    const b = (await envoyer(id, jeton, image)).body.offre.photos[1];
    const cle = (await prisma.offrePhoto.findFirstOrThrow({ where: { id: a.id } })).cle;

    const apres = await request(app).delete(`/api/entreprise/offres/${id}/photos/${a.id}`).set(auth(jeton));
    expect(apres.status).toBe(200);
    expect(apres.body.offre.photoUrl).toBe(b.url);
    expect(existsSync(path.join(dossierUploads, cle))).toBe(false);

    const derniere = await request(app).delete(`/api/entreprise/offres/${id}/photos/${b.id}`).set(auth(jeton));
    expect(derniere.body.offre).toMatchObject({ photoUrl: null, photos: [] });
    expect((await request(app).delete(`/api/entreprise/offres/${id}/photos/${b.id}`).set(auth(jeton))).status).toBe(404);
    expect((await request(app).delete(`/api/entreprise/offres/${id}/photos/${b.id}`).set(auth(autreJeton))).status).toBe(403);
  });

  it('modération : un changement de photo remet l’offre en attente et lève le refus de photo', async () => {
    const valide = await creerOffre('VALIDE');
    expect((await envoyer(valide, jeton, image)).body.offre.statut).toBe('EN_ATTENTE');

    const refusee = await creerOffre('EN_ATTENTE', { statut: 'REFUSE', motifRefus: 'Photo non conforme', photoRefusee: true, photoUrl: 'https://exemple.test/a.jpg' });
    const res = await envoyer(refusee, jeton, image);
    expect(res.body.offre).toMatchObject({ statut: 'EN_ATTENTE', photoRefusee: false, motifRefus: null });
    expect(res.body.offre.photoUrl).toBe('https://exemple.test/a.jpg'); // une couverture existante est conservée

    const expiree = await creerOffre('EN_ATTENTE', { statut: 'EXPIREE' });
    expect((await envoyer(expiree, jeton, image)).status).toBe(409);
  });

  it('supprimer l’offre efface ses lignes de photos (cascade)', async () => {
    const id = await creerOffre();
    await envoyer(id, jeton, image);
    await prisma.offre.delete({ where: { id } });
    expect(await prisma.offrePhoto.count({ where: { offreId: id } })).toBe(0);
  });
});
