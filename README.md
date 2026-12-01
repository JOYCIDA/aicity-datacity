# AiCity

**Trouve une activité près de toi en moins de 2 minutes.**

AiCity aide les habitants et les visiteurs de Paris à trouver une sortie adaptée à l'instant : combien de temps ils ont, leur budget, ce qui leur plaît. L'appli répond par quelques activités proches, expliquées et classées, sans demander de créer un compte. Elle fonctionne sur téléphone et sur des bornes installées dans la ville.

Projet réalisé pour le challenge DataCity de l'EFREI.

## Les quatre parties

| Dossier | Pour qui | Rôle | Technologies |
|---|---|---|---|
| [`frontend/`](frontend/) | habitants, visiteurs | appli citoyen : téléphone, web et borne | Expo (React Native), TypeScript |
| [`pro/`](pro/) | entreprises | AiCity Pro : publier et suivre ses offres, voir ses statistiques | React, Vite, TypeScript |
| [`admin/`](admin/) | équipe AiCity | validation des entreprises, modération des offres et des photos, signalements, imports, bornes | React, Vite, TypeScript |
| [`backend/`](backend/) | les trois applis | API, recommandations, imports de données publiques | Express 5, TypeScript, Prisma, PostgreSQL |

Chaque appli parle uniquement au backend. AiCity Pro et l'administration sont deux sites séparés, chacun avec sa propre page de connexion.

## Ce que fait l'appli citoyen

1. Quelques questions courtes : le temps disponible, le budget, les envies (avec une réponse libre « Autre… »).
2. Des recommandations proches de la position de l'utilisateur, avec la distance, le temps de trajet et la raison du choix.
3. Une fiche par activité : photos, horaires, tarif, adresse, carte et source de l'information.
4. En français ou en anglais, au choix.
5. Sans compte par défaut. Un compte facultatif (numéro de téléphone) garde les préférences et les favoris.

Sur une borne, la session se termine seule après 3 minutes d'inactivité, pour que la personne suivante reparte de zéro.

## D'où viennent les activités

- **Données publiques**, importées chaque nuit par le backend : Paris Open Data (« Que faire à Paris ? »), OpenAgenda et data.gouv.fr.
- **Entreprises** : elles publient leurs offres depuis AiCity Pro, avec jusqu'à 5 photos. L'équipe AiCity vérifie chaque offre avant qu'elle soit proposée aux habitants.

## Lancer le projet en local

Il faut Node.js (version 22 ou plus) et PostgreSQL (version 15 ou plus).

| Appli | Commande, dans son dossier | Adresse |
|---|---|---|
| backend | `npm install` puis `npm run dev` | http://localhost:4000/api/sante |
| appli citoyen | `npm install` puis `npx expo start` | Expo Go sur le téléphone, ou la touche `w` pour le web |
| AiCity Pro | `npm install` puis `npm run dev` | http://localhost:5173 |
| administration | `npm install` puis `npm run dev` | http://localhost:5174 |

Démarrer le backend en premier. Sa configuration (base de données, secret des jetons, compte administrateur) est décrite dans [`backend/README.md`](backend/README.md) et dans `backend/.env.example`.

Points à vérifier :

- **CORS** : dans le `.env` du backend, `CORS_ORIGINS` doit contenir l'adresse de chaque appli web, par exemple `http://localhost:5173,http://localhost:5174,http://localhost:8081`.
- **Appli citoyen sur un téléphone** : le téléphone ne connaît pas `localhost`. Créer `frontend/.env.local` avec l'adresse IP du PC sur le Wi-Fi :

  ```
  EXPO_PUBLIC_API_URL=http://192.168.1.20:4000/api
  ```

  Après un changement de ce fichier ou de dépendances, relancer avec `npx expo start -c`.
- **Compte administrateur** : il est créé par `npm run seed` (dans `backend/`) à partir de `ADMIN_EMAIL` et `ADMIN_MOT_DE_PASSE`.

## Documentation

- [`backend/docs/api-mobile.md`](backend/docs/api-mobile.md) : l'API utilisée par l'appli citoyen.
- [`backend/docs/api-entreprise.md`](backend/docs/api-entreprise.md) : l'API d'AiCity Pro.
- [`docs/api-aicity/`](docs/api-aicity/) : collection de requêtes pour tester l'API, classées par parcours.
- [`pro/README.md`](pro/README.md) et [`admin/README.md`](admin/README.md) : détails des deux sites web.

## Vie privée

- Sans compte, aucune donnée personnelle n'est demandée. La position sert seulement à calculer les distances. Si elle est refusée, l'appli se place au centre de Paris.
- Avec un compte, l'habitant peut télécharger ses données ou supprimer son compte depuis l'appli. La suppression efface préférences, favoris et historique.
- Les photos envoyées par les entreprises sont débarrassées de leurs informations cachées (position GPS, appareil) avant d'être publiées.

## Équipe

- **joyce** : appli citoyen, AiCity Pro, administration.
- **Alceo** : backend.
- **Alceo** : design et maquettes.
