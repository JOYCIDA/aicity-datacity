# API entreprise : SIRET, photos refusées, mise en avant

## SIRET (obligatoire à l'inscription)

Vérification en deux temps : le SIRET à l'inscription (automatique), puis le justificatif (Kbis, pièce d'identité) envoyé après la création du compte et validé par l'administrateur.

- Inscription (`POST /api/auth/inscription`, rôle `ENTREPRISE`) : `entreprise.siret` est **obligatoire** (14 chiffres, espaces acceptés).
  - 422 : format ou clé de Luhn invalide, ou numéro **inconnu de l'annuaire / établissement fermé** (`SIRET inconnu ou établissement fermé`, `details[0].path = ['entreprise','siret']`).
  - 409 : numéro déjà rattaché à un compte.
  - Annuaire indisponible (panne, délai de 4 s dépassé) ou `SIRET_FOURNISSEUR=aucun` : l'inscription passe, `siretVerifie` reste `false` et l'administrateur tranche avec le justificatif.
- Profil (`PATCH /api/entreprise/profil`) : même contrôle si `siret` est envoyé ; renvoyer le même numéro relance la vérification.
- Le profil expose `siret`, `siretVerifie` et `siretNomOfficiel` (nom officiel, à comparer au nom saisi). Source : API publique « Recherche d'entreprises », sans clé.
- Les comptes créés avant ce changement peuvent ne pas avoir de SIRET (colonne facultative en base).

## Photo refusée

- Admin : `PATCH /api/admin/offres/:id/decision` avec `{ "decision": "REFUSE", "motif": "...", "photo": true }` (422 si l'offre n'a pas de photo, ou `photo` avec `VALIDE`).
- L'offre porte alors `photoRefusee: true`. `PATCH /api/entreprise/offres/:id` répond 422 tant que `photoUrl` n'est pas remplacée ; une nouvelle photo remet `photoRefusee` à false et l'offre repart en modération. Pour retirer la photo, envoyer `photoUrl: null`.

## Mise en avant (admin)

`PATCH /api/admin/offres/:id/mise-en-avant` avec `{ "misEnAvant": true, "jusqu": "2026-12-31T00:00:00Z" }` (`jusqu` facultatif, futur). `misEnAvant: false` retire la mise en avant.
