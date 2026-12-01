import { NavLink, Outlet } from 'react-router-dom';
import { Building2, CircleUserRound, Flag, LayoutDashboard, LogOut, Monitor, ScrollText, ShieldCheck, Tag, type LucideIcon } from 'lucide-react';
import { useAuth } from '../auth';
import { Logo } from './Logo';
import { PiedDePage } from './PiedDePage';

type Entree = { chemin: string; libelle: string; icone: LucideIcon; exact?: boolean };

// Seules les pages déjà construites figurent dans le menu : jamais de lien vers une page vide.
const MENU: Entree[] = [
  { chemin: '/', libelle: 'Tableau de bord', icone: LayoutDashboard, exact: true },
  { chemin: '/offres', libelle: 'Mes offres', icone: Tag },
  { chemin: '/compte', libelle: 'Mon compte', icone: CircleUserRound },
];

const MENU_ADMIN: Entree[] = [
  { chemin: '/admin/entreprises', libelle: 'Entreprises', icone: Building2 },
  { chemin: '/admin/offres', libelle: 'Offres', icone: ShieldCheck },
  { chemin: '/admin/signalements', libelle: 'Signalements', icone: Flag },
  { chemin: '/admin/journal', libelle: 'Journal', icone: ScrollText },
  { chemin: '/admin/bornes', libelle: 'Bornes', icone: Monitor },
];

// Initiales affichées dans la pastille de l'entreprise (« Musée Exemple » → « ME »).
function initiales(nom: string) {
  return nom
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((mot) => mot[0]!.toUpperCase())
    .join('');
}

export function EspacePro() {
  const { utilisateur } = useAuth();
  return <Espace menu={MENU} espace="Pro" nom={utilisateur?.entreprise?.nom ?? utilisateur?.email ?? ''} />;
}

// Même mise en page que l'espace entreprise, avec le menu de l'administration.
export function EspaceAdmin() {
  return <Espace menu={MENU_ADMIN} espace="Admin" nom="Administration" />;
}

function Espace({ menu, espace, nom }: { menu: Entree[]; espace: 'Pro' | 'Admin'; nom: string }) {
  const { utilisateur, fermerSession } = useAuth();

  return (
    <div className="espace">
      <a href="#contenu" className="lien-evitement">
        Aller au contenu
      </a>
      <aside className="barre">
        <div className="barre-logo">
          <Logo espace={espace} />
        </div>
        <nav aria-label="Navigation principale">
          <ul className="menu">
            {menu.map(({ chemin, libelle, icone: Icone, exact }) => (
              <li key={chemin}>
                <NavLink to={chemin} end={exact} className="menu-lien">
                  <Icone size={20} aria-hidden="true" />
                  {libelle}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="barre-compte">
          <span className="pastille" aria-hidden="true">
            {initiales(nom)}
          </span>
          <div className="barre-compte-texte">
            <p className="t-corps-fort">{nom}</p>
            <p className="t-legende secondaire">{utilisateur?.email}</p>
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
