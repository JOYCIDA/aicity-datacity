# API entreprise : SIRET, photos refusées, mise en avant

## SIRET

- Inscription (`POST /api/auth/inscription`, rôle `ENTREPRISE`) : champ facultatif `entreprise.siret` (14 chiffres, espaces acceptés, clé de Luhn contrôlée → 422 sinon). 409 si le numéro appartient déjà à un compte.
- Profil (`PATCH /api/entreprise/profil`) : même champ ; renvoyer le numéro relance la vérification.
- Le profil expose `siret`, `siretVerifie` et `siretNomOfficiel`. La vérification interroge l'annuaire public « Recherche d'entreprises » (sans clé) ; elle est **indicative** : l'administrateur compare le nom officiel et valide le compte. Annuaire indisponible → `siretVerifie: false`, sans erreur. `SIRET_FOURNISSEUR=aucun` la désactive.

## Photo refusée

- Admin : `PATCH /api/admin/offres/:id/decision` avec `{ "decision": "REFUSE", "motif": "...", "photo": true }` (422 si l'offre n'a pas de photo, ou `photo` avec `VALIDE`).
- L'offre porte alors `photoRefusee: true`. `PATCH /api/entreprise/offres/:id` répond 422 tant que `photoUrl` n'est pas remplacée ; une nouvelle photo remet `photoRefusee` à false et l'offre repart en modération. Pour retirer la photo, envoyer `photoUrl: null`.

## Mise en avant (admin)

`PATCH /api/admin/offres/:id/mise-en-avant` avec `{ "misEnAvant": true, "jusqu": "2026-12-31T00:00:00Z" }` (`jusqu` facultatif, futur). `misEnAvant: false` retire la mise en avant.
