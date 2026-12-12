// tide.js — the flood itself: a breathing tide level, sluice gates that
// swap open and shut, and the breath you spend wading through deep water.
// The maze is never static: low corridors drown first, so the safe route
// keeps moving uphill and a wrong turn costs air, not just seconds.

export function makeTide(level) {
  return {
    // Tide level in the same 0..1 units as cell height.
    level: level.tideStart,
    peak: level.tidePeak,
    period: level.tidePeriod, // seconds for one full in-and-out breath
    phase: 0,
    rising: true,
  };
}

// One smooth swell per period: water climbs toward the peak, hangs, then
// ebbs back, giving the player a readable rhythm to plan crossings by.
export function advanceTide(tide, dt) {
  tide.phase += dt / tide.period;
  const wave = 0.5 - 0.5 * Math.cos(tide.phase * Math.PI * 2);
  const previous = tide.level;
  tide.level = tide.peak * wave;
  tide.rising = tide.level > previous;
  return tide.level;
}

export function depthAt(cell, tideLevel) {
  return Math.max(0, tideLevel - cell.height);
}

export function isDeep(cell, tideLevel) {
  return depthAt(cell, tideLevel) > 0.16;
}

// Sluice gates come in opposed pairs (A open means B shut). Turning a
// wheel swaps every pair at once, so one switch re-routes the whole maze
// and can strand the water — or you — on the wrong side of a gate.
export function placeGates(maze, rng, pairCount) {
  const candidates = [];
  for (const cell of maze.cells) {
    for (const dir of ["e", "s"]) {
      if (cell.walls[dir]) continue;
      const nx = cell.x + (dir === "e" ? 1 : 0);
      const ny = cell.y + (dir === "s" ? 1 : 0);
      if (nx >= maze.cols || ny >= maze.rows) continue;
      // Keep gates away from the start corner so level openings stay fair.
      if (cell.x + cell.y < 4) continue;
      candidates.push({ cell, dir });
    }
  }
  const gates = [];
  const used = new Set();
  let guard = 0;
  while (gates.length < pairCount * 2 && guard++ < 400 && candidates.length) {
    const pick = candidates[Math.floor(rng() * candidates.length)];
    const id = `${pick.cell.x},${pick.cell.y},${pick.dir}`;
    if (used.has(id)) continue;
    used.add(id);
    const pair = Math.floor(gates.length / 2);
    const gate = {
      id: gates.length, pair, cell: pick.cell, dir: pick.dir,
      // Every A gate moves together, opposite every B gate, at any level.
      label: gates.length % 2 === 0 ? "A" : "B",
    };
    pick.cell.gate = gate;
    gates.push(gate);
  }
  return gates;
}

export function initialGateState(gates) {
  const open = {};
  for (const gate of gates) open[gate.id] = gate.id % 2 === 0;
  return open;
}

export function swapGates(gates, open) {
  const next = {};
  for (const gate of gates) next[gate.id] = !open[gate.id];
  return next;
}

// Breath: deep water drains it, dry ground refills it. Running out washes
// you back to the last lantern you lit, with a time penalty on the clock.
export function makeBreath() {
  return { value: 1, max: 1 };
}

export function advanceBreath(breath, depth, dt) {
  if (depth > 0.16) breath.value -= dt * (0.16 + depth * 0.55);
  else if (depth > 0.02) breath.value -= dt * 0.03;
  else breath.value += dt * 0.45;
  breath.value = Math.max(0, Math.min(breath.max, breath.value));
  return breath.value > 0;
}
