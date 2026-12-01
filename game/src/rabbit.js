// Emberwood — rabbit.js: the rabbit, the clearing's small daytime
// prey. Rabbits hop around the clearing from day 1, long before the
// boars arrive, and bolt the moment the player gets close — a fast
// little shape with long ears and a white tail, nothing like a wolf or
// a boar. One axe swing drops one, for one raw meat, so the rabbit is
// the early hunt: no warning, no charge, just a moving target that
// makes the first day's food a chase instead of a chore. At night
// rabbits go still and hide, and the wolves take the clearing.

import { clamp, dist2 } from './random.js';

export const RABBIT_HP = 10; // one axe swing, wood or stone
export const RABBIT_FLEE_RANGE = 220; // how close the player gets first
export const RABBIT_FLEE_SPEED = 150;
export const RABBIT_HOP_SPEED = 55;

export function createRabbit(x, y, seed) {
  return {
    x, y, hp: RABBIT_HP, state: 'hop', // hop | flee | hide
    t: 0, dir: Math.random() * Math.PI * 2, hopT: 0,
    seed: seed || 1,
  };
}

// How many rabbits the day holds: three on day 1, one more each day,
// at most five — enough to hunt, never enough to farm.
export function rabbitCountForDay(day) {
  return Math.min(3 + (day - 1), 5);
}

// Top the clearing up to the day's count, spawning the shortfall at a
// hop's distance from the player, never on top of them.
export function spawnRabbits(world) {
  const day = Math.floor(world.time / 120) + 1;
  const want = rabbitCountForDay(day);
  const p = world.player;
  let guard = 0;
  while (world.rabbits.length < want && guard < 20) {
    guard++;
    const a = Math.random() * Math.PI * 2;
    const r = 320 + Math.random() * 200;
    const x = clamp(p.x + Math.cos(a) * r, 60, 2600 - 60);
    const y = clamp(p.y + Math.sin(a) * r, 60, 1900 - 60);
    world.rabbits.push(createRabbit(x, y, 1 + world.rabbits.length * 2.3));
  }
}

// One step of rabbit behaviour. Fleeing is a straight hop away from
// the player; hopping is a slow wander with pauses; hiding is still.
export function updateRabbits(world, dt, night) {
  const p = world.player;
  for (const r of world.rabbits) {
    if (r.hp <= 0) continue;
    r.t += dt;
    r.hopT += dt;
    const d = Math.sqrt(dist2(r.x, r.y, p.x, p.y));
    if (night) {
      r.state = 'hide';
      continue;
    }
    if (d < RABBIT_FLEE_RANGE) {
      r.state = 'flee';
      r.dir = Math.atan2(r.y - p.y, r.x - p.x);
      const hop = Math.sin(r.hopT * 9) > 0 ? 1 : 0.4;
      r.x += Math.cos(r.dir) * RABBIT_FLEE_SPEED * hop * dt;
      r.y += Math.sin(r.dir) * RABBIT_FLEE_SPEED * hop * dt;
    } else {
      r.state = 'hop';
      if (r.t > 1.6) {
        r.t = 0;
        r.dir = Math.random() * Math.PI * 2;
      }
      const hop = Math.sin(r.hopT * 7) > 0.2 ? 1 : 0.15;
      r.x += Math.cos(r.dir) * RABBIT_HOP_SPEED * hop * dt;
      r.y += Math.sin(r.dir) * RABBIT_HOP_SPEED * hop * dt;
    }
    r.x = clamp(r.x, 50, 2600 - 50);
    r.y = clamp(r.y, 50, 1900 - 50);
  }
  world.rabbits = world.rabbits.filter((r) => r.hp > 0);
}
