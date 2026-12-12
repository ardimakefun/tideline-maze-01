// main.js — Tideline game state and loop: six drowning mazes, a keeper
// with a lantern, shards in the dead ends, opposed sluice gates, a chart
// that fills as you walk, and a clock and step counter on every run.
// Keyboard walks; the mouse charts a dry route and follows it.

import { generateMaze, findRoute, deadEnds, farthestCell, cellAt, makeRng } from "./maze.js";
import { makeTide, advanceTide, depthAt, placeGates, initialGateState, swapGates, makeBreath, advanceBreath } from "./tide.js";
import { LEVELS, levelByIndex } from "./levels.js";
import { drawGame, boardGeometry, VIEW } from "./render.js";
import { unlockAudio, toggleMute, sfx } from "./audio.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);

const state = {
  phase: "title",
  levelIndex: 0,
  level: LEVELS[0],
  maze: null, gates: [], gatesOpen: {}, tide: null, breath: makeBreath(),
  player: { x: 0.5, y: 0.5, facing: 1, moving: false },
  exit: null, shards: [], inkPots: [], lanterns: [], wheels: [],
  shardsGot: 0, sightRadius: 2.6, checkpoint: null,
  time: 0, steps: 0, score: 0, totalTime: 0, totalSteps: 0,
  route: null, routeTarget: null, hoverCell: null,
  particles: [], toast: null, wheelSpin: 0, chartedPct: 0,
  nextLevelName: "", geo: null, lastCell: null, stepTimer: 0,
};

const keys = new Set();
let dashEnergy = 1;

function toast(text, ms = 2600) {
  state.toast = { text, until: performance.now() + ms };
}

function spreadPicks(rng, pool, count, minGap, avoid) {
  const picks = [];
  const shuffled = [...pool].sort(() => rng() - 0.5);
  for (const cell of shuffled) {
    if (picks.length >= count) break;
    if (avoid.some((a) => Math.abs(a.x - cell.x) + Math.abs(a.y - cell.y) < minGap)) continue;
    if (picks.some((p) => Math.abs(p.x - cell.x) + Math.abs(p.y - cell.y) < minGap)) continue;
    picks.push(cell);
  }
  return picks;
}

function startLevel(index, keepScore) {
  state.levelIndex = index;
  state.level = levelByIndex(index);
  const level = state.level;
  const maze = generateMaze(level.cols, level.rows, level.seed, level.loops);
  state.maze = maze;
  const rng = makeRng(level.seed * 7 + 13);
  state.gates = placeGates(maze, rng, level.gatePairs);
  state.gatesOpen = initialGateState(state.gates);
  const start = cellAt(maze, 0, level.rows - 1);
  const far = farthestCell(maze, start, state.gatesOpen);
  state.exit = far.cell;
  state.exit.height = 0.97; // the beacon stands on the highest rock
  const ends = deadEnds(maze).filter((c) => c !== start && c !== state.exit);
  const shardCells = spreadPicks(rng, ends, level.shards, 5, [start, state.exit]);
  // If dead ends run short, shards fall back to far, low cells.
  while (shardCells.length < level.shards) {
    const rest = maze.cells.filter((c) => c !== start && c !== state.exit && !shardCells.includes(c));
    shardCells.push(rest[Math.floor(rng() * rest.length)]);
  }
  state.shards = shardCells.map((cell) => ({ cell, got: false }));
  const openCells = maze.cells.filter((c) => c !== start && c !== state.exit && !shardCells.includes(c));
  state.inkPots = spreadPicks(rng, openCells, level.inkPots, 6, [start])
    .map((cell) => ({ cell, got: false }));
  state.lanterns = spreadPicks(rng, openCells, 3, 7, [start, state.exit])
    .map((cell) => ({ cell, lit: false }));
  // One sluice wheel per gate pair, placed a short walk from its gates.
  state.wheels = [];
  for (let pair = 0; pair < level.gatePairs; pair++) {
    const gateCell = state.gates[pair * 2]?.cell;
    if (!gateCell) continue;
    const near = openCells
      .filter((c) => Math.abs(c.x - gateCell.x) + Math.abs(c.y - gateCell.y) >= 2)
      .sort((a, b) =>
        (Math.abs(a.x - gateCell.x) + Math.abs(a.y - gateCell.y)) -
        (Math.abs(b.x - gateCell.x) + Math.abs(b.y - gateCell.y)));
    const cell = near[Math.floor(rng() * Math.min(6, near.length))] || gateCell;
    if (!state.wheels.some((w) => w.cell === cell)) state.wheels.push({ cell, pair });
  }
  state.tide = makeTide({ tideStart: 0, tidePeak: level.tidePeak, tidePeriod: level.tidePeriod });
  state.breath = makeBreath();
  state.player = { x: start.x + 0.5, y: start.y + 0.5, facing: 1, moving: false };
  state.checkpoint = start;
  state.lastCell = start;
  state.shardsGot = 0;
  state.sightRadius = 2.6;
  state.time = 0;
  state.steps = 0;
  state.route = null;
  state.routeTarget = null;
  state.particles = [];
  state.chartedPct = 0;
  state.objective = `Gather ${level.shards} beacon shards, then reach the EXIT`;
  if (!keepScore) { state.score = 0; state.totalTime = 0; state.totalSteps = 0; }
  revealAround(state.player.x, state.player.y);
  state.phase = "play";
}

function revealAround(px, py) {
  const r = state.sightRadius;
  for (const cell of state.maze.cells) {
    const d = Math.hypot(cell.x + 0.5 - px, cell.y + 0.5 - py);
    if (d <= r) cell.explored = true;
  }
  const seen = state.maze.cells.filter((c) => c.explored).length;
  state.chartedPct = Math.round((seen / state.maze.cells.length) * 100);
}

function playerCell() {
  return cellAt(state.maze, Math.floor(state.player.x), Math.floor(state.player.y));
}

function wallSegmentsAround(px, py) {
  const segs = [];
  const cx = Math.floor(px), cy = Math.floor(py);
  for (let y = cy - 1; y <= cy + 1; y++) {
    for (let x = cx - 1; x <= cx + 1; x++) {
      const cell = cellAt(state.maze, x, y);
      if (!cell) continue;
      if (cell.walls.n) segs.push([x, y, x + 1, y]);
      if (cell.walls.w) segs.push([x, y, x, y + 1]);
      if (x === state.maze.cols - 1 && cell.walls.e) segs.push([x + 1, y, x + 1, y + 1]);
      if (y === state.maze.rows - 1 && cell.walls.s) segs.push([x, y + 1, x + 1, y + 1]);
      if (cell.gate && !state.gatesOpen[cell.gate.id]) {
        if (cell.gate.dir === "e") segs.push([x + 1, y, x + 1, y + 1]);
        if (cell.gate.dir === "s") segs.push([x, y + 1, x + 1, y + 1]);
      }
    }
  }
  return segs;
}

function movePlayer(dx, dy, dt, speed) {
  const p = state.player;
  p.x += dx * speed * dt;
  p.y += dy * speed * dt;
  const radius = 0.3;
  for (const [x1, y1, x2, y2] of wallSegmentsAround(p.x, p.y)) {
    const vx = x2 - x1, vy = y2 - y1;
    const len2 = vx * vx + vy * vy;
    let t = len2 ? ((p.x - x1) * vx + (p.y - y1) * vy) / len2 : 0;
    t = Math.max(0, Math.min(1, t));
    const nearX = x1 + vx * t, nearY = y1 + vy * t;
    const dist = Math.hypot(p.x - nearX, p.y - nearY);
    if (dist > 0 && dist < radius) {
      p.x = nearX + ((p.x - nearX) / dist) * radius;
      p.y = nearY + ((p.y - nearY) / dist) * radius;
    }
  }
  p.x = Math.max(radius, Math.min(state.maze.cols - radius, p.x));
  p.y = Math.max(radius, Math.min(state.maze.rows - radius, p.y));
}

function burst(cellX, cellY, color, count) {
  if (!state.geo) return;
  const gx = state.geo.x + cellX * state.geo.cell;
  const gy = state.geo.y + cellY * state.geo.cell;
  for (let i = 0; i < count; i++) {
    const ang = Math.random() * Math.PI * 2;
    const sp = 30 + Math.random() * 90;
    state.particles.push({
      x: gx, y: gy, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 40,
      life: 0.7, maxLife: 0.7, size: 2 + Math.random() * 3, color,
    });
  }
}

function turnWheels() {
  state.gatesOpen = swapGates(state.gates, state.gatesOpen);
  state.wheelSpin += Math.PI / 2;
  sfx.gate();
  toast("Sluice gates swapped — A ⇄ B");
  if (state.routeTarget) chartRoute(state.routeTarget);
}

function chartRoute(targetCell) {
  const route = findRoute(state.maze, playerCell(), targetCell, state.gatesOpen, state.tide.level);
  if (route && route.length > 1) {
    state.route = route;
    state.routeTarget = targetCell;
  } else {
    state.route = null;
    state.routeTarget = null;
    toast("No dry route there — try a sluice wheel");
    sfx.denied();
  }
}

function collectAt(cell) {
  for (const shard of state.shards) {
    if (!shard.got && shard.cell === cell) {
      shard.got = true;
      state.shardsGot++;
      state.score += 150;
      sfx.shard(state.shardsGot);
      burst(cell.x + 0.5, cell.y + 0.5, "#ffd24c", 22);
      if (state.shardsGot >= state.level.shards) {
        state.objective = "The beacon is LIT — reach the EXIT before the peak";
        toast("Beacon lit! The exit is open");
        sfx.beaconOpen();
      } else {
        toast(`Shard ${state.shardsGot} of ${state.level.shards}`);
        const left = state.level.shards - state.shardsGot;
        state.objective = `Gather ${left} more ${left === 1 ? "shard" : "shards"}, then reach the EXIT`;
      }
    }
  }
  for (const pot of state.inkPots) {
    if (!pot.got && pot.cell === cell) {
      pot.got = true;
      state.sightRadius = Math.min(4.4, state.sightRadius + 0.7);
      state.score += 40;
      sfx.ink();
      toast("Ink! Your lantern charts farther");
      burst(cell.x + 0.5, cell.y + 0.5, "#57c8b4", 16);
      revealAround(state.player.x, state.player.y);
    }
  }
  for (const lamp of state.lanterns) {
    if (!lamp.lit && lamp.cell === cell) {
      lamp.lit = true;
      state.checkpoint = cell;
      state.score += 60;
      sfx.lantern();
      toast("Lantern lit — wash-out checkpoint set");
      burst(cell.x + 0.5, cell.y + 0.5, "#ffcf6e", 14);
    }
  }
}

function finishLevel() {
  const timeBonus = Math.max(0, 600 - Math.floor(state.time) * 2);
  state.score += 400 + timeBonus + state.chartedPct * 3;
  state.totalTime += state.time;
  state.totalSteps += state.steps;
  sfx.win();
  burst(state.exit.x + 0.5, state.exit.y + 0.5, "#ffd24c", 60);
  if (state.levelIndex + 1 >= LEVELS.length) {
    state.phase = "won";
  } else {
    state.nextLevelName = LEVELS[state.levelIndex + 1].name;
    state.phase = "levelDone";
  }
}

function update(dt) {
  if (state.phase !== "play") return;
  state.time += dt;
  advanceTide(state.tide, dt);
  const cell = playerCell();
  if (!cell) return;
  const depth = depthAt(cell, state.tide.level);
  if (!advanceBreath(state.breath, depth, dt)) {
    // Washed out: back to the last lantern, clock penalty, route cleared.
    sfx.washed();
    state.time += 15;
    state.player.x = state.checkpoint.x + 0.5;
    state.player.y = state.checkpoint.y + 0.5;
    state.breath = makeBreath();
    state.route = null;
    state.routeTarget = null;
    toast("Washed out! Back to your lantern (+15s)");
    return;
  }

  let dx = 0, dy = 0;
  if (keys.has("arrowleft") || keys.has("a")) dx -= 1;
  if (keys.has("arrowright") || keys.has("d")) dx += 1;
  if (keys.has("arrowup") || keys.has("w")) dy -= 1;
  if (keys.has("arrowdown") || keys.has("s")) dy += 1;
  if (dx || dy) { state.route = null; state.routeTarget = null; }

  if (!dx && !dy && state.route && state.route.length > 1) {
    const next = state.route[1];
    const tx = next.x + 0.5, ty = next.y + 0.5;
    const vx = tx - state.player.x, vy = ty - state.player.y;
    if (Math.hypot(vx, vy) < 0.12) state.route = state.route.slice(1);
    else { dx = vx; dy = vy; }
    if (state.route.length <= 1) { state.route = null; state.routeTarget = null; }
  }

  const dashing = (keys.has("shift")) && dashEnergy > 0.05 && (dx || dy);
  dashEnergy = Math.max(0, Math.min(1, dashEnergy + (dashing ? -dt * 0.55 : dt * 0.4)));
  const wade = depth > 0.16 ? 0.45 : depth > 0.02 ? 0.72 : 1;
  const speed = 4.6 * wade * (dashing ? 1.65 : 1);
  state.player.moving = !!(dx || dy);
  if (dx || dy) {
    const len = Math.hypot(dx, dy);
    if (Math.abs(dx) > 0.1) state.player.facing = dx > 0 ? 1 : -1;
    movePlayer(dx / len, dy / len, dt, speed);
    state.stepTimer -= dt * speed;
    if (state.stepTimer <= 0) {
      state.stepTimer = 0.55;
      sfx.step(depth > 0.02);
      if (depth > 0.02) burst(state.player.x, state.player.y + 0.25, "#bfe8f2", 4);
    }
  }

  const nowCell = playerCell();
  if (nowCell && nowCell !== state.lastCell) {
    state.steps++;
    state.lastCell = nowCell;
    nowCell.inked = true;
    collectAt(nowCell);
    if (nowCell === state.exit) {
      if (state.shardsGot >= state.level.shards) { finishLevel(); return; }
      const need = state.level.shards - state.shardsGot;
      toast(`The beacon needs ${need} more ${need === 1 ? "shard" : "shards"}`);
      sfx.denied();
    }
  }
  revealAround(state.player.x, state.player.y);
  for (const p of state.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 160 * dt; p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
}

// --- input: keyboard walks, mouse charts ---------------------------------
window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  unlockAudio();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) event.preventDefault();
  if (key === "enter" || key === " ") {
    if (state.phase === "title") { startLevel(0, false); return; }
    if (state.phase === "levelDone") { startLevel(state.levelIndex + 1, true); return; }
    if (state.phase === "won") { startLevel(0, false); return; }
    if (key === " " && state.phase === "play") {
      const cell = playerCell();
      if (state.wheels.some((w) => Math.abs(w.cell.x - cell.x) + Math.abs(w.cell.y - cell.y) <= 1)) turnWheels();
      else toast("Stand by a sluice wheel to turn it");
      return;
    }
  }
  if (key === "p") {
    if (state.phase === "play") state.phase = "paused";
    else if (state.phase === "paused") state.phase = "play";
    return;
  }
  if (key === "m") { toast(toggleMute() ? "Sound off" : "Sound on"); return; }
  if (key === "r" && state.phase === "play") { startLevel(state.levelIndex, true); return; }
  if (/^[1-6]$/.test(key)) { startLevel(Number(key) - 1, true); return; }
  keys.add(key);
});
window.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (VIEW.w / rect.width),
    y: (event.clientY - rect.top) * (VIEW.h / rect.height),
  };
}
function cellFromPoint(point) {
  const geo = state.geo || boardGeometry(state.maze);
  const cx = Math.floor((point.x - geo.x) / geo.cell);
  const cy = Math.floor((point.y - geo.y) / geo.cell);
  return cellAt(state.maze, cx, cy);
}
canvas.addEventListener("mousemove", (event) => {
  state.hoverCell = state.maze ? cellFromPoint(canvasPoint(event)) : null;
});
canvas.addEventListener("click", (event) => {
  unlockAudio();
  if (state.phase === "title") { startLevel(0, false); return; }
  if (state.phase === "levelDone") { startLevel(state.levelIndex + 1, true); return; }
  if (state.phase === "won") { startLevel(0, false); return; }
  if (state.phase !== "play") return;
  const cell = cellFromPoint(canvasPoint(event));
  if (!cell) return;
  if (state.wheels.some((w) => w.cell === cell)) {
    const here = playerCell();
    if (Math.abs(cell.x - here.x) + Math.abs(cell.y - here.y) <= 1) { turnWheels(); return; }
  }
  chartRoute(cell);
});

// --- screenshot staging: deterministic mid-run states, real renders ------
function stageShot(name) {
  const stages = {
    // Cover: beacon already lit, keeper on the final approach.
    cover: { level: 2, tidePhase: 0.30, walk: 0.62, shards: 3, ink: 1, breath: 0.72 },
    // Sluice: high water, breath spent wading, gates just swapped.
    sluice: { level: 3, tidePhase: 0.44, walk: 0.44, shards: 2, ink: 1, swap: true, breath: 0.35 },
    // Chart: ebbing tide, most of the map drawn in.
    chart: { level: 4, tidePhase: 0.72, walk: 0.68, shards: 3, ink: 2, breath: 0.86 },
    // Beacon: the finish card over the last maze, chart nearly full.
    beacon: { level: 5, tidePhase: 0.34, walk: 0.97, shards: 5, ink: 2, breath: 0.64, finish: true },
  };
  const stage = stages[name] || stages.cover;
  startLevel(stage.level, false);
  state.score = 1240 + stage.level * 640;
  if (stage.swap) state.gatesOpen = swapGates(state.gates, state.gatesOpen);
  // Walk the real route toward the exit so the chart, ink trail, steps and
  // clock all show a genuine run in progress.
  const route = findRoute(state.maze, playerCell(), state.exit, state.gatesOpen, 0) || [];
  const upto = Math.max(2, Math.floor(route.length * stage.walk));
  for (let i = 0; i < upto; i++) {
    const cell = route[i];
    cell.inked = true;
    state.player.x = cell.x + 0.5;
    state.player.y = cell.y + 0.5;
    revealAround(state.player.x, state.player.y);
  }
  state.steps = upto * 2 + 17;
  state.time = upto * 2.6 + 23;
  state.route = findRoute(state.maze, playerCell(), state.exit, state.gatesOpen, state.level.tidePeak * 0.6);
  state.routeTarget = state.exit;
  state.shards.slice(0, stage.shards).forEach((s) => { s.got = true; });
  state.shardsGot = Math.min(stage.shards, state.level.shards);
  state.inkPots.slice(0, stage.ink).forEach((p) => { p.got = true; });
  state.sightRadius = 2.6 + stage.ink * 0.7;
  state.lanterns.forEach((lamp) => { if (lamp.cell.explored) lamp.lit = true; });
  state.breath.value = stage.breath ?? 1;
  state.tide.phase = stage.tidePhase;
  advanceTide(state.tide, 0.01);
  state.tide.rising = stage.tidePhase < 0.5;
  const left = state.level.shards - state.shardsGot;
  state.objective = state.shardsGot >= state.level.shards
    ? "The beacon is LIT — reach the EXIT before the peak"
    : `Gather ${left} more ${left === 1 ? "shard" : "shards"}, then reach the EXIT`;
  revealAround(state.player.x, state.player.y);
  state.phase = "play";
  if (stage.finish) {
    // Cumulative totals from the five tides already crossed.
    state.totalTime = 754;
    state.totalSteps = 612;
    state.score = 4860;
    state.player.x = state.exit.x + 0.5;
    state.player.y = state.exit.y + 0.5;
    revealAround(state.player.x, state.player.y);
    finishLevel();
  }
  toast(stage.swap ? "Sluice gates swapped — A ⇄ B" : "Tide rising — keep to high ground", 60000);
}

const shot = params.get("shot");
if (shot) stageShot(shot);
else startLevel(0, false), state.phase = "title";

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) update(dt);
  else { // staged shots still breathe: water and beacon animate
    for (const p of state.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
  }
  drawGame(ctx, state, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
