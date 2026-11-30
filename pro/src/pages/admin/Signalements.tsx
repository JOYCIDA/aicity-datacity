import { useCallback, useEffect, useId, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Flag, MessageSquareText } from 'lucide-react';
import { admin, ErreurApi, type MotifSignalement, type Page, type Signalement } from '../../api';
import { Alerte } from '../../composants/Alerte';
import { formaterDateHeure, LIBELLES_STATUT_OFFRE } from '../../format';

const TAILLE = 20;

// Onglets : les signalements à traiter d'abord. La valeur est gardée dans l'adresse (?vue=traites).
const ONGLETS = [
  { traite: false, cle: 'a-traiter', libelle: 'À traiter', vide: 'Aucun signalement à traiter : tout est à jour.' },
  { traite: true, cle: 'traites', libelle: 'Traités', vide: 'Aucun signalement traité pour le moment.' },
] as const;

// Motifs choisis par l'habitant dans l'appli (backend/src/schemas/signalement.schema.ts).
const LIBELLES_MOTIF: Record<MotifSignalement, string> = {
  HORAIRES_ERRONES: 'Horaires erronés',
  PRIX_ERRONE: 'Prix erroné',
  LIEU_INCORRECT: 'Lieu incorrect',
  ANNULEE: 'Activité annulée',
  OFFRE_EXPIREE: 'Offre expirée',
  INFORMATION_ERRONEE: 'Information erronée',
  CONTENU_INAPPROPRIE: 'Contenu inapproprié',
  AUTRE: 'Autre problème',
};

type Message = { type: 'succes' | 'erreur'; texte: string };

function CarteSignalement({ signalement, onBascule }: { signalement: Signalement; onBascule: (m: Message) => void }) {
  const id = useId();
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  const { offre } = signalement;
  const grave = signalement.motif === 'CONTENU_INAPPROPRIE';

  const basculer = async () => {
    setEnCours(true);
    setErreur(null);
    try {
      await admin.traiterSignalement(signalement.id, !signalement.traite);
      onBascule({
        type: 'succes',
        texte: signalement.traite
          ? `Le signalement sur « ${offre.titre} » est de nouveau à traiter.`
          : `Le signalement sur « ${offre.titre} » est marqué comme traité.`,
      });
    } catch (err) {
      setErreur(err instanceof ErreurApi ? err.message : 'L’action n’a pas été enregistrée. Réessayez.');
    } finally {
      setEnCours(false);
    }
  };

  return (
    <article className="carte signalement" aria-labelledby={`${id}-titre`}>
      <div className="signalement-entete">
        <span className={`statut ${grave ? 'statut-signalement-grave' : 'statut-signalement'}`}>
          <Flag size={14} aria-hidden="true" />
          {LIBELLES_MOTIF[signalement.motif]}
        </span>
        <p className="t-legende secondaire">Reçu le {formaterDateHeure(signalement.creeLe)}</p>
      </div>

      <h2 id={`${id}-titre`} className="t-sous-titre">
        <span className="lecteur-ecran">Offre signalée : </span>
        {offre.titre}
      </h2>
      <p className="t-legende secondaire">Offre {LIBELLES_STATUT_OFFRE[offre.statut].toLowerCase()}</p>

      {signalement.commentaire ? (
        <blockquote className="signalement-commentaire t-corps texte-long">
          <MessageSquareText size={16} aria-hidden="true" />
          <span>
            <span className="lecteur-ecran">Commentaire de l’habitant : </span>
            {signalement.commentaire}
          </span>
        </blockquote>
      ) : (
        <p className="t-corps secondaire">Pas de commentaire.</p>
      )}

      {erreur && <Alerte type="erreur">{erreur}</Alerte>}

      <div className="moderation-actions">
        <button
          type="button"
          className={`bouton ${signalement.traite ? 'bouton-secondaire' : 'bouton-primaire'}`}
          onClick={basculer}
          disabled={enCours}
          aria-busy={enCours}
        >
          {enCours ? 'Enregistrement…' : signalement.traite ? 'Remettre à traiter' : 'Marquer comme traité'}
        </button>
      </div>
    </article>
  );
}

export default function Signalements() {
  const [parametres, setParametres] = useSearchParams();
  const onglet = parametres.get('vue') === 'traites' ? ONGLETS[1] : ONGLETS[0];
  const numero = Math.max(1, Number(parametres.get('page')) || 1);

  const [resultat, setResultat] = useState<Page<Signalement> | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [message, setMessage] = useState<Message | null>(null);

  const charger = useCallback(() => {
    setErreur(null);
    setResultat(null);
    admin
      .signalements({ traite: onglet.traite, page: numero, taille: TAILLE })
      .then(setResultat)
      .catch((err) => setErreur(err instanceof ErreurApi ? err.message : 'Impossible de charger les signalements.'));
  }, [onglet.traite, numero]);

  useEffect(charger, [charger]);

  const filtrer = (cle: string) => {
    setMessage(null);
    setParametres(cle === 'traites' ? { vue: cle } : {});
  };

  const allerPage = (p: number) => setParametres({ ...(onglet.traite ? { vue: 'traites' } : {}), page: String(p) });

  // Signalement basculé : il change d'onglet, le message reste en haut de la page.
  const retirer = (signalementId: string, m: Message) => {
    setMessage(m);
    setResultat((r) => r && { ...r, elements: r.elements.filter((s) => s.id !== signalementId), total: Math.max(0, r.total - 1) });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const total = resultat?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / TAILLE));
  const premier = total === 0 ? 0 : (numero - 1) * TAILLE + 1;
  const dernier = Math.min(numero * TAILLE, total);

  return (
    <div className="page">
      <header className="page-entete">
        <div>
          <h1 className="t-affiche">Signalements</h1>
          <p className="t-corps secondaire">
            Problèmes remontés par les habitants sur une offre (horaires, prix, lieu…). Les signalements sont anonymes.
          </p>
        </div>
      </header>

      <nav aria-label="Filtrer les signalements">
        <ul className="filtres">
          {ONGLETS.map((o) => (
            <li key={o.cle}>
              <button type="button" className="filtre" aria-pressed={onglet.cle === o.cle} onClick={() => filtrer(o.cle)}>
                {o.libelle}
                {onglet.cle === o.cle && resultat && <span className="filtre-nombre chiffres">{resultat.total}</span>}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <div aria-live="polite">{message && <Alerte type={message.type}>{message.texte}</Alerte>}</div>

      {erreur ? (
        <div className="bloc-vide">
          <Alerte type="erreur">{erreur}</Alerte>
          <button type="button" className="bouton bouton-secondaire" onClick={charger}>
            Réessayer
          </button>
        </div>
      ) : !resultat ? (
        <p className="t-corps secondaire" role="status">
          Chargement des signalements…
        </p>
      ) : resultat.elements.length === 0 ? (
        <div className="carte bloc-vide">
          <p className="t-sous-titre">{onglet.vide}</p>
        </div>
      ) : (
        <div className="moderation-liste">
          <p className="lecteur-ecran">
            {onglet.libelle} : {total} signalement{total > 1 ? 's' : ''}, page {numero} sur {pages}.
          </p>
          {resultat.elements.map((s) => (
            <CarteSignalement key={s.id} signalement={s} onBascule={(m) => retirer(s.id, m)} />
          ))}
        </div>
      )}

      {resultat && total > TAILLE && (
        <nav className="pagination" aria-label="Pages">
          <p className="t-legende secondaire chiffres">
            {premier}–{dernier} sur {total}
          </p>
          <div className="pagination-boutons">
            <button type="button" className="bouton-icone" onClick={() => allerPage(numero - 1)} disabled={numero <= 1} aria-label="Page précédente">
              <ChevronLeft size={20} aria-hidden="true" />
            </button>
            <span className="t-corps chiffres" aria-current="page">
              Page {numero} sur {pages}
            </span>
            <button type="button" className="bouton-icone" onClick={() => allerPage(numero + 1)} disabled={numero >= pages} aria-label="Page suivante">
              <ChevronRight size={20} aria-hidden="true" />
            </button>
          </div>
        </nav>
      )}
    </div>
  );
}
