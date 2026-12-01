import { useCallback, useEffect, useId, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Building2, ChevronLeft, ChevronRight, Tag } from 'lucide-react';
import { admin, ErreurApi, type DecisionEntreprise, type EntreeJournal, type Page } from '../../api';
import { Alerte } from '../../composants/Alerte';
import { formaterDateHeure } from '../../format';

const TAILLE = 30;

// Filtres par décision ; la valeur est gardée dans l'adresse (?decision=…&du=…&au=…).
const FILTRES: { decision: DecisionEntreprise | null; libelle: string }[] = [
  { decision: null, libelle: 'Toutes' },
  { decision: 'VALIDE', libelle: 'Validations' },
  { decision: 'REFUSE', libelle: 'Refus' },
  { decision: 'SUSPENDU', libelle: 'Suspensions' },
  { decision: 'REACTIVE', libelle: 'Réactivations' },
];

const estDecision = (s: string | null): s is DecisionEntreprise => FILTRES.some((f) => f.decision === s);
const estDate = (s: string | null): s is string => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);

// Le libellé dépend de ce qui a été décidé : une offre est publiée, un compte est validé.
function libelleDecision(e: EntreeJournal) {
  switch (e.decision) {
    case 'VALIDE':
      return e.entreprise ? 'Compte validé' : e.offre ? 'Offre publiée' : 'Validation';
    case 'REFUSE':
      return e.entreprise ? 'Inscription refusée' : e.offre ? 'Offre refusée' : 'Refus';
    case 'SUSPENDU':
      return 'Compte suspendu';
    case 'REACTIVE':
      return 'Compte réactivé';
  }
}

const classeDecision = (d: DecisionEntreprise) => (d === 'VALIDE' || d === 'REACTIVE' ? 'statut-actif' : 'statut-suspendu');

function Cible({ entree }: { entree: EntreeJournal }) {
  if (entree.entreprise) {
    return (
      <span className="journal-cible">
        <Building2 size={16} aria-hidden="true" />
        <span className="lecteur-ecran">Entreprise : </span>
        <Link to={`/admin/entreprises/${entree.entreprise.id}`} className="lien-offre t-corps-fort">
          {entree.entreprise.nom}
        </Link>
      </span>
    );
  }
  if (entree.offre) {
    return (
      <span className="journal-cible">
        <Tag size={16} aria-hidden="true" />
        <span className="lecteur-ecran">Offre : </span>
        <span className="t-corps-fort">{entree.offre.titre}</span>
      </span>
    );
  }
  // Offre ou entreprise supprimée depuis : la décision reste au journal.
  return <span className="secondaire">Supprimée depuis</span>;
}

export default function Journal() {
  const id = useId();
  const [parametres, setParametres] = useSearchParams();
  const brut = parametres.get('decision');
  const decision = estDecision(brut) ? brut : null;
  const du = estDate(parametres.get('du')) ? parametres.get('du')! : '';
  const au = estDate(parametres.get('au')) ? parametres.get('au')! : '';
  const numero = Math.max(1, Number(parametres.get('page')) || 1);

  const [saisieDu, setSaisieDu] = useState(du);
  const [saisieAu, setSaisieAu] = useState(au);
  const [erreurPeriode, setErreurPeriode] = useState<string | null>(null);
  const [resultat, setResultat] = useState<Page<EntreeJournal> | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  // Les dates de l'adresse sont des jours entiers, à l'heure de Paris : du 00:00 au 23:59:59.
  const charger = useCallback(() => {
    setErreur(null);
    setResultat(null);
    admin
      .journal({
        decision,
        du: du ? new Date(`${du}T00:00:00`).toISOString() : null,
        au: au ? new Date(`${au}T23:59:59.999`).toISOString() : null,
        page: numero,
        taille: TAILLE,
      })
      .then(setResultat)
      .catch((err) => setErreur(err instanceof ErreurApi ? err.message : 'Impossible de charger le journal.'));
  }, [decision, du, au, numero]);

  useEffect(charger, [charger]);

  // Construit l'adresse sans les valeurs vides (et revient à la page 1).
  const appliquer = (valeurs: { decision?: string | null; du?: string; au?: string; page?: number }) => {
    const suivant = { decision, du, au, page: 1, ...valeurs };
    const p: Record<string, string> = {};
    if (suivant.decision) p.decision = suivant.decision;
    if (suivant.du) p.du = suivant.du;
    if (suivant.au) p.au = suivant.au;
    if (suivant.page > 1) p.page = String(suivant.page);
    setParametres(p);
  };

  const filtrerPeriode = (ev: FormEvent) => {
    ev.preventDefault();
    if (saisieDu && saisieAu && saisieDu > saisieAu) {
      setErreurPeriode('La date de début doit précéder la date de fin.');
      return;
    }
    setErreurPeriode(null);
    appliquer({ du: saisieDu, au: saisieAu });
  };

  const effacerPeriode = () => {
    setSaisieDu('');
    setSaisieAu('');
    setErreurPeriode(null);
    appliquer({ du: '', au: '' });
  };

  const total = resultat?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / TAILLE));
  const premier = total === 0 ? 0 : (numero - 1) * TAILLE + 1;
  const dernier = Math.min(numero * TAILLE, total);
  const filtre = FILTRES.find((f) => f.decision === decision)!;

  return (
    <div className="page">
      <header className="page-entete">
        <div>
          <h1 className="t-affiche">Journal de modération</h1>
          <p className="t-corps secondaire">
            Toutes les décisions prises sur les comptes et les offres, avec leur motif et l’administrateur qui les a prises.
          </p>
        </div>
      </header>

      <nav aria-label="Filtrer par décision">
        <ul className="filtres">
          {FILTRES.map((f) => (
            <li key={f.libelle}>
              <button type="button" className="filtre" aria-pressed={decision === f.decision} onClick={() => appliquer({ decision: f.decision })}>
                {f.libelle}
                {decision === f.decision && resultat && <span className="filtre-nombre chiffres">{resultat.total}</span>}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <form className="journal-periode" onSubmit={filtrerPeriode} noValidate aria-label="Filtrer par période">
        <div className="champ">
          <label htmlFor={`${id}-du`} className="champ-libelle">
            Du
          </label>
          <input id={`${id}-du`} type="date" value={saisieDu} max={saisieAu || undefined} onChange={(e) => setSaisieDu(e.target.value)} className="champ-date" />
        </div>
        <div className="champ">
          <label htmlFor={`${id}-au`} className="champ-libelle">
            Au
          </label>
          <input id={`${id}-au`} type="date" value={saisieAu} min={saisieDu || undefined} onChange={(e) => setSaisieAu(e.target.value)} className="champ-date" />
        </div>
        <div className="journal-periode-boutons">
          <button type="submit" className="bouton bouton-secondaire">
            Filtrer
          </button>
          {(du || au) && (
            <button type="button" className="lien-bouton" onClick={effacerPeriode}>
              Toute la période
            </button>
          )}
        </div>
      </form>
      {erreurPeriode && <Alerte type="erreur">{erreurPeriode}</Alerte>}

      {erreur ? (
        <div className="bloc-vide">
          <Alerte type="erreur">{erreur}</Alerte>
          <button type="button" className="bouton bouton-secondaire" onClick={charger}>
            Réessayer
          </button>
        </div>
      ) : !resultat ? (
        <p className="t-corps secondaire" role="status">
          Chargement du journal…
        </p>
      ) : resultat.elements.length === 0 ? (
        <div className="carte bloc-vide">
          <p className="t-sous-titre">{du || au || decision ? 'Aucune décision ne correspond à ces filtres.' : 'Aucune décision pour le moment.'}</p>
        </div>
      ) : (
        <div className="carte tableau-cadre">
          <table className="tableau">
            <caption className="lecteur-ecran">
              Journal de modération, {filtre.libelle.toLowerCase()}, page {numero} sur {pages}
            </caption>
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Décision</th>
                <th scope="col">Concerne</th>
                <th scope="col">Motif</th>
                <th scope="col">Par</th>
              </tr>
            </thead>
            <tbody>
              {resultat.elements.map((e) => (
                <tr key={e.id}>
                  <td data-libelle="Date" className="chiffres journal-date">
                    {formaterDateHeure(e.creeLe)}
                  </td>
                  <td data-libelle="Décision">
                    <span className={`statut ${classeDecision(e.decision)}`}>{libelleDecision(e)}</span>
                  </td>
                  <td data-libelle="Concerne">
                    <Cible entree={e} />
                  </td>
                  <td data-libelle="Motif" className="journal-motif">
                    {e.motif ? <span className="texte-long">{e.motif}</span> : <span className="secondaire">—</span>}
                  </td>
                  <td data-libelle="Par" className="t-legende secondaire">
                    {e.admin.email}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {resultat && total > TAILLE && (
        <nav className="pagination" aria-label="Pages">
          <p className="t-legende secondaire chiffres">
            {premier}–{dernier} sur {total}
          </p>
          <div className="pagination-boutons">
            <button type="button" className="bouton-icone" onClick={() => appliquer({ page: numero - 1 })} disabled={numero <= 1} aria-label="Page précédente">
              <ChevronLeft size={20} aria-hidden="true" />
            </button>
            <span className="t-corps chiffres" aria-current="page">
              Page {numero} sur {pages}
            </span>
            <button type="button" className="bouton-icone" onClick={() => appliquer({ page: numero + 1 })} disabled={numero >= pages} aria-label="Page suivante">
              <ChevronRight size={20} aria-hidden="true" />
            </button>
          </div>
        </nav>
      )}
    </div>
  );
}
