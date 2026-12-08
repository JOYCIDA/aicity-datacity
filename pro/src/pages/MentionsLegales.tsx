import { Scale } from 'lucide-react';
import { PageTexte, type Section } from '../composants/PageTexte';
import { CONTACT } from '../contact';

// Mêmes informations que dans l'appli citoyen (frontend/src/i18n.ts, bloc « mentions ») : à garder identiques.
const SECTIONS: Section[] = [
  {
    titre: 'Éditeur',
    texte: 'AiCity et AiCity Pro sont un projet étudiant réalisé dans le cadre du challenge DataCity, EFREI Paris.',
  },
  { titre: 'Directeurs de la publication', texte: 'Joyce MOUAHA et Alceo BOTON.' },
  {
    titre: 'Hébergement',
    texte:
      'Hostinger International Ltd, 61 Lordou Vironos str., 6023 Larnaca, Chypre (hostinger.fr). Le serveur se trouve à Francfort, en Allemagne : les données restent dans l’Union européenne.',
  },
  { titre: 'Contact', texte: <a href={`mailto:${CONTACT}`}>{CONTACT}</a> },
  {
    titre: 'Données personnelles',
    texte: 'Tout est expliqué dans la page « Données et vie privée », accessible en bas de chaque page.',
  },
];

export default function MentionsLegales() {
  return (
    <PageTexte
      icone={Scale}
      titre="Mentions légales"
      intro="Les informations sur l’éditeur et l’hébergeur d’AiCity Pro."
      sections={SECTIONS}
      miseAJour="8 décembre 2026"
    />
  );
}
