// Ashfall Isle — the ember wolves. They hunt only at night: they stalk in
// from the treeline, prowl the rim of the campfire's light, chew through
// the wall, and chase Kip when he steps out of the light. At dawn they flee.
import {
  CAMP, FIRE_LIGHT_RADIUS, WOLF_BITE_DAMAGE, WOLF_HP, WOLF_PROWL_SPEED,
  WOLF_SPEED, clamp, dist,
} from './config.js';
import { damageWall, fireRadius, inFirelight, nearestWall } from './structures.js';
import { addFloat } from './player.js';
import { clampToWorld } from './world.js';

/** How many wolves hunt on a given night (night 1 is a warning). */
export function wolvesForNight(day) {
  return 1 + day; // night 1: 2, night 2: 3, night 3: 4
}

/** Spawn one wolf at the map rim, on a random bearing from the camp. */
export function spawnWolf(G, rand) {
  const angle = rand() * Math.PI * 2;
  const r = 780 + rand() * 160;
  const x = clamp(CAMP.x + Math.cos(angle) * r, -1150, 1150);
  const y = clamp(CAMP.y + Math.sin(angle) * r, -750, 750);
  G.wolves.push({
    x, y,
    hp: WOLF_HP,
    state: 'stalk', // stalk | prowl | chew | chase | flee | dead
    angle: Math.atan2(CAMP.y - y, CAMP.x - x),
    speed: WOLF_SPEED * (0.9 + rand() * 0.25),
    trot: rand() * Math.PI * 2,
    biteT: 0,
    chewT: 0,
    chewTarget: null,
    fleeT: 0,
    deadT: 0,
    flash: 0,
    prowlDir: rand() < 0.5 ? 1 : -1,
  });
}

/** Move a wolf one frame. Returns nothing; mutates the wolf and the game. */
function stepWolf(G, w, dt) {
  const p = G.player;
  const fireR = fireRadius(G);
  const dCamp = dist(w.x, w.y, CAMP.x, CAMP.y);
  const dPlayer = dist(w.x, w.y, p.x, p.y);

  if (w.flash > 0) w.flash -= dt;
  if (w.biteT > 0) w.biteT -= dt;

  if (w.state === 'dead') {
    w.deadT += dt;
    return;
  }
  if (w.state === 'flee') {
    w.fleeT += dt;
    const a = Math.atan2(w.y - CAMP.y, w.x - CAMP.x);
    w.x += Math.cos(a) * WOLF_SPEED * 1.25 * dt;
    w.y += Math.sin(a) * WOLF_SPEED * 1.25 * dt;
    w.angle = a;
    w.trot += dt * 12;
    return;
  }

  // A wolf that reaches the player bites, then backs off a beat.
  if (dPlayer < 34 && w.biteT <= 0 && !G.won && !G.dead) {
    w.biteT = 1.1;
    G.hp -= WOLF_BITE_DAMAGE;
    G.shake = 0.35;
    addFloat(G, p.x, p.y - 50, '-1 BITE!', '#ff5d5d');
    const kb = Math.atan2(p.y - w.y, p.x - w.x);
    p.x += Math.cos(kb) * 26;
    p.y += Math.sin(kb) * 26;
    if (G.hp <= 0) G.dead = true;
    return;
  }

  // Choose what the wolf wants: the player if he is out in the dark and
  // close, the wall if one blocks the way in, the firelight rim otherwise.
  const playerExposed = !inFirelight(G, p.x, p.y) && dPlayer < 320;
  const wall = nearestWall(G, w.x, w.y, 64);
  if (playerExposed && w.state !== 'chew') {
    w.state = 'chase';
  } else if (wall && dCamp < FIRE_LIGHT_RADIUS + 90) {
    w.state = 'chew';
    w.chewTarget = wall;
  } else if (fireR > 0 && dCamp <= fireR + 26) {
    w.state = 'prowl';
  } else if (w.state === 'prowl' || w.state === 'chew') {
    w.state = 'stalk';
  }

  if (w.state === 'chase') {
    const a = Math.atan2(p.y - w.y, p.x - w.x);
    w.angle = a;
    w.x += Math.cos(a) * w.speed * dt;
    w.y += Math.sin(a) * w.speed * dt;
    w.trot += dt * 13;
  } else if (w.state === 'chew' && w.chewTarget) {
    const t = w.chewTarget;
    const a = Math.atan2(t.y - w.y, t.x - w.x);
    w.angle = a;
    const d = dist(w.x, w.y, t.x, t.y);
    if (d > 46) {
      w.x += Math.cos(a) * w.speed * 0.7 * dt;
      w.y += Math.sin(a) * w.speed * 0.7 * dt;
      w.trot += dt * 11;
    } else {
      w.chewT += dt;
      w.trot += dt * 4;
      if (w.chewT >= 1.4) {
        w.chewT = 0;
        const broke = damageWall(t, 1);
        addFloat(G, t.x, t.y - 30, broke ? 'WALL DOWN!' : 'CRUNCH', '#ffb347');
        if (broke) {
          G.structures.walls = G.structures.walls.filter((s) => s !== t);
          w.state = 'stalk';
          w.chewTarget = null;
        }
      }
    }
  } else if (w.state === 'prowl') {
    // Circle the rim of the light, looking for a gap.
    const a = Math.atan2(w.y - CAMP.y, w.x - CAMP.x) + w.prowlDir * 0.45 * dt;
    const r = FIRE_LIGHT_RADIUS + 14;
    w.x = CAMP.x + Math.cos(a) * r;
    w.y = CAMP.y + Math.sin(a) * r;
    w.angle = a + (w.prowlDir > 0 ? Math.PI / 2 : -Math.PI / 2);
    w.trot += dt * 9;
  } else {
    // Stalk: straight at the camp.
    const a = Math.atan2(CAMP.y - w.y, CAMP.x - w.x);
    w.angle = a;
    w.x += Math.cos(a) * w.speed * dt;
    w.y += Math.sin(a) * w.speed * dt;
    w.trot += dt * 12;
  }

  const c = clampToWorld(w.x, w.y, 10);
  w.x = c.x;
  w.y = c.y;
}

/**
 * One frame of the pack: spawn at nightfall, step every wolf, clear the
 * dead, and send the living home at dawn.
 */
export function updateWolves(G, dt, phase, rand) {
  if (phase === 'night' || phase === 'dusk') {
    const want = wolvesForNight(G.time.day);
    const alive = G.wolves.filter((w) => w.state !== 'dead').length;
    if (alive < want && G.spawnT <= 0 && !G.won && !G.dead) {
      spawnWolf(G, rand);
      G.spawnT = 2.5;
    }
  }
  if (G.spawnT > 0) G.spawnT -= dt;

  for (const w of G.wolves) stepWolf(G, w, dt);

  // Dawn: every living wolf flees; the dead fade out.
  if (phase === 'dawn' || phase === 'day') {
    for (const w of G.wolves) {
      if (w.state !== 'dead' && w.state !== 'flee') { w.state = 'flee'; w.fleeT = 0; }
    }
  }
  G.wolves = G.wolves.filter((w) => {
    if (w.state === 'dead') return w.deadT < 2.5;
    if (w.state === 'flee') {
      return dist(w.x, w.y, CAMP.x, CAMP.y) < 1150 && w.fleeT < 14;
    }
    return true;
  });
}
