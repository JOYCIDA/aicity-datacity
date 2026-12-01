import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { AppError } from '../../src/utils/errors.js';
import { nettoyerPhoto } from '../../src/utils/image.js';
import { jpegAvecGps, metadonnees, png } from '../helpers/images.js';

describe('nettoyerPhoto', () => {
  it('efface la position GPS et les autres métadonnées', async () => {
    const original = await jpegAvecGps();
    expect((await metadonnees(original)).exif).toBeDefined(); // la photo de départ porte bien des métadonnées

    const propre = await nettoyerPhoto(original);
    const meta = await metadonnees(propre);
    expect(meta.format).toBe('webp');
    expect(meta.exif).toBeUndefined();
    expect(propre.includes(Buffer.from('TelephoneDeTest'))).toBe(false);
  });

  it('réduit une grande image à 1600 px sans l’agrandir si elle est petite', async () => {
    const grande = await sharp({ create: { width: 3200, height: 1600, channels: 3, background: '#fff' } }).jpeg().toBuffer();
    const meta = await metadonnees(await nettoyerPhoto(grande));
    expect([meta.width, meta.height]).toEqual([1600, 800]);
    expect((await metadonnees(await nettoyerPhoto(await png(50, 50)))).width).toBe(50);
  });

  it('refuse un fichier qui n’est pas une image lisible (415)', async () => {
    for (const faux of [Buffer.from('%PDF-1.4 pas une image'), Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'), Buffer.alloc(10)]) {
      await expect(nettoyerPhoto(faux)).rejects.toMatchObject({ statusCode: 415 });
    }
    await expect(nettoyerPhoto(Buffer.alloc(0))).rejects.toBeInstanceOf(AppError);
  });
});
