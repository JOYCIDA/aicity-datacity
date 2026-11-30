// Vérification d'un SIRET auprès de l'API publique « Recherche d'entreprises » (sans clé).
// Le résultat est indicatif : l'administrateur reste seul juge de la validation du compte.
import { env } from '../config/env.js';

export interface VerificationSiret {
  /** L'établissement existe et est en activité. */
  verifie: boolean;
  /** Dénomination officielle, à comparer au nom saisi (null si le numéro est inconnu). */
  nom: string | null;
}

import type { Fetch } from '../adapters/source.adapter.js';
type Etablissement = { siret?: string; etat_administratif?: string };
type Reponse = {
  results?: { nom_complet?: string; siege?: Etablissement; matching_etablissements?: Etablissement[] }[];
};

/**
 * null : vérification impossible (désactivée, API en panne ou trop lente) : ce n'est pas un refus.
 * Sinon `verifie` vaut false si le numéro est inconnu de l'annuaire ou son établissement fermé.
 */
export async function verifierSiret(siret: string, fetchImpl: Fetch = fetch): Promise<VerificationSiret | null> {
  if (env.SIRET_FOURNISSEUR === 'aucun') return null;
  try {
    const url = new URL('/search', env.SIRET_API_URL);
    url.searchParams.set('q', siret);
    url.searchParams.set('per_page', '1');
    const reponse = await fetchImpl(url.toString(), { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(4000) });
    if (!reponse.ok) return null;
    const corps = (await reponse.json()) as Reponse;
    for (const unite of corps.results ?? []) {
      const etablissement = [unite.siege, ...(unite.matching_etablissements ?? [])].find((e) => e?.siret === siret);
      if (etablissement) return { verifie: etablissement.etat_administratif === 'A', nom: unite.nom_complet ?? null };
    }
    return { verifie: false, nom: null };
  } catch {
    return null;
  }
}
