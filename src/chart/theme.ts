/**
 * Paleta única do terminal — VS Code Dark. Espelha os tokens de `index.css`.
 * O cromo é inteiramente neutro; cor só aparece onde carrega informação.
 */
export const THEME = {
  background: '#0d0d0f',
  panel: '#101012',
  grid: '#17171a',
  border: '#202024',
  text: '#e8e8ea',
  textMuted: '#77777f',
  up: '#4caf50',
  down: '#c0392b',
  accent: '#ff8000',
  crosshair: '#77777f',
  /** Volume profile: cinza translúcido; o POC recebe o laranja de destaque. */
  profile: 'rgba(119, 119, 127, 0.18)',
  profilePoc: 'rgba(255, 128, 0, 0.30)',
} as const

/**
 * Vocabulário de cor dos indicadores, restrito ao da referência: laranja,
 * âmbar, verde, vermelho-tijolo e cinzas. Nenhum roxo, teal ou azul — cor só
 * onde carrega informação, e sempre dentro dessa família.
 */
export const CHART_COLORS = {
  foreground: '#e8e8ea',
  lines: '#77777f',
  green: '#4caf50',
  red: '#c0392b',
  orange: '#ff8000',
  amber: '#f5a623',
  bronze: '#a8763a',
  faint: '#2e2e33',
} as const
