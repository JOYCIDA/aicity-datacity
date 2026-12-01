import { randomUUID } from 'node:crypto';
import { env } from '../config/env.js';
import { prisma } from '../prisma/client.js';
import { stockage } from '../storage/index.js';
import { offreDto, selectionOffre } from '../utils/dto.js';
import { conflict, notFound } from '../utils/errors.js';
import { nettoyerPhoto } from '../utils/image.js';
import { entrepriseActive } from './entreprise.service.js';
import { offreDuProprietaire } from './offre.service.js';

/**
 * Après un changement de photos, l'offre repasse en modération (les photos sont contrôlées) ;
 * un refus de photo est considéré comme traité puisque l'entreprise a agi.
 */
const apresChangement = { statut: 'EN_ATTENTE', motifRefus: null, photoRefusee: false } as const;

async function preparer(utilisateurId: string, offreId: string) {
  const offre = await offreDuProprietaire(utilisateurId, offreId);
  await entrepriseActive(utilisateurId);
  if (offre.statut === 'EXPIREE') throw conflict('Une offre expirée ne peut plus être modifiée');
  return offre;
}

/** Ajoute une photo : contrôle, retrait des métadonnées (GPS…), stockage, puis enregistrement. */
export async function ajouter(utilisateurId: string, offreId: string, fichier: Buffer) {
  const offre = await preparer(utilisateurId, offreId);
  const max = env.PHOTOS_MAX_PAR_OFFRE;
  const message = `Une offre accepte ${max} photos au plus`;
  // Contrôle rapide avant le traitement de l'image (coûteux) ; la vérité est refaite sous verrou plus bas.
  if ((await prisma.offrePhoto.count({ where: { offreId } })) >= max) throw conflict(message);

  const propre = await nettoyerPhoto(fichier);
  const cle = `photos/${offreId}/${randomUUID()}.webp`;
  await stockage.enregistrer(cle, propre, 'image/webp', 'public');
  const url = stockage.urlPublique(cle);

  try {
    await prisma.$transaction(async (tx) => {
      // Verrou sur l'offre : deux envois simultanés ne dépassent pas la limite.
      await tx.$queryRaw`SELECT id FROM "Offre" WHERE id = ${offreId} FOR UPDATE`;
      const derniere = await tx.offrePhoto.findFirst({ where: { offreId }, orderBy: { ordre: 'desc' }, select: { ordre: true } });
      if ((await tx.offrePhoto.count({ where: { offreId } })) >= max) throw conflict(message);
      await tx.offrePhoto.create({ data: { offreId, cle, url, ordre: (derniere?.ordre ?? 0) + 1 } });
      await tx.offre.update({
        where: { id: offreId },
        data: { ...apresChangement, ...(offre.photoUrl ? {} : { photoUrl: url }) }, // la première photo sert de couverture
      });
    });
  } catch (err) {
    await stockage.supprimer(cle, 'public'); // pas de fichier orphelin
    throw err;
  }
  return detail(offreId);
}

/** Retire une photo ; si c'était la couverture, la suivante prend sa place. */
export async function retirer(utilisateurId: string, offreId: string, photoId: string) {
  const offre = await preparer(utilisateurId, offreId);
  const photo = await prisma.offrePhoto.findFirst({ where: { id: photoId, offreId } });
  if (!photo) throw notFound('Photo introuvable');

  await prisma.$transaction(async (tx) => {
    await tx.offrePhoto.delete({ where: { id: photoId } });
    const suivante = await tx.offrePhoto.findFirst({ where: { offreId }, orderBy: { ordre: 'asc' }, select: { url: true } });
    await tx.offre.update({
      where: { id: offreId },
      data: { ...apresChangement, ...(offre.photoUrl === photo.url ? { photoUrl: suivante?.url ?? null } : {}) },
    });
  });
  await stockage.supprimer(photo.cle, 'public');
  return detail(offreId);
}

async function detail(offreId: string) {
  return offreDto(await prisma.offre.findUniqueOrThrow({ where: { id: offreId }, select: selectionOffre }));
}
