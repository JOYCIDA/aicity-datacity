import { LiensLegaux } from './LiensLegaux';

// Pied de page commun à toutes les pages : mention du projet et liens légaux.
export function PiedDePage() {
  return (
    <footer className="pied">
      <p className="t-legende secondaire">© {new Date().getFullYear()} AiCity · Projet DataCity, EFREI Paris</p>
      <LiensLegaux />
    </footer>
  );
}
