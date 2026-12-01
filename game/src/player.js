// Ashfall Isle — Kip, the castaway. Movement, gathering, eating and the
// spear swing all live here; the loop calls updatePlayer once a frame.
import {
  BERRY_FOOD, GATHER_RANGE, GATHER_SECONDS, HUNGER_MAX, HUNGER_PER_SECOND,
  PLAYER_SPEED, SPEAR_ARC, SPEAR_COOLDOWN, SPEAR_RANGE, STARVE_HP_SECONDS,
  clamp, dist,
} from './config.js';
import { moveVector } from './input.js';
import { clampToWorld } from './world.js';

/** Floating feedback text above the world. */
export function addFloat(G, x, y, text, color = '#ffe9c4') {
  G.floats.push({ x, y, text, color, life: 1.4, max: 1.4 });
  if (G.floats.length > 24) G.floats.shift();
}

/** The nearest gatherable node inside range, or null. */
function nearestNode(G) {
  const p = G.player;
  let best = null;
  let bestD = GATHER_RANGE;
  for (const t of G.world.trees) {
    if (t.hits <= 0) continue;
    const d = dist(p.x, p.y, t.x, t.y);
    if (d < bestD) { best = { kind: 'tree', node: t, d }; bestD = d; }
  }
  for (const s of G.world.stones) {
    if (s.hits <= 0) continue;
    const d = dist(p.x, p.y, s.x, s.y);
    if (d < bestD) { best = { kind: 'stone', node: s, d }; bestD = d; }
  }
  for (const b of G.world.bushes) {
    if (b.berries <= 0) continue;
    const d = dist(p.x, p.y, b.x, b.y);
    if (d < bestD) { best = { kind: 'bush', node: b, d }; bestD = d; }
  }
  return best;
}

/** Finish one gather tick: the resource lands in the hotbar. */
function finishGather(G, target) {
  const { kind, node } = target;
  if (kind === 'tree') {
    node.hits -= 1;
    G.inv.wood += 1;
    addFloat(G, node.x, node.y - 46, '+1 WOOD', '#ffb347');
  } else if (kind === 'stone') {
    node.hits -= 1;
    G.inv.stone += 1;
    addFloat(G, node.x, node.y - 36, '+1 STONE', '#b9c7d6');
  } else {
    node.berries -= 1;
    node.regrowAt = G.time.day + 1; // a picked bush fruits again at dawn
    G.inv.berry += 2;
    addFloat(G, node.x, node.y - 34, '+2 BERRY', '#ff5d5d');
  }
  G.gathered += 1;
}

/** Swing the spear: hits every wolf in the arc in front of Kip. */
function swingSpear(G) {
  const p = G.player;
  p.swing = 0.28; // seconds the swing arc stays visible
  p.swingCooldown = SPEAR_COOLDOWN;
  let hitAny = false;
  for (const w of G.wolves) {
    if (w.state === 'dead' || w.state === 'flee') continue;
    const d = dist(p.x, p.y, w.x, w.y);
    if (d > SPEAR_RANGE + 24) continue;
    const ang = Math.atan2(w.y - p.y, w.x - p.x);
    let diff = Math.abs(ang - p.face);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff > SPEAR_ARC / 2) continue;
    hitAny = true;
    w.hp -= 1;
    w.flash = 0.18;
    addFloat(G, w.x, w.y - 30, w.hp <= 0 ? 'SLAIN!' : 'HIT!', '#ffd94d');
    if (w.hp <= 0) {
      w.state = 'dead';
      w.deadT = 0;
      G.inv.pelt += 1;
      G.pelts.push({ x: w.x, y: w.y + 8 });
      addFloat(G, w.x, w.y - 52, '+1 PELT', '#d8b48a');
      G.kills += 1;
    } else {
      // A wounded wolf breaks off and runs.
      w.state = 'flee';
      w.fleeT = 0;
    }
  }
  if (!hitAny) addFloat(G, p.x, p.y - 44, 'swish…', '#c9b8a6');
}

/** Eat one berry. Returns a message or ''. */
export function eatBerry(G) {
  if (G.inv.berry <= 0) return 'No berries — pick a bush first.';
  if (G.hunger >= HUNGER_MAX) return 'Already full.';
  G.inv.berry -= 1;
  G.hunger = clamp(G.hunger + BERRY_FOOD, 0, HUNGER_MAX);
  addFloat(G, G.player.x, G.player.y - 48, '+30 FOOD', '#8dff7a');
  return '';
}

/**
 * One frame of Kip: move, gather, craft keys, eat, swing, hunger drain.
 * `acted` carries one-shot key presses the loop detected this frame.
 */
export function updatePlayer(G, input, dt, acted) {
  const p = G.player;
  if (G.won || G.dead) return;

  // Movement.
  const mv = moveVector(input.keys);
  const moving = mv.x !== 0 || mv.y !== 0;
  if (moving) {
    p.x += mv.x * PLAYER_SPEED * dt;
    p.y += mv.y * PLAYER_SPEED * dt;
    const c = clampToWorld(p.x, p.y);
    p.x = c.x;
    p.y = c.y;
    p.face = Math.atan2(mv.y, mv.x);
    p.walk += dt * 11;
  }

  // Gathering: hold E or the mouse button near a node.
  const wantGather = input.keys.KeyE || input.pointer.down;
  const target = nearestNode(G);
  if (wantGather && target && !p.swing) {
    p.gatherTarget = target;
    p.gatherT += dt;
    if (p.gatherT >= GATHER_SECONDS) {
      finishGather(G, target);
      p.gatherT = 0;
    }
  } else {
    p.gatherTarget = null;
    p.gatherT = 0;
  }

  // One-shot actions.
  if (acted.eat) {
    const msg = eatBerry(G);
    if (msg) G.toast = msg;
  }
  if (acted.swing && p.hasSpear && p.swingCooldown <= 0) swingSpear(G);
  if (acted.swing && !p.hasSpear) G.toast = 'Craft a spear first — press 3.';

  // Timers.
  if (p.swing > 0) p.swing -= dt;
  if (p.swingCooldown > 0) p.swingCooldown -= dt;

  // Hunger drains in real time; an empty belly eats health.
  G.hunger = clamp(G.hunger - HUNGER_PER_SECOND * dt, 0, HUNGER_MAX);
  if (G.hunger <= 0) {
    p.starveT += dt;
    if (p.starveT >= STARVE_HP_SECONDS) {
      p.starveT = 0;
      G.hp -= 1;
      addFloat(G, p.x, p.y - 48, '-1 STARVING', '#ff5d5d');
      if (G.hp <= 0) G.dead = true;
    }
  } else {
    p.starveT = 0;
  }
}
