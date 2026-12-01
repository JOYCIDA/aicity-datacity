import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BadgeCheck, CircleAlert, Download, ExternalLink, FileText, FileX2, X } from 'lucide-react';
import { admin, ErreurApi, type DecisionEntreprise, type Entreprise as TEntreprise } from '../../api';
import { Alerte } from '../../composants/Alerte';
import { ZoneTexte } from '../../composants/ZoneTexte';
import { formaterDateHeure } from '../../format';
import { formaterSiret } from '../../siret';
import { LIBELLES_STATUT } from '../MonCompte';
import { ONGLETS_ENTREPRISES } from './Entreprises';

// Ce que l'administrateur peut décider selon le statut du compte (mêmes transitions que le backend).
const DECISIONS: Record<TEntreprise['statut'], DecisionEntreprise[]> = {
  EN_ATTENTE: ['VALIDE', 'REFUSE'],
  ACTIF: ['SUSPENDU'],
  SUSPENDU: ['REACTIVE'],
  REFUSE: [],
};

const ACTIONS: Record<DecisionEntreprise, { bouton: string; confirmer: string; motif: boolean; danger: boolean; succes: string }> = {
  VALIDE: { bouton: 'Valider le compte', confirmer: 'Confirmer la validation', motif: false, danger: false, succes: 'Compte validé : l’entreprise peut publier ses offres.' },
  REFUSE: { bouton: 'Refuser la demande', confirmer: 'Confirmer le refus', motif: true, danger: true, succes: 'Demande refusée : l’entreprise voit le motif dans son espace.' },
  SUSPENDU: { bouton: 'Suspendre le compte', confirmer: 'Confirmer la suspension', motif: true, danger: true, succes: 'Compte suspendu : ses offres ne sont plus proposées.' },
  REACTIVE: { bouton: 'Réactiver le compte', confirmer: 'Confirmer la réactivation', motif: false, danger: false, succes: 'Compte réactivé.' },
};

// Motifs fréquents, à compléter librement : l'entreprise lit ce texte tel quel.
const MOTIFS: Partial<Record<DecisionEntreprise, string[]>> = {
  REFUSE: [
    'Le justificatif est illisible ou incomplet.',
    'Le justificatif ne correspond pas à l’établissement déclaré.',
    'Le numéro SIRET est introuvable ou l’établissement est fermé.',
  ],
  SUSPENDU: ['Offres trompeuses signalées à plusieurs reprises.', 'Contenu contraire aux conditions d’utilisation.'],
};

// Comparaison souple des noms : sans accents, majuscules, ponctuation ni forme juridique.
const simplifier = (nom: string) =>
  nom
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/\b(SAS|SASU|SARL|EURL|SA|SCI|SNC|ASSOCIATION|ASSO)\b/g, '')
    .replace(/[^A-Z0-9]/g, '');

function ControleSiret({ entreprise }: { entreprise: TEntreprise }) {
  if (!entreprise.siret) {
    return (
      <Alerte type="alerte" titre="Aucun numéro SIRET">
        Ce compte a été créé avant que le SIRET devienne obligatoire. Vérifiez l’établissement sur le justificatif.
      </Alerte>
    );
  }
  const annuaire = `https://annuaire-entreprises.data.gouv.fr/etablissement/${entreprise.siret}`;
  const memeNom =
    entreprise.siretNomOfficiel !== null &&
    (simplifier(entreprise.siretNomOfficiel).includes(simplifier(entreprise.nom)) ||
      simplifier(entreprise.nom).includes(simplifier(entreprise.siretNomOfficiel)));
  return (
    <>
      <dl className="lignes">
        <div className="ligne">
          <dt className="secondaire">Numéro</dt>
          <dd className="t-corps-fort chiffres">{formaterSiret(entreprise.siret)}</dd>
        </div>
        <div className="ligne">
          <dt className="secondaire">Annuaire</dt>
          <dd>
            {entreprise.siretVerifie ? (
              <span className="etat-ok">
                <BadgeCheck size={16} aria-hidden="true" />
                Établissement trouvé et en activité
              </span>
            ) : (
              <span className="etat-alerte">
                <CircleAlert size={16} aria-hidden="true" />
                Non confirmé (introuvable, fermé ou annuaire indisponible)
              </span>
            )}
          </dd>
        </div>
        <div className="ligne">
          <dt className="secondaire">Nom officiel</dt>
          <dd className="t-corps-fort">{entreprise.siretNomOfficiel ?? <span className="secondaire">—</span>}</dd>
        </div>
        <div className="ligne">
          <dt className="secondaire">Nom déclaré</dt>
          <dd className="t-corps-fort">{entreprise.nom}</dd>
        </div>
      </dl>
      {entreprise.siretNomOfficiel && !memeNom && (
        <Alerte type="alerte">
          Les deux noms diffèrent. C’est fréquent (nom commercial, enseigne), mais vérifiez qu’il s’agit bien du même
          établissement sur le justificatif.
        </Alerte>
      )}
      <a href={annuaire} target="_blank" rel="noreferrer" className="lien-discret lien-externe">
        Voir la fiche sur l’annuaire des entreprises
        <ExternalLink size={14} aria-hidden="true" />
        <span className="lecteur-ecran"> (nouvel onglet)</span>
      </a>
    </>
  );
}

export default function Entreprise() {
  const { id = '' } = useParams();
  const [entreprise, setEntreprise] = useState<TEntreprise | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [action, setAction] = useState<DecisionEntreprise | null>(null);
  const [motif, setMotif] = useState('');
  const [erreurMotif, setErreurMotif] = useState<string | undefined>();
  const [enCours, setEnCours] = useState(false);
  const [message, setMessage] = useState<{ type: 'succes' | 'erreur'; texte: string } | null>(null);
  const [ouverture, setOuverture] = useState<string | null>(null);
  const [apercu, setApercu] = useState<{ url: string; type: string } | null>(null);
  const [chargementApercu, setChargementApercu] = useState(false);
  const zoneApercu = useRef<HTMLElement>(null);

  // Le fichier reste en mémoire le temps de la page seulement.
  useEffect(() => () => {
    if (apercu) URL.revokeObjectURL(apercu.url);
  }, [apercu]);
  const panneau = useRef<HTMLFormElement>(null);

  const charger = useCallback(() => {
    setErreur(null);
    admin
      .entreprise(id)
      .then(setEntreprise)
      .catch((err) => setErreur(err instanceof ErreurApi ? err.message : 'Impossible de charger cette entreprise.'));
  }, [id]);

  useEffect(charger, [charger]);

  const choisir = (d: DecisionEntreprise) => {
    setAction(d);
    setMotif('');
    setErreurMotif(undefined);
    setMessage(null);
    requestAnimationFrame(() => panneau.current?.querySelector<HTMLElement>('textarea, button[type=submit]')?.focus());
  };

  // Aperçu dans la page (PDF ou image) : pas de fenêtre bloquée par le navigateur, pas de fichier laissé sur le poste.
  const afficherJustificatif = async () => {
    setOuverture(null);
    setChargementApercu(true);
    try {
      const fichier = await admin.justificatif(id);
      setApercu({ url: URL.createObjectURL(fichier), type: fichier.type });
      requestAnimationFrame(() => zoneApercu.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
    } catch (err) {
      setOuverture(err instanceof ErreurApi ? err.message : 'Le justificatif n’a pas pu être ouvert.');
    } finally {
      setChargementApercu(false);
    }
  };

  const decider = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!action || !entreprise) return;
    const texte = motif.trim();
    if (ACTIONS[action].motif && texte.length < 5) {
      setErreurMotif('Expliquez la décision en quelques mots (5 caractères au minimum) : l’entreprise lira ce motif.');
      panneau.current?.querySelector<HTMLElement>('textarea')?.focus();
      return;
    }
    setEnCours(true);
    setMessage(null);
    try {
      const mise = await admin.deciderEntreprise(id, action, ACTIONS[action].motif ? texte : undefined);
      setEntreprise(mise);
      setMessage({ type: 'succes', texte: ACTIONS[action].succes });
      setAction(null);
    } catch (err) {
      if (err instanceof ErreurApi && err.statut === 409) {
        // Un autre administrateur a décidé entre-temps, ou le justificatif manque : on recharge le compte.
        setMessage({ type: 'erreur', texte: `${err.message}. La fiche a été mise à jour.` });
        setAction(null);
        charger();
      } else if (err instanceof ErreurApi && err.champs.motif) {
        setErreurMotif(err.champs.motif);
      } else {
        setMessage({ type: 'erreur', texte: err instanceof ErreurApi ? err.message : 'La décision n’a pas été enregistrée. Réessayez.' });
      }
    } finally {
      setEnCours(false);
    }
  };

  const retour = (
    <Link
      to={entreprise && entreprise.statut !== 'EN_ATTENTE' ? `/admin/entreprises?statut=${entreprise.statut}` : '/admin/entreprises'}
      className="lien-discret lien-retour"
    >
      <ArrowLeft size={16} aria-hidden="true" />
      Entreprises
    </Link>
  );

  if (erreur) {
    return (
      <div className="page">
        {retour}
        <Alerte type="erreur">{erreur}</Alerte>
        <button type="button" className="bouton bouton-secondaire" onClick={charger}>
          Réessayer
        </button>
      </div>
    );
  }
  if (!entreprise) {
    return (
      <div className="page" role="status">
        {retour}
        <p className="t-corps secondaire">Chargement…</p>
      </div>
    );
  }

  const possibles = DECISIONS[entreprise.statut];
  const onglet = ONGLETS_ENTREPRISES.find((o) => o.statut === entreprise.statut);
  const infos: [string, string][] = [
    ['Type d’activité', entreprise.typeActivite],
    ['Adresse', entreprise.adresse],
    ['E-mail', entreprise.email],
    ['Inscrite le', formaterDateHeure(entreprise.creeLe)],
  ];

  return (
    <div className="page">
      {retour}
      <header className="page-entete">
        <div className="titre-statut">
          <h1 className="t-affiche">{entreprise.nom}</h1>
          <span className={`statut statut-${entreprise.statut.toLowerCase()}`}>
            <span className="lecteur-ecran">Statut : </span>
            {entreprise.statut === 'EN_ATTENTE' ? onglet?.libelle : LIBELLES_STATUT[entreprise.statut]}
          </span>
        </div>
      </header>

      {message && (
        <Alerte type={message.type} titre={message.type === 'succes' ? 'Décision enregistrée' : undefined}>
          {message.texte}
        </Alerte>
      )}
      {entreprise.motifRefus && (entreprise.statut === 'REFUSE' || entreprise.statut === 'SUSPENDU') && (
        <Alerte type="erreur" titre={entreprise.statut === 'REFUSE' ? 'Motif du refus' : 'Motif de la suspension'}>
          <p className="motif">{entreprise.motifRefus}</p>
        </Alerte>
      )}

      <div className="detail-grille">
        <div className="detail-principal">
          <section className="carte bloc" aria-labelledby="titre-etablissement">
            <h2 id="titre-etablissement" className="t-sous-titre">
              Établissement déclaré
            </h2>
            <dl className="lignes">
              {infos.map(([libelle, valeur]) => (
                <div key={libelle} className="ligne">
                  <dt className="secondaire">{libelle}</dt>
                  <dd className="t-corps-fort">{valeur}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="carte bloc" aria-labelledby="titre-siret">
            <h2 id="titre-siret" className="t-sous-titre">
              Contrôle du SIRET
            </h2>
            <ControleSiret entreprise={entreprise} />
          </section>
        </div>

        <div className="detail-principal">
          <section className="carte bloc" aria-labelledby="titre-justificatif">
            <h2 id="titre-justificatif" className="t-sous-titre">
              Justificatif
            </h2>
            {entreprise.justificatifFourni ? (
              <>
                <p className="t-corps secondaire">Extrait Kbis, avis de situation SIRENE ou statuts d’association.</p>
                <button
                  type="button"
                  className="bouton bouton-secondaire"
                  onClick={afficherJustificatif}
                  disabled={chargementApercu}
                  aria-busy={chargementApercu}
                >
                  <FileText size={18} aria-hidden="true" />
                  {chargementApercu ? 'Ouverture…' : apercu ? 'Recharger le justificatif' : 'Afficher le justificatif'}
                </button>
                {ouverture && <Alerte type="erreur">{ouverture}</Alerte>}
              </>
            ) : (
              <p className="t-corps etat-neutre">
                <FileX2 size={18} aria-hidden="true" />
                Pas encore envoyé. Le compte ne peut pas être validé sans justificatif.
              </p>
            )}
          </section>

          <section className="carte bloc" aria-labelledby="titre-decision">
            <h2 id="titre-decision" className="t-sous-titre">
              Décision
            </h2>
            {possibles.length === 0 ? (
              <p className="t-corps secondaire">
                Demande refusée. Si l’entreprise envoie un nouveau justificatif, elle reviendra dans « À vérifier ».
              </p>
            ) : action === null ? (
              <div className="decision-boutons">
                {possibles.map((d) => {
                  const bloque = d === 'VALIDE' && !entreprise.justificatifFourni;
                  return (
                    <button
                      key={d}
                      type="button"
                      className={`bouton bouton-large ${ACTIONS[d].danger ? 'bouton-danger' : 'bouton-primaire'}`}
                      onClick={() => choisir(d)}
                      disabled={bloque}
                      aria-describedby={bloque ? 'aide-validation' : undefined}
                    >
                      {ACTIONS[d].bouton}
                    </button>
                  );
                })}
                {!entreprise.justificatifFourni && entreprise.statut === 'EN_ATTENTE' && (
                  <p id="aide-validation" className="t-legende secondaire">
                    La validation sera possible dès que l’entreprise aura envoyé son justificatif.
                  </p>
                )}
              </div>
            ) : (
              <form ref={panneau} className="formulaire-compact" onSubmit={decider} noValidate>
                {ACTIONS[action].motif ? (
                  <>
                    <ZoneTexte
                      libelle="Motif"
                      name="motif"
                      required
                      rows={4}
                      maxLength={1000}
                      value={motif}
                      onChange={(e) => {
                        setMotif(e.target.value);
                        setErreurMotif(undefined);
                      }}
                      aide="Envoyé à l’entreprise : écrivez-le comme un message clair et poli."
                      erreur={erreurMotif}
                    />
                    {MOTIFS[action] && (
                      <div className="motifs-frequents" role="group" aria-label="Motifs fréquents">
                        {MOTIFS[action]!.map((m) => (
                          <button key={m} type="button" className="suggestion" aria-pressed={motif === m} onClick={() => setMotif(m)}>
                            {m}
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  <p className="t-corps">
                    {action === 'VALIDE'
                      ? `« ${entreprise.nom} » pourra publier ses offres dès maintenant.`
                      : `« ${entreprise.nom} » retrouvera l’accès à ses offres.`}
                  </p>
                )}
                <div className="decision-boutons">
                  <button
                    type="submit"
                    className={`bouton bouton-large ${ACTIONS[action].danger ? 'bouton-danger' : 'bouton-primaire'}`}
                    disabled={enCours}
                    aria-busy={enCours}
                  >
                    {enCours ? 'Enregistrement…' : ACTIONS[action].confirmer}
                  </button>
                  <button type="button" className="bouton bouton-large bouton-secondaire" onClick={() => setAction(null)} disabled={enCours}>
                    Annuler
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      </div>

      {apercu && (
        <section ref={zoneApercu} className="carte bloc" aria-labelledby="titre-apercu">
          <div className="barre-section">
            <h2 id="titre-apercu" className="t-sous-titre">
              Justificatif de {entreprise.nom}
            </h2>
            <div className="apercu-actions">
              <a href={apercu.url} target="_blank" rel="noreferrer" className="bouton bouton-secondaire bouton-petit">
                <ExternalLink size={16} aria-hidden="true" />
                Nouvel onglet
              </a>
              <a href={apercu.url} download={`justificatif-${entreprise.id}`} className="bouton bouton-secondaire bouton-petit">
                <Download size={16} aria-hidden="true" />
                Télécharger
              </a>
              <button type="button" className="bouton-icone" onClick={() => setApercu(null)} aria-label="Fermer l’aperçu">
                <X size={20} aria-hidden="true" />
              </button>
            </div>
          </div>
          {apercu.type.startsWith('image/') ? (
            <img src={apercu.url} alt={`Justificatif de ${entreprise.nom}`} className="apercu-justificatif" />
          ) : (
            <iframe src={apercu.url} title={`Justificatif de ${entreprise.nom}`} className="apercu-justificatif apercu-pdf" />
          )}
        </section>
      )}
    </div>
  );
}
