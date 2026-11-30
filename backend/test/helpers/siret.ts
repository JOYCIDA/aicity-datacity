import { siretValide } from '../../src/utils/siret.js';

/** SIRET fictif à la clé de Luhn valide, différent à chaque numéro `n` (contrainte d'unicité). */
export function siretDeTest(n: number): string {
  const base = String(100_000_000 + n).padStart(9, '0') + String(n % 10_000).padStart(4, '0');
  for (let c = 0; c < 10; c++) {
    const candidat = `${base}${c}`;
    if (siretValide(candidat)) return candidat;
  }
  throw new Error('aucune clé trouvée');
}
