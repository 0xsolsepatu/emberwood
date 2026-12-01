// Emberwood — Survive the Long Night. config.js: every tunable number,
// the palette, the recipes and the build menu in one place, so the rest of
// the game reads like a rulebook instead of a pile of magic numbers.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 2600;
export const WORLD_H = 1900;

export const STEP = 1 / 60; // fixed simulation step, seconds

// A full day is 120 s: dawn 10 s, day 60 s, dusk 10 s, night 40 s.
export const DAY_LEN = 120;
export const DAWN_END = 10;
export const DAY_END = 70;
export const DUSK_END = 80;
export const NIGHTS_TO_WIN = 5;

export const PLAYER_SPEED = 175;
export const PLAYER_R = 14;
export const REACH = 78; // how far the axe / hands reach
export const SWING_TIME = 0.28;
export const SWING_ARC = 1.9; // radians of the axe arc
export const SWING_RANGE = 62;

export const HUNGER_DRAIN = 0.5; // per second; 200 s from full to empty
export const STARVE_DPS = 1.5;
export const FREEZE_DPS = 2.0;
export const WARMTH_DRAIN_NIGHT = 1.5; // per second, away from light
export const WARMTH_REGEN_FIRE = 7; // per second, near a lit fire
export const HEAL_NEAR_FIRE = 1.2; // hp per second near a lit fire
export const WOLF_BITE = 12;
export const WOLF_HP = 30;
export const WOLF_SPEED = 132;
export const WOLF_BITE_CD = 1.0;

export const FOOD = {
  berry: { hunger: 15, hp: 0, label: 'Berry' },
  mushroom: { hunger: 10, hp: 0, label: 'Mushroom' },
  rawMeat: { hunger: 12, hp: -3, label: 'Raw meat' },
  cookedMeat: { hunger: 45, hp: 6, label: 'Cooked meat' },
  rawFish: { hunger: 12, hp: 0, label: 'Raw fish' },
  cookedFish: { hunger: 35, hp: 4, label: 'Cooked fish' },
};

// What each build costs, what key picks it, and what it does. Wood is the
// common currency; stone is the scarce one, so spending it is a choice:
// a campfire now, or a stone axe that doubles your wood income later.
export const BUILDS = [
  null,
  {
    key: '1', name: 'Campfire', cost: { wood: 4, stone: 2 },
    hint: 'Light, warmth, cooks meat. Burns 1 wood / 30 s at night.',
  },
  {
    key: '2', name: 'Lean-to', cost: { wood: 6, stone: 0 },
    hint: 'Press E beside it at night to sleep till dawn (+30 HP).',
  },
  {
    key: '3', name: 'Spike wall', cost: { wood: 3, stone: 0 },
    hint: 'Hurts wolves that touch it. 40 HP.',
  },
  {
    key: '4', name: 'Torch', cost: { wood: 2, stone: 0 },
    hint: 'A small standing light. Warmth nearby.',
  },
  {
    key: '5', name: 'Garden bed', cost: { wood: 4, stone: 0 },
    hint: 'Press E beside it with a berry to plant; rain grows it fast.',
  },
];
export const STONE_AXE_COST = { wood: 0, stone: 3 };

export const PALETTE = {
  grassDay: '#5d8a4a',
  grassDusk: '#6d6a44',
  grassNight: '#2c3a2e',
  dirt: '#8a6b4a',
  pond: '#3f7d8c',
  pondDeep: '#2e5f6e',
  pine: '#2e5d33',
  pineDark: '#22482a',
  pineSnow: '#3a6b40',
  trunk: '#6b4a2f',
  rock: '#8d8d94',
  rockDark: '#6f6f76',
  berryBush: '#3f7038',
  berry: '#d43d5c',
  mushroomCap: '#c94f38',
  cloak: '#2f7d7a',
  cloakDark: '#22605e',
  hood: '#35908c',
  skin: '#e8b98d',
  wolf: '#7a7f8c',
  wolfDark: '#565b66',
  wolfEye: '#ff3b30',
  fireCore: '#ffd23e',
  fireMid: '#ff7a1a',
  fireEdge: '#e03e12',
  heart: '#e8384f',
  heartEmpty: '#3a2a2e',
  hunger: '#f2b705',
  warmth: '#ff7a1a',
  cold: '#5aa9e6',
  hudPanel: 'rgba(12, 18, 14, 0.72)',
  hudBorder: 'rgba(255, 235, 180, 0.35)',
  text: '#f5edd6',
  textDim: '#c9bd9a',
  nightTint: 'rgba(8, 12, 40, 0.62)',
  duskTint: 'rgba(64, 32, 64, 0.22)',
};
