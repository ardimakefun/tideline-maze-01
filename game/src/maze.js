// maze.js — one job: generate a hedge maze, fold a quadrant of it, and
// answer reachability questions. Pure logic, no canvas, no DOM: the same
// module the game plays with is the module the headless tests import.
//
// Walls live on cell edges. vWall[y][c] is the vertical wall on boundary
// column c (0..W) beside cell row y; hWall[r][x] is the horizontal wall on
// boundary row r (0..H) above cell column x. A fold mirrors every wall
// segment of one inset quadrant left-to-right inside that quadrant, so the
// openings on the quadrant's rim move and the route through it changes.

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function nextRandom() {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

export function hashCell(x, y, seed) {
  let h = (seed ^ (x * 374761393) ^ (y * 668265263)) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

const DIRS = [
  { dx: 0, dy: -1, name: 'north' },
  { dx: 1, dy: 0, name: 'east' },
  { dx: 0, dy: 1, name: 'south' },
  { dx: -1, dy: 0, name: 'west' },
];

export function wallBetween(maze, x, y, dx, dy) {
  if (dx === 1) return maze.vWall[y][x + 1];
  if (dx === -1) return maze.vWall[y][x];
  if (dy === 1) return maze.hWall[y + 1][x];
  return maze.hWall[y][x];
}

export function openNeighbours(maze, x, y) {
  const out = [];
  for (const d of DIRS) {
    const nx = x + d.dx, ny = y + d.dy;
    if (nx < 0 || ny < 0 || nx >= maze.w || ny >= maze.h) continue;
    if (!wallBetween(maze, x, y, d.dx, d.dy)) out.push({ x: nx, y: ny });
  }
  return out;
}

// Breadth-first distances from one cell; -1 where unreachable. `blocked`
// optionally names one cell that cannot be entered (the locked exit door).
export function bfsDistances(maze, sx, sy, blocked = null) {
  const dist = new Int32Array(maze.w * maze.h).fill(-1);
  const queue = [sy * maze.w + sx];
  dist[sy * maze.w + sx] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const cx = cur % maze.w, cy = (cur / maze.w) | 0;
    for (const n of openNeighbours(maze, cx, cy)) {
      const ni = n.y * maze.w + n.x;
      if (dist[ni] !== -1) continue;
      if (blocked && n.x === blocked.x && n.y === blocked.y) continue;
      dist[ni] = dist[cur] + 1;
      queue.push(ni);
    }
  }
  return dist;
}

export function shortestPath(maze, sx, sy, tx, ty, blocked = null) {
  // `blocked` is one cell or a list of cells that cannot be entered
  // (the locked exit, or the key while the gardener is only exploring).
  const blockedSet = new Set((Array.isArray(blocked) ? blocked : blocked ? [blocked] : [])
    .map(c => c.y * maze.w + c.x));
  const prev = new Int32Array(maze.w * maze.h).fill(-2);
  const queue = [sy * maze.w + sx];
  prev[sy * maze.w + sx] = -1;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const cx = cur % maze.w, cy = (cur / maze.w) | 0;
    if (cx === tx && cy === ty) break;
    for (const n of openNeighbours(maze, cx, cy)) {
      const ni = n.y * maze.w + n.x;
      if (prev[ni] !== -2) continue;
      if (blockedSet.has(n.y * maze.w + n.x) && !(n.x === tx && n.y === ty)) continue;
      prev[ni] = cur;
      queue.push(ni);
    }
  }
  const target = ty * maze.w + tx;
  if (prev[target] === -2) return null;
  const path = [];
  for (let cur = target; cur !== -1; cur = prev[cur]) {
    path.push({ x: cur % maze.w, y: (cur / maze.w) | 0 });
  }
  return path.reverse();
}

function carvePerfectMaze(w, h, rng) {
  const vWall = Array.from({ length: h }, () => new Array(w + 1).fill(true));
  const hWall = Array.from({ length: h + 1 }, () => new Array(w).fill(true));
  const seen = new Uint8Array(w * h);
  const stack = [{ x: 0, y: 0 }];
  seen[0] = 1;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS
      .map(d => ({ x: cur.x + d.dx, y: cur.y + d.dy, d }))
      .filter(n => n.x >= 0 && n.y >= 0 && n.x < w && n.y < h && !seen[n.y * w + n.x]);
    if (!options.length) { stack.pop(); continue; }
    const pick = options[(rng() * options.length) | 0];
    if (pick.d.dx === 1) vWall[cur.y][cur.x + 1] = false;
    if (pick.d.dx === -1) vWall[cur.y][cur.x] = false;
    if (pick.d.dy === 1) hWall[cur.y + 1][cur.x] = false;
    if (pick.d.dy === -1) hWall[cur.y][cur.x] = false;
    seen[pick.y * w + pick.x] = 1;
    stack.push({ x: pick.x, y: pick.y });
  }
  return { w, h, vWall, hWall };
}

function braidLoops(maze, rng, count) {
  // Knock extra holes so the garden has loops: a wrong turn costs time and
  // a sentry encounter, not a dead restart.
  let knocked = 0, guard = 0;
  while (knocked < count && guard++ < count * 40) {
    if (rng() < 0.5) {
      const y = (rng() * maze.h) | 0, c = 1 + ((rng() * (maze.w - 1)) | 0);
      if (maze.vWall[y][c]) { maze.vWall[y][c] = false; knocked++; }
    } else {
      const r = 1 + ((rng() * (maze.h - 1)) | 0), x = (rng() * maze.w) | 0;
      if (maze.hWall[r][x]) { maze.hWall[r][x] = false; knocked++; }
    }
  }
}

// A fold quadrant is inset one cell from the outer hedge, so mirroring it
// can never open the garden wall. `corner` is 'se' | 'sw' | 'ne' | 'nw'.
export function foldQuadrant(w, h, corner) {
  const qw = Math.max(4, Math.floor(w / 2) - 1);
  const qh = Math.max(4, Math.floor(h / 2) - 1);
  const x0 = corner.endsWith('e') ? w - 1 - qw : 1;
  const y0 = corner.startsWith('s') ? h - 1 - qh : 1;
  return { x0, y0, qw, qh, corner };
}

// Mirror every wall segment of the quadrant left-to-right, in place.
// Applying it twice restores the maze exactly (it is its own inverse),
// which is what makes a wrong fold recoverable instead of a soft-lock.
export function applyFold(maze, quad) {
  const { x0, y0, qw, qh } = quad;
  for (let y = y0; y < y0 + qh; y++) {
    const row = maze.vWall[y];
    const before = row.slice(x0, x0 + qw + 1);
    for (let i = 0; i <= qw; i++) row[x0 + i] = before[qw - i];
  }
  for (let r = y0; r <= y0 + qh; r++) {
    const row = maze.hWall[r];
    const before = row.slice(x0, x0 + qw);
    for (let i = 0; i < qw; i++) row[x0 + i] = before[qw - 1 - i];
  }
}

export function countWallChanges(maze, quad) {
  const copy = {
    w: maze.w, h: maze.h,
    vWall: maze.vWall.map(r => r.slice()),
    hWall: maze.hWall.map(r => r.slice()),
  };
  applyFold(copy, quad);
  let changed = 0;
  for (let y = 0; y < maze.h; y++)
    for (let c = 0; c <= maze.w; c++)
      if (copy.vWall[y][c] !== maze.vWall[y][c]) changed++;
  for (let r = 0; r <= maze.h; r++)
    for (let x = 0; x < maze.w; x++)
      if (copy.hWall[r][x] !== maze.hWall[r][x]) changed++;
  return changed;
}

function farthestCell(dist, w, h, accept) {
  let best = null, bestD = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const d = dist[y * w + x];
    if (d > bestD && accept(x, y, d)) { bestD = d; best = { x, y, d }; }
  }
  return best;
}

// Build one level's maze and prove it fair before returning: in EVERY fold
// state (each lever on or off) the key is reachable from the start with the
// exit door still locked, and the exit is reachable once the key is held.
// If a seed fails, braid more loops; if it still fails, move to the next
// seed. Deterministic: same spec in, same garden out, every run.
export function buildLevelMaze(spec) {
  const corners = spec.foldCorners;
  for (let attempt = 0; attempt < 200; attempt++) {
    const seed = (spec.seed + attempt * 7919) >>> 0;
    const rng = makeRng(seed);
    const maze = carvePerfectMaze(spec.w, spec.h, rng);
    braidLoops(maze, rng, spec.loops);
    const quads = corners.map(c => foldQuadrant(spec.w, spec.h, c));
    if (quads.some(q => countWallChanges(maze, q) < 6)) continue;

    // Start, exit fountain and key all sit one cell in from the outer
    // hedge, so their figures and labels are never clipped by a corner.
    const start = { x: 1, y: spec.h - 2 };
    const exit = { x: spec.w - 2, y: 1 };
    // One lever per quadrant, on the quadrant's inner vertical rim at
    // mid-height: two quadrants never share a lever cell, so each fold
    // can be pulled (and read) separately.
    const leverCells = quads.map(q => ({
      x: q.corner.endsWith('e') ? q.x0 - 1 : q.x0 + q.qw,
      y: q.y0 + Math.floor(q.qh / 2),
    }));
    if (leverCells.some((l, i) => leverCells.some((m, j) => j > i && l.x === m.x && l.y === m.y)))
      continue;
    const distStart = bfsDistances(maze, start.x, start.y);
    const keySpot = farthestCell(distStart, spec.w, spec.h,
      (x, y, d) => d > 6
        && x >= 1 && x <= spec.w - 2 && y >= 1 && y <= spec.h - 2
        && !(x === exit.x && y === exit.y)
        && Math.abs(x - exit.x) + Math.abs(y - exit.y) > 2
        && !leverCells.some(l => l.x === x && l.y === y));
    if (!keySpot) continue;
    const key = { x: keySpot.x, y: keySpot.y };

    let fair = true;
    for (let mask = 0; mask < (1 << quads.length) && fair; mask++) {
      quads.forEach((q, i) => { if (mask & (1 << i)) applyFold(maze, q); });
      const toKey = bfsDistances(maze, start.x, start.y, exit);
      const keyOk = toKey[key.y * spec.w + key.x] >= 0;
      const leverOk = leverCells.every(l => toKey[l.y * spec.w + l.x] >= 0);
      const toExit = bfsDistances(maze, key.x, key.y);
      const exitOk = toExit[exit.y * spec.w + exit.x] >= 0;
      if (!keyOk || !leverOk || !exitOk) fair = false;
      quads.forEach((q, i) => { if (mask & (1 << i)) applyFold(maze, q); });
    }
    if (!fair) continue;

    // Sentry posts: far from the start, spread apart, never on key/exit.
    const sentries = [];
    const ranked = [];
    for (let y = 1; y < spec.h - 1; y++) for (let x = 1; x < spec.w - 1; x++) {
      const d = distStart[y * spec.w + x];
      if (d > spec.w * 0.55 && !(x === key.x && y === key.y) && !(x === exit.x && y === exit.y))
        ranked.push({ x, y, d });
    }
    ranked.sort((a, b) => b.d - a.d);
    for (const cell of ranked) {
      if (sentries.length >= spec.sentries) break;
      if (sentries.every(s => Math.abs(s.x - cell.x) + Math.abs(s.y - cell.y) >= 5))
        sentries.push({ x: cell.x, y: cell.y });
    }
    return { maze, seed, start, exit, key, quads, leverCells, sentryPosts: sentries };
  }
  throw new Error('no fair maze found for spec ' + JSON.stringify(spec));
}
