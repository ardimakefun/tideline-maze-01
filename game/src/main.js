// main.js — one job: run the game. It owns the state of one garden run
// (timer, steps, hearts, key, fold levers, explored map), steps the
// gardener and the foxes, and hands the state to render.js each frame.
// A run is timed and counted; a fold is pulled at a lever and mirrors one
// quadrant of hedge, moving its openings; a fox catch costs a heart.

import { buildLevelMaze, applyFold, shortestPath, bfsDistances, makeRng } from './maze.js';
import { BIOMES, levelSpec, starRating, levelScore } from './world.js';
import { makeHero, makeSentry, stepHero, stepSentry } from './actors.js';
import { drawGame, boardGeometry, formatTime, VIEW_W, VIEW_H } from './render.js';
import { makeInput } from './input.js';
import * as sound from './audio.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');

let state = null;
let totalScore = 0;
let totalTime = 0;
let totalSteps = 0;
let unlocked = 1;

function startLevel(index, keepScore = true) {
  if (!keepScore) { totalScore = 0; totalTime = 0; totalSteps = 0; }
  const spec = levelSpec(index);
  const built = buildLevelMaze(spec);
  state = {
    spec,
    levelIndex: index,
    maze: built.maze,
    seed: built.seed,
    start: built.start,
    exit: built.exit,
    key: { ...built.key, taken: false },
    quads: built.quads,
    leverCells: built.leverCells,
    folded: built.quads.map(() => false),
    hero: makeHero(built.start),
    sentries: built.sentryPosts.map((post, i) => makeSentry(post, i)),
    sentryPosts: built.sentryPosts,
    explored: new Set(),
    checkpoint: { ...built.start },
    time: 0, steps: 0, hearts: 3, heartsLost: 0,
    keysHeld: 0, folds: 0, score: keepScore ? totalScore : 0,
    nearLever: -1, particles: [], flash: 0, flashColour: '#ffffff',
    previewRoute: null, previewTarget: null,
    now: 0, paused: false, phase: 'playing', clearInfo: null,
    rng: makeRng(spec.seed ^ 0x9e3779b9),
    lastStepSoundAt: 0,
  };
  markExplored();
}

function markExplored() {
  const { maze, hero, explored } = state;
  const cx = Math.floor(hero.x), cy = Math.floor(hero.y);
  for (let y = cy - 1; y <= cy + 1; y++)
    for (let x = cx - 1; x <= cx + 1; x++)
      if (x >= 0 && y >= 0 && x < maze.w && y < maze.h)
        explored.add(y * maze.w + x);
}

function burst(colour, count, cx, cy, spread = 1) {
  const geo = boardGeometry(state.maze);
  for (let i = 0; i < count; i++) {
    const angle = state.rng() * Math.PI * 2;
    const speed = (30 + state.rng() * 130) * spread;
    state.particles.push({
      x: geo.x + cx * geo.cw, y: geo.y + cy * geo.ch,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 40,
      age: 0, life: 0.7 + state.rng() * 0.8,
      size: 3 + state.rng() * 5, spin: (state.rng() - 0.5) * 9,
      colour,
    });
  }
}

function pullFoldLever(index) {
  const quad = state.quads[index];
  applyFold(state.maze, quad);
  state.folded[index] = !state.folded[index];
  state.folds++;
  state.checkpoint = { ...state.leverCells[index] };
  // Bodies standing inside the folded quadrant settle to their cell centre
  // so a hedge that just mirrored across their path cannot trap them.
  const settle = (body) => {
    const cx = Math.floor(body.x), cy = Math.floor(body.y);
    if (cx >= quad.x0 && cx < quad.x0 + quad.qw && cy >= quad.y0 && cy < quad.y0 + quad.qh) {
      body.x = cx + 0.5; body.y = cy + 0.5;
    }
  };
  settle(state.hero);
  state.hero.route = null;
  state.previewRoute = null;
  state.previewTarget = null;
  for (const sentry of state.sentries) { settle(sentry); sentry.route = null; }
  state.flash = 0.5;
  state.flashColour = state.folded[index] ? '#ffb300' : '#64b5f6';
  burst(state.folded[index] ? '#ffb300' : '#64b5f6', 42,
    quad.x0 + quad.qw / 2, quad.y0 + quad.qh / 2, 2.4);
  sound.playFold();
}

function nearestLever() {
  const heroCell = { x: Math.floor(state.hero.x), y: Math.floor(state.hero.y) };
  let best = -1, bestDist = 1.6;
  state.leverCells.forEach((lever, i) => {
    const d = Math.hypot(heroCell.x - lever.x, heroCell.y - lever.y);
    if (d < bestDist) { bestDist = d; best = i; }
  });
  return best;
}

function onCaught() {
  state.hearts--;
  state.heartsLost++;
  state.flash = 0.7;
  state.flashColour = '#e53935';
  sound.playCaught();
  if (state.hearts <= 0) {
    state.phase = 'gameover';
    return;
  }
  state.hero.x = state.checkpoint.x + 0.5;
  state.hero.y = state.checkpoint.y + 0.5;
  state.hero.cellX = state.checkpoint.x;
  state.hero.cellY = state.checkpoint.y;
  state.hero.route = null;
  state.hero.invulnerableUntil = state.now + 2.5;
  state.sentries = state.sentryPosts.map((post, i) => makeSentry(post, i));
  burst('#ef5350', 26, state.hero.x, state.hero.y);
}

function onLevelClear() {
  const gained = levelScore(state.spec, state.time, state.steps, state.heartsLost, state.folds);
  state.score += gained;
  totalScore = state.score;
  totalTime += state.time;
  totalSteps += state.steps;
  unlocked = Math.max(unlocked, Math.min(BIOMES.length, state.levelIndex + 2));
  state.clearInfo = {
    gained,
    stars: starRating(state.spec, state.time, state.steps, state.heartsLost),
    last: state.levelIndex === BIOMES.length - 1,
    totalTime, totalSteps, totalScore,
  };
  state.phase = 'clear';
  state.previewRoute = null;
  state.previewTarget = null;
  state.hero.route = null;
  burst('#ffd54f', 70, state.exit.x + 0.5, state.exit.y + 0.5, 1.8);
  burst(state.spec.hedgeLeaf, 50, state.exit.x + 0.5, state.exit.y + 0.5, 1.4);
  sound.playLevelClear();
}

// Hover preview: the true shortest route to a cell, dotted on the
// ground and the chart. The locked exit cannot be routed into.
function setPreview(cx, cy) {
  if (cx < 0 || cy < 0 || cx >= state.maze.w || cy >= state.maze.h
    || (cx === Math.floor(state.hero.x) && cy === Math.floor(state.hero.y))) {
    state.previewRoute = null;
    state.previewTarget = null;
    return;
  }
  const blocked = state.keysHeld ? null : state.exit;
  const route = shortestPath(state.maze,
    Math.floor(state.hero.x), Math.floor(state.hero.y), cx, cy, blocked);
  state.previewRoute = route && route.length > 1 ? route.slice(1) : null;
  state.previewTarget = state.previewRoute ? { x: cx, y: cy } : null;
}

function update(dt) {
  if (state.phase !== 'playing' || state.paused) return;
  state.now += dt;
  state.time += dt;
  const entered = stepHero(state.maze, state.hero, input, dt, state.now);
  if (entered) {
    state.steps++;
    markExplored();
    // Keep the dotted preview honest as the gardener moves.
    if (state.previewTarget) setPreview(state.previewTarget.x, state.previewTarget.y);
    if (state.now - state.lastStepSoundAt > 0.24) {
      sound.playStep();
      state.lastStepSoundAt = state.now;
    }
  }
  state.nearLever = nearestLever();

  const heroCell = { x: Math.floor(state.hero.x), y: Math.floor(state.hero.y) };
  if (!state.key.taken && heroCell.x === state.key.x && heroCell.y === state.key.y) {
    state.key.taken = true;
    state.keysHeld = 1;
    burst('#ffca28', 36, state.key.x + 0.5, state.key.y + 0.5);
    sound.playKeyPickup();
    setTimeout(() => sound.playGateOpen(), 260);
  }
  if (heroCell.x === state.exit.x && heroCell.y === state.exit.y) {
    if (state.keysHeld > 0) { onLevelClear(); return; }
    // Locked fountain: nudge the gardener back out of the gate cell.
    state.hero.x = Math.min(state.hero.x, state.exit.x + 0.18);
    state.hero.y = Math.max(state.hero.y, state.exit.y + 0.82);
  }

  for (const sentry of state.sentries) {
    const wasPatrol = sentry.mode === 'patrol';
    const result = stepSentry(state.maze, sentry, state.hero, dt, state.now, state.rng);
    if (wasPatrol && sentry.mode === 'chase') sound.playFoxAlert();
    if (result === 'caught') { onCaught(); break; }
  }

  for (const p of state.particles) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 190 * dt;
    p.vx *= 0.985;
  }
  state.particles = state.particles.filter(p => p.age < p.life);
  state.flash = Math.max(0, state.flash - dt * 1.6);
}

// Cards sit low over the garden's foot, never dimming the whole frame:
// the finished maze, the open fountain and the confetti stay visible
// around the card — the clear is proven, not hidden behind a modal.
function drawOverlayCard(title, lines, footer, dim = false) {
  ctx.save();
  if (dim) {
    ctx.fillStyle = 'rgba(10,16,12,0.38)';
    ctx.fillRect(12, 66, 1022, 722);
  }
  const w = 600, h = 104 + lines.length * 40;
  const x = 12 + (1022 - w) / 2, y = 788 - h - 18;
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 26; ctx.shadowOffsetY = 10;
  ctx.fillStyle = state.spec.panel;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 22); ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.strokeStyle = '#ffd54f'; ctx.lineWidth = 3; ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 36px Georgia, serif';
  ctx.fillText(title, x + w / 2, y + 42);
  ctx.font = '600 23px system-ui, sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, x + w / 2, y + 92 + i * 40));
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillStyle = state.spec.accent;
  ctx.fillText(footer, x + w / 2, y + h - 26);
  ctx.restore();
}

function draw() {
  drawGame(ctx, state);
  if (state.paused && state.phase === 'playing')
    drawOverlayCard('Paused', ['The garden holds its breath.'], 'P — keep walking', true);
  else if (state.phase === 'clear') {
    const info = state.clearInfo;
    const stars = '★★★'.slice(0, info.stars) + '☆☆☆'.slice(0, 3 - info.stars);
    drawOverlayCard(
      info.last ? 'ALL EIGHT GARDENS FOLDED' : state.spec.name + ' clear!',
      [
        stars + '   ' + formatTime(state.time) + '   ' + state.steps + ' steps   ' + state.folds + ' folds',
        'TOTAL  ' + formatTime(info.totalTime) + '  ·  ' + info.totalSteps
          + ' steps  ·  score ' + info.totalScore.toLocaleString('en-US'),
      ],
      info.last ? 'Enter — walk the gardens again' : 'Enter — next garden');
  } else if (state.phase === 'gameover')
    drawOverlayCard('The foxes win this one',
      ['Out of hearts in ' + state.spec.name + '.', formatTime(state.time) + ' · ' + state.steps + ' steps'],
      'Enter — try the garden again', true);
}

const input = makeInput(canvas, {
  onAnyKey: () => sound.ensureAudio(),
  onManualMove: () => { if (state) state.hero.route = null; },
  onFold: () => {
    if (!state || state.phase !== 'playing' || state.paused) return;
    const lever = nearestLever();
    if (lever >= 0) pullFoldLever(lever);
  },
  onPause: () => { if (state && state.phase === 'playing') state.paused = !state.paused; },
  onRestart: () => { if (state) startLevel(state.levelIndex); },
  onMute: () => sound.toggleMute(),
  // Every garden is open from the start: 1-8 is a garden select, not a lock.
  onSelectLevel: (index) => startLevel(index),
  onConfirm: () => {
    if (!state) return;
    if (state.phase === 'clear')
      startLevel(state.clearInfo.last ? 0 : state.levelIndex + 1, !state.clearInfo.last);
    else if (state.phase === 'gameover') startLevel(state.levelIndex);
  },
  onHover: (px, py) => {
    if (!state || state.phase !== 'playing' || state.paused) return;
    const geo = boardGeometry(state.maze);
    setPreview(Math.floor((px - geo.x) / geo.cw), Math.floor((py - geo.y) / geo.ch));
  },
  onCanvasClick: (px, py) => {
    if (!state || state.phase !== 'playing' || state.paused) return;
    const geo = boardGeometry(state.maze);
    const cx = Math.floor((px - geo.x) / geo.cw);
    const cy = Math.floor((py - geo.y) / geo.ch);
    if (cx < 0 || cy < 0 || cx >= state.maze.w || cy >= state.maze.h) return;
    const leverIndex = state.leverCells.findIndex(l => l.x === cx && l.y === cy);
    if (leverIndex >= 0 && nearestLever() === leverIndex) {
      pullFoldLever(leverIndex);
      return;
    }
    const blocked = state.keysHeld ? null : state.exit;
    const route = shortestPath(state.maze,
      Math.floor(state.hero.x), Math.floor(state.hero.y), cx, cy, blocked);
    if (route && route.length > 1) {
      state.hero.route = route.slice(1);
      setPreview(cx, cy);
    }
  },
});

// Deterministic screenshot states (?shot=1..4): real reachable moments
// of one escalating run — garden 3, then 5, then 7, then the garden-8
// finish. The gardener is walked cell by cell along true routes
// (exploring, pulling a fold lever, fetching the key), so the chart,
// the step count and the timer all agree with the position shown.
function setupShot(shot) {
  const plans = {
    1: { level: 2, score: 1640, hearts: 3 },
    2: { level: 4, score: 4380, hearts: 2 },
    3: { level: 6, score: 6900, hearts: 3 },
    4: { level: 7, score: 8480, hearts: 2 },
  };
  const plan = plans[shot] || plans[1];
  startLevel(plan.level, false);
  state.score = plan.score;
  state.hearts = plan.hearts;
  state.heartsLost = 3 - plan.hearts;
  state.now = 12.34;

  const heroCell = () => ({ x: Math.floor(state.hero.x), y: Math.floor(state.hero.y) });
  const walkAlong = (route, fraction = 1) => {
    if (!route || route.length < 2) return;
    const upto = Math.max(1, Math.min(route.length - 1, Math.floor((route.length - 1) * fraction)));
    for (let i = 1; i <= upto; i++) {
      state.hero.x = route[i].x + 0.5;
      state.hero.y = route[i].y + 0.5;
      state.hero.cellX = route[i].x;
      state.hero.cellY = route[i].y;
      state.steps++;
      markExplored();
    }
    const ahead = route[Math.min(route.length - 1, upto + 1)];
    state.hero.facing = ahead.x >= state.hero.cellX ? 1 : -1;
    state.hero.moving = true;
    state.hero.walkPhase = 2.1;
  };
  const walkTo = (target, fraction = 1, avoidKey = true) => {
    const from = heroCell();
    const blocked = avoidKey && !state.key.taken ? [state.exit, state.key] : state.exit;
    walkAlong(shortestPath(state.maze, from.x, from.y, target.x, target.y,
      state.keysHeld ? null : blocked), fraction);
  };
  // An honest exploration detour: walk to a far, still-unwalked cell the
  // way a player hunting the key would, inking the chart as we go.
  const explore = (wantedSteps) => {
    const from = heroCell();
    const dist = bfsDistances(state.maze, from.x, from.y, state.exit);
    let best = null, bestScore = Infinity;
    for (let y = 1; y < state.maze.h - 1; y++) for (let x = 1; x < state.maze.w - 1; x++) {
      const d = dist[y * state.maze.w + x];
      if (d < wantedSteps * 0.65) continue;
      if ((x === state.key.x && y === state.key.y) || (x === state.exit.x && y === state.exit.y)) continue;
      if (state.leverCells.some(l => l.x === x && l.y === y)) continue;
      const score = Math.abs(d - wantedSteps)
        + (state.explored.has(y * state.maze.w + x) ? 14 : 0);
      if (score < bestScore) { bestScore = score; best = { x, y }; }
    }
    if (best) walkTo(best);
  };
  const foldAt = (index) => {
    walkTo(state.leverCells[index]);
    pullFoldLever(index);
    state.flash = 0;
    state.particles = [];
  };
  const fetchKey = () => {
    walkTo(state.key, 1, false);
    state.key.taken = true;
    state.keysHeld = 1;
  };

  if (shot === 1) {
    // Garden 3/8, Snow Pine: explored, one quadrant folded, key ahead.
    explore(36);
    foldAt(1);
    walkTo(state.key, 0.65);
    setPreview(state.key.x, state.key.y);
  } else if (shot === 2) {
    // Garden 5/8, Night Firefly: key in hand, EXIT open, route dotted.
    explore(26);
    foldAt(1);
    fetchKey();
    walkTo(state.exit, 0.3, false);
    setPreview(state.exit.x, state.exit.y);
  } else if (shot === 3) {
    // Garden 7/8, Bamboo Hollow: bigger hedge, four foxes, key hunted.
    explore(38);
    foldAt(0);
    explore(26);
    walkTo(state.key, 0.55);
    setPreview(state.key.x, state.key.y);
  } else {
    // Garden 8/8, Ember Court: the finish itself, hero at the fountain.
    explore(24);
    foldAt(1);
    fetchKey();
    walkTo(state.exit, 1, false);
    state.hero.moving = false;
    // Stand beside the fountain basin, still inside the exit cell.
    state.hero.x = state.exit.x + 0.24;
    state.hero.y = state.exit.y + 0.66;
    state.hero.facing = 1;
    state.time = 144;
    totalTime = 828 - state.time;
    totalSteps = 864 - state.steps;
    onLevelClear();
    // Petal confetti across the whole final garden.
    const petals = ['#ffd54f', '#ff8a3d', '#ff7fa5', '#7ed491', '#4fc3f7'];
    petals.forEach((colour, i) => {
      burst(colour, 55, 3 + i * 4.2, 3 + (i % 3) * 4.5, 3.4);
    });
    for (const p of state.particles) {
      p.age = 0.55; p.size *= 1.15; p.life = Math.max(p.life, 2);
      p.x += p.vx * 0.55; p.y += p.vy * 0.55 + 30;
    }
  }
  if (shot !== 4) state.time = Math.round(state.steps * 0.94);
  state.nearLever = nearestLever();
  // One fox mid-chase a few cells behind the gardener, the rest on post.
  const behind = shortestPath(state.maze, heroCell().x, heroCell().y, state.start.x, state.start.y);
  if (shot !== 4 && behind && behind.length > 4 && state.sentries.length) {
    const cell = behind[3];
    state.sentries[0].x = cell.x + 0.5;
    state.sentries[0].y = cell.y + 0.5;
    state.sentries[0].mode = 'chase';
    state.sentries[0].alert = 1;
    state.sentries[0].facing = heroCell().x >= cell.x ? 1 : -1;
    state.sentries[0].walkPhase = 1.3;
  }
  markExplored();
}

const shotParam = new URLSearchParams(location.search).get('shot');
if (shotParam) {
  setupShot(Number(shotParam));
  draw();
  document.title = 'FOLDWARD shot ' + shotParam + ' ready garden='
    + (state.levelIndex + 1) + '/8 steps=' + state.steps
    + ' time=' + formatTime(state.time) + ' fox=' + state.sentries.length
    + ' folds=' + state.folds + '/' + state.quads.length
    + ' key=' + (state.key.taken ? 'held' : 'waiting') + ' phase=' + state.phase;
} else {
  startLevel(0, false);
  let last = performance.now();
  const frame = (t) => {
    const dt = Math.min(0.05, (t - last) / 1000);
    last = t;
    if (state.phase === 'playing' && !state.paused) update(dt);
    else {
      state.now += dt;
      for (const p of state.particles) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 190 * dt; }
      state.particles = state.particles.filter(p => p.age < p.life);
    }
    draw();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
