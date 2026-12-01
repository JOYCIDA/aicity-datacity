import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../auth';

// Pages réservées : sans session administrateur, on part vers la connexion en gardant la page demandée.
// Un autre compte ne peut pas ouvrir de session ici (voir Connexion), donc seul ADMIN arrive jusqu'ici.
export function Protegee({ children }: { children: ReactNode }) {
  const { utilisateur, chargement } = useAuth();
  const { pathname, search } = useLocation();

  if (chargement) {
    return (
      <p className="lecteur-ecran" role="status">
        Chargement…
      </p>
    );
  }
  if (utilisateur?.role !== 'ADMIN') {
    return <Navigate to={`/connexion?redirect=${encodeURIComponent(pathname + search)}`} replace />;
  }
  return children;
}
