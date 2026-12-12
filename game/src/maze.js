// maze.js — seeded maze generation, elevations, and route finding for Tideline.
// A maze is a grid of cells; each cell knows its four walls. Extra loops are
// knocked through so the tide and the sluice gates have alternate routes to
// open and close, and every cell carries a height the flood respects.

// Deterministic PRNG so a seed always builds the same drowning maze.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function rng() {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

export const DIRS = [
  { dx: 0, dy: -1, wall: "n", opposite: "s" },
  { dx: 1, dy: 0, wall: "e", opposite: "w" },
  { dx: 0, dy: 1, wall: "s", opposite: "n" },
  { dx: -1, dy: 0, wall: "w", opposite: "e" },
];

export function cellAt(maze, x, y) {
  if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) return null;
  return maze.cells[y * maze.cols + x];
}

// Recursive-backtracker maze, then braid in loops, then lay a smooth
// elevation field (low near the sluice mouths, high on the beacon ridge).
export function generateMaze(cols, rows, seed, loopChance) {
  const rng = makeRng(seed);
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({
        x, y, visited: false, height: 0,
        walls: { n: true, e: true, s: true, w: true },
        gate: null, explored: false, inked: false, flood: 0,
      });
    }
  }
  const maze = { cols, rows, cells, seed };
  const stack = [cells[0]];
  cells[0].visited = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS
      .map((d) => ({ d, next: cellAt(maze, cur.x + d.dx, cur.y + d.dy) }))
      .filter((o) => o.next && !o.next.visited);
    if (!options.length) { stack.pop(); continue; }
    const { d, next } = options[Math.floor(rng() * options.length)];
    cur.walls[d.wall] = false;
    next.walls[d.opposite] = false;
    next.visited = true;
    stack.push(next);
  }
  // Braid: remove some interior walls so a flooded corridor is a detour,
  // not a dead stop. Dead ends that remain are where shards hide.
  for (const cell of cells) {
    for (const d of DIRS) {
      const next = cellAt(maze, cell.x + d.dx, cell.y + d.dy);
      if (next && cell.walls[d.wall] && rng() < loopChance) {
        cell.walls[d.wall] = false;
        next.walls[d.opposite] = false;
      }
    }
  }
  // Elevation: a few low basins (tide mouths) and a high ridge to the exit.
  const basins = [];
  const basinCount = 3 + Math.floor(rng() * 3);
  for (let i = 0; i < basinCount; i++) {
    basins.push({ x: rng() * cols, y: rng() * rows, r: 3 + rng() * 5 });
  }
  for (const cell of cells) {
    let h = 0.52 + 0.4 * ((cell.x + cell.y) / (cols + rows));
    let basinPull = 0;
    for (const b of basins) {
      const dist = Math.hypot(cell.x - b.x, cell.y - b.y);
      basinPull = Math.max(basinPull, 0.48 * Math.exp(-(dist * dist) / (2 * b.r * b.r)));
    }
    h -= basinPull;
    h += (rng() - 0.5) * 0.08;
    cell.height = Math.max(0.02, Math.min(0.98, h));
  }
  return maze;
}

export function openNeighbours(maze, cell, gatesOpen) {
  const out = [];
  for (const d of DIRS) {
    if (cell.walls[d.wall]) continue;
    const next = cellAt(maze, cell.x + d.dx, cell.y + d.dy);
    if (!next) continue;
    // A sluice gate sits on the shared edge; it blocks only while shut.
    const gate = cell.gate && cell.gate.dir === d.wall ? cell.gate
      : next.gate && next.gate.dir === d.opposite ? next.gate : null;
    if (gate && !gatesOpen[gate.id]) continue;
    out.push(next);
  }
  return out;
}

// Breadth-first route that prefers dry, high ground: flooded cells cost
// extra, so the charted line visibly bends away from the water.
export function findRoute(maze, from, to, gatesOpen, tideLevel) {
  const key = (c) => c.y * maze.cols + c.x;
  const cost = new Map([[key(from), 0]]);
  const cameFrom = new Map();
  const queue = [{ cell: from, cost: 0 }];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const { cell, cost: cellCost } = queue.shift();
    if (cell === to) break;
    if (cellCost > (cost.get(key(cell)) ?? Infinity)) continue;
    for (const next of openNeighbours(maze, cell, gatesOpen)) {
      const depth = Math.max(0, tideLevel - next.height);
      const step = 1 + depth * 14 + (next.explored ? 0 : 0.35);
      const total = cellCost + step;
      if (total < (cost.get(key(next)) ?? Infinity)) {
        cost.set(key(next), total);
        cameFrom.set(key(next), cell);
        queue.push({ cell: next, cost: total });
      }
    }
  }
  if (!cameFrom.has(key(to)) && from !== to) return null;
  const route = [to];
  let cur = to;
  while (cur !== from) {
    cur = cameFrom.get(key(cur));
    if (!cur) return null;
    route.push(cur);
  }
  return route.reverse();
}

export function deadEnds(maze) {
  return maze.cells.filter((cell) => {
    const open = DIRS.filter((d) => !cell.walls[d.wall]).length;
    return open === 1;
  });
}

export function farthestCell(maze, from, gatesOpen) {
  const dist = new Map([[from, 0]]);
  const queue = [from];
  let best = from;
  while (queue.length) {
    const cell = queue.shift();
    for (const next of openNeighbours(maze, cell, gatesOpen)) {
      if (!dist.has(next)) {
        dist.set(next, dist.get(cell) + 1);
        if (dist.get(next) > dist.get(best)) best = next;
        queue.push(next);
      }
    }
  }
  return { cell: best, distance: dist.get(best) || 0, dist };
}
