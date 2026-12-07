// Réponses factices des deux fournisseurs d'itinéraires.
import { fauxFetch } from './faux-fetch.js';

/** Trajet Navitia : 4 min à pied, métro 7 (21 min), 1 min d'attente, 7 min à pied = 32 min. */
export const navitiaMetro = () => ({
  journeys: [
    {
      duration: 32 * 60,
      sections: [
        { type: 'street_network', mode: 'walking', duration: 240 },
        { type: 'waiting', duration: 60 },
        {
          type: 'public_transport',
          duration: 21 * 60,
          display_informations: {
            code: '7',
            color: 'f2a4b7',
            direction: 'La Courneuve - 8 Mai 1945 (La Courneuve)',
            physical_mode: 'Métro',
            commercial_mode: 'Métro',
          },
          links: [{ type: 'physical_mode', id: 'physical_mode:Metro' }],
        },
        { type: 'street_network', mode: 'walking', duration: 420 },
      ],
    },
  ],
});

export const orsResume = (secondes: number, metres: number) => ({
  type: 'FeatureCollection',
  features: [{ type: 'Feature', properties: { summary: { duration: secondes, distance: metres } } }],
});

/** fetch factice qui répond selon le fournisseur et le profil ORS demandé. */
export const fournisseurs = () =>
  fauxFetch((url) => {
    if (url.pathname.endsWith('/journeys')) return navitiaMetro();
    if (url.pathname.endsWith('/driving-car')) return orsResume(1080, 9100);
    if (url.pathname.endsWith('/cycling-regular')) return orsResume(1560, 7800);
    if (url.pathname.endsWith('/foot-walking')) return orsResume(5700, 7400);
    throw new Error(`appel inattendu : ${url}`);
  });
