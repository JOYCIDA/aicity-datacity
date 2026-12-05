import { useEffect, useId, useRef, useState, type DragEvent } from 'react';
import { ImageOff, ImagePlus, Trash2 } from 'lucide-react';
import { api, ErreurApi } from '../api';

// Mêmes limites que le backend (PHOTOS_MAX_PAR_OFFRE, PHOTO_TAILLE_MAX_MO).
export const PHOTOS_MAX = 5;
const TAILLE_MAX = 5 * 1024 * 1024;
const TYPES_ACCEPTES = ['image/jpeg', 'image/png', 'image/webp'];
// Au-delà, la photo est réduite dans le navigateur avant l'envoi (plus rapide sur un téléphone).
const SEUIL_REDUCTION = 1.5 * 1024 * 1024;
const COTE_MAX = 1600; // le serveur réduit de toute façon à 1600 px

// Une photo affichée dans le formulaire :
// - « externe » : ancienne photo donnée par son adresse (avant l'envoi de fichiers) ;
// - « envoyee » : déjà sur le serveur ; « nouvelle » : choisie, envoyée à l'enregistrement.
export type PhotoFormulaire = {
  cle: string;
  url: string;
  type: 'externe' | 'envoyee' | 'nouvelle';
  id?: string; // photo envoyée
  fichier?: File; // nouvelle photo
  refusee?: boolean; // photo refusée par la modération
};

export type ChangementsPhotos = { ajouts: File[]; retraits: string[] };

const formaterMo = (octets: number) =>
  octets < 1024 * 1024 ? `${Math.max(1, Math.round(octets / 1024))} Ko` : `${(octets / 1024 / 1024).toFixed(1).replace('.', ',')} Mo`;

// Réduit une grande photo (côté 1600 px, JPEG). Les métadonnées (GPS…) disparaissent au passage ;
// le serveur les efface de toute façon.
async function preparer(fichier: File): Promise<File> {
  if (fichier.size <= SEUIL_REDUCTION) return fichier;
  try {
    const image = await createImageBitmap(fichier);
    const echelle = Math.min(1, COTE_MAX / Math.max(image.width, image.height));
    const toile = document.createElement('canvas');
    toile.width = Math.round(image.width * echelle);
    toile.height = Math.round(image.height * echelle);
    const ctx = toile.getContext('2d');
    if (!ctx) return fichier;
    ctx.fillStyle = '#FFFFFF'; // fond blanc pour les PNG transparents
    ctx.fillRect(0, 0, toile.width, toile.height);
    ctx.drawImage(image, 0, 0, toile.width, toile.height);
    image.close();
    const blob = await new Promise<Blob | null>((r) => toile.toBlob(r, 'image/jpeg', 0.85));
    if (!blob) return fichier;
    return new File([blob], fichier.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch {
    return fichier; // image illisible ici : le serveur tranchera
  }
}

// Envoie les changements de photos d'une offre enregistrée : retraits puis ajouts, un par un.
// Renvoie les problèmes rencontrés (une photo refusée n'empêche pas d'envoyer les suivantes).
export async function appliquerPhotos(offreId: string, { ajouts, retraits }: ChangementsPhotos, progression: (texte: string) => void) {
  const echecs: string[] = [];
  for (const id of retraits) {
    try {
      await api.retirerPhoto(offreId, id);
    } catch (err) {
      echecs.push(`une photo n’a pas pu être retirée (${err instanceof ErreurApi ? err.message : 'erreur réseau'})`);
    }
  }
  for (const [i, fichier] of ajouts.entries()) {
    progression(`Envoi des photos (${i + 1} sur ${ajouts.length})…`);
    try {
      await api.ajouterPhoto(offreId, fichier);
    } catch (err) {
      echecs.push(`« ${fichier.name} » n’a pas été envoyée (${err instanceof ErreurApi ? err.message : 'erreur réseau'})`);
    }
  }
  return echecs;
}

// Résumé des échecs pour l'annonce affichée après l'enregistrement.
export function texteEchecs(echecs: string[]) {
  return `Attention : ${echecs.join(' ; ')}. Vous pouvez réessayer depuis « Modifier ».`;
}

type Props = {
  photos: PhotoFormulaire[];
  onChange: (photos: PhotoFormulaire[]) => void;
  erreur?: string;
};

export function ChoixPhotos({ photos, onChange, erreur }: Props) {
  const id = useId();
  const champ = useRef<HTMLInputElement>(null);
  const [survol, setSurvol] = useState(false);
  const [refus, setRefus] = useState<string[]>([]);
  const [preparation, setPreparation] = useState(false);

  // Les aperçus locaux (blob:) sont libérés quand le formulaire disparaît.
  const actuelles = useRef(photos);
  actuelles.current = photos;
  useEffect(
    () => () => {
      for (const p of actuelles.current) if (p.type === 'nouvelle') URL.revokeObjectURL(p.url);
    },
    [],
  );

  const ajouter = async (liste: FileList | File[] | null | undefined) => {
    if (!liste || liste.length === 0) return;
    setPreparation(true);
    const problemes: string[] = [];
    const ajoutees: PhotoFormulaire[] = [];
    let place = PHOTOS_MAX - photos.length;
    for (const brut of Array.from(liste)) {
      if (place <= 0) {
        problemes.push(`« ${brut.name} » : ${PHOTOS_MAX} photos au maximum par offre.`);
        continue;
      }
      if (/\.hei[cf]$/i.test(brut.name) || brut.type.startsWith('image/hei')) {
        problemes.push(`« ${brut.name} » : format HEIC (iPhone) non accepté. Enregistrez la photo en JPEG.`);
        continue;
      }
      if (!TYPES_ACCEPTES.includes(brut.type)) {
        problemes.push(`« ${brut.name} » : seules les photos JPEG, PNG ou WebP sont acceptées.`);
        continue;
      }
      const fichier = await preparer(brut);
      if (fichier.size > TAILLE_MAX) {
        problemes.push(`« ${brut.name} » : ${formaterMo(fichier.size)}, la limite est de 5 Mo.`);
        continue;
      }
      ajoutees.push({ cle: `n-${crypto.randomUUID()}`, url: URL.createObjectURL(fichier), type: 'nouvelle', fichier });
      place -= 1;
    }
    setPreparation(false);
    setRefus(problemes);
    if (ajoutees.length > 0) onChange([...photos, ...ajoutees]);
    if (champ.current) champ.current.value = ''; // permet de rechoisir le même fichier
  };

  const retirer = (cle: string) => {
    const photo = photos.find((p) => p.cle === cle);
    if (photo?.type === 'nouvelle') URL.revokeObjectURL(photo.url);
    setRefus([]);
    onChange(photos.filter((p) => p.cle !== cle));
  };

  const deposer = (e: DragEvent) => {
    e.preventDefault();
    setSurvol(false);
    void ajouter(e.dataTransfer.files);
  };

  const plein = photos.length >= PHOTOS_MAX;

  return (
    <div className="champ" data-champ="photos" tabIndex={-1}>
      <p className="champ-libelle" id={`${id}-libelle`}>
        Photos <span className="t-legende secondaire chiffres">({photos.length} sur {PHOTOS_MAX})</span>
      </p>

      {photos.length > 0 && (
        <ul className="photos-grille" aria-labelledby={`${id}-libelle`}>
          {photos.map((p, i) => (
            <li key={p.cle} className={`photo-tuile${p.refusee ? ' photo-tuile-refusee' : ''}`}>
              <div className="photo-cadre">
                <img src={p.url} alt="" />
                {p.refusee ? (
                  <span className="photo-etiquette photo-etiquette-refusee">
                    <ImageOff size={14} aria-hidden="true" />
                    {i + 1} · Refusée
                  </span>
                ) : (
                  <span className="photo-etiquette">{i === 0 ? '1 · Couverture' : i + 1}</span>
                )}
              </div>
              <p className="t-legende secondaire photo-nom">
                {p.type === 'nouvelle' ? `À envoyer · ${formaterMo(p.fichier!.size)}` : p.type === 'externe' ? 'Photo par adresse' : 'En ligne'}
              </p>
              <button type="button" className="bouton bouton-secondaire bouton-petit" onClick={() => retirer(p.cle)}>
                <Trash2 size={16} aria-hidden="true" />
                Retirer<span className="lecteur-ecran"> la photo {i + 1}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {!plein && (
        <div
          className={`depot${survol ? ' depot-survol' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setSurvol(true);
          }}
          onDragLeave={() => setSurvol(false)}
          onDrop={deposer}
        >
          <ImagePlus size={28} aria-hidden="true" className="depot-icone" />
          <p className="t-corps-fort">Glissez vos photos ici</p>
          <p className="t-legende secondaire" id={`${id}-aide`}>
            JPEG, PNG ou WebP · 5&nbsp;Mo au maximum · {PHOTOS_MAX} photos par offre. La première sert de couverture.
          </p>
          <input
            ref={champ}
            id={`${id}-fichier`}
            type="file"
            multiple
            accept={TYPES_ACCEPTES.join(',')}
            className="lecteur-ecran"
            aria-describedby={`${id}-aide`}
            onChange={(e) => void ajouter(e.target.files)}
          />
          <label htmlFor={`${id}-fichier`} className="bouton bouton-secondaire">
            {preparation ? 'Préparation…' : photos.length > 0 ? 'Ajouter des photos' : 'Choisir des photos'}
          </label>
        </div>
      )}

      <p className="t-legende secondaire">
        Uniquement des photos dont vous détenez les droits. AiCity efface leurs informations cachées (position GPS, appareil)
        et les vérifie avant publication : ajouter ou retirer une photo renvoie l’offre en vérification.
      </p>

      <div aria-live="polite">
        {refus.length > 0 && (
          <ul className="photos-refus t-legende">
            {refus.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        )}
      </div>
      {erreur && (
        <p className="champ-erreur" role="alert">
          {erreur}
        </p>
      )}
    </div>
  );
}
