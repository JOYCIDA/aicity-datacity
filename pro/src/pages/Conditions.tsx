import { FileText } from 'lucide-react';
import { PageTexte, type Section } from '../composants/PageTexte';
import { CONTACT } from '../contact';

// Chaque règle doit correspondre à ce que font vraiment AiCity Pro et l'administration (backend/).
const SECTIONS: Section[] = [
  {
    titre: 'Le service',
    texte:
      'AiCity Pro permet à un établissement de publier ses offres dans l’appli AiCity, où les habitants les trouvent selon leur temps libre, leurs envies et leur budget, et d’en suivre l’audience.',
  },
  {
    titre: 'La vérification du compte',
    texte:
      'À l’inscription, l’administration AiCity vérifie votre établissement (numéro SIRET et justificatif). Vos offres ne sont publiées qu’une fois le compte vérifié.',
  },
  {
    titre: 'Vos offres',
    texte:
      'Vous vous engagez à publier des informations exactes et à jour (dates, horaires, prix, lieu) et à disposer des droits sur les photos envoyées. Chaque offre est vérifiée avant publication : AiCity peut la refuser si elle est inexacte, trompeuse ou contraire à la loi.',
  },
  {
    titre: 'Mettre une offre en pause',
    texte: 'Vous pouvez mettre une offre en pause à tout moment : elle n’apparaît plus dans l’appli jusqu’à ce que vous la republiiez.',
  },
  {
    titre: 'Les offres sponsorisées',
    texte:
      'La mise en avant d’une offre se décide avec l’administration AiCity. Une offre mise en avant est toujours signalée « Sponsorisé » aux habitants.',
  },
  {
    titre: 'Les statistiques',
    texte:
      'Vous voyez uniquement des totaux (vues, recommandations, favoris), jamais d’information permettant d’identifier un habitant.',
  },
  {
    titre: 'Les signalements',
    texte:
      'Les habitants peuvent signaler une information erronée sur une offre. Les signalements sont anonymes et examinés par l’administration AiCity.',
  },
  {
    titre: 'Votre compte',
    texte: (
      <>
        Vos identifiants sont personnels : gardez votre mot de passe confidentiel. Pour supprimer votre compte, écrivez
        à <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.
      </>
    ),
  },
  { titre: 'Droit applicable', texte: 'Ces conditions sont soumises au droit français.' },
];

export default function Conditions() {
  return (
    <PageTexte
      icone={FileText}
      titre="Conditions d’utilisation"
      intro="Les règles d’utilisation d’AiCity Pro pour les établissements."
      sections={SECTIONS}
      miseAJour="8 décembre 2026"
    />
  );
}
