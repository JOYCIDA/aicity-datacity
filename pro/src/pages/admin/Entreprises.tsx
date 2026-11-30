import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BadgeCheck, ChevronLeft, ChevronRight, CircleAlert, FileCheck2, FileX2 } from 'lucide-react';
import { admin, ErreurApi, type Entreprise, type Page, type StatutCompte } from '../../api';
import { Alerte } from '../../composants/Alerte';
import { formaterDate } from '../../format';
import { formaterSiret } from '../../siret';

const TAILLE = 20;

// Onglets : la file « À vérifier » d'abord, puis les comptes déjà traités.
// La valeur est gardée dans l'adresse (?statut=…), pour le bouton Retour.
export const ONGLETS_ENTREPRISES: { statut: StatutCompte; libelle: string; vide: string }[] = [
  { statut: 'EN_ATTENTE', libelle: 'À vérifier', vide: 'Aucune demande en attente : tout est à jour.' },
  { statut: 'ACTIF', libelle: 'Actives', vide: 'Aucun compte actif pour le moment.' },
  { statut: 'REFUSE', libelle: 'Refusées', vide: 'Aucune demande refusée.' },
  { statut: 'SUSPENDU', libelle: 'Suspendues', vide: 'Aucun compte suspendu.' },
];

const estStatut = (s: string | null): s is StatutCompte => ONGLETS_ENTREPRISES.some((o) => o.statut === s);

// Contrôle du SIRET dans l'annuaire : icône + texte, jamais la couleur seule.
function EtatSiret({ entreprise }: { entreprise: Entreprise }) {
  if (!entreprise.siret) return <span className="secondaire">Non renseigné</span>;
  return (
    <div className="cellule-pile">
      <span className="chiffres">{formaterSiret(entreprise.siret)}</span>
      {entreprise.siretVerifie ? (
        <span className="t-legende etat-ok">
          <BadgeCheck size={14} aria-hidden="true" />
          Trouvé dans l’annuaire
        </span>
      ) : (
        <span className="t-legende etat-alerte">
          <CircleAlert size={14} aria-hidden="true" />
          Non confirmé
        </span>
      )}
    </div>
  );
}

export default function Entreprises() {
  const [parametres, setParametres] = useSearchParams();
  const brut = parametres.get('statut');
  const statut: StatutCompte = estStatut(brut) ? brut : 'EN_ATTENTE';
  const numero = Math.max(1, Number(parametres.get('page')) || 1);
  const onglet = ONGLETS_ENTREPRISES.find((o) => o.statut === statut)!;

  const [resultat, setResultat] = useState<Page<Entreprise> | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  const charger = useCallback(() => {
    setErreur(null);
    setResultat(null);
    admin
      .entreprises({ statut, page: numero, taille: TAILLE })
      .then(setResultat)
      .catch((err) => setErreur(err instanceof ErreurApi ? err.message : 'Impossible de charger les entreprises.'));
  }, [statut, numero]);

  useEffect(charger, [charger]);

  const allerPage = (p: number) => setParametres({ statut, page: String(p) });

  const total = resultat?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / TAILLE));
  const premier = total === 0 ? 0 : (numero - 1) * TAILLE + 1;
  const dernier = Math.min(numero * TAILLE, total);

  return (
    <div className="page">
      <header className="page-entete">
        <div>
          <h1 className="t-affiche">Entreprises</h1>
          <p className="t-corps secondaire">
            Vérifiez chaque établissement avant qu’il puisse publier : justificatif, numéro SIRET et nom officiel.
          </p>
        </div>
      </header>

      <nav aria-label="Filtrer par statut">
        <ul className="filtres">
          {ONGLETS_ENTREPRISES.map((o) => (
            <li key={o.statut}>
              <button
                type="button"
                className="filtre"
                aria-pressed={statut === o.statut}
                onClick={() => setParametres(o.statut === 'EN_ATTENTE' ? {} : { statut: o.statut })}
              >
                {o.libelle}
                {statut === o.statut && resultat && <span className="filtre-nombre chiffres">{resultat.total}</span>}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      {erreur ? (
        <div className="bloc-vide">
          <Alerte type="erreur">{erreur}</Alerte>
          <button type="button" className="bouton bouton-secondaire" onClick={charger}>
            Réessayer
          </button>
        </div>
      ) : !resultat ? (
        <p className="t-corps secondaire" role="status">
          Chargement des entreprises…
        </p>
      ) : resultat.elements.length === 0 ? (
        <div className="carte bloc-vide">
          <p className="t-sous-titre">{onglet.vide}</p>
        </div>
      ) : (
        <div className="carte tableau-cadre">
          <table className="tableau">
            <caption className="lecteur-ecran">
              Entreprises, onglet {onglet.libelle}, page {numero} sur {pages}
            </caption>
            <thead>
              <tr>
                <th scope="col">Établissement</th>
                <th scope="col">SIRET</th>
                <th scope="col">Justificatif</th>
                <th scope="col">Inscrite le</th>
                <th scope="col">
                  <span className="lecteur-ecran">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {resultat.elements.map((e) => (
                <tr key={e.id}>
                  <td data-libelle="Établissement">
                    <Link to={`/admin/entreprises/${e.id}`} className="lien-offre t-corps-fort">
                      {e.nom}
                    </Link>
                    <p className="t-legende secondaire">
                      {e.typeActivite} · {e.email}
                    </p>
                    {e.motifRefus && (
                      <p className="t-legende motif-refus">
                        <span className="lecteur-ecran">Motif : </span>
                        {e.motifRefus}
                      </p>
                    )}
                  </td>
                  <td data-libelle="SIRET">
                    <EtatSiret entreprise={e} />
                  </td>
                  <td data-libelle="Justificatif">
                    {e.justificatifFourni ? (
                      <span className="etat-ok">
                        <FileCheck2 size={16} aria-hidden="true" />
                        Reçu
                      </span>
                    ) : (
                      <span className="secondaire etat-neutre">
                        <FileX2 size={16} aria-hidden="true" />
                        Pas encore envoyé
                      </span>
                    )}
                  </td>
                  <td data-libelle="Inscrite le" className="chiffres">
                    {formaterDate(e.creeLe)}
                  </td>
                  <td className="cellule-actions">
                    <Link
                      to={`/admin/entreprises/${e.id}`}
                      className={`bouton bouton-petit ${statut === 'EN_ATTENTE' ? 'bouton-primaire' : 'bouton-secondaire'}`}
                      aria-label={`${statut === 'EN_ATTENTE' ? 'Examiner' : 'Voir'} ${e.nom}`}
                    >
                      {statut === 'EN_ATTENTE' ? 'Examiner' : 'Voir'}
                    </Link>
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
            <button
              type="button"
              className="bouton-icone"
              onClick={() => allerPage(numero - 1)}
              disabled={numero <= 1}
              aria-label="Page précédente"
            >
              <ChevronLeft size={20} aria-hidden="true" />
            </button>
            <span className="t-corps chiffres" aria-current="page">
              Page {numero} sur {pages}
            </span>
            <button
              type="button"
              className="bouton-icone"
              onClick={() => allerPage(numero + 1)}
              disabled={numero >= pages}
              aria-label="Page suivante"
            >
              <ChevronRight size={20} aria-hidden="true" />
            </button>
          </div>
        </nav>
      )}
    </div>
  );
}
