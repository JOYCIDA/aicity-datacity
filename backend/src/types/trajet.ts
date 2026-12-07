// Réponse de GET /api/citoyen/trajets.

export type TypeEtape = 'PIED' | 'METRO' | 'RER' | 'TRAIN' | 'TRAM' | 'BUS' | 'FUNICULAIRE' | 'TRANSPORT';

export interface EtapeTrajet {
  type: TypeEtape;
  minutes: number;
  /** Transports uniquement : numéro ou lettre de la ligne (« 7 », « RER B »…). */
  ligne?: string;
  /** Transports uniquement : couleur officielle de la ligne, au format « #F2A4B7 ». */
  couleur?: string;
  direction?: string;
}

export type Trajet =
  | { mode: 'TRANSPORTS'; minutes: number; etapes: EtapeTrajet[] }
  | { mode: 'VOITURE' | 'VELO' | 'PIED'; minutes: number; distanceM: number };

export interface Point {
  latitude: number;
  longitude: number;
}
