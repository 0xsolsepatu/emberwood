// Emberwood — garden.js: the garden bed, the game's renewable food.
// A bed is built with wood, planted with a berry, and grows through
// three visible stages — shoots, leaves, ripe berries — over about a
// minute and a half of game time. Planting spends a berry you could eat
// now to grow three later, and rain doubles the growth, so the bed turns
// the berry-vs-wood choice into a real plan: eat today, or plant for
// tomorrow. A ripe bed is harvested with E or an axe swing beside it.

export const GARDEN_STAGE_SECONDS = 30; // seconds of growth per stage
export const GARDEN_STAGES = 3; // 0 shoots, 1 leaves, 2 bush, 3 ripe
export const GARDEN_HARVEST_BERRIES = 3;
export const GARDEN_PLANT_COST_BERRIES = 1;

export function createGardenBed(x, y) {
  return { x, y, planted: false, growth: 0, stage: 0 };
}

export function gardenStageOf(garden) {
  if (!garden.planted) return 0;
  return Math.min(GARDEN_STAGES, Math.floor(garden.growth / GARDEN_STAGE_SECONDS));
}

export function gardenIsRipe(garden) {
  return garden.planted && gardenStageOf(garden) >= GARDEN_STAGES;
}

// Advance every planted bed one step. growthRate comes from weather.js
// (1 normally, 2 in rain) so the caller owns the weather rule.
export function updateGardens(gardens, dt, growthRate) {
  for (const g of gardens) {
    if (!g.planted) continue;
    if (gardenStageOf(g) >= GARDEN_STAGES) continue;
    g.growth += dt * growthRate;
    g.stage = gardenStageOf(g);
  }
}

// The nearest bed within reach of a point, or null.
export function nearestGarden(gardens, x, y, maxD) {
  let best = null;
  let bestD = maxD * maxD;
  for (const g of gardens) {
    const dx = g.x - x;
    const dy = g.y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = g;
    }
  }
  return best;
}

// Planting spends one berry from the inventory and starts the growth.
export function plantGarden(world, garden) {
  if (garden.planted) return false;
  if (world.inv.berry < GARDEN_PLANT_COST_BERRIES) return false;
  world.inv.berry -= GARDEN_PLANT_COST_BERRIES;
  garden.planted = true;
  garden.growth = 0;
  garden.stage = 0;
  return true;
}

// Harvesting a ripe bed pays three berries and leaves the bed empty,
// ready to plant again.
export function harvestGarden(world, garden) {
  if (!gardenIsRipe(garden)) return false;
  world.inv.berry += GARDEN_HARVEST_BERRIES;
  world.stats.harvested += 1;
  garden.planted = false;
  garden.growth = 0;
  garden.stage = 0;
  return true;
}
