# AiCity — brancher le mobile sans compte

Base : `http://<adresse-du-serveur>:4000/api` (voir `.env` pour `PORT`). Les réponses d'erreur ont
toutes la forme `{ "erreur": { "code", "message", "details"? } }` ; une donnée invalide renvoie 422.

## 1. Ouvrir une session anonyme

```http
POST /api/citoyen/sessions/anonyme
Content-Type: application/json

{ "langue": "FR" }            // facultatif, "FR" par défaut
```

`201` → `{ "jeton": "...", "expireLe": "2026-10-28T10:30:00.000Z", "langue": "FR" }`

Rien n'est stocké côté serveur. Le jeton dure 30 minutes ; à l'expiration (401), rouvrir une session.
Limite : 300 ouvertures par adresse IP et par 15 minutes (réglable, `SESSIONS_ANONYMES_MAX`). Une session par
visite suffit : réutilisez le jeton jusqu'à son expiration.

## 2. Demander des recommandations

```http
POST /api/citoyen/recommandations
Authorization: Bearer <jeton>

{ "latitude": 48.8566, "longitude": 2.3522, "tempsLibreMinutes": 60,
  "budgetMax": 20, "categories": ["culture"], "rayonM": 2000, "langue": "FR" }
```

La position est obligatoire (la borne n'est pas là pour la fournir) et n'est jamais enregistrée.
La réponse a la même forme qu'avec un compte, sauf `rechercheId: null` (aucune recherche n'est conservée).
Le même en-tête `Authorization` fonctionne avec le jeton d'un compte CITOYEN (`/api/auth/connexion`).

## 3. Signaler un problème sur une offre

```http
POST /api/citoyen/signalement
Authorization: Bearer <jeton anonyme, CITOYEN ou de session borne>

{ "offreId": "<uuid>", "motif": "OFFRE_EXPIREE", "commentaire": "Fermé depuis hier" }
```

`motif` : `HORAIRES_ERRONES`, `PRIX_ERRONE`, `LIEU_INCORRECT`, `ANNULEE`, `OFFRE_EXPIREE`, `INFORMATION_ERRONEE`,
`CONTENU_INAPPROPRIE` ou `AUTRE`. Correspondance avec l'écran de signalement : horaires → `HORAIRES_ERRONES`,
prix → `PRIX_ERRONE`, lieu → `LIEU_INCORRECT`, annulée → `ANNULEE`, autre → `AUTRE`.
`commentaire` facultatif, 500 caractères maximum. `201` → `{ "signalement": { "id", "creeLe" } }`.
`404` si l'offre n'est pas visible. Aucune identité n'est enregistrée avec le signalement.
Limite : 20 signalements par adresse IP et par heure (réglable, `SIGNALEMENTS_MAX`).

## 5. Itinéraires vers une offre

```http
GET /api/citoyen/trajets?depart=48.8566,2.3522&arrivee=48.9062,2.4386
Authorization: Bearer <jeton anonyme, CITOYEN ou de session borne>
```

Réponse `200` (`Cache-Control: no-store`) :

```json
{ "trajets": [
  { "mode": "TRANSPORTS", "minutes": 32, "etapes": [
      { "type": "PIED", "minutes": 4 },
      { "type": "METRO", "ligne": "7", "couleur": "#F2A4B7", "direction": "La Courneuve", "minutes": 21 },
      { "type": "PIED", "minutes": 7 } ] },
  { "mode": "VOITURE", "minutes": 18, "distanceM": 9100 },
  { "mode": "VELO", "minutes": 26, "distanceM": 7800 },
  { "mode": "PIED", "minutes": 95, "distanceM": 7400 }
] }
```

- `etapes[].type` : `PIED`, `METRO`, `RER`, `TRAIN`, `TRAM`, `BUS`, `FUNICULAIRE` ou `TRANSPORT`.
- **Un mode qui ne répond pas est simplement absent** (clé non configurée, quota atteint, aucun itinéraire) :
  l'appli affiche ce qu'elle reçoit. Sans aucune clé, `trajets` vaut `[]`.
- `422` si `depart` ou `arrivee` n'est pas au format `LAT,LNG`. Limite : `TRAJETS_MAX` demandes par adresse IP et par 15 minutes.
- Transports en commun : PRIM (Île-de-France Mobilités, clé `PRIM_API_KEY`). Voiture, vélo, marche : OpenRouteService (clé `ORS_API_KEY`).
  Les clés ne sont que dans le `.env` du serveur.
- **Vie privée** : la position n'est jamais enregistrée. Avant tout appel externe, le départ est arrondi à 3 décimales (~80 m)
  et l'arrivée à 4 (~10 m). Chaque mode est gardé en mémoire `TRAJETS_CACHE_MINUTES` minutes (10 par défaut) sous ces
  coordonnées arrondies, pour ménager les quotas.

## CORS

Les origines autorisées sont dans `CORS_ORIGINS` (séparées par des virgules). Elles ne concernent que
les navigateurs : une application native (Expo Go, APK) n'est pas soumise au CORS.

## 4. Langue du contenu des offres

`GET /api/citoyen/offres`, `GET /api/citoyen/offres/:id` et `GET /api/citoyen/favoris` acceptent `?langue=fr|en`
(casse libre). `POST /api/citoyen/recommandations` utilise le champ `langue` du corps, comme pour l'explication.
Sans paramètre, une session de borne utilise sa propre langue, sinon le français.

Les champs `titre`, `description` et `lieu` sont rendus dans la langue demandée. Quand une traduction manque, le
français sert de repli champ par champ. Chaque offre porte :

- `langue` : `"FR"` ou `"EN"`, la langue demandée ;
- `traduit` : `false` si un de ces champs est resté en français alors que l'anglais était demandé (l'interface peut
  l'indiquer, par exemple par une petite mention « FR »).

Les traductions viennent de trois endroits : la source quand elle les fournit (OpenAgenda), l'entreprise (champs
facultatifs `titreEn`, `descriptionEn`, `lieuEn` à la création ou modification d'une offre), puis la traduction
automatique après chaque import (`TRADUCTION_FOURNISSEUR=deepl` dans `.env`, ou `npm run traduire`).

## 5. Photos : crédit et description

Chaque offre renvoie `photoUrl`, `photoCredit` (à afficher sous la photo : droit d'auteur) et `photoAlt` (texte
alternatif pour les lecteurs d'écran). Les deux derniers peuvent être `null` : ne rien afficher dans ce cas.

## 6. Temps libre et durée des offres

Une offre n'est proposée que si trajet à pied + durée ≤ temps libre. Les offres importées dont la source ne donne pas
de durée prennent la durée par défaut de leur catégorie (15 à 20 min). Le choix « 30 min » donne donc des résultats
dans un rayon d'environ 10 minutes de marche.

## 7. Offres autour d'un point : distance et trajet

```http
GET /api/citoyen/offres?latitude=48.8566&longitude=2.3522&rayonM=2000&taille=100&page=1&categorie=culture&langue=fr
```

Avec `latitude` et `longitude`, la réponse ne contient que les offres à moins de `rayonM` mètres (cercle exact),
**de la plus proche à la plus lointaine**. Chaque élément porte en plus :
- `distanceM` : distance à vol d'oiseau, en mètres ;
- `trajetMinutes` : trajet à pied (RG14 : détour de 30 %, 5 km/h), même règle que les recommandations.

`total` est le nombre d'offres du cercle. Sans position, les offres sont triées par date et ces deux champs sont absents.
Le frontend n'a donc plus à recalculer distance ni trajet.

## 8. Compter une vue

```http
POST /api/citoyen/offres/<id>/vue
```

Sans corps ni jeton. `204` : vue comptée (total de l'offre et compteur du jour, anonymes). `404` si l'offre n'est pas visible.
Limite : 1000 vues par adresse IP et par 15 minutes (réglable, `VUES_MAX`).
`GET /api/citoyen/offres/<id>` compte encore une vue, par compatibilité : à remplacer par cette route.

## 9. Accueil : `GET /api/citoyen/decouvertes`

Paramètres facultatifs : `latitude` + `longitude` (ensemble), `rayonM` (100–20000, défaut 2000), `taille` (1–30, défaut 10), `langue`.

```json
{ "misEnAvant": [...], "nouveautes": [...], "gratuites": [...], "proches": [...] }
```

- `misEnAvant` : offres sponsorisées (décision de l'administration, éventuellement limitée dans le temps). Chaque offre publique porte aussi `misEnAvant: true|false` pour afficher « Sponsorisé ».
- `nouveautes` : les plus récemment ajoutées ; `gratuites` ; `proches` (vide sans position, triées par distance).
- Avec position, seules les offres du cercle sont retenues et chaque offre a `distanceM` et `trajetMinutes`.

## 10. Écran des catégories : `GET /api/citoyen/offres/synthese`

Mêmes paramètres de position. Renvoie `{ total, categories: [{ code, libelleFr, libelleEn, picto, nombre, gratuites, prixMoyen, proches }] }` (`proches` = offres à moins de 500 m, `prixMoyen` = null si aucune offre payante). Remplace le calcul fait côté application.

## 11. Plusieurs catégories

`GET /api/citoyen/offres?categorie=culture,sport` : une ou plusieurs catégories séparées par des virgules.

## 12. Messages d'erreur en anglais

Envoyer `Accept-Language: en` (ou `?langue=EN`) : `erreur.message` est traduit ; `erreur.code` ne change pas. Sans l'en-tête, le français.
