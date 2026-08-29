// Shared label -> colour map (client-safe; no server imports).
export const LABEL_COLORS = {
  Ingredient: '#4f8cff',
  Process: '#ff8c42',
  Parameter: '#35c78a',
  OdorFamily: '#b57bff',
  Equipment: '#ff5c8a',
};
export const DEFAULT_COLOR = '#9aa4b2';
export const colorFor = (label) => LABEL_COLORS[label] || DEFAULT_COLOR;
