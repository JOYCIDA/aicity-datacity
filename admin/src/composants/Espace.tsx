import { NavLink, Outlet } from 'react-router-dom';
import { Building2, DatabaseZap, Flag, LogOut, Monitor, ScrollText, ShieldCheck, type LucideIcon } from 'lucide-react';
import { useAuth } from '../auth';
import { Logo } from './Logo';
import { PiedDePage } from './PiedDePage';

type Entree = { chemin: string; libelle: string; icone: LucideIcon };

// Seules les pages déjà construites figurent dans le menu : jamais de lien vers une page vide.
const MENU: Entree[] = [
  { chemin: '/entreprises', libelle: 'Entreprises', icone: Building2 },
  { chemin: '/offres', libelle: 'Offres', icone: ShieldCheck },
  { chemin: '/signalements', libelle: 'Signalements', icone: Flag },
  { chemin: '/journal', libelle: 'Journal', icone: ScrollText },
  { chemin: '/bornes', libelle: 'Bornes', icone: Monitor },
  { chemin: '/imports', libelle: 'Imports', icone: DatabaseZap },
];

// Initiales de l'adresse e-mail dans la pastille (« moderation@aicity.fr » → « M »).
const initiale = (email: string) => (email[0] ?? '?').toUpperCase();

// Mise en page de l'espace connecté : barre latérale + contenu.
export function Espace() {
  const { utilisateur, fermerSession } = useAuth();
  const email = utilisateur?.email ?? '';

  return (
    <div className="espace">
      <a href="#contenu" className="lien-evitement">
        Aller au contenu
      </a>
      <aside className="barre">
        <div className="barre-logo">
          <Logo />
        </div>
        <nav aria-label="Navigation principale">
          <ul className="menu">
            {MENU.map(({ chemin, libelle, icone: Icone }) => (
              <li key={chemin}>
                <NavLink to={chemin} className="menu-lien">
                  <Icone size={20} aria-hidden="true" />
                  {libelle}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="barre-compte">
          <span className="pastille" aria-hidden="true">
            {initiale(email)}
          </span>
          <div className="barre-compte-texte">
            <p className="t-corps-fort">Administration</p>
            <p className="t-legende secondaire">{email}</p>
          </div>
          <button type="button" className="bouton-icone" onClick={fermerSession} aria-label="Se déconnecter" title="Se déconnecter">
            <LogOut size={20} aria-hidden="true" />
          </button>
        </div>
      </aside>
      <div className="espace-colonne">
        <main id="contenu" className="espace-contenu" tabIndex={-1}>
          <Outlet />
        </main>
        <PiedDePage />
      </div>
    </div>
  );
}
