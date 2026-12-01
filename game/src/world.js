// Emberwood — world.js: the simulation. World generation, the day/night
// cycle, gathering, building, crafting, wolf AI, hunger, warmth and health.
// Everything here advances in fixed 1/60 s steps from a seeded RNG and
// never reads the wall clock, so a seed always replays the same game.

import {
  WORLD_W, WORLD_H, DAY_LEN, DAWN_END, DAY_END, DUSK_END, NIGHTS_TO_WIN,
  PLAYER_SPEED, PLAYER_R, REACH, SWING_TIME, SWING_RANGE, SWING_ARC,
  HUNGER_DRAIN, STARVE_DPS, FREEZE_DPS, WARMTH_DRAIN_NIGHT,
  WARMTH_REGEN_FIRE, HEAL_NEAR_FIRE, WOLF_BITE, WOLF_HP, WOLF_SPEED,
  WOLF_BITE_CD, FOOD, BUILDS, STONE_AXE_COST,
} from './config.js';
import { mulberry32, range, intRange, pick, clamp, dist2, angleTo } from './random.js';
import { createGardenBed, updateGardens, nearestGarden, plantGarden, harvestGarden, gardenIsRipe } from './garden.js';
import { spawnBoars, updateBoars } from './boar.js';
import { createPondFish, castFishingLine, updateFishing, reelFishingLine, pondEdgeDistance } from './fishing.js';
import { spawnRabbits, updateRabbits } from './rabbit.js';
import { fireBurnSeconds, gardenGrowthRate, wolfSpeedFactor } from './weather.js';

export function cycleOf(time) {
  return time % DAY_LEN;
}

export function dayOf(time) {
  return Math.floor(time / DAY_LEN) + 1;
}

// 0 = full day, 1 = deep night. Dawn and dusk ramp between them.
export function darknessAt(time) {
  const c = cycleOf(time);
  if (c < DAWN_END) return 1 - c / DAWN_END;
  if (c < DAY_END) return 0;
  if (c < DUSK_END) return (c - DAY_END) / (DUSK_END - DAY_END);
  return 1;
}

export function isNight(time) {
  return cycleOf(time) >= DUSK_END;
}

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const world = {
    seed,
    time: 0,
    phase: 'title', // title | play | dead | won
    paused: false,
    player: {
      x: WORLD_W / 2, y: WORLD_H / 2, vx: 0, vy: 0,
      hp: 100, hunger: 100, warmth: 100,
      facing: -Math.PI / 2, swingT: 0, swingCd: 0, invulnT: 0,
      axe: 'wood', moving: false, walkT: 0,
    },
    inv: { wood: 0, stone: 0, berry: 0, mushroom: 0, meat: 0, cooked: 0, fish: 0, cookedFish: 0 },
    trees: [], rocks: [], bushes: [], mushrooms: [],
    fires: [], shelters: [], spikes: [], torches: [], gardens: [],
    wolves: [], boars: [], rabbits: [], pondFish: [],
    fishing: { cast: null },
    particles: [], floaters: [],
    grass: [], flowers: [], leaves: [],
    pond: { x: WORLD_W * 0.22, y: WORLD_H * 0.24, rx: 190, ry: 120 },
    buildSel: 0,
    camera: { x: WORLD_W / 2, y: WORLD_H / 2 },
    shake: 0,
    message: '', messageT: 0,
    rain: false, rainSeed: 0,
    spawnedNight: 0, // which night's wolves have spawned
    stats: { chopped: 0, gathered: 0, built: 0, kills: 0, cooked: 0, slept: 0, harvested: 0, boars: 0, fished: 0, rabbits: 0 },
    score: 0,
    crackleT: 0,
    deathCause: '',
  };

  function scatter(n, minDist, margin, avoidPond) {
    const pts = [];
    let guard = 0;
    while (pts.length < n && guard < n * 60) {
      guard++;
      const x = range(rng, margin, WORLD_W - margin);
      const y = range(rng, margin, WORLD_H - margin);
      if (avoidPond) {
        const px = (x - world.pond.x) / world.pond.rx;
        const py = (y - world.pond.y) / world.pond.ry;
        if (px * px + py * py < 1.6) continue;
      }
      if (dist2(x, y, world.player.x, world.player.y) < 260 * 260) continue;
      let ok = true;
      for (const p of pts) {
        if (dist2(x, y, p.x, p.y) < minDist * minDist) { ok = false; break; }
      }
      if (ok) pts.push({ x, y });
    }
    return pts;
  }

  for (const p of scatter(46, 110, 60, true)) {
    world.trees.push({ x: p.x, y: p.y, hp: 3, shakeT: 0, sway: rng() * Math.PI * 2, size: range(rng, 0.85, 1.25) });
  }
  for (const p of scatter(18, 130, 60, true)) {
    world.rocks.push({ x: p.x, y: p.y, hp: 3, shakeT: 0, size: range(rng, 0.8, 1.3), rot: rng() * Math.PI });
  }
  for (const p of scatter(14, 120, 60, true)) {
    world.bushes.push({ x: p.x, y: p.y, amount: 3, regrowT: 0, sway: rng() * Math.PI * 2 });
  }
  for (const p of scatter(12, 100, 60, true)) {
    world.mushrooms.push({ x: p.x, y: p.y, amount: 2, regrowT: 0 });
  }
  for (let i = 0; i < 240; i++) {
    world.grass.push({ x: range(rng, 20, WORLD_W - 20), y: range(rng, 20, WORLD_H - 20), s: range(rng, 0.6, 1.4), hue: rng() });
  }
  for (let i = 0; i < 40; i++) {
    world.flowers.push({ x: range(rng, 30, WORLD_W - 30), y: range(rng, 30, WORLD_H - 30), c: pick(rng, ['#e8e36a', '#d97bb5', '#f2f2f2', '#e89a5a']) });
  }
  // The pond is stocked from the start, and the first rabbits are
  // already hopping: day 1 has a hunt before the boars arrive.
  world.pondFish = createPondFish(world.pond, 4, 1);
  spawnRabbits(world);
  return world;
}

export function say(world, text, dur) {
  world.message = text;
  world.messageT = dur || 2.6;
}

export function addFloater(world, x, y, text, color) {
  world.floaters.push({ x, y, text, color: color || '#f5edd6', t: 0, life: 1.1 });
}

export function addParticles(world, x, y, n, color, speed, life, size) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = speed * (0.4 + Math.random() * 0.8);
    world.particles.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 20,
      t: 0, life: life * (0.6 + Math.random() * 0.8),
      color, size: size * (0.7 + Math.random() * 0.6),
    });
  }
}

function nearestGatherable(world) {
  const p = world.player;
  let best = null;
  let bestD = REACH * REACH;
  const consider = (list, kind) => {
    for (const e of list) {
      if (kind === 'bush' && e.amount <= 0) continue;
      if (kind === 'mushroom' && e.amount <= 0) continue;
      const d = dist2(p.x, p.y, e.x, e.y);
      if (d < bestD) { bestD = d; best = { kind, e }; }
    }
  };
  consider(world.trees, 'tree');
  consider(world.rocks, 'rock');
  consider(world.bushes, 'bush');
  consider(world.mushrooms, 'mushroom');
  return best;
}

function nearestFire(world, maxD) {
  const p = world.player;
  let best = null;
  let bestD = maxD * maxD;
  for (const f of world.fires) {
    if (!f.lit) continue;
    const d = dist2(p.x, p.y, f.x, f.y);
    if (d < bestD) { bestD = d; best = f; }
  }
  return best;
}

function nearestShelter(world, maxD) {
  const p = world.player;
  for (const s of world.shelters) {
    if (dist2(p.x, p.y, s.x, s.y) < maxD * maxD) return s;
  }
  return null;
}

function canAfford(world, cost) {
  return world.inv.wood >= cost.wood && world.inv.stone >= cost.stone;
}

function pay(world, cost) {
  world.inv.wood -= cost.wood;
  world.inv.stone -= cost.stone;
}

function hurtPlayer(world, dmg, cause) {
  const p = world.player;
  if (p.invulnT > 0 || world.phase !== 'play') return;
  p.hp -= dmg;
  p.invulnT = 0.9;
  world.shake = 9;
  addParticles(world, p.x, p.y, 10, '#e8384f', 130, 0.5, 3);
  if (p.hp <= 0) {
    p.hp = 0;
    world.phase = 'dead';
    world.deathCause = cause;
  }
}

function spawnWolves(world) {
  const day = dayOf(world.time);
  const count = Math.min(2 + day, 6);
  const p = world.player;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.random() * 0.8;
    const r = 620 + Math.random() * 260;
    const x = clamp(p.x + Math.cos(a) * r, 60, WORLD_W - 60);
    const y = clamp(p.y + Math.sin(a) * r, 60, WORLD_H - 60);
    world.wolves.push({ x, y, hp: WOLF_HP + (day - 1) * 4, biteCd: 0, howled: false, flashT: 0, seed: Math.random() * 10 });
  }
  world.spawnedNight = day;
}

function updateWolves(world, dt, audio) {
  const p = world.player;
  for (const w of world.wolves) {
    if (w.flashT > 0) w.flashT -= dt;
    if (w.biteCd > 0) w.biteCd -= dt;
    const d = Math.sqrt(dist2(w.x, w.y, p.x, p.y));
    // A spike wall in the way hurts the wolf and stops it this step.
    let blocked = false;
    for (const s of world.spikes) {
      if (dist2(w.x, w.y, s.x, s.y) < 46 * 46) {
        blocked = true;
        s.hp -= 14 * dt;
        w.hp -= 9 * dt;
        if (Math.random() < dt * 6) addParticles(world, s.x, s.y - 8, 2, '#c9a86a', 90, 0.4, 2);
        break;
      }
    }
    if (blocked) continue;
    if (d > 26) {
      const sp = WOLF_SPEED * wolfSpeedFactor(world.rain) * (d > 500 ? 1.15 : 1);
      w.x += ((p.x - w.x) / d) * sp * dt;
      w.y += ((p.y - w.y) / d) * sp * dt;
    } else if (w.biteCd <= 0) {
      w.biteCd = WOLF_BITE_CD;
      hurtPlayer(world, WOLF_BITE, 'Torn apart by wolves in the dark.');
      if (audio) audio.hurt();
    }
    if (!w.howled && d < 480) {
      w.howled = true;
      if (audio) audio.howl();
    }
  }
  world.wolves = world.wolves.filter((w) => w.hp > 0);
  world.spikes = world.spikes.filter((s) => s.hp > 0);
}

function swingHit(world, audio) {
  const p = world.player;
  const hitX = p.x + Math.cos(p.facing) * 44;
  const hitY = p.y + Math.sin(p.facing) * 44;
  // Wolves first: an axe swing is a fight, not a harvest.
  for (const w of world.wolves) {
    const d = Math.sqrt(dist2(w.x, w.y, hitX, hitY));
    if (d < SWING_RANGE + 16) {
      const dmg = p.axe === 'stone' ? 22 : 15;
      w.hp -= dmg;
      w.flashT = 0.18;
      const a = angleTo(p.x, p.y, w.x, w.y);
      w.x += Math.cos(a) * 26;
      w.y += Math.sin(a) * 26;
      addParticles(world, w.x, w.y, 12, '#ff5a4a', 150, 0.5, 3);
      addFloater(world, w.x, w.y - 20, '-' + dmg, '#ff8a7a');
      if (w.hp <= 0) {
        world.inv.meat += 1;
        world.stats.kills += 1;
        addFloater(world, w.x, w.y - 34, '+1 raw meat', '#f5edd6');
        if (audio) audio.wolfDie();
      }
      return;
    }
  }
  // Boars second: same swing, a heavier animal, two meat for the kill.
  for (const b of world.boars) {
    const d = Math.sqrt(dist2(b.x, b.y, hitX, hitY));
    if (d < SWING_RANGE + 22) {
      const dmg = p.axe === 'stone' ? 22 : 15;
      b.hp -= dmg;
      b.flashT = 0.18;
      const a = angleTo(p.x, p.y, b.x, b.y);
      b.x += Math.cos(a) * 18;
      b.y += Math.sin(a) * 18;
      addParticles(world, b.x, b.y, 12, '#ff5a4a', 150, 0.5, 3);
      addFloater(world, b.x, b.y - 26, '-' + dmg, '#ff8a7a');
      if (b.hp <= 0) {
        world.inv.meat += 2;
        world.stats.kills += 1;
        world.stats.boars += 1;
        addFloater(world, b.x, b.y - 40, '+2 raw meat', '#f5edd6');
        if (audio) audio.wolfDie();
      }
      return;
    }
  }
  // Rabbits third: one swing, one meal — the early hunt.
  for (const r of world.rabbits) {
    const d = Math.sqrt(dist2(r.x, r.y, hitX, hitY));
    if (d < SWING_RANGE + 12) {
      const dmg = p.axe === 'stone' ? 22 : 15;
      r.hp -= dmg;
      addParticles(world, r.x, r.y, 8, '#9a8a76', 120, 0.5, 3);
      addFloater(world, r.x, r.y - 20, '-' + dmg, '#ff8a7a');
      if (r.hp <= 0) {
        world.inv.meat += 1;
        world.stats.kills += 1;
        world.stats.rabbits += 1;
        addFloater(world, r.x, r.y - 34, '+1 raw meat', '#f5edd6');
        if (audio) audio.wolfDie();
      }
      return;
    }
  }
  // A ripe garden bed beside the player is harvested by the swing.
  const ripe = nearestGarden(world.gardens, p.x, p.y, REACH);
  if (ripe && gardenIsRipe(ripe)) {
    harvestGarden(world, ripe);
    addFloater(world, ripe.x, ripe.y - 26, '+3 berries', '#d43d5c');
    addParticles(world, ripe.x, ripe.y - 10, 8, '#d43d5c', 100, 0.6, 3);
    if (audio) audio.pickup();
    return;
  }
  const target = nearestGatherable(world);
  if (!target) return;
  const e = target.e;
  e.shakeT = 0.22;
  if (target.kind === 'tree') {
    const perHit = p.axe === 'stone' ? 3 : 2;
    world.inv.wood += perHit;
    world.stats.gathered += perHit;
    addFloater(world, e.x, e.y - 30, '+' + perHit + ' wood', '#c9a86a');
    addParticles(world, e.x, e.y - 10, 8, '#7fae5a', 110, 0.6, 3);
    e.hp -= 1;
    if (e.hp <= 0) {
      world.inv.wood += 2;
      world.stats.chopped += 1;
      addFloater(world, e.x, e.y - 48, 'Tree felled! +2 wood', '#c9a86a');
      addParticles(world, e.x, e.y, 22, '#5d8a4a', 170, 0.8, 4);
      world.trees = world.trees.filter((t) => t !== e);
    }
    if (audio) audio.chop();
  } else if (target.kind === 'rock') {
    world.inv.stone += 2;
    world.stats.gathered += 2;
    addFloater(world, e.x, e.y - 26, '+2 stone', '#b9b9c0');
    addParticles(world, e.x, e.y - 8, 8, '#9a9aa2', 120, 0.5, 3);
    e.hp -= 1;
    if (e.hp <= 0) {
      world.inv.stone += 2;
      addFloater(world, e.x, e.y - 44, 'Rock broken! +2 stone', '#b9b9c0');
      world.rocks = world.rocks.filter((r) => r !== e);
    }
    if (audio) audio.chop();
  } else if (target.kind === 'bush') {
    world.inv.berry += 3;
    world.stats.gathered += 3;
    e.amount = 0;
    e.regrowT = 60;
    addFloater(world, e.x, e.y - 26, '+3 berries', '#d43d5c');
    addParticles(world, e.x, e.y - 10, 8, '#d43d5c', 100, 0.6, 3);
    if (audio) audio.pickup();
  } else if (target.kind === 'mushroom') {
    world.inv.mushroom += 2;
    world.stats.gathered += 2;
    e.amount = 0;
    e.regrowT = 75;
    addFloater(world, e.x, e.y - 22, '+2 mushrooms', '#c94f38');
    addParticles(world, e.x, e.y - 6, 6, '#e8e36a', 90, 0.5, 2);
    if (audio) audio.pickup();
  }
}

function eatBest(world, audio) {
  const p = world.player;
  // Best meal first: cooked, then raw, fish after meat — a raw fish
  // never beats a cooked meal, but it always beats starving.
  const order = [
    ['cooked', 'cookedMeat'], ['cookedFish', 'cookedFish'],
    ['berry', 'berry'], ['mushroom', 'mushroom'],
    ['meat', 'rawMeat'], ['fish', 'rawFish'],
  ];
  for (const [invKey, foodKey] of order) {
    if (world.inv[invKey] > 0) {
      world.inv[invKey] -= 1;
      const f = FOOD[foodKey];
      p.hunger = clamp(p.hunger + f.hunger, 0, 100);
      p.hp = clamp(p.hp + f.hp, 0, 100);
      addFloater(world, p.x, p.y - 30, '+' + f.hunger + ' hunger', '#f2b705');
      say(world, 'Ate ' + f.label.toLowerCase() + ' (+' + f.hunger + ' hunger).');
      if (audio) audio.eat();
      return true;
    }
  }
  say(world, 'Nothing to eat — pick berries, fish the pond or hunt.');
  if (audio) audio.denied();
  return false;
}

function tryBuild(world, audio) {
  const def = BUILDS[world.buildSel];
  if (!def) return;
  const p = world.player;
  const bx = p.x + Math.cos(p.facing) * 64;
  const by = p.y + Math.sin(p.facing) * 64;
  if (bx < 50 || bx > WORLD_W - 50 || by < 50 || by > WORLD_H - 50) {
    say(world, 'Too close to the edge of the clearing.');
    return;
  }
  if (!canAfford(world, def.cost)) {
    say(world, 'Not enough: ' + def.name + ' needs ' + def.cost.wood + ' wood' + (def.cost.stone ? ' + ' + def.cost.stone + ' stone' : '') + '.');
    if (audio) audio.denied();
    return;
  }
  pay(world, def.cost);
  world.stats.built += 1;
  if (world.buildSel === 1) world.fires.push({ x: bx, y: by, fuel: 60, fuelT: 0, lit: true });
  if (world.buildSel === 2) world.shelters.push({ x: bx, y: by });
  if (world.buildSel === 3) world.spikes.push({ x: bx, y: by, hp: 40 });
  if (world.buildSel === 4) world.torches.push({ x: bx, y: by });
  if (world.buildSel === 5) world.gardens.push(createGardenBed(bx, by));
  addParticles(world, bx, by - 10, 14, '#ffd23e', 120, 0.7, 3);
  say(world, 'Built a ' + def.name.toLowerCase() + '!');
  if (audio) audio.build();
}

function interact(world, audio) {
  const p = world.player;
  // A garden bed beside the player answers E first: harvest it ripe,
  // or plant a berry in an empty bed.
  const garden = nearestGarden(world.gardens, p.x, p.y, 90);
  if (garden) {
    if (gardenIsRipe(garden)) {
      harvestGarden(world, garden);
      addFloater(world, garden.x, garden.y - 26, '+3 berries', '#d43d5c');
      say(world, 'Harvested the garden bed (+3 berries). Plant another?');
      if (audio) audio.pickup();
      return;
    }
    if (!garden.planted) {
      if (plantGarden(world, garden)) {
        say(world, 'Planted a berry. Rain grows it fast — harvest in a while.');
        if (audio) audio.pickup();
      } else {
        say(world, 'A garden bed needs a berry to plant (pick some first).');
        if (audio) audio.denied();
      }
      return;
    }
    say(world, 'The garden is still growing — come back when the berries show.');
    return;
  }
  // Fishing answers E at the pond's edge: cast a line, reel a bite in,
  // or reel in too soon. A line already in the water answers E too,
  // even a step away from the pond.
  const nearPond = pondEdgeDistance(world.pond, p.x, p.y) < 120;
  if (nearPond || world.fishing.cast) {
    if (!world.fishing.cast) {
      if (castFishingLine(world)) {
        say(world, 'Line cast — watch the bobber, reel in (E) when it dips.');
        if (audio) audio.pickup();
      } else {
        say(world, 'Too far from the pond to fish — stand at its edge.');
        if (audio) audio.denied();
      }
      return;
    }
    const bobber = world.fishing.cast;
    const result = reelFishingLine(world);
    if (result === 'caught') {
      addFloater(world, bobber.x, bobber.y - 26, '+1 raw fish', '#7fb8c9');
      say(world, 'Caught a raw fish! Cook it at a campfire.');
      if (audio) audio.pickup();
    } else {
      say(world, 'Reeled in too soon — the fish never bit.');
      if (audio) audio.denied();
    }
    return;
  }
  // Feeding a fire comes next: standing by a fire with wood, E stokes it.
  const fire = nearestFire(world, 90);
  if (fire && world.inv.wood > 0) {
    world.inv.wood -= 1;
    fire.fuel = Math.min(fire.fuel + 30, 240);
    fire.lit = true;
    addFloater(world, fire.x, fire.y - 30, '+30 s fuel', '#ff7a1a');
    if (audio) audio.crackle();
    return;
  }
  // Sleeping in a lean-to skips the night.
  const shelter = nearestShelter(world, 90);
  if (shelter && isNight(world.time)) {
    world.time = (Math.floor(world.time / DAY_LEN) + 1) * DAY_LEN;
    p.hp = clamp(p.hp + 30, 0, 100);
    p.hunger = clamp(p.hunger - 20, 0, 100);
    p.warmth = 100;
    world.stats.slept += 1;
    world.wolves = [];
    if (dayOf(world.time) > NIGHTS_TO_WIN) {
      world.phase = 'won';
      if (audio) audio.win();
      return;
    }
    say(world, 'You slept through the night. Dawn breaks on day ' + dayOf(world.time) + '.');
    if (audio) audio.dawn();
    return;
  }
  if (shelter && !isNight(world.time)) {
    say(world, 'The lean-to is for sleeping — come back at night.');
    return;
  }
  // Cooking at a lit fire: raw meat first, then raw fish — a cooked
  // fish is worth more than a raw one, and the fire is already lit.
  if (fire && (world.inv.meat > 0 || world.inv.fish > 0)) {
    if (world.inv.meat > 0) {
      world.inv.meat -= 1;
      world.inv.cooked += 1;
      world.stats.cooked += 1;
      addFloater(world, fire.x, fire.y - 30, '+1 cooked meat', '#ff9a5a');
      say(world, 'Cooked meat over the fire (+45 hunger when eaten).');
    } else {
      world.inv.fish -= 1;
      world.inv.cookedFish += 1;
      world.stats.cooked += 1;
      addFloater(world, fire.x, fire.y - 30, '+1 cooked fish', '#7fb8c9');
      say(world, 'Cooked fish over the fire (+35 hunger when eaten).');
    }
    if (audio) audio.cook();
    return;
  }
  // Otherwise E is a gather/swing, same as clicking.
  if (p.swingCd <= 0) {
    p.swingT = SWING_TIME;
    p.swingCd = SWING_TIME + 0.12;
    swingHit(world, audio);
  }
}

function collide(world, p, dt) {
  // Trees and rocks are solid; the pond is soft ground you wade out of.
  for (const t of world.trees) {
    const d = Math.sqrt(dist2(p.x, p.y, t.x, t.y + 6));
    if (d < 26 && d > 0.01) {
      p.x += ((p.x - t.x) / d) * (26 - d);
      p.y += ((p.y - (t.y + 6)) / d) * (26 - d);
    }
  }
  for (const r of world.rocks) {
    const d = Math.sqrt(dist2(p.x, p.y, r.x, r.y));
    if (d < 30 && d > 0.01) {
      p.x += ((p.x - r.x) / d) * (30 - d);
      p.y += ((p.y - r.y) / d) * (30 - d);
    }
  }
  for (const s of world.shelters) {
    const d = Math.sqrt(dist2(p.x, p.y, s.x, s.y));
    if (d < 30 && d > 0.01) {
      p.x += ((p.x - s.x) / d) * (30 - d);
      p.y += ((p.y - s.y) / d) * (30 - d);
    }
  }
  for (const f of world.fires) {
    const d = Math.sqrt(dist2(p.x, p.y, f.x, f.y));
    if (d < 24 && d > 0.01) {
      p.x += ((p.x - f.x) / d) * (24 - d);
      p.y += ((p.y - f.y) / d) * (24 - d);
    }
  }
  const px = (p.x - world.pond.x) / world.pond.rx;
  const py = (p.y - world.pond.y) / world.pond.ry;
  const inside = px * px + py * py;
  if (inside < 1) {
    const a = Math.atan2(py, px);
    p.x = world.pond.x + Math.cos(a) * world.pond.rx * 1.02;
    p.y = world.pond.y + Math.sin(a) * world.pond.ry * 1.02;
  }
  p.x = clamp(p.x, 30, WORLD_W - 30);
  p.y = clamp(p.y, 30, WORLD_H - 30);
}

// One fixed simulation step. input is the shared input object; audio may
// be null (headless tests and staged screenshots run silent).
export function stepWorld(world, input, audio, dt) {
  const p = world.player;
  if (world.phase !== 'play' || world.paused) return;

  const prevCycle = cycleOf(world.time);
  world.time += dt;
  const cyc = cycleOf(world.time);

  // Dawn breaks: new day, maybe rain, maybe a win — and from day 2 the
  // boars come out to graze.
  if (prevCycle > cyc) {
    const day = dayOf(world.time);
    if (day > NIGHTS_TO_WIN) {
      world.phase = 'won';
      if (audio) audio.win();
      return;
    }
    world.rain = Math.random() < 0.25;
    spawnBoars(world);
    spawnRabbits(world);
    if (audio) audio.dawn();
    say(world, 'Day ' + day + ' dawns. ' + (world.rain ? 'Rain today — fires burn fast, gardens grow fast.' : 'Clear skies.'));
  }
  // Night falls: the wolves come out, and the boars leave.
  if (prevCycle < DUSK_END && cyc >= DUSK_END && world.spawnedNight < dayOf(world.time)) {
    spawnWolves(world);
    world.boars = [];
    say(world, 'Night falls. Something howls in the dark…');
  }

  // Movement.
  let mx = 0;
  let my = 0;
  if (input.held('up')) my -= 1;
  if (input.held('down')) my += 1;
  if (input.held('left')) mx -= 1;
  if (input.held('right')) mx += 1;
  if (mx !== 0 || my !== 0) {
    const len = Math.hypot(mx, my);
    p.x += (mx / len) * PLAYER_SPEED * dt;
    p.y += (my / len) * PLAYER_SPEED * dt;
    p.facing = Math.atan2(my, mx);
    p.moving = true;
    p.walkT += dt;
  } else {
    p.moving = false;
  }
  collide(world, p, dt);

  // Aim: the axe follows the mouse when the mouse has moved over the game.
  const cam = world.camera;
  const wx = input.mouseX + cam.x - 640;
  const wy = input.mouseY + cam.y - 360;
  if (Math.hypot(wx - p.x, wy - p.y) > 30) {
    p.facing = Math.atan2(wy - p.y, wx - p.x);
  }

  if (p.swingT > 0) p.swingT -= dt;
  if (p.swingCd > 0) p.swingCd -= dt;
  if (p.invulnT > 0) p.invulnT -= dt;

  // Attack / gather on click or Space.
  if ((input.clicked || input.hit('action')) && p.swingCd <= 0) {
    if (world.buildSel > 0 && input.clicked) {
      tryBuild(world, audio);
    } else {
      p.swingT = SWING_TIME;
      p.swingCd = SWING_TIME + 0.12;
      swingHit(world, audio);
    }
  }
  if (input.hit('interact')) interact(world, audio);
  if (input.hit('eat')) eatBest(world, audio);

  // Build selection.
  for (let i = 1; i <= 5; i++) {
    if (input.hit('build' + i)) {
      world.buildSel = world.buildSel === i ? 0 : i;
      if (world.buildSel > 0) say(world, BUILDS[world.buildSel].name + ': ' + BUILDS[world.buildSel].hint);
    }
  }
  if (input.hit('torch')) world.buildSel = world.buildSel === 4 ? 0 : 4;
  // Craft a stone axe: 3 stone, doubles wood per swing.
  if (input.hit('craft')) {
    if (p.axe === 'stone') {
      say(world, 'Your axe is already stone-tipped.');
    } else if (world.inv.stone >= STONE_AXE_COST.stone) {
      world.inv.stone -= STONE_AXE_COST.stone;
      p.axe = 'stone';
      say(world, 'Stone axe crafted! Trees fall faster, +3 wood a swing.');
      if (audio) audio.craft();
    } else {
      say(world, 'Stone axe needs 3 stone (have ' + world.inv.stone + ').');
      if (audio) audio.denied();
    }
  }
  if (input.hit('mute') && audio) {
    audio.muted = !audio.muted;
    say(world, audio.muted ? 'Sound off.' : 'Sound on.');
  }

  // Hunger, warmth, health.
  p.hunger = clamp(p.hunger - HUNGER_DRAIN * dt, 0, 100);
  const fire = nearestFire(world, 210);
  const torchNear = world.torches.some((t) => dist2(p.x, p.y, t.x, t.y) < 150 * 150);
  const nearLight = fire !== null || torchNear;
  const night = isNight(world.time);
  if (night && !nearLight) p.warmth = clamp(p.warmth - WARMTH_DRAIN_NIGHT * dt, 0, 100);
  else if (nearLight) p.warmth = clamp(p.warmth + WARMTH_REGEN_FIRE * dt, 0, 100);
  else if (!night) p.warmth = clamp(p.warmth + 2 * dt, 0, 100);
  if (p.hunger <= 0) {
    p.hp -= STARVE_DPS * dt;
    if (Math.random() < dt * 0.5) say(world, 'Starving! Eat something.');
  }
  if (p.warmth <= 0) {
    p.hp -= FREEZE_DPS * dt;
    if (Math.random() < dt * 0.5) say(world, 'Freezing! Get to a fire.');
  }
  if (nearLight && fire && p.hp < 100) p.hp = clamp(p.hp + HEAL_NEAR_FIRE * dt, 0, 100);
  if (p.hp <= 0) {
    p.hp = 0;
    world.phase = 'dead';
    world.deathCause = p.hunger <= 0 ? 'Starved in the wilds.' : 'The cold took you.';
    if (audio) audio.gameOver();
    return;
  }

  // Fires burn fuel: 1 wood per 30 s at night, per 60 s by day — and
  // twice as fast in the rain.
  for (const f of world.fires) {
    if (!f.lit) continue;
    f.fuelT += dt;
    const burn = fireBurnSeconds(world.rain, night);
    if (f.fuelT >= burn) {
      f.fuelT = 0;
      f.fuel -= 1;
      if (f.fuel <= 0) {
        f.lit = false;
        say(world, 'A campfire burned out! Feed it wood (E) to relight.');
      }
    }
  }
  // Fire crackle ambience.
  world.crackleT -= dt;
  if (world.crackleT <= 0 && fire && audio && !audio.muted) {
    world.crackleT = 0.25 + Math.random() * 0.6;
    audio.crackle();
  }

  // Regrowth.
  for (const b of world.bushes) {
    if (b.amount <= 0) {
      b.regrowT -= dt;
      if (b.regrowT <= 0) b.amount = 3;
    }
  }
  for (const m of world.mushrooms) {
    if (m.amount <= 0) {
      m.regrowT -= dt;
      if (m.regrowT <= 0) m.amount = 2;
    }
  }
  for (const t of world.trees) if (t.shakeT > 0) t.shakeT -= dt;
  for (const r of world.rocks) if (r.shakeT > 0) r.shakeT -= dt;

  updateWolves(world, dt, audio);
  updateBoars(world, dt, (dmg) => hurtPlayer(world, dmg, 'Gored by a boar in the daylight.'));
  updateRabbits(world, dt, night);
  if (updateFishing(world, dt) === 'missed') {
    say(world, 'Too slow — the fish got away.');
  }
  updateGardens(world.gardens, dt, gardenGrowthRate(world.rain));

  // Ambient particles: leaves by day, fireflies by night, rain when wet.
  if (Math.random() < dt * (night ? 2 : 5)) {
    const lx = p.x + (Math.random() - 0.5) * 900;
    const ly = p.y + (Math.random() - 0.5) * 600;
    if (night) {
      world.particles.push({ x: lx, y: ly, vx: (Math.random() - 0.5) * 12, vy: -8 - Math.random() * 10, t: 0, life: 2.5, color: '#d8f79a', size: 2.5 });
    } else {
      world.particles.push({ x: lx, y: ly, vx: -14 - Math.random() * 20, vy: 12 + Math.random() * 14, t: 0, life: 3, color: '#a8c46a', size: 3 });
    }
  }
  if (fire && Math.random() < dt * 14) {
    world.particles.push({
      x: fire.x + (Math.random() - 0.5) * 20, y: fire.y - 6,
      vx: (Math.random() - 0.5) * 12, vy: -34 - Math.random() * 30,
      t: 0, life: 0.9, color: Math.random() < 0.5 ? '#ffd23e' : '#ff7a1a', size: 2.5,
    });
  }

  // Particles and floaters age.
  for (const pt of world.particles) {
    pt.t += dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 12 * dt;
  }
  world.particles = world.particles.filter((pt) => pt.t < pt.life);
  if (world.particles.length > 320) world.particles.splice(0, world.particles.length - 320);
  for (const f of world.floaters) f.t += dt;
  world.floaters = world.floaters.filter((f) => f.t < f.life);
  if (world.messageT > 0) world.messageT -= dt;
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 26);

  // Camera follows the player, clamped to the world.
  const tx = clamp(p.x, 640, WORLD_W - 640);
  const ty = clamp(p.y, 360, WORLD_H - 360);
  world.camera.x += (tx - world.camera.x) * Math.min(1, dt * 6);
  world.camera.y += (ty - world.camera.y) * Math.min(1, dt * 6);

  // Score: days matter most, then kills, gathering, fishing and building.
  world.score =
    (dayOf(world.time) - 1) * 1000 +
    world.stats.kills * 100 +
    world.stats.gathered * 5 +
    world.stats.built * 50 +
    world.stats.cooked * 20 +
    world.stats.harvested * 30 +
    world.stats.fished * 20;
}

export function scoreOf(world) {
  return world.score;
}
