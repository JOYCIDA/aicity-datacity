import { useCallback, useEffect, useId, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Play, RefreshCw } from 'lucide-react';
import {
  admin,
  ErreurApi,
  type EtatSourceImport,
  type Page,
  type RapportImport,
  type SourceImport,
  type StatutImport,
} from '../api';
import { Alerte } from '../composants/Alerte';
import { formaterDateHeure } from '../format';

const TAILLE = 20;
// Pendant un import, la page se met à jour toute seule à ce rythme.
const RAFRAICHISSEMENT_MS = 5000;

const NOMS_SOURCE: Record<SourceImport, string> = {
  PARIS_OPEN_DATA: 'Paris Open Data',
  OPENAGENDA: 'OpenAgenda',
  DATA_GOUV: 'data.gouv.fr',
};

const ETATS_IMPORT: Record<StatutImport, { libelle: string; classe: string }> = {
  EN_COURS: { libelle: 'En cours', classe: 'statut-en_attente' },
  TERMINE: { libelle: 'Terminé', classe: 'statut-actif' },
  ECHEC: { libelle: 'Échec', classe: 'statut-suspendu' },
};

// Filtres de l'historique ; la valeur est gardée dans l'adresse (?source=…).
const FILTRES: { source: SourceImport | null; libelle: string }[] = [
  { source: null, libelle: 'Toutes' },
  { source: 'PARIS_OPEN_DATA', libelle: NOMS_SOURCE.PARIS_OPEN_DATA },
  { source: 'OPENAGENDA', libelle: NOMS_SOURCE.OPENAGENDA },
  { source: 'DATA_GOUV', libelle: NOMS_SOURCE.DATA_GOUV },
];

const estSource = (s: string | null): s is SourceImport => FILTRES.some((f) => f.source === s);

type Message = { type: 'succes' | 'erreur'; texte: string };

// « 45 s », « 3 min 12 s », « 1 h 05 min » ; rien tant que l'import n'est pas fini.
function duree(r: RapportImport) {
  if (!r.finLe) return null;
  const s = Math.max(0, Math.round((new Date(r.finLe).getTime() - new Date(r.debutLe).getTime()) / 1000));
  if (s < 60) return `${s} s`;
  const min = Math.floor(s / 60);
  if (min < 60) return `${min} min ${String(s % 60).padStart(2, '0')} s`;
  return `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')} min`;
}

function etatSource(s: EtatSourceImport) {
  if (s.dernier?.statut === 'EN_COURS') return { libelle: 'Import en cours', classe: 'statut-en_attente' };
  if (s.alerte) return { libelle: 'À surveiller', classe: 'statut-suspendu' };
  return { libelle: 'À jour', classe: 'statut-actif' };
}

function CarteSource({ etat, onLance }: { etat: EtatSourceImport; onLance: (m: Message) => void }) {
  const id = useId();
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const { dernier, dernierSucces } = etat;
  const nom = NOMS_SOURCE[etat.source];
  const importEnCours = dernier?.statut === 'EN_COURS';
  const badge = etatSource(etat);

  const lancer = async () => {
    setEnCours(true);
    setErreur(null);
    try {
      await admin.lancerImport(etat.code);
      onLance({ type: 'succes', texte: `Import ${nom} lancé. Le résultat s’affichera ici dès qu’il sera terminé.` });
    } catch (err) {
      setErreur(
        err instanceof ErreurApi && err.statut === 409 && etat.configuree
          ? 'Un import de cette source est déjà en cours. Attendez qu’il se termine.'
          : err instanceof ErreurApi
            ? err.message
            : 'L’import n’a pas pu être lancé. Réessayez.',
      );
    } finally {
      setEnCours(false);
    }
  };

  return (
    <article className="carte import-source" aria-labelledby={`${id}-titre`}>
      <div className="borne-entete">
        <h2 id={`${id}-titre`} className="t-sous-titre">
          {nom}
        </h2>
        <span className={`statut ${badge.classe}`}>{badge.libelle}</span>
      </div>

      {etat.alerte && !importEnCours && (
        <Alerte type="alerte">
          {etat.alerte}
          {dernier?.statut === 'ECHEC' && dernier.message ? ` : ${dernier.message}` : '.'}
        </Alerte>
      )}

      <dl className="borne-infos">
        <div>
          <dt className="t-legende secondaire">Dernier import</dt>
          <dd className="t-corps-fort">
            {dernier ? (
              <>
                {formaterDateHeure(dernier.debutLe)}
                {duree(dernier) && <span className="t-legende secondaire"> · {duree(dernier)}</span>}
              </>
            ) : (
              'Jamais'
            )}
          </dd>
        </div>
        <div>
          <dt className="t-legende secondaire">Dernier import réussi</dt>
          <dd className="t-corps-fort">{dernierSucces ? formaterDateHeure(dernierSucces.debutLe) : 'Jamais'}</dd>
        </div>
      </dl>

      {dernierSucces && (
        <dl className="import-chiffres" aria-label="Résultat du dernier import réussi">
          <div>
            <dt className="t-legende secondaire">Créées</dt>
            <dd className="t-titre chiffres">{dernierSucces.nbCrees}</dd>
          </div>
          <div>
            <dt className="t-legende secondaire">Mises à jour</dt>
            <dd className="t-titre chiffres">{dernierSucces.nbMisAJour}</dd>
          </div>
          <div>
            <dt className="t-legende secondaire">Rejetées</dt>
            <dd className="t-titre chiffres">{dernierSucces.nbRejetes}</dd>
          </div>
        </dl>
      )}

      {erreur && <Alerte type="erreur">{erreur}</Alerte>}

      <div className="moderation-actions">
        <button
          type="button"
          className="bouton bouton-secondaire"
          onClick={lancer}
          disabled={enCours || importEnCours || !etat.configuree}
          aria-busy={enCours}
          aria-describedby={!etat.configuree || importEnCours ? `${id}-pourquoi` : undefined}
        >
          {importEnCours ? <RefreshCw size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
          {enCours ? 'Lancement…' : importEnCours ? 'Import en cours…' : 'Lancer l’import'}
        </button>
        {(!etat.configuree || importEnCours) && (
          <p id={`${id}-pourquoi`} className="t-legende secondaire">
            {importEnCours ? 'Cette page se met à jour toute seule.' : 'Source à configurer sur le serveur.'}
          </p>
        )}
      </div>
    </article>
  );
}

export default function Imports() {
  const [parametres, setParametres] = useSearchParams();
  const brut = parametres.get('source');
  const source = estSource(brut) ? brut : null;
  const numero = Math.max(1, Number(parametres.get('page')) || 1);

  const [sources, setSources] = useState<EtatSourceImport[] | null>(null);
  const [historique, setHistorique] = useState<Page<RapportImport> | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [message, setMessage] = useState<Message | null>(null);

  // Rechargement discret : les cartes et le tableau restent affichés pendant la mise à jour.
  const charger = useCallback(() => {
    setErreur(null);
    Promise.all([admin.derniersImports(), admin.imports({ source, page: numero, taille: TAILLE })])
      .then(([s, h]) => {
        setSources(s);
        setHistorique(h);
      })
      .catch((err) => setErreur(err instanceof ErreurApi ? err.message : 'Impossible de charger les imports.'));
  }, [source, numero]);

  useEffect(charger, [charger]);

  // Tant qu'un import tourne, on relit l'état régulièrement pour afficher son résultat.
  const unImportTourne = sources?.some((s) => s.dernier?.statut === 'EN_COURS') ?? false;
  useEffect(() => {
    if (!unImportTourne) return;
    const minuteur = window.setTimeout(charger, RAFRAICHISSEMENT_MS);
    return () => window.clearTimeout(minuteur);
  }, [unImportTourne, sources, charger]);

  const filtrer = (s: SourceImport | null) => setParametres(s ? { source: s } : {});
  const allerPage = (p: number) => setParametres({ ...(source ? { source } : {}), ...(p > 1 ? { page: String(p) } : {}) });

  const total = historique?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / TAILLE));
  const premier = total === 0 ? 0 : (numero - 1) * TAILLE + 1;
  const dernier = Math.min(numero * TAILLE, total);
  const filtre = FILTRES.find((f) => f.source === source)!;

  return (
    <div className="page">
      <header className="page-entete">
        <div>
          <h1 className="t-affiche">Imports de données</h1>
          <p className="t-corps secondaire">
            Chaque nuit, les activités publiques sont importées depuis ces sources. Les offres importées ne passent pas par la
            modération ; celles qui sont incomplètes sont rejetées.
          </p>
        </div>
        <div className="page-entete-actions">
          <button type="button" className="bouton bouton-secondaire" onClick={charger}>
            <RefreshCw size={18} aria-hidden="true" />
            Actualiser
          </button>
        </div>
      </header>

      <div aria-live="polite">{message && <Alerte type={message.type}>{message.texte}</Alerte>}</div>

      {erreur ? (
        <div className="bloc-vide">
          <Alerte type="erreur">{erreur}</Alerte>
          <button type="button" className="bouton bouton-secondaire" onClick={charger}>
            Réessayer
          </button>
        </div>
      ) : !sources || !historique ? (
        <p className="t-corps secondaire" role="status">
          Chargement des imports…
        </p>
      ) : (
        <>
          <div className="imports-sources">
            {sources.map((s) => (
              <CarteSource
                key={s.code}
                etat={s}
                onLance={(m) => {
                  setMessage(m);
                  charger();
                }}
              />
            ))}
          </div>

          <section className="import-section" aria-labelledby="titre-historique">
            <h2 id="titre-historique" className="t-titre">
              Historique
            </h2>
            <nav aria-label="Filtrer l’historique par source">
              <ul className="filtres">
                {FILTRES.map((f) => (
                  <li key={f.libelle}>
                    <button type="button" className="filtre" aria-pressed={source === f.source} onClick={() => filtrer(f.source)}>
                      {f.libelle}
                      {source === f.source && <span className="filtre-nombre chiffres">{total}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </nav>

            {historique.elements.length === 0 ? (
              <div className="carte bloc-vide">
                <p className="t-sous-titre">{source ? 'Aucun import pour cette source.' : 'Aucun import pour le moment.'}</p>
              </div>
            ) : (
              <div className="carte tableau-cadre">
                <table className="tableau">
                  <caption className="lecteur-ecran">
                    Historique des imports, {filtre.libelle.toLowerCase()}, page {numero} sur {pages}
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Début</th>
                      <th scope="col">Source</th>
                      <th scope="col">Statut</th>
                      <th scope="col">Durée</th>
                      <th scope="col">Créées</th>
                      <th scope="col">Mises à jour</th>
                      <th scope="col">Rejetées</th>
                      <th scope="col">Détail</th>
                    </tr>
                  </thead>
                  <tbody>
                    {historique.elements.map((r) => (
                      <tr key={r.id}>
                        <td data-libelle="Début" className="chiffres journal-date">
                          {formaterDateHeure(r.debutLe)}
                        </td>
                        <td data-libelle="Source" className="t-corps-fort sans-coupure">
                          {NOMS_SOURCE[r.source]}
                        </td>
                        <td data-libelle="Statut">
                          <span className={`statut ${ETATS_IMPORT[r.statut].classe}`}>{ETATS_IMPORT[r.statut].libelle}</span>
                        </td>
                        <td data-libelle="Durée" className="chiffres sans-coupure">
                          {duree(r) ?? <span className="secondaire">—</span>}
                        </td>
                        <td data-libelle="Créées" className="chiffres">
                          {r.nbCrees}
                        </td>
                        <td data-libelle="Mises à jour" className="chiffres">
                          {r.nbMisAJour}
                        </td>
                        <td data-libelle="Rejetées" className="chiffres">
                          {r.nbRejetes}
                        </td>
                        <td data-libelle="Détail" className="t-legende import-details">
                          {r.message ? <span className="texte-long">{r.message}</span> : <span className="secondaire">—</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {total > TAILLE && (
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
          </section>
        </>
      )}
    </div>
  );
}
