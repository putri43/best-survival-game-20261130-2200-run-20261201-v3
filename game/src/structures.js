// Ashfall Isle — what Kip builds: the campfire, the palisade wall and the
// spear. Crafting is the bridge between gathering and surviving the night:
// wood and stone spent here are wood and stone not spent elsewhere.
import {
  CAMP, COST, FIRE_LIGHT_RADIUS, WALL_HP, WALL_MAX_SEGMENTS, WALL_RADIUS,
} from './config.js';

/** Can Kip afford this recipe with the inventory on hand? */
export function canAfford(inv, recipe) {
  return Object.entries(recipe).every(([res, n]) => (inv[res] ?? 0) >= n);
}

/** Pay for a recipe (assumes canAfford was checked). */
export function pay(inv, recipe) {
  for (const [res, n] of Object.entries(recipe)) inv[res] -= n;
}

/** Build the campfire at the camp centre. Returns a message or ''. */
export function buildCampfire(G) {
  if (G.structures.fire) return 'The campfire already burns.';
  if (!canAfford(G.inv, COST.campfire)) return 'Need 4 WOOD + 2 STONE for a campfire.';
  pay(G.inv, COST.campfire);
  G.structures.fire = { x: CAMP.x + 46, y: CAMP.y + 52, lit: true, flicker: 0 };
  G.caption = 'Campfire lit — its light holds the wolves back.';
  return '';
}

/**
 * Build the next wall segment. Segments ring the camp clockwise from the
 * top, so the wall visibly grows around the fire as Kip spends wood.
 */
export function buildWall(G) {
  const walls = G.structures.walls;
  if (walls.length >= WALL_MAX_SEGMENTS) return 'The wall ring is complete.';
  if (!canAfford(G.inv, COST.wall)) return 'Need 3 WOOD for a wall segment.';
  pay(G.inv, COST.wall);
  const index = walls.length;
  const angle = -Math.PI / 2 + (index / WALL_MAX_SEGMENTS) * Math.PI * 2;
  walls.push({
    angle,
    x: CAMP.x + Math.cos(angle) * WALL_RADIUS,
    y: CAMP.y + Math.sin(angle) * WALL_RADIUS,
    hp: WALL_HP,
    maxHp: WALL_HP,
  });
  G.caption = walls.length >= WALL_MAX_SEGMENTS
    ? 'The wall ring is complete — hold the light!'
    : 'Wall raised. Keep building before dark.';
  return '';
}

/** Craft the spear. Returns a message or ''. */
export function craftSpear(G) {
  if (G.player.hasSpear) return 'You already carry a spear.';
  if (!canAfford(G.inv, COST.spear)) return 'Need 2 WOOD + 1 STONE for a spear.';
  pay(G.inv, COST.spear);
  G.player.hasSpear = true;
  G.caption = 'Spear crafted — Space or click to swing it.';
  return '';
}

/** The campfire's light radius in world px (0 when there is no fire). */
export function fireRadius(G) {
  return G.structures.fire && G.structures.fire.lit ? FIRE_LIGHT_RADIUS : 0;
}

/** Is a world point inside the campfire's light? */
export function inFirelight(G, x, y) {
  const r = fireRadius(G);
  if (r <= 0) return false;
  const f = G.structures.fire;
  return Math.hypot(x - f.x, y - f.y) < r;
}

/** Damage a wall segment; returns true when the segment breaks. */
export function damageWall(wall, amount = 1) {
  wall.hp -= amount;
  return wall.hp <= 0;
}

/** The wall segment nearest to a point, if it is close enough to matter. */
export function nearestWall(G, x, y, maxDist = 70) {
  let best = null;
  let bestD = maxDist;
  for (const w of G.structures.walls) {
    const d = Math.hypot(w.x - x, w.y - y);
    if (d < bestD) { best = w; bestD = d; }
  }
  return best;
}
