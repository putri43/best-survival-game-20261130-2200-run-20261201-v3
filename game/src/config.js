// Ashfall Isle — tuning constants. One place for every number the game
// balances on, so a balance pass never hunts through the other files.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 2600;
export const WORLD_H = 1800;
export const ZOOM = 2.0;

// A full day runs 06:00 -> 06:00. One game minute lasts this many real
// seconds, so a whole day is about two minutes of play.
export const SECONDS_PER_GAME_MINUTE = 0.085;
export const DAY_START_MINUTES = 6 * 60;
export const DUSK_START = 18 * 60;
export const NIGHT_START = 19 * 60;
export const DAWN_START = 5 * 60;
export const WIN_DAY = 4;

// The player.
export const PLAYER_SPEED = 215; // world px per second
export const PLAYER_RADIUS = 16;
export const GATHER_RANGE = 78;
export const GATHER_SECONDS = 0.85;
export const EAT_SECONDS = 0.4;

// Hunger: 100 points, drains slowly; an empty belly eats health.
export const HUNGER_MAX = 100;
export const HUNGER_PER_SECOND = 0.45; // a full belly lasts ~3.5 minutes
export const BERRY_FOOD = 30;
export const STARVE_HP_SECONDS = 5;

// Health.
export const HP_MAX = 5;
export const WOLF_BITE_DAMAGE = 1;
export const BITE_COOLDOWN = 1.1;

// Crafting recipes: what each build costs.
export const COST = {
  campfire: { wood: 4, stone: 2 },
  wall: { wood: 3 },
  spear: { wood: 2, stone: 1 },
};
export const WALL_MAX_SEGMENTS = 7;
export const WALL_RADIUS = 150; // distance from the camp centre
export const WALL_HP = 3;
export const FIRE_LIGHT_RADIUS = 265; // wolves prowl outside this ring

// Wolves.
export const WOLF_SPEED = 96;
export const WOLF_PROWL_SPEED = 42;
export const WOLF_HP = 2;
export const SPEAR_RANGE = 105;
export const SPEAR_ARC = 1.9; // radians, about 109 degrees
export const SPEAR_COOLDOWN = 0.55;

// The camp sits at the world centre; the clear ground around it.
export const CAMP = { x: 0, y: 0 };
export const CAMP_CLEAR_RADIUS = 190;

// Deterministic world seed used by live play and by every staged shot.
export const WORLD_SEED = 7;

/** Small seeded generator: the same seed always grows the same island. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Clamp a number into [lo, hi]. */
export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Distance between two points. */
export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}
