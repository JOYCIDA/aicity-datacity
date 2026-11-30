import type { ReactNode } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { ShieldX } from 'lucide-react';
import type { Role } from '../api';
import { useAuth } from '../auth';
import { Logo } from './Logo';
import { PiedDePage } from './PiedDePage';

// Pages réservées : sans session, on part vers la connexion en gardant la page demandée.
// role : ENTREPRISE pour l'espace Pro, ADMIN pour l'espace administrateur.
export function Protegee({ children, role = 'ENTREPRISE' }: { children: ReactNode; role?: Role }) {
  const { utilisateur, chargement } = useAuth();
  const { pathname, search } = useLocation();

  if (chargement) {
    return (
      <p className="lecteur-ecran" role="status">
        Chargement…
      </p>
    );
  }
  if (!utilisateur) {
    return <Navigate to={`/connexion?redirect=${encodeURIComponent(pathname + search)}`} replace />;
  }
  if (utilisateur.role === role) return children;
  // Un administrateur qui ouvre l'espace entreprise arrive sur le sien.
  if (utilisateur.role === 'ADMIN') return <Navigate to="/admin" replace />;
  if (role === 'ADMIN') return <EspaceReserveAdmin />;
  return <EspaceReserve />;
}

function EspaceReserveAdmin() {
  return (
    <div className="page-simple">
      <header className="page-simple-entete">
        <Logo />
      </header>
      <main className="page-simple-contenu">
        <ShieldX size={40} aria-hidden="true" className="page-simple-icone" />
        <h1 className="t-titre">Espace réservé à l’administration</h1>
        <p className="t-corps secondaire">
          Cette section sert à vérifier les comptes et les offres publiées sur AiCity. Votre compte n’y a pas accès.
        </p>
        <div className="page-simple-actions">
          <Link to="/" className="bouton bouton-primaire">
            Retour à mon espace
          </Link>
        </div>
      </main>
      <PiedDePage />
    </div>
  );
}

function EspaceReserve() {
  return (
    <div className="page-simple">
      <header className="page-simple-entete">
        <Logo />
      </header>
      <main className="page-simple-contenu">
        <ShieldX size={40} aria-hidden="true" className="page-simple-icone" />
        <h1 className="t-titre">Espace réservé aux entreprises</h1>
        <p className="t-corps secondaire">
          Cette section est accessible uniquement aux entreprises partenaires d’AiCity. Si vous êtes une entreprise,
          connectez-vous avec votre compte entreprise ou créez-en un.
        </p>
        <div className="page-simple-actions">
          <Link to="/connexion" className="bouton bouton-primaire">
            Se connecter
          </Link>
          <Link to="/inscription" className="bouton bouton-secondaire">
            Créer un compte
          </Link>
        </div>
      </main>
      <PiedDePage />
    </div>
  );
}
