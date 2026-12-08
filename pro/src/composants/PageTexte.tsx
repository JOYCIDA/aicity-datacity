import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, type LucideIcon } from 'lucide-react';
import { useAuth } from '../auth';
import { Logo } from './Logo';
import { PiedDePage } from './PiedDePage';

export type Section = { titre: string; texte: ReactNode };

// Page de lecture (vie privée, mentions légales, conditions) : accessible connecté ou non.
export function PageTexte({
  icone: Icone,
  titre,
  intro,
  sections,
  miseAJour,
}: {
  icone: LucideIcon;
  titre: string;
  intro: string;
  sections: Section[];
  miseAJour?: string;
}) {
  const { utilisateur } = useAuth();
  const connecte = utilisateur?.role === 'ENTREPRISE';

  return (
    <div className="page-simple">
      <header className="page-simple-entete">
        <Logo />
        <Link to={connecte ? '/' : '/connexion'} className="lien-fleche">
          <ArrowLeft size={16} aria-hidden="true" />
          {connecte ? 'Retour au tableau de bord' : 'Retour à la connexion'}
        </Link>
      </header>

      <main className="page-lecture">
        <article className="carte vie-privee">
          <header className="vie-privee-entete">
            <Icone size={24} aria-hidden="true" className="vie-privee-icone" />
            <h1 className="t-titre">{titre}</h1>
          </header>
          <p className="t-corps secondaire">{intro}</p>

          {sections.map((s) => (
            <section key={s.titre} className="vie-privee-section">
              <h2 className="t-corps-fort">{s.titre}</h2>
              <p className="t-corps secondaire">{s.texte}</p>
            </section>
          ))}

          {miseAJour && <p className="t-legende secondaire">Dernière mise à jour&nbsp;: {miseAJour}</p>}
        </article>
      </main>

      <PiedDePage />
    </div>
  );
}
