import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Check, Copy, KeyRound, MapPin, Monitor, Plus, RefreshCw, Users } from 'lucide-react';
import { admin, ErreurApi, type Borne, type DonneesBorne, type StatutBorne, type SupervisionBornes } from '../../api';
import { Alerte } from '../../composants/Alerte';
import { Champ } from '../../composants/Champ';
import { formaterDateHeure } from '../../format';

const ETATS: Record<StatutBorne, { libelle: string; classe: string }> = {
  ACTIVE: { libelle: 'En ligne', classe: 'statut-actif' },
  HORS_LIGNE: { libelle: 'Hors ligne', classe: 'statut-suspendu' },
  DESACTIVEE: { libelle: 'Désactivée', classe: 'statut-offre-expiree' },
};

type Message = { type: 'succes' | 'erreur'; texte: string };
type CleAffichee = { nom: string; cle: string };

// Dernier signal de vie : la borne en envoie un par minute.
function dernierSignal(b: Borne) {
  if (!b.dernierPing || b.silenceSecondes === null) return 'Jamais';
  const s = b.silenceSecondes;
  if (s < 60) return 'À l’instant';
  if (s < 3600) return `Il y a ${Math.floor(s / 60)} min`;
  if (s < 86400) return `Il y a ${Math.floor(s / 3600)} h`;
  return `Le ${formaterDateHeure(b.dernierPing)}`;
}

// Nombre décimal, virgule ou point.
const nombre = (v: string) => (/^\s*-?\d+([.,]\d+)?\s*$/.test(v) ? Number(v.trim().replace(',', '.')) : NaN);

// Coordonnées copiées depuis une carte en ligne : « 48.8566, 2.3522 ».
const PAIRE = /^\s*(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)\s*$/;

type Erreurs = Partial<Record<keyof DonneesBorne, string>>;

function FormulaireBorne({
  initial,
  libelleBouton,
  onEnregistrer,
  onAnnuler,
}: {
  initial?: DonneesBorne;
  libelleBouton: string;
  onEnregistrer: (d: DonneesBorne) => Promise<void>;
  onAnnuler: () => void;
}) {
  const formulaire = useRef<HTMLFormElement>(null);
  const [nom, setNom] = useState(initial?.nom ?? '');
  const [emplacement, setEmplacement] = useState(initial?.emplacement ?? '');
  const [latitude, setLatitude] = useState(initial ? String(initial.latitude) : '');
  const [longitude, setLongitude] = useState(initial ? String(initial.longitude) : '');
  const [erreurs, setErreurs] = useState<Erreurs>({});
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);

  useEffect(() => {
    formulaire.current?.querySelector<HTMLElement>('input')?.focus();
  }, []);

  const saisirLatitude = (v: string) => {
    const paire = v.match(PAIRE);
    if (paire) {
      setLatitude(paire[1]);
      setLongitude(paire[2]);
    } else setLatitude(v);
    setErreurs((e) => ({ ...e, latitude: undefined, longitude: undefined }));
  };

  const envoyer = async (ev: FormEvent) => {
    ev.preventDefault();
    const lat = nombre(latitude);
    const lng = nombre(longitude);
    const e: Erreurs = {};
    if (nom.trim().length < 2) e.nom = 'Donnez un nom à la borne (2 caractères au minimum).';
    if (emplacement.trim().length < 2) e.emplacement = 'Indiquez où se trouve la borne (adresse ou repère).';
    if (Number.isNaN(lat) || lat < -90 || lat > 90) e.latitude = 'Latitude invalide : un nombre entre -90 et 90, par exemple 48.8566.';
    if (Number.isNaN(lng) || lng < -180 || lng > 180) e.longitude = 'Longitude invalide : un nombre entre -180 et 180, par exemple 2.3522.';
    setErreurs(e);
    if (Object.keys(e).length > 0) {
      formulaire.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      return;
    }
    setEnCours(true);
    setErreur(null);
    try {
      await onEnregistrer({ nom: nom.trim(), emplacement: emplacement.trim(), latitude: lat, longitude: lng });
    } catch (err) {
      setErreur(err instanceof ErreurApi ? err.message : 'La borne n’a pas été enregistrée. Réessayez.');
    } finally {
      setEnCours(false);
    }
  };

  return (
    <form ref={formulaire} className="moderation-formulaire" onSubmit={envoyer} noValidate>
      <div className="bornes-champs">
        <Champ libelle="Nom" required value={nom} maxLength={120} onChange={(e) => setNom(e.target.value)} erreur={erreurs.nom} aide="Ex. : Borne Hôtel de Ville" />
        <Champ
          libelle="Emplacement"
          required
          value={emplacement}
          maxLength={250}
          onChange={(e) => setEmplacement(e.target.value)}
          erreur={erreurs.emplacement}
          aide="Adresse ou repère visible, pour l’équipe de maintenance."
        />
        <Champ
          libelle="Latitude"
          required
          inputMode="decimal"
          value={latitude}
          onChange={(e) => saisirLatitude(e.target.value)}
          erreur={erreurs.latitude}
          aide="Vous pouvez coller « latitude, longitude » copié depuis une carte en ligne."
        />
        <Champ libelle="Longitude" required inputMode="decimal" value={longitude} onChange={(e) => setLongitude(e.target.value)} erreur={erreurs.longitude} />
      </div>
      {erreur && <Alerte type="erreur">{erreur}</Alerte>}
      <div className="moderation-actions">
        <button type="submit" className="bouton bouton-primaire" disabled={enCours} aria-busy={enCours}>
          {enCours ? 'Enregistrement…' : libelleBouton}
        </button>
        <button type="button" className="bouton bouton-secondaire" onClick={onAnnuler} disabled={enCours}>
          Annuler
        </button>
      </div>
    </form>
  );
}

// La clé n'est montrée qu'une fois (le serveur n'en garde que l'empreinte) : on insiste pour la noter.
function PanneauCle({ cle, onFermer }: { cle: CleAffichee; onFermer: () => void }) {
  const id = useId();
  const panneau = useRef<HTMLElement>(null);
  const [copiee, setCopiee] = useState(false);

  useEffect(() => {
    panneau.current?.focus();
  }, []);

  const copier = async () => {
    try {
      await navigator.clipboard.writeText(cle.cle);
      setCopiee(true);
    } catch {
      // Presse-papiers refusé : la clé reste sélectionnable à la main.
      setCopiee(false);
    }
  };

  return (
    <section ref={panneau} tabIndex={-1} className="carte panneau-cle" aria-labelledby={`${id}-titre`}>
      <h2 id={`${id}-titre`} className="t-sous-titre">
        <KeyRound size={20} aria-hidden="true" />
        Clé de « {cle.nom} »
      </h2>
      <p className="t-corps">
        Copiez-la maintenant dans la configuration de la borne : <strong>elle ne sera plus jamais affichée</strong>. Si elle est
        perdue, il faudra en créer une nouvelle.
      </p>
      <div className="panneau-cle-valeur">
        <code aria-label="Clé de la borne">{cle.cle}</code>
        <button type="button" className="bouton bouton-secondaire" onClick={copier}>
          {copiee ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}
          {copiee ? 'Copiée' : 'Copier la clé'}
        </button>
      </div>
      <p className="lecteur-ecran" aria-live="polite">
        {copiee ? 'Clé copiée dans le presse-papiers.' : ''}
      </p>
      <div>
        <button type="button" className="bouton bouton-primaire" onClick={onFermer}>
          J’ai noté la clé
        </button>
      </div>
    </section>
  );
}

function CarteBorne({
  borne,
  onMiseAJour,
  onCle,
}: {
  borne: Borne;
  onMiseAJour: (m: Message) => void;
  onCle: (c: CleAffichee) => void;
}) {
  const id = useId();
  const [action, setAction] = useState<'modifier' | 'cle' | 'desactiver' | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  // Active mais jamais connectée (borne tout juste créée) : on ne la dit pas « En ligne ».
  const etat =
    borne.statut === 'ACTIVE' && !borne.dernierPing
      ? { libelle: 'En attente du premier signal', classe: 'statut-en_attente' }
      : ETATS[borne.statut];
  const desactivee = borne.statut === 'DESACTIVEE';

  const executer = async (appel: () => Promise<unknown>, m: Message) => {
    setEnCours(true);
    setErreur(null);
    try {
      await appel();
      setAction(null);
      onMiseAJour(m);
    } catch (err) {
      setErreur(err instanceof ErreurApi ? err.message : 'L’action n’a pas été enregistrée. Réessayez.');
    } finally {
      setEnCours(false);
    }
  };

  const nouvelleCle = async () => {
    setEnCours(true);
    setErreur(null);
    try {
      const { cle } = await admin.renouvelerCleBorne(borne.id);
      setAction(null);
      onCle({ nom: borne.nom, cle });
      onMiseAJour({ type: 'succes', texte: `Nouvelle clé créée pour « ${borne.nom} » : l’ancienne ne fonctionne plus.` });
    } catch (err) {
      setErreur(err instanceof ErreurApi ? err.message : 'La clé n’a pas été renouvelée. Réessayez.');
    } finally {
      setEnCours(false);
    }
  };

  return (
    <article className="carte borne" aria-labelledby={`${id}-titre`}>
      <div className="borne-entete">
        <div>
          <h2 id={`${id}-titre`} className="t-sous-titre">
            {borne.nom}
          </h2>
          <p className="t-corps secondaire borne-lieu">
            <MapPin size={16} aria-hidden="true" />
            {borne.emplacement}
          </p>
        </div>
        <span className={`statut ${etat.classe}`}>{etat.libelle}</span>
      </div>

      <dl className="borne-infos">
        <div>
          <dt className="t-legende secondaire">Dernier signal</dt>
          <dd className="t-corps-fort">{dernierSignal(borne)}</dd>
        </div>
        <div>
          <dt className="t-legende secondaire">Sessions en cours</dt>
          <dd className="t-corps-fort chiffres">{borne.sessionsEnCours}</dd>
        </div>
        <div>
          <dt className="t-legende secondaire">Coordonnées</dt>
          <dd className="t-corps chiffres">
            {borne.latitude.toFixed(5)}, {borne.longitude.toFixed(5)}
          </dd>
        </div>
      </dl>

      {erreur && <Alerte type="erreur">{erreur}</Alerte>}

      {action === null && (
        <div className="moderation-actions">
          <button type="button" className="bouton bouton-secondaire" onClick={() => setAction('modifier')}>
            Modifier
          </button>
          <button type="button" className="bouton bouton-secondaire" onClick={() => setAction('cle')}>
            <KeyRound size={18} aria-hidden="true" />
            Nouvelle clé…
          </button>
          {desactivee ? (
            <button
              type="button"
              className="bouton bouton-secondaire"
              disabled={enCours}
              aria-busy={enCours}
              onClick={() =>
                executer(() => admin.modifierBorne(borne.id, { statut: 'ACTIVE' }), {
                  type: 'succes',
                  texte: `« ${borne.nom} » est réactivée : elle accepte de nouveau les sessions.`,
                })
              }
            >
              {enCours ? 'Enregistrement…' : 'Réactiver'}
            </button>
          ) : (
            <button type="button" className="bouton bouton-danger" onClick={() => setAction('desactiver')}>
              Désactiver…
            </button>
          )}
        </div>
      )}

      {action === 'modifier' && (
        <FormulaireBorne
          initial={borne}
          libelleBouton="Enregistrer"
          onAnnuler={() => setAction(null)}
          onEnregistrer={async (d) => {
            await admin.modifierBorne(borne.id, d);
            setAction(null);
            onMiseAJour({ type: 'succes', texte: `« ${d.nom} » est enregistrée.` });
          }}
        />
      )}

      {action === 'cle' && (
        <div className="moderation-formulaire" role="group" aria-label="Confirmer la nouvelle clé">
          <p className="t-corps">
            L’ancienne clé cessera aussitôt de fonctionner : la borne sera bloquée jusqu’à ce que la nouvelle clé y soit saisie.
          </p>
          <div className="moderation-actions">
            <button type="button" className="bouton bouton-danger" onClick={nouvelleCle} disabled={enCours} aria-busy={enCours}>
              {enCours ? 'Création…' : 'Créer une nouvelle clé'}
            </button>
            <button type="button" className="bouton bouton-secondaire" onClick={() => setAction(null)} disabled={enCours}>
              Annuler
            </button>
          </div>
        </div>
      )}

      {action === 'desactiver' && (
        <div className="moderation-formulaire" role="group" aria-label="Confirmer la désactivation">
          <p className="t-corps">
            La borne n’ouvrira plus de session
            {borne.sessionsEnCours > 0
              ? ` et ${borne.sessionsEnCours === 1 ? 'la session en cours sera fermée' : `les ${borne.sessionsEnCours} sessions en cours seront fermées`}`
              : ''}
            . Vous pourrez la réactiver plus tard.
          </p>
          <div className="moderation-actions">
            <button
              type="button"
              className="bouton bouton-danger"
              disabled={enCours}
              aria-busy={enCours}
              onClick={() =>
                executer(() => admin.modifierBorne(borne.id, { statut: 'DESACTIVEE' }), {
                  type: 'succes',
                  texte: `« ${borne.nom} » est désactivée.`,
                })
              }
            >
              {enCours ? 'Enregistrement…' : 'Confirmer la désactivation'}
            </button>
            <button type="button" className="bouton bouton-secondaire" onClick={() => setAction(null)} disabled={enCours}>
              Annuler
            </button>
          </div>
        </div>
      )}
    </article>
  );
}

function Tuile({ valeur, libelle, icone: Icone }: { valeur: number; libelle: string; icone: typeof Monitor }) {
  return (
    <div className="carte tuile-stat">
      <p className="t-corps secondaire tuile-libelle">
        <Icone size={16} aria-hidden="true" />
        {libelle}
      </p>
      <p className="tuile-valeur chiffres">{valeur.toLocaleString('fr-FR')}</p>
    </div>
  );
}

export default function Bornes() {
  const [donnees, setDonnees] = useState<SupervisionBornes | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [message, setMessage] = useState<Message | null>(null);
  const [ajout, setAjout] = useState(false);
  const [cle, setCle] = useState<CleAffichee | null>(null);

  // Rechargement discret : la liste reste affichée pendant la mise à jour.
  const charger = useCallback(() => {
    setErreur(null);
    admin
      .supervisionBornes()
      .then(setDonnees)
      .catch((err) => setErreur(err instanceof ErreurApi ? err.message : 'Impossible de charger les bornes.'));
  }, []);

  useEffect(charger, [charger]);

  const apresAction = (m: Message) => {
    setMessage(m);
    charger();
  };

  const resume = donnees?.resume;

  return (
    <div className="page">
      <header className="page-entete">
        <div>
          <h1 className="t-affiche">Bornes</h1>
          <p className="t-corps secondaire">
            État des bornes installées dans la ville. Une borne qui ne donne plus signe de vie depuis{' '}
            {donnees ? Math.round(donnees.seuilSilenceSecondes / 60) : 5} minutes passe « Hors ligne ».
          </p>
        </div>
        <div className="page-entete-actions">
          <button type="button" className="bouton bouton-secondaire" onClick={charger}>
            <RefreshCw size={18} aria-hidden="true" />
            Actualiser
          </button>
          {!ajout && (
            <button
              type="button"
              className="bouton bouton-primaire"
              onClick={() => {
                setMessage(null);
                setAjout(true);
              }}
            >
              <Plus size={18} aria-hidden="true" />
              Ajouter une borne
            </button>
          )}
        </div>
      </header>

      <div aria-live="polite">{message && <Alerte type={message.type}>{message.texte}</Alerte>}</div>

      {cle && <PanneauCle cle={cle} onFermer={() => setCle(null)} />}

      {ajout && (
        <section className="carte borne" aria-label="Nouvelle borne">
          <h2 className="t-sous-titre">Nouvelle borne</h2>
          <FormulaireBorne
            libelleBouton="Créer la borne"
            onAnnuler={() => setAjout(false)}
            onEnregistrer={async (d) => {
              const r = await admin.creerBorne(d);
              setAjout(false);
              setCle({ nom: r.borne.nom, cle: r.cle });
              apresAction({ type: 'succes', texte: `« ${r.borne.nom} » est créée. Notez sa clé ci-dessous.` });
            }}
          />
        </section>
      )}

      {erreur ? (
        <div className="bloc-vide">
          <Alerte type="erreur">{erreur}</Alerte>
          <button type="button" className="bouton bouton-secondaire" onClick={charger}>
            Réessayer
          </button>
        </div>
      ) : !donnees ? (
        <p className="t-corps secondaire" role="status">
          Chargement des bornes…
        </p>
      ) : (
        <>
          <div className="tuiles-stats tuiles-compactes">
            <Tuile valeur={resume!.ACTIVE} libelle="En ligne" icone={Monitor} />
            <Tuile valeur={resume!.HORS_LIGNE} libelle="Hors ligne" icone={Monitor} />
            <Tuile valeur={resume!.DESACTIVEE} libelle="Désactivées" icone={Monitor} />
            <Tuile valeur={resume!.sessionsEnCours} libelle="Sessions en cours" icone={Users} />
          </div>

          {donnees.bornes.length === 0 ? (
            <div className="carte bloc-vide">
              <p className="t-sous-titre">Aucune borne pour le moment.</p>
              <p className="t-corps secondaire">Ajoutez la première : sa clé vous sera donnée à la création.</p>
            </div>
          ) : (
            <div className="moderation-liste">
              {donnees.bornes.map((b) => (
                <CarteBorne key={b.id} borne={b} onMiseAJour={apresAction} onCle={setCle} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
