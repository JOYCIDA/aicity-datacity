import { Link } from 'react-router-dom';
import { CONTACT } from '../contact';

// Liens légaux, comme en bas de tout site : vie privée, mentions légales, conditions, contact.
export function LiensLegaux() {
  return (
    <nav aria-label="Informations légales" className="liens-legaux t-legende">
      <Link to="/vie-privee" className="pied-lien">
        Données et vie privée
      </Link>
      <span aria-hidden="true">·</span>
      <Link to="/mentions-legales" className="pied-lien">
        Mentions légales
      </Link>
      <span aria-hidden="true">·</span>
      <Link to="/conditions" className="pied-lien">
        Conditions d’utilisation
      </Link>
      <span aria-hidden="true">·</span>
      <a href={`mailto:${CONTACT}`} className="pied-lien" aria-label={`Contact : ${CONTACT}`}>
        Contact
      </a>
    </nav>
  );
}
