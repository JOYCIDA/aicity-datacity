import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { api } from '../api';
import { Alerte } from '../composants/Alerte';
import { ChargerOffre } from '../composants/ChargerOffre';
import { differences, FormulaireOffre } from '../composants/FormulaireOffre';
import { appliquerPhotos, texteEchecs } from '../composants/Photos';

export default function ModifierOffre() {
  const navigate = useNavigate();

  return (
    <ChargerOffre>
      {(offre) => {
        const detail = `/offres/${offre.id}`;
        return (
          <div className="page">
            <Link to={detail} className="lien-discret lien-retour">
              <ArrowLeft size={16} aria-hidden="true" />
              Retour à l’offre
            </Link>
            <header>
              <h1 className="t-affiche">Modifier l’offre</h1>
              <p className="t-corps secondaire" style={{ marginTop: 'var(--e-s)' }}>
                {offre.titre}
              </p>
            </header>

            {offre.statut === 'EXPIREE' ? (
              <Alerte type="info" titre="Offre expirée">
                Une offre terminée ne peut plus être modifiée. Créez une nouvelle offre pour une prochaine date.
              </Alerte>
            ) : (
              <>
                {offre.statut === 'REFUSE' && (
                  <Alerte type="erreur" titre="Motif du refus">
                    {offre.motifRefus && <p className="motif">{offre.motifRefus}</p>}
                    <p>Une fois corrigée, l’offre repart en vérification.</p>
                  </Alerte>
                )}
                {(offre.statut === 'VALIDE' || offre.statut === 'EN_PAUSE') && (
                  <Alerte type="info" titre="Ce qui relance une vérification">
                    Modifier le lieu, l’adresse, la position, le prix, les dates ou les photos renvoie l’offre en vérification :
                    elle ne sera plus proposée jusqu’à sa validation. Le titre, la description, les horaires et la durée se
                    modifient sans attendre.
                  </Alerte>
                )}
                <FormulaireOffre
                  offre={offre}
                  libelleEnvoi={offre.statut === 'REFUSE' ? 'Corriger et renvoyer' : 'Enregistrer les modifications'}
                  retour={detail}
                  envoyer={async (donnees, photos, progression) => {
                    const changements = differences(offre, donnees);
                    const photosChangees = photos.ajouts.length > 0 || photos.retraits.length > 0;
                    if (Object.keys(changements).length === 0 && !photosChangees) {
                      throw new Error('Aucune modification à enregistrer.');
                    }
                    let statut = offre.statut;
                    if (Object.keys(changements).length > 0) statut = (await api.modifierOffre(offre.id, changements)).statut;
                    const echecs = await appliquerPhotos(offre.id, photos, progression);
                    // Un changement de photo réussi renvoie toujours l'offre en vérification.
                    if (photosChangees && echecs.length < photos.ajouts.length + photos.retraits.length) statut = 'EN_ATTENTE';
                    const base =
                      statut === 'EN_ATTENTE' && offre.statut !== 'EN_ATTENTE'
                        ? 'Modifications enregistrées. L’offre repart en vérification.'
                        : 'Modifications enregistrées.';
                    navigate(detail, {
                      state: echecs.length ? { annonce: `${base} ${texteEchecs(echecs)}`, annonceType: 'alerte' } : { annonce: base },
                    });
                  }}
                />
              </>
            )}
          </div>
        );
      }}
    </ChargerOffre>
  );
}
