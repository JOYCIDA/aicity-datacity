// Motifs acceptés par le backend (backend/src/schemas/signalement.schema.ts).
export type MotifSignalement =
  | 'HORAIRES_ERRONES'
  | 'PRIX_ERRONE'
  | 'LIEU_INCORRECT'
  | 'ANNULEE'
  | 'CONTENU_INAPPROPRIE'
  | 'AUTRE';
