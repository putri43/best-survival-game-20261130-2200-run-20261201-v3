// Ashfall Isle — staged screenshots. Each shot poses one real moment of a
// real play session: the same world, the same rules, the same renderer —
// only the clock, the inventory and the positions are set, the way a
// player who had played that far would have them. Nothing is composited
// or edited: the browser renders the game and the shot is its frame.
import { CAMP, ZOOM, mulberry32 } from './config.js';
import { buildCampfire, buildWall } from './structures.js';

function setTime(G, day, hour, minute) {
  G.time.day = day;
  G.time.minutes = hour * 60 + minute;
}

function setVitals(G, hp, hunger, inv) {
  G.hp = hp;
  G.hunger = hunger;
  Object.assign(G.inv, inv);
}

function raiseWalls(G, count, damagedIndex = -1) {
  for (let i = 0; i < count; i += 1) {
    // Build through the real crafting path so costs and placement match play.
    G.inv.wood += 3;
    buildWall(G);
  }
  if (damagedIndex >= 0 && G.structures.walls[damagedIndex]) {
    G.structures.walls[damagedIndex].hp = 1;
  }
}

function lightFire(G) {
  G.inv.wood += 4;
  G.inv.stone += 2;
  buildCampfire(G);
}

function placeWolf(G, x, y, state, extra = {}) {
  const w = {
    x, y,
    hp: 2,
    state,
    angle: Math.atan2(CAMP.y - y, CAMP.x - x),
    speed: 96,
    trot: 1.2,
    biteT: 0,
    chewT: 0,
    chewTarget: null,
    fleeT: 0,
    deadT: 0,
    flash: 0,
    prowlDir: 1,
    ...extra,
  };
  G.wolves.push(w);
  return w;
}

function scatterAir(G, seed, count) {
  const rand = mulberry32(seed);
  for (let i = 0; i < count; i += 1) {
    G.particles.push({
      x: (rand() * 2 - 1) * 320,
      y: (rand() * 2 - 1) * 180,
      r: 1 + rand() * 2,
      color: rand() < 0.6 ? '#c9b8a6' : '#ffb347',
      life: 5,
      max: 5,
      vx: -6 - rand() * 8,
      vy: 4 + rand() * 6,
    });
  }
}

/** Freeze the frame: no clock, no AI, one fixed animation instant. */
function freeze(G, t) {
  G.frozenT = t;
  G.cameraLocked = true;
}

/** Shot 1 — the cover. Dusk, Day 3: camp built, wolves at the treeline. */
function shotCover(G) {
  setTime(G, 3, 18, 48);
  setVitals(G, 4, 62, { wood: 14, stone: 6, berry: 5, pelt: 2 });
  G.kills = 3;
  G.gathered = 28;
  G.player.hasSpear = true;
  lightFire(G);
  raiseWalls(G, 5);
  G.player.x = -42;
  G.player.y = 62;
  G.player.face = Math.PI / 2;
  // Just inside the firelight rim, clear of the HUD, so the glow catches them.
  placeWolf(G, -240, -60, 'prowl', { prowlDir: 1 });
  placeWolf(G, 250, -50, 'prowl', { prowlDir: -1 });
  placeWolf(G, -255, 80, 'stalk');
  // Camp sits just below centre: the top wall clears the day pill and
  // the bottom wall clears the caption and craft bar.
  G.camera.x = 0;
  G.camera.y = 40;
  G.camera.zoom = ZOOM;
  G.caption = 'Dusk — the wolves are at the treeline';
  scatterAir(G, 11, 26);
  freeze(G, 4.2);
}

/** Shot 2 — day gather. Day 2: Kip fells an emberwood tree. */
function shotDay(G) {
  setTime(G, 2, 11, 3);
  setVitals(G, 5, 84, { wood: 6, stone: 3, berry: 2, pelt: 0 });
  lightFire(G);
  // Chop the tree nearest the clearing's north-east edge.
  let tree = null;
  let best = Infinity;
  for (const tr of G.world.trees) {
    const d = Math.hypot(tr.x - 210, tr.y + 70);
    if (d < best) { best = d; tree = tr; }
  }
  G.player.x = tree.x - 52;
  G.player.y = tree.y + 26;
  G.player.face = Math.atan2(tree.y - G.player.y, tree.x - G.player.x);
  G.player.gatherTarget = { kind: 'tree', node: tree, d: 58 };
  G.player.gatherT = 0.6;
  G.floats.push({ x: tree.x, y: tree.y - 70, text: '+1 WOOD', color: '#ffb347', life: 1.4, max: 1.4 });
  G.camera.x = (G.player.x + tree.x) / 2;
  G.camera.y = (G.player.y + tree.y) / 2;
  G.camera.zoom = ZOOM;
  G.caption = 'Day 2 — gather while the sun is up';
  scatterAir(G, 21, 22);
  freeze(G, 2.6);
}

/** Shot 3 — night defend. Day 3: wolves chew the wall, Kip swings. */
function shotNight(G) {
  setTime(G, 3, 23, 1);
  setVitals(G, 3, 28, { wood: 8, stone: 5, berry: 4, pelt: 1 });
  G.kills = 2;
  G.gathered = 24;
  G.player.hasSpear = true;
  lightFire(G);
  raiseWalls(G, 3, 1);
  G.player.x = 30;
  G.player.y = 96;
  G.player.face = 0.35;
  G.player.swing = 0.2;
  const wall = G.structures.walls[1];
  placeWolf(G, wall.x + 34, wall.y + 18, 'chew', { chewTarget: wall, chewT: 0.9 });
  placeWolf(G, wall.x - 40, wall.y - 7, 'chew', { chewTarget: wall, chewT: 0.4 });
  placeWolf(G, 150, 140, 'chase', { angle: Math.atan2(96 - 140, 30 - 150) });
  placeWolf(G, -200, 60, 'prowl', { prowlDir: 1 });
  G.floats.push({ x: 118, y: 84, text: 'HIT!', color: '#ffd94d', life: 1.4, max: 1.4 });
  G.camera.x = 0;
  G.camera.y = 40;
  G.camera.zoom = ZOOM;
  G.caption = 'Night — hold the light!';
  scatterAir(G, 31, 30);
  freeze(G, 6.8);
}

/** Shot 4 — dawn survive. Day 4: the wolves flee, Kip stands. */
function shotDawn(G) {
  setTime(G, 4, 5, 47);
  setVitals(G, 4, 55, { wood: 9, stone: 7, berry: 5, pelt: 3 });
  G.kills = 5;
  G.gathered = 34;
  G.player.hasSpear = true;
  lightFire(G);
  raiseWalls(G, 5);
  G.won = true;
  G.player.x = -38;
  G.player.y = 58;
  G.player.face = -Math.PI / 2;
  // Fleeing wolves, placed where the HUD does not cover them.
  placeWolf(G, -250, 120, 'flee', { angle: Math.atan2(120, -250) });
  placeWolf(G, 265, -115, 'flee', { angle: Math.atan2(-115, 265) });
  G.pelts.push({ x: -120, y: 118 }, { x: 150, y: 128 });
  G.camera.x = 0;
  G.camera.y = 40;
  G.camera.zoom = ZOOM;
  G.caption = 'Dawn of Day 4 — Kip survived';
  scatterAir(G, 41, 24);
  freeze(G, 1.9);
}

const SHOTS = { 1: shotCover, 2: shotDay, 3: shotNight, 4: shotDawn };

/**
 * Stage shot n (1-4). Reads `location.hash` like `#shot=2` in main.js.
 * Returns the shot's name, or '' when there is no shot to stage.
 */
export function stageShot(G, n) {
  const fn = SHOTS[n];
  if (!fn) return '';
  G.staged = n;
  fn(G);
  return ['cover', 'day', 'night', 'dawn'][n - 1];
}
