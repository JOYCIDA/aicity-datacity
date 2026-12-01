import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { KeyRound, ScrollText, ShieldCheck } from 'lucide-react';
import { api, ErreurApi } from '../api';
import { useAuth } from '../auth';
import { Alerte } from '../composants/Alerte';
import { Champ } from '../composants/Champ';
import { Logo } from '../composants/Logo';

type Probleme = { type: 'erreur' | 'alerte'; texte: string };

// Après connexion, on revient sur la page demandée (?redirect=/offres) si elle est interne.
function destination(redirect: string | null) {
  return redirect && redirect.startsWith('/') && !redirect.startsWith('//') && !redirect.startsWith('/connexion') ? redirect : '/';
}

const ATOUTS = [
  { icone: ShieldCheck, titre: 'Accès réservé', texte: 'Seuls les comptes administrateur ouvrent une session ici.' },
  { icone: ScrollText, titre: 'Décisions tracées', texte: 'Chaque validation, refus ou suspension est inscrit au journal.' },
];

export default function Connexion() {
  const { utilisateur, sessionExpiree, ouvrirSession } = useAuth();
  const navigate = useNavigate();
  const [parametres] = useSearchParams();
  const [email, setEmail] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [enCours, setEnCours] = useState(false);
  const [probleme, setProbleme] = useState<Probleme | null>(null);

  if (utilisateur?.role === 'ADMIN') return <Navigate to={destination(parametres.get('redirect'))} replace />;

  const envoyer = async (e: FormEvent) => {
    e.preventDefault();
    setProbleme(null);
    if (email.trim() === '' || motDePasse === '') {
      setProbleme({ type: 'erreur', texte: 'Renseignez votre adresse e-mail et votre mot de passe.' });
      return;
    }
    setEnCours(true);
    try {
      const { token, utilisateur: compte } = await api.connexion(email, motDePasse);
      // Compte entreprise ou citoyen : aucune session n'est ouverte dans l'administration.
      if (compte.role !== 'ADMIN') {
        setProbleme({
          type: 'alerte',
          texte: 'Ce compte n’a pas accès à l’administration. Les entreprises se connectent sur AiCity Pro.',
        });
        return;
      }
      await ouvrirSession(token);
      navigate(destination(parametres.get('redirect')), { replace: true });
    } catch (err) {
      const texte =
        err instanceof ErreurApi && err.statut === 401
          ? 'Identifiants invalides. Vérifiez votre e-mail et votre mot de passe.'
          : err instanceof ErreurApi && err.statut === 429
            ? 'Trop de tentatives. Réessayez dans quelques minutes.'
            : err instanceof ErreurApi
              ? err.message
              : 'Une erreur est survenue. Réessayez dans quelques instants.';
      setProbleme({ type: 'erreur', texte });
    } finally {
      setEnCours(false);
    }
  };

  return (
    <div className="auth">
      <aside className="auth-marque">
        <Logo surNuit />
        <div>
          <p className="t-titre">Administration AiCity</p>
          <p className="t-corps secondaire" style={{ marginTop: 'var(--e-s)' }}>
            Comptes entreprise, modération des offres, signalements des habitants et bornes de la ville.
          </p>
        </div>
        <ul className="auth-atouts">
          {ATOUTS.map(({ icone: Icone, titre, texte }) => (
            <li key={titre}>
              <Icone size={20} aria-hidden="true" />
              <div>
                <p className="t-corps-fort">{titre}</p>
                <p className="t-legende secondaire">{texte}</p>
              </div>
            </li>
          ))}
        </ul>
        <p className="auth-pied t-legende secondaire">Projet DataCity · EFREI Paris</p>
      </aside>
      <main className="auth-principal">
        <div className="auth-colonne">
          <div>
            <h1 className="t-affiche">Se connecter</h1>
            <p className="t-corps secondaire" style={{ marginTop: 'var(--e-s)' }}>
              Accédez à l’espace d’administration AiCity.
            </p>
          </div>

          {sessionExpiree && !probleme && <Alerte type="info">Votre session a expiré. Reconnectez-vous.</Alerte>}
          {probleme && <Alerte type={probleme.type}>{probleme.texte}</Alerte>}

          <form className="carte formulaire" onSubmit={envoyer} noValidate>
            <Champ
              libelle="Adresse e-mail"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Champ
              libelle="Mot de passe"
              type="password"
              autoComplete="current-password"
              required
              value={motDePasse}
              onChange={(e) => setMotDePasse(e.target.value)}
            />
            <button type="submit" className="bouton bouton-primaire bouton-large" disabled={enCours} aria-busy={enCours}>
              {enCours ? 'Connexion…' : 'Se connecter'}
            </button>
            <p className="t-legende secondaire connexion-aide">
              <KeyRound size={16} aria-hidden="true" />
              Les comptes administrateur sont créés par l’équipe technique. Mot de passe oublié : contactez-la.
            </p>
          </form>
        </div>
      </main>
    </div>
  );
}
