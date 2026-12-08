// Ember Derby — configuration: pitch geometry, teams, match rules.
// One place for every number the rest of the game tunes against.

export const VIEW = { width: 1280, height: 720 };

export const PITCH = {
  left: 96,
  top: 104,
  right: 1184,
  bottom: 616,
  goalTop: 288, // goal mouth: y from goalTop to goalBottom
  goalBottom: 432,
  goalDepth: 26,
  lineWidth: 3,
};

export const MATCH_SECONDS = 120;

export const TEAMS = {
  ember: {
    key: 'ember',
    name: 'EMBER',
    fullName: 'Ember FC',
    shirt: '#e8492e',
    shorts: '#ffffff',
    socks: '#e8492e',
    trim: '#ffd23e',
    attackX: 1, // attacks the right-hand goal
    chant: 'Ember! Ember!',
  },
  azure: {
    key: 'azure',
    name: 'AZURE',
    fullName: 'Azure FC',
    shirt: '#2b62e8',
    shorts: '#0d1b3e',
    socks: '#2b62e8',
    trim: '#7fd4ff',
    attackX: -1, // attacks the left-hand goal
    chant: 'Azure! Azure!',
  },
};

export const DIFFICULTY = {
  amateur: { label: 'AMATEUR', aiSpeed: 0.88, aiReact: 0.55, aiError: 26, gkReach: 0.85 },
  pro: { label: 'PRO', aiSpeed: 1.0, aiReact: 0.8, aiError: 16, gkReach: 1.0 },
  world: { label: 'WORLD CLASS', aiSpeed: 1.1, aiReact: 1.0, aiError: 9, gkReach: 1.12 },
};

export const PHYSICS = {
  playerSpeed: 205,
  playerRadius: 15,
  ballRadius: 9,
  ballFriction: 0.4, // per second, exponential damping on a loose ball
  shotSpeed: 660,
  passSpeed: 500,
  dribbleOffset: 20,
  tackleRange: 17,
  tackleCooldown: 0.9,
  pickupRadius: 20,
};

export const BOARDS = [
  { text: 'EMBER COLA', bg: '#e8492e', fg: '#ffffff' },
  { text: 'TOP BIN ENERGY', bg: '#123c2b', fg: '#ffe45e' },
  { text: 'PIXEL BOOTS', bg: '#2b62e8', fg: '#ffffff' },
  { text: 'DERBY FM 98.4', bg: '#ffd23e', fg: '#1d1d1d' },
  { text: 'HALF-TIME PIES', bg: '#7a3cff', fg: '#ffffff' },
  { text: 'NOODLE STAND 7', bg: '#0d1b3e', fg: '#7fd4ff' },
];
