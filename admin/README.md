# AiCity Admin

Espace web de l'administration AiCity : validation des comptes entreprise, modération des offres, signalements des habitants, journal des décisions et supervision des bornes. Site séparé d'AiCity Pro (`pro/`, les entreprises) et de l'appli citoyen (`frontend/`), avec sa propre page de connexion : seuls les comptes au rôle `ADMIN` y ouvrent une session.

Technologies : React, Vite, TypeScript, React Router. Mêmes polices et même système visuel qu'AiCity Pro.

## Lancer en local

1. Démarrer le backend (`backend/`) avec `npm run dev`, sur le port 4000. Son `CORS_ORIGINS` doit contenir `http://localhost:5174`.
2. Dans ce dossier :

```powershell
npm install
npm run dev
```

3. Ouvrir http://localhost:5174 et se connecter avec un compte administrateur.

Pour utiliser une autre API, copier `.env.example` en `.env.local` et changer `VITE_API_URL`.

## Organisation

- `src/api.ts` : connexion et routes `/admin` du backend, jeton, erreurs.
- `src/auth.tsx` : session de l'administrateur connecté.
- `src/composants/` : éléments réutilisables (champ, alerte, logo, mise en page).
- `src/pages/` : une page par écran (connexion, entreprises, offres, signalements, journal, bornes).
- `src/styles.css` : couleurs, échelle typographique et composants, communs avec AiCity Pro.
