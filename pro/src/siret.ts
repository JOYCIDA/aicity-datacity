// Numéro SIRET : mêmes règles que le backend (backend/src/utils/siret.ts), vérifiées avant l'envoi.

// Saisie avec ou sans espaces ni points : « 552 100 554 00025 » → « 55210055400025 ».
export const normaliserSiret = (saisie: string) => saisie.trim().replace(/[\s.]/g, '');

// 14 chiffres et clé de Luhn. Exception : les établissements de La Poste (SIREN 356 000 000),
// dont la somme des chiffres est un multiple de 5.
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

// Message d'erreur, ou undefined si le numéro est bon. Le SIRET est obligatoire.
export function erreurSiret(saisie: string): string | undefined {
  const siret = normaliserSiret(saisie);
  if (!siret) return 'Renseignez le numéro SIRET de votre établissement.';
  if (!/^\d+$/.test(siret)) return 'Le SIRET ne contient que des chiffres.';
  if (siret.length !== 14) return `Le SIRET contient 14 chiffres (${siret.length} saisis).`;
  if (!siretValide(siret)) return 'Ce numéro SIRET n’existe pas. Vérifiez-le sur votre Kbis ou votre avis SIRENE.';
  return undefined;
}

// Affichage lisible, groupé comme sur l'avis SIRENE : « 552 100 554 00025 » (espaces insécables).
export function formaterSiret(siret: string) {
  const g = [siret.slice(0, 3), siret.slice(3, 6), siret.slice(6, 9), siret.slice(9)];
  return siret.length === 14 ? g.join(' ') : siret;
}

export const AIDE_SIRET = '14 chiffres, inscrits sur votre extrait Kbis ou votre avis de situation SIRENE.';
export const SIRET_DEJA_PRIS = 'Ce numéro SIRET est déjà rattaché à un compte AiCity. Contactez l’administration si c’est une erreur.';
