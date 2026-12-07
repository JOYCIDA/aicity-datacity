// Modèle d'affichage, construit à partir d'un résultat du backend (voir api/adaptateur.ts).
export type Activite = {
  id: string;
  titre: string;
  categorie: string; // code du backend : culture, gastronomie...
  categorieLibelle: string;
  description: string | null;
  photo_url: string | null; // couverture
  photos: string[]; // toutes les photos, la couverture d'abord (vide sans photo)
  photo_credit: string | null; // à afficher sous la photo (droit d'auteur)
  photo_alt: string | null; // description lue par les lecteurs d'écran
  non_traduit: boolean; // anglais demandé mais contenu resté en français : on l'indique
  sponsorise: boolean; // offre mise en avant (publicité) : mention « Sponsorisé » obligatoire
  lieu: string;
  adresse: string | null;
  lat: number;
  lng: number;
  horaires: string;
  debut_iso: string; // ouverture de l'offre (vue Créneau)
  fin_iso: string | null;
  duree_min: number; // durée estimée de l'activité
  prix: number | null; // 0 = gratuit ; null = prix non communiqué
  distance_m: number;
  trajet_min: number;
  source: string;
  source_url: string | null;
  date_maj: string; // JJ/MM/AAAA
  explication: string; // « Pourquoi cette proposition ? »
  depuis_centre?: boolean; // recherche faite autour du centre de Paris : distance comptée depuis l’Hôtel de Ville
};
