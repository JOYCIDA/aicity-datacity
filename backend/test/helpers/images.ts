import sharp from 'sharp';

/** JPEG fictif portant une position GPS dans ses métadonnées EXIF (comme une photo de téléphone). */
export async function jpegAvecGps(largeur = 200, hauteur = 100): Promise<Buffer> {
  return sharp({ create: { width: largeur, height: hauteur, channels: 3, background: '#cc0000' } })
    .jpeg()
    .withExif({
      IFD0: { Make: 'TelephoneDeTest' },
      IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '48/1 51/1 24/1', GPSLongitudeRef: 'E', GPSLongitude: '2/1 21/1 7/1' },
    })
    .toBuffer();
}

export const png = (largeur = 50, hauteur = 50) =>
  sharp({ create: { width: largeur, height: hauteur, channels: 4, background: { r: 0, g: 0, b: 255, alpha: 1 } } })
    .png()
    .toBuffer();

/** Métadonnées lues dans un fichier : exif est absent quand rien n'a été conservé. */
export const metadonnees = (donnees: Buffer) => sharp(donnees).metadata();
