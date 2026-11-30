/**
 * Contrôle d'un SIRET (14 chiffres) par la clé de Luhn. Exception : les établissements de La Poste
 * (SIREN 356 000 000) ont des numéros dont la somme des chiffres est un multiple de 5.
 */
export function siretValide(siret: string): boolean {
  if (!/^\d{14}$/.test(siret)) return false;
  if (siret.startsWith('356000000')) {
    return [...siret].reduce((somme, c) => somme + Number(c), 0) % 5 === 0;
  }
  let somme = 0;
  for (let i = 0; i < 14; i++) {
    let n = Number(siret[13 - i]);
    if (i % 2 === 1) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    somme += n;
  }
  return somme % 10 === 0;
}
