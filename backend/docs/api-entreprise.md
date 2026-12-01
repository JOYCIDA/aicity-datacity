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

## Photos d'une offre

- `POST /api/entreprise/offres/:id/photos` : `multipart/form-data`, champ **`photo`** (une photo par envoi). JPEG, PNG ou WebP, **5 Mo** au plus (`PHOTO_TAILLE_MAX_MO`), **5 photos** par offre (`PHOTOS_MAX_PAR_OFFRE`). Réponse 201 : `{ offre }` avec `photos: [{ id, url }]`.
  - 413 : trop lourde. 415 : mauvais type, ou contenu qui n'est pas une image lisible. 409 : l'offre a déjà 5 photos (ou offre expirée). 403 : offre d'une autre entreprise.
- `DELETE /api/entreprise/offres/:id/photos/:photoId` : retire une photo. Réponse `{ offre }`.
- La **première photo sert de couverture** : `offre.photoUrl`. Si on la retire, la suivante la remplace ; sans photo, `photoUrl` vaut `null`. Une couverture saisie à la main (`photoUrl` d'une adresse externe) est conservée tant qu'aucune photo envoyée ne la remplace.
- `photos` apparaît dans toutes les réponses d'offre (entreprise, admin, public) ; les imports gardent leur `photoUrl` et ont `photos: []`.

### Vie privée

Le serveur ré-encode chaque photo en **WebP sans aucune métadonnée** (position GPS, modèle de téléphone, date), la fait pivoter selon son orientation et la réduit à 1600 px au plus. Le site Pro peut aussi réduire la photo avant l'envoi (envoi plus rapide), mais ce nettoyage serveur reste la garantie. Les images HEIC (iPhone) ne sont pas acceptées : le navigateur les convertit en JPEG à l'envoi, ou le site Pro doit le faire.

### Modération

Ajouter ou retirer une photo remet l'offre en `EN_ATTENTE` (offre validée, en pause ou refusée) et lève un éventuel refus de photo (`photoRefusee`), puisque l'entreprise a agi. Une offre `EXPIREE` ne peut plus être modifiée.

## Stockage des fichiers

Justificatifs et photos passent par une couche de stockage (`STOCKAGE_FOURNISSEUR`) :

- `local` (défaut) : dossier `UPLOAD_DIR` du serveur. Pour le développement. Les photos sont servies sur `/uploads/photos/...` (jamais les justificatifs). `PUBLIC_API_URL` donne l'adresse publique utilisée dans les URL de photos.
- `supabase` : Supabase Storage, pour la mise en ligne (le disque du serveur est effacé à chaque mise à jour). Créer deux buckets, **`photos` (public)** et **`justificatifs` (privé)**, puis renseigner `SUPABASE_URL` et `SUPABASE_SERVICE_KEY` (clé « service_role », uniquement côté serveur). Les justificatifs ne sont lus que par l'API (`GET /api/admin/entreprises/:id/justificatif`).

Les URL de photos déjà enregistrées ne changent pas si on change de fournisseur : migrer les fichiers existants avant de basculer.
