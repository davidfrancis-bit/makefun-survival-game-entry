// Every tuning number and colour in one place. The world is a fixed 2560x1600 logical
// area; the camera follows the player and the renderer scales to the window, so no rule
// below depends on the screen size.
export const STEP = 1 / 60;

export const WORLD = { width: 2560, height: 1600 };
export const VIEW = { width: 960, height: 540 };

export const PLAYER = {
  radius: 16,
  speed: 230,
  maxHp: 100,
  maxHunger: 100,
  // Hunger drains this much per second; at 0 hunger, health drains instead.
  hungerDrain: 0.55,
  starveDps: 2.5,
  // Health regained per second while standing near a lit campfire.
  firesideRegen: 3,
  attackRange: 62,
  attackArc: 1.15, // radians either side of the aim direction
  attackCooldown: 0.38,
  chopDamage: 1,
  swingDamage: 34,
};

export const DAY = {
  // One full day (day + night) in seconds of play.
  length: 110,
  dayFraction: 0.58, // first 58% of the cycle is daylight
  dawn: 0.04, // fraction of the cycle spent fading in/out at each edge
};

// What each resource node gives, and how many chops it takes.
export const NODE = {
  tree: { hp: 3, yieldWood: 3, radius: 26 },
  rock: { hp: 4, yieldStone: 3, radius: 24 },
  bush: { hp: 2, yieldBerries: 3, radius: 22 },
};

export const BUILD = {
  campfire: { wood: 5, stone: 3, radius: 20, light: 300, name: 'Campfire' },
  wall: { wood: 4, stone: 0, radius: 18, hp: 120, name: 'Log Wall' },
  torch: { wood: 2, stone: 1, radius: 10, light: 170, name: 'Torch' },
};

export const EAT = { berryHunger: 26, berryHeal: 4 };

export const ENEMY = {
  wolf: { hp: 40, speed: 165, damage: 9, radius: 15, score: 15, colour: '#8a8f98' },
  husk: { hp: 90, speed: 62, damage: 16, radius: 20, score: 25, colour: '#7ba05b' },
  spitter: { hp: 30, speed: 95, damage: 7, radius: 14, score: 30, colour: '#b06ab0' },
};
// Night N spawns this many enemies, split across the three kinds.
export const NIGHT_SPAWN = { base: 3, perNight: 2, cap: 16 };

export const PALETTE = {
  grass: '#5d8a4a',
  grassDark: '#4e7a3e',
  grassDry: '#7d9a55',
  dirt: '#8a6f4d',
  tree: '#2f6b33',
  treeDark: '#245627',
  trunk: '#6b4a2f',
  rock: '#8d8d94',
  rockDark: '#6f6f76',
  berry: '#3f7a3a',
  berryFruit: '#d94f6a',
  player: '#e8b64c',
  playerDark: '#b98a2e',
  campfire: '#ff9a3c',
  wall: '#8a6a42',
  torch: '#ffb347',
  wolf: '#8a8f98',
  husk: '#7ba05b',
  spitter: '#b06ab0',
  night: '#0b1026',
  panel: 'rgba(16, 20, 28, 0.82)',
  text: '#f2ead8',
  muted: '#b9b29a',
  hp: '#e5534b',
  hunger: '#f2a93b',
  skyDay: '#8ec9e8',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'emberwild.best';
