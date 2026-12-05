import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Building2, CalendarDays, ChevronLeft, ChevronRight, Clock, MapPin, Megaphone, Tag } from 'lucide-react';
import { admin, ErreurApi, type Offre, type Page, type StatutOffre } from '../api';
import { Alerte } from '../composants/Alerte';
import { ZoneTexte } from '../composants/ZoneTexte';
import { ICONES_CATEGORIE } from '../categories';
import { formaterDate, formaterDateHeure, formaterPrix, LIBELLES_STATUT_OFFRE } from '../format';

const TAILLE = 20;

// Onglets : la file « À modérer » d'abord. La valeur est gardée dans l'adresse (?statut=…).
const ONGLETS: { statut: StatutOffre; libelle: string; vide: string }[] = [
  { statut: 'EN_ATTENTE', libelle: 'À modérer', vide: 'Aucune offre à modérer : tout est à jour.' },
  { statut: 'VALIDE', libelle: 'Publiées', vide: 'Aucune offre publiée pour le moment.' },
  { statut: 'REFUSE', libelle: 'Refusées', vide: 'Aucune offre refusée.' },
  { statut: 'EN_PAUSE', libelle: 'En pause', vide: 'Aucune offre en pause.' },
  { statut: 'EXPIREE', libelle: 'Expirées', vide: 'Aucune offre expirée.' },
];

const estStatut = (s: string | null): s is StatutOffre => ONGLETS.some((o) => o.statut === s);

// Motifs fréquents, à compléter librement : l'entreprise lit ce texte tel quel.
const MOTIFS = [
  'Informations incomplètes ou imprécises (date, horaires, lieu ou prix).',
  'La photo ne convient pas (qualité, droits d’auteur ou personnes reconnaissables).',
  'Cette offre ne correspond pas à une activité ouverte au public.',
];

function duree(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h === 0 ? `${m} min` : m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, '0')}`;
}

// Mise en avant active : sans date de fin, ou date de fin pas encore passée.
const sponsorisee = (o: Offre) => !!o.misEnAvant && (!o.misEnAvantJusqu || new Date(o.misEnAvantJusqu) >= new Date());

type Message = { type: 'succes' | 'erreur'; texte: string };

// Toutes les photos à vérifier, la couverture d'abord (elle peut être une ancienne photo par adresse).
function photosAVerifier(offre: Offre) {
  const envoyees = (offre.photos ?? []).map((p) => p.url);
  if (!offre.photoUrl) return envoyees;
  return [offre.photoUrl, ...envoyees.filter((u) => u !== offre.photoUrl)];
}

// Le crédit saisi commence souvent déjà par « © ».
const credit = (texte: string) => (/^(©|\(c\))/i.test(texte.trim()) ? texte.trim() : `© ${texte.trim()}`);

function CarteOffre({ offre, onTraitee, onMiseAJour }: { offre: Offre; onTraitee: (m: Message) => void; onMiseAJour: (o: Offre, m: Message) => void }) {
  const id = useId();
  const formulaire = useRef<HTMLFormElement>(null);
  const [action, setAction] = useState<'refus' | 'avant' | null>(null);
  const [motif, setMotif] = useState('');
  const [photoEnCause, setPhotoEnCause] = useState(false);
  const [jusqu, setJusqu] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);
  const [erreurMotif, setErreurMotif] = useState<string | undefined>();
  const [enCours, setEnCours] = useState(false);
  const [toutLire, setToutLire] = useState(false);
  const Icone = ICONES_CATEGORIE[offre.categorie.code];
  const photos = photosAVerifier(offre);
  const aujourdhui = new Date().toISOString().slice(0, 10);

  const ouvrir = (a: 'refus' | 'avant') => {
    setAction(a);
    setErreur(null);
    setErreurMotif(undefined);
    requestAnimationFrame(() => formulaire.current?.querySelector<HTMLElement>('textarea, input')?.focus());
  };

  const traiterErreur = (err: unknown) => {
    if (err instanceof ErreurApi && err.statut === 409) {
      // Un autre administrateur l'a déjà traitée : elle quitte la file.
      onTraitee({ type: 'erreur', texte: `« ${offre.titre} » : ${err.message}. La liste a été mise à jour.` });
    } else if (err instanceof ErreurApi && err.champs.motif) setErreurMotif(err.champs.motif);
    else setErreur(err instanceof ErreurApi ? err.message : 'L’action n’a pas été enregistrée. Réessayez.');
  };

  const valider = async () => {
    setEnCours(true);
    setErreur(null);
    try {
      await admin.deciderOffre(offre.id, 'VALIDE');
      onTraitee({ type: 'succes', texte: `« ${offre.titre} » est publiée : elle est proposée aux habitants.` });
    } catch (err) {
      traiterErreur(err);
    } finally {
      setEnCours(false);
    }
  };

  const refuser = async (ev: FormEvent) => {
    ev.preventDefault();
    if (motif.trim().length < 5) {
      setErreurMotif('Expliquez le refus en quelques mots (5 caractères au minimum) : l’entreprise lira ce motif.');
      formulaire.current?.querySelector<HTMLElement>('textarea')?.focus();
      return;
    }
    // Plusieurs photos : l'entreprise doit savoir laquelle retirer.
    if (photoEnCause && photos.length > 1 && !/photo\s*n?°?\s*\d/i.test(motif)) {
      setErreurMotif('Indiquez dans le motif quelle photo est en cause (ex. : « photo 2 : personnes reconnaissables »).');
      formulaire.current?.querySelector<HTMLElement>('textarea')?.focus();
      return;
    }
    setEnCours(true);
    setErreur(null);
    try {
      await admin.deciderOffre(offre.id, 'REFUSE', motif.trim(), photoEnCause);
      onTraitee({
        type: 'succes',
        texte: `« ${offre.titre} » est refusée${photoEnCause ? ', photo à remplacer' : ''} : l’entreprise voit le motif dans son espace.`,
      });
    } catch (err) {
      traiterErreur(err);
    } finally {
      setEnCours(false);
    }
  };

  const changerMiseEnAvant = async (ev?: FormEvent) => {
    ev?.preventDefault();
    const activer = !sponsorisee(offre);
    // Date de fin incluse : jusqu'à la fin de la journée choisie.
    const fin = activer && jusqu ? new Date(`${jusqu}T23:59:59`).toISOString() : null;
    setEnCours(true);
    setErreur(null);
    try {
      const mise = await admin.mettreEnAvant(offre.id, activer, fin);
      setAction(null);
      setJusqu('');
      onMiseAJour(mise, {
        type: 'succes',
        texte: activer
          ? `« ${offre.titre} » est mise en avant${fin ? ` jusqu’au ${formaterDate(fin)}` : ''} : elle porte la mention « Sponsorisé ».`
          : `« ${offre.titre} » n’est plus mise en avant.`,
      });
    } catch (err) {
      traiterErreur(err);
    } finally {
      setEnCours(false);
    }
  };

  const enAttente = offre.statut === 'EN_ATTENTE';
  const publiee = offre.statut === 'VALIDE';
  const description = offre.description ?? '';
  const longue = description.length > 280;

  return (
    <article className="carte moderation" aria-labelledby={`${id}-titre`}>
      <div className="moderation-corps">
        <div className="moderation-photo">
          {photos.length > 0 ? (
            <>
              <a href={photos[0]} target="_blank" rel="noreferrer" aria-label={`Voir la photo 1 (couverture) de « ${offre.titre} » en grand (nouvel onglet)`}>
                <img src={photos[0]} alt={offre.photoAlt ?? ''} loading="lazy" />
              </a>
              {photos.length > 1 && (
                <ul className="moderation-photos-autres" aria-label={`Autres photos de « ${offre.titre} »`}>
                  {photos.slice(1).map((u, i) => (
                    <li key={u}>
                      <a href={u} target="_blank" rel="noreferrer" aria-label={`Voir la photo ${i + 2} en grand (nouvel onglet)`}>
                        <img src={u} alt="" loading="lazy" />
                        <span className="moderation-photo-numero" aria-hidden="true">
                          {i + 2}
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              )}
              <p className="t-legende secondaire">
                {photos.length > 1 ? `${photos.length} photos · la 1 est la couverture` : '1 photo'}
              </p>
            </>
          ) : (
            <div className="moderation-photo-vide">
              {Icone && <Icone size={28} aria-hidden="true" />}
              <span className="t-legende">Sans photo</span>
            </div>
          )}
          {offre.photoCredit && <p className="t-legende secondaire">{credit(offre.photoCredit)}</p>}
        </div>

        <div className="moderation-texte">
          <div className="moderation-entete">
            <h2 id={`${id}-titre`} className="t-sous-titre">
              {offre.titre}
            </h2>
            {sponsorisee(offre) && (
              <span className="statut statut-sponsorise">
                <Megaphone size={14} aria-hidden="true" />
                Sponsorisée{offre.misEnAvantJusqu ? ` jusqu’au ${formaterDate(offre.misEnAvantJusqu)}` : ''}
              </span>
            )}
          </div>
          <ul className="moderation-infos t-corps">
            <li>
              <Building2 size={16} aria-hidden="true" />
              <span className="lecteur-ecran">Entreprise : </span>
              {offre.entreprise?.nom ?? 'Entreprise supprimée'}
            </li>
            <li>
              <Tag size={16} aria-hidden="true" />
              {offre.categorie.libelleFr} · {formaterPrix(offre.prix, offre.gratuit)}
            </li>
            <li>
              <MapPin size={16} aria-hidden="true" />
              {offre.lieu}
              {offre.adresse ? `, ${offre.adresse}` : ''}
            </li>
            <li>
              <CalendarDays size={16} aria-hidden="true" />
              {formaterDateHeure(offre.debut)}
              {offre.fin ? ` → ${formaterDateHeure(offre.fin)}` : ''}
            </li>
            <li>
              <Clock size={16} aria-hidden="true" />
              {duree(offre.dureeMinutes)} sur place{offre.horaires ? ` · ${offre.horaires}` : ''}
            </li>
          </ul>
          {description && (
            <p className={`t-corps texte-long${longue && !toutLire ? ' moderation-coupe' : ''}`}>{description}</p>
          )}
          {longue && (
            <button type="button" className="lien-bouton" onClick={() => setToutLire((v) => !v)} aria-expanded={toutLire}>
              {toutLire ? 'Réduire la description' : 'Lire toute la description'}
            </button>
          )}
          <p className="t-legende secondaire">Modifiée le {formaterDateHeure(offre.majLe)}</p>
          {offre.statut === 'REFUSE' && offre.motifRefus && (
            <p className="t-legende motif-refus">
              Motif : {offre.motifRefus}
              {offre.photoRefusee ? ' (photo à remplacer)' : ''}
            </p>
          )}
        </div>
      </div>

      {erreur && <Alerte type="erreur">{erreur}</Alerte>}

      {enAttente && action !== 'refus' && (
        <div className="moderation-actions">
          <button type="button" className="bouton bouton-primaire" onClick={valider} disabled={enCours} aria-busy={enCours}>
            {enCours ? 'Enregistrement…' : 'Publier l’offre'}
          </button>
          <button type="button" className="bouton bouton-danger" onClick={() => ouvrir('refus')} disabled={enCours}>
            Refuser…
          </button>
        </div>
      )}

      {enAttente && action === 'refus' && (
        <form ref={formulaire} className="moderation-formulaire" onSubmit={refuser} noValidate>
          <ZoneTexte
            libelle="Motif du refus"
            name="motif"
            required
            rows={3}
            maxLength={1000}
            value={motif}
            onChange={(e) => {
              setMotif(e.target.value);
              setErreurMotif(undefined);
            }}
            aide="Envoyé à l’entreprise : écrivez-le comme un message clair et poli."
            erreur={erreurMotif}
          />
          <div className="suggestions" role="group" aria-label="Motifs fréquents">
            {MOTIFS.map((m) => (
              <button key={m} type="button" className="suggestion" aria-pressed={motif === m} onClick={() => setMotif(m)}>
                {m}
              </button>
            ))}
          </div>
          {photos.length > 0 && (
            <label className="case">
              <input type="checkbox" checked={photoEnCause} onChange={(e) => setPhotoEnCause(e.target.checked)} />
              <span>
                {photos.length > 1
                  ? 'Une photo est en cause : indiquez son numéro dans le motif. L’entreprise devra la retirer ou la remplacer avant de renvoyer l’offre.'
                  : 'La photo est en cause : l’entreprise devra la remplacer ou la retirer avant de renvoyer l’offre.'}
              </span>
            </label>
          )}
          <div className="moderation-actions">
            <button type="submit" className="bouton bouton-danger" disabled={enCours} aria-busy={enCours}>
              {enCours ? 'Enregistrement…' : 'Confirmer le refus'}
            </button>
            <button type="button" className="bouton bouton-secondaire" onClick={() => setAction(null)} disabled={enCours}>
              Annuler
            </button>
          </div>
        </form>
      )}

      {publiee && action !== 'avant' && (
        <div className="moderation-actions">
          {sponsorisee(offre) ? (
            <button type="button" className="bouton bouton-secondaire" onClick={() => changerMiseEnAvant()} disabled={enCours} aria-busy={enCours}>
              Retirer la mise en avant
            </button>
          ) : (
            <button type="button" className="bouton bouton-secondaire" onClick={() => ouvrir('avant')} disabled={enCours}>
              <Megaphone size={18} aria-hidden="true" />
              Mettre en avant…
            </button>
          )}
        </div>
      )}

      {publiee && action === 'avant' && (
        <form ref={formulaire} className="moderation-formulaire" onSubmit={changerMiseEnAvant} noValidate>
          <p className="t-corps">
            L’offre sera signalée « Sponsorisé » et proposée en priorité aux habitants autour d’elle.
          </p>
          <div className="champ">
            <label htmlFor={`${id}-jusqu`} className="champ-libelle">
              Jusqu’au (facultatif)
            </label>
            <input id={`${id}-jusqu`} type="date" min={aujourdhui} value={jusqu} onChange={(e) => setJusqu(e.target.value)} className="champ-date" />
            <p className="champ-aide">Sans date, la mise en avant dure jusqu’à ce que vous la retiriez.</p>
          </div>
          <div className="moderation-actions">
            <button type="submit" className="bouton bouton-primaire" disabled={enCours} aria-busy={enCours}>
              {enCours ? 'Enregistrement…' : 'Confirmer la mise en avant'}
            </button>
            <button type="button" className="bouton bouton-secondaire" onClick={() => setAction(null)} disabled={enCours}>
              Annuler
            </button>
          </div>
        </form>
      )}
    </article>
  );
}

export default function Offres() {
  const [parametres, setParametres] = useSearchParams();
  const brut = parametres.get('statut');
  const statut: StatutOffre = estStatut(brut) ? brut : 'EN_ATTENTE';
  const numero = Math.max(1, Number(parametres.get('page')) || 1);
  const onglet = ONGLETS.find((o) => o.statut === statut)!;

  const [resultat, setResultat] = useState<Page<Offre> | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [message, setMessage] = useState<Message | null>(null);

  const charger = useCallback(() => {
    setErreur(null);
    setResultat(null);
    admin
      .offres({ statut, page: numero, taille: TAILLE })
      .then(setResultat)
      .catch((err) => setErreur(err instanceof ErreurApi ? err.message : 'Impossible de charger les offres.'));
  }, [statut, numero]);

  useEffect(charger, [charger]);

  const filtrer = (s: StatutOffre) => {
    setMessage(null);
    setParametres(s === 'EN_ATTENTE' ? {} : { statut: s });
  };

  const allerPage = (p: number) => setParametres({ statut, page: String(p) });

  // Offre traitée : elle quitte la file, le message reste en haut de la page.
  const retirer = (offreId: string, m: Message) => {
    setMessage(m);
    setResultat((r) => r && { ...r, elements: r.elements.filter((o) => o.id !== offreId), total: Math.max(0, r.total - 1) });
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
          <h1 className="t-affiche">Offres</h1>
          <p className="t-corps secondaire">
            Vérifiez chaque offre d’entreprise avant sa publication : informations, photo et respect des conditions.
          </p>
        </div>
      </header>

      <nav aria-label="Filtrer par statut">
        <ul className="filtres">
          {ONGLETS.map((o) => (
            <li key={o.statut}>
              <button type="button" className="filtre" aria-pressed={statut === o.statut} onClick={() => filtrer(o.statut)}>
                {o.libelle}
                {statut === o.statut && resultat && <span className="filtre-nombre chiffres">{resultat.total}</span>}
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
          Chargement des offres…
        </p>
      ) : resultat.elements.length === 0 ? (
        <div className="carte bloc-vide">
          <p className="t-sous-titre">{onglet.vide}</p>
        </div>
      ) : (
        <div className="moderation-liste">
          <p className="lecteur-ecran">
            {onglet.libelle} : {total} offre{total > 1 ? 's' : ''}, page {numero} sur {pages}. Statut : {LIBELLES_STATUT_OFFRE[statut]}.
          </p>
          {resultat.elements.map((o) => (
            <CarteOffre
              key={o.id}
              offre={o}
              onTraitee={(m) => retirer(o.id, m)}
              onMiseAJour={(mise, m) => {
                setMessage(m);
                setResultat((r) => r && { ...r, elements: r.elements.map((x) => (x.id === mise.id ? mise : x)) });
              }}
            />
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
