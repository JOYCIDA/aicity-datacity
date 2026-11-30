// Lot B : découvertes, synthèse, multi-catégories, erreurs EN, photo refusée, SIRET.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { baseDisponible, preparerBase, prismaTest as prisma } from '../helpers/base-reelle.js';

vi.mock('../../src/prisma/client.js', () => ({ prisma }));

const { createApp } = await import('../../src/app.js');
const app = createApp();
const auth = (jeton: string) => ({ Authorization: `Bearer ${jeton}` });
const CENTRE = { latitude: 48.8566, longitude: 2.3522 };
const SIRET = '73282932000074';

const offre = (extra: Record<string, unknown>): any => ({
  titre: 'Offre',
  lieu: 'Lieu',
  latitude: CENTRE.latitude + 0.001,
  longitude: CENTRE.longitude,
  debut: new Date(Date.now() - 3600_000),
  fin: new Date(Date.now() + 30 * 24 * 3600_000),
  dureeMinutes: 30,
  gratuit: false,
  prix: 10,
  statut: 'VALIDE' as const,
  source: 'PARIS_OPEN_DATA' as const,
  ...extra,
});

describe.skipIf(!baseDisponible)('lot B', () => {
  let admin: string;
  let idMusique: string;
  let idCinema: string;
  let idSponsorisee: string;

  beforeAll(async () => {
    await preparerBase();
    idMusique = (await prisma.categorie.create({ data: { code: 'culture', libelleFr: 'Culture', libelleEn: 'Culture' } })).id;
    idCinema = (await prisma.categorie.create({ data: { code: 'loisirs', libelleFr: 'Loisirs', libelleEn: 'Leisure' } })).id;
    await prisma.utilisateur.create({
      data: { email: 'admin@aicity.test', role: 'ADMIN', motDePasseHash: await bcrypt.hash('motdepasse-admin', 4) },
    });
    admin = (await request(app).post('/api/auth/connexion').send({ email: 'admin@aicity.test', motDePasse: 'motdepasse-admin' })).body.token;

    idSponsorisee = (await prisma.offre.create({ data: offre({ idExterne: 'a', categorieId: idMusique, prix: 20, titre: 'Concert' }) })).id;
    await prisma.offre.create({ data: offre({ idExterne: 'b', categorieId: idMusique, prix: 10 }) });
    await prisma.offre.create({ data: offre({ idExterne: 'c', categorieId: idCinema, gratuit: true, prix: null, latitude: CENTRE.latitude + 0.05 }) });
  }, 60_000);

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('mise en avant : réservée à l’admin, puis visible dans /decouvertes', async () => {
    const avant = await request(app).get('/api/citoyen/decouvertes');
    expect(avant.status).toBe(200);
    expect(avant.body.misEnAvant).toHaveLength(0);
    expect(avant.body.nouveautes).toHaveLength(3);
    expect(avant.body.gratuites).toHaveLength(1);
    expect(avant.body.proches).toHaveLength(0); // pas de position

    const interdit = await request(app).patch(`/api/admin/offres/${idSponsorisee}/mise-en-avant`).send({ misEnAvant: true });
    expect(interdit.status).toBe(401);
    const ok = await request(app).patch(`/api/admin/offres/${idSponsorisee}/mise-en-avant`).set(auth(admin)).send({ misEnAvant: true });
    expect(ok.status).toBe(200);

    const apres = await request(app).get('/api/citoyen/decouvertes');
    expect(apres.body.misEnAvant.map((o: { id: string }) => o.id)).toEqual([idSponsorisee]);
    expect(apres.body.misEnAvant[0].misEnAvant).toBe(true);
    expect(apres.body.nouveautes.find((o: { id: string }) => o.id === idSponsorisee).misEnAvant).toBe(true);
  });

  it('mise en avant expirée : ignorée', async () => {
    await prisma.offre.update({ where: { id: idSponsorisee }, data: { misEnAvantJusqu: new Date(Date.now() - 1000) } });
    const res = await request(app).get('/api/citoyen/decouvertes');
    expect(res.body.misEnAvant).toHaveLength(0);
    await prisma.offre.update({ where: { id: idSponsorisee }, data: { misEnAvantJusqu: null } });
  });

  it('découvertes avec position : proches triées, avec distance et trajet', async () => {
    const res = await request(app).get('/api/citoyen/decouvertes').query({ ...CENTRE, rayonM: 2000 });
    expect(res.status).toBe(200);
    expect(res.body.nouveautes).toHaveLength(2); // l'offre du cinéma est à ~5,5 km
    expect(res.body.proches).toHaveLength(2);
    expect(res.body.proches[0].distanceM).toBeGreaterThan(0);
    expect(res.body.proches[0].trajetMinutes).toBeGreaterThan(0);
    expect((await request(app).get('/api/citoyen/decouvertes').query({ latitude: 48.8 })).status).toBe(422);
  });

  it('synthèse par catégorie', async () => {
    const res = await request(app).get('/api/citoyen/offres/synthese').query(CENTRE);
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
    expect(res.body.categories).toEqual([
      expect.objectContaining({ code: 'culture', nombre: 2, gratuites: 0, prixMoyen: 15, proches: 2 }),
    ]);
    const tout = await request(app).get('/api/citoyen/offres/synthese');
    expect(tout.body.total).toBe(3);
    expect(tout.body.categories.find((c: { code: string }) => c.code === 'loisirs')).toEqual(
      expect.objectContaining({ nombre: 1, gratuites: 1, prixMoyen: null, proches: 0 }),
    );
  });

  it('liste des offres : plusieurs catégories séparées par des virgules', async () => {
    const deux = await request(app).get('/api/citoyen/offres').query({ categorie: 'culture,loisirs' });
    expect(deux.body.total).toBe(3);
    const une = await request(app).get('/api/citoyen/offres').query({ categorie: 'loisirs' });
    expect(une.body.total).toBe(1);
    expect((await request(app).get('/api/citoyen/offres').query({ categorie: 'culture,nimporte' })).status).toBe(422);
  });

  it('erreurs en anglais sur demande, en français par défaut', async () => {
    const id = '11111111-1111-4111-8111-111111111111';
    const fr = await request(app).get(`/api/citoyen/offres/${id}`);
    expect(fr.body.erreur).toMatchObject({ code: 'INTROUVABLE', message: 'Offre introuvable' });
    const en = await request(app).get(`/api/citoyen/offres/${id}`).set('Accept-Language', 'en-US');
    expect(en.body.erreur).toMatchObject({ code: 'INTROUVABLE', message: 'Offer not found' });
    const validation = await request(app).get('/api/citoyen/decouvertes').query({ latitude: 48 }).set('Accept-Language', 'en');
    expect(validation.body.erreur.message).toBe('Invalid data');
  });

  describe('photo refusée par la modération et SIRET', () => {
    let jeton: string;
    let idEntreprise: string;
    let idOffre: string;

    it('inscription avec SIRET : format contrôlé, unicité, profil', async () => {
      const corps = (siret?: string, email = 'p@aicity.test') => ({
        role: 'ENTREPRISE',
        email,
        motDePasse: 'motdepasse123',
        entreprise: { nom: 'Fromagerie', typeActivite: 'Restaurant', adresse: '1 place de la Bastille, Paris', ...(siret && { siret }) },
      });
      expect((await request(app).post('/api/auth/inscription').send(corps('73282932000075'))).status).toBe(422);
      const ok = await request(app).post('/api/auth/inscription').send(corps('732 829 320 00074'));
      expect(ok.status).toBe(201);
      jeton = ok.body.token;
      const profil = await request(app).get('/api/entreprise/profil').set(auth(jeton));
      expect(profil.body.entreprise).toMatchObject({ siret: SIRET, siretVerifie: false });
      idEntreprise = profil.body.entreprise.id;

      const doublon = await request(app).post('/api/auth/inscription').send(corps(SIRET, 'autre@aicity.test'));
      expect(doublon.status).toBe(409);
      // Le SIRET est obligatoire à l'inscription d'une entreprise.
      expect((await request(app).post('/api/auth/inscription').send(corps(undefined, 'sans@aicity.test'))).status).toBe(422);
    });

    it('option stricte : SIRET inconnu ou fermé refusé, annuaire en panne toléré', async () => {
      const { env } = await import('../../src/config/env.js');
      (env as { SIRET_FOURNISSEUR: string }).SIRET_FOURNISSEUR = 'annuaire';
      const corps = (siret: string, email: string) => ({
        role: 'ENTREPRISE',
        email,
        motDePasse: 'motdepasse123',
        entreprise: { nom: 'Boulangerie', typeActivite: 'Commerce', adresse: '3 rue du Four, Paris', siret },
      });
      const repondre = (siege: object | null, status = 200) =>
        vi.stubGlobal('fetch', async () =>
          new Response(JSON.stringify({ results: siege ? [{ nom_complet: 'BOULANGERIE SAS', siege }] : [] }), { status }),
        );
      try {
        repondre(null);
        const inconnu = await request(app).post('/api/auth/inscription').send(corps('73282932000082', 'inconnu@aicity.test'));
        expect(inconnu.status).toBe(422);
        expect(inconnu.body.erreur.message).toBe('SIRET inconnu ou établissement fermé');
        repondre({ siret: '73282932000082', etat_administratif: 'F' });
        expect((await request(app).post('/api/auth/inscription').send(corps('73282932000082', 'ferme@aicity.test'))).status).toBe(422);
        repondre({ siret: '73282932000082', etat_administratif: 'A' });
        const ok = await request(app).post('/api/auth/inscription').send(corps('73282932000082', 'ouvert@aicity.test'));
        expect(ok.status).toBe(201);
        const profil = await request(app).get('/api/entreprise/profil').set(auth(ok.body.token));
        expect(profil.body.entreprise).toMatchObject({ siretVerifie: true, siretNomOfficiel: 'BOULANGERIE SAS' });
        repondre(null, 503);
        expect((await request(app).post('/api/auth/inscription').send(corps('73282932000090', 'panne@aicity.test'))).status).toBe(201);
      } finally {
        vi.unstubAllGlobals();
        (env as { SIRET_FOURNISSEUR: string }).SIRET_FOURNISSEUR = 'aucun';
      }
    });

    it('refus de la photo : l’entreprise doit la changer avant de renvoyer l’offre', async () => {
      await request(app).patch(`/api/admin/entreprises/${idEntreprise}/decision`).set(auth(admin)).send({ decision: 'REFUSE', motif: 'x' });
      await prisma.entreprise.update({ where: { id: idEntreprise }, data: { statut: 'ACTIF' } });
      idOffre = (
        await prisma.offre.create({
          data: offre({ idExterne: 'ph', categorieId: idMusique, statut: 'EN_ATTENTE', photoUrl: 'https://exemple.test/a.jpg', entrepriseId: idEntreprise, source: 'ENTREPRISE' }),
        })
      ).id;

      const sansPhoto = await request(app).patch(`/api/admin/offres/${idOffre}/decision`).set(auth(admin)).send({ decision: 'VALIDE', photo: true });
      expect(sansPhoto.status).toBe(422);
      const refus = await request(app).patch(`/api/admin/offres/${idOffre}/decision`).set(auth(admin)).send({ decision: 'REFUSE', motif: 'Photo non conforme', photo: true });
      expect(refus.status).toBe(200);
      expect(refus.body.offre.photoRefusee).toBe(true);

      const meme = await request(app).patch(`/api/entreprise/offres/${idOffre}`).set(auth(jeton)).send({ titre: 'Nouveau titre' });
      expect(meme.status).toBe(422);
      const change = await request(app).patch(`/api/entreprise/offres/${idOffre}`).set(auth(jeton)).send({ photoUrl: 'https://exemple.test/b.jpg' });
      expect(change.status).toBe(200);
      expect(change.body.offre).toMatchObject({ statut: 'EN_ATTENTE', photoRefusee: false });
    });
  });
});
