import { ShieldCheck } from 'lucide-react';
import { PageTexte, type Section } from '../composants/PageTexte';
import { CONTACT } from '../contact';

// Chaque phrase doit rester vraie côté serveur (backend/) : à mettre à jour si le backend change
// (durée de conservation, données enregistrées…).
const SECTIONS: Section[] = [
  {
    titre: 'Ce que vous voyez',
    texte:
      'Des compteurs totaux de vues, de recommandations et de favoris pour vos offres, jour par jour. Une vue est comptée quand un habitant ouvre la fiche de votre offre.',
  },
  {
    titre: 'Ce que vous ne voyez pas',
    texte:
      'Aucun identifiant d’habitant, aucune position, aucune adresse, aucun profil individuel. Les chiffres sont calculés sur le serveur avant de vous être transmis.',
  },
  {
    titre: 'Côté habitants',
    texte:
      'L’appli AiCity s’utilise sans compte. La position sert uniquement à calculer les distances et n’est jamais enregistrée. Les sessions de borne sont effacées dès qu’elles expirent.',
  },
  {
    titre: 'Les données de votre établissement',
    texte:
      'Nous enregistrons l’adresse e-mail du compte, le mot de passe sous une forme protégée (illisible, même pour AiCity), le nom, le type d’activité et l’adresse de l’établissement, ainsi que le justificatif. Seule l’administration AiCity consulte le justificatif ; quand vous en envoyez un nouveau, l’ancien est supprimé.',
  },
  {
    titre: 'Durée de conservation',
    texte:
      'Les compteurs d’une offre sont conservés tant que l’offre existe et supprimés avec elle. Les informations de votre établissement sont conservées tant que votre compte existe.',
  },
  {
    titre: 'Où sont les données',
    texte: 'Sur un serveur situé à Francfort, en Allemagne : elles restent dans l’Union européenne.',
  },
  {
    titre: 'Vos droits',
    texte: (
      <>
        Conformément au RGPD, vous pouvez accéder à vos données, les corriger ou demander leur suppression, ainsi que
        celle de votre compte, en écrivant à <a href={`mailto:${CONTACT}`}>{CONTACT}</a>. Vous pouvez aussi adresser
        une réclamation à la CNIL (cnil.fr).
      </>
    ),
  },
];

export default function ViePrivee() {
  return (
    <PageTexte
      icone={ShieldCheck}
      titre="Vos données et celles des habitants"
      intro="AiCity Pro vous permet de suivre l’audience de vos offres sans jamais exposer les habitants qui utilisent AiCity. Voici précisément ce qui est enregistré et ce que vous pouvez voir."
      sections={SECTIONS}
    />
  );
}
