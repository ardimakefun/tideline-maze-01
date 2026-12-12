// levels.js — six tides, each harder for a stated reason: a bigger maze,
// a higher and faster flood, more opposed sluice pairs, and more beacon
// shards hidden in dead ends that the water reaches first.

export const LEVELS = [
  {
    name: "First Ebb", cols: 15, rows: 13, seed: 1201, loops: 0.10,
    tidePeak: 0.34, tidePeriod: 95, gatePairs: 1, shards: 2, inkPots: 2, // gentle first flood
    lesson: "The low corridors drown first. Climb, do not wade.",
    palette: { sky: "#0d2b3d", floor: "#c9b48a", floorDark: "#a98f62", wall: "#274b57", wallTop: "#3d7280", water: "#1d7fa8" },
  },
  {
    name: "Sluice Row", cols: 17, rows: 15, seed: 2407, loops: 0.09,
    tidePeak: 0.38, tidePeriod: 88, gatePairs: 2, shards: 3, inkPots: 2, // gates begin to matter
    lesson: "One wheel swaps every gate: A opens as B shuts.",
    palette: { sky: "#0a2e35", floor: "#c2ac7d", floorDark: "#9d8455", wall: "#1f4a44", wallTop: "#357065", water: "#15919b" },
  },
  {
    name: "The Ink Flats", cols: 19, rows: 16, seed: 3713, loops: 0.08,
    tidePeak: 0.42, tidePeriod: 82, gatePairs: 2, shards: 3, inkPots: 3, // basins cross the route
    lesson: "Ink widens the map your lantern can draw. Spend it uphill.",
    palette: { sky: "#12283f", floor: "#d0b98f", floorDark: "#ab9164", wall: "#2b4258", wallTop: "#46688a", water: "#2273b8" },
  },
  {
    name: "Lantern Deep", cols: 21, rows: 17, seed: 4921, loops: 0.08,
    tidePeak: 0.46, tidePeriod: 76, gatePairs: 3, shards: 4, inkPots: 3, // lanterns earn their keep
    lesson: "Light every lantern: washed out, you return to the last one.",
    palette: { sky: "#1a2340", floor: "#c7ad84", floorDark: "#9c8058", wall: "#33355c", wallTop: "#54588c", water: "#2b5fb8" },
  },
  {
    name: "Storm Basin", cols: 23, rows: 18, seed: 6137, loops: 0.07,
    tidePeak: 0.50, tidePeriod: 70, gatePairs: 3, shards: 4, inkPots: 4, // storm rhythm, short ebb
    lesson: "The storm tide peaks higher. Cross basins on the ebb.",
    palette: { sky: "#251f3d", floor: "#bfa37e", floorDark: "#93744e", wall: "#403257", wallTop: "#66548c", water: "#3a4fc0" },
  },
  {
    name: "The Last Beacon", cols: 25, rows: 19, seed: 7451, loops: 0.07,
    tidePeak: 0.54, tidePeriod: 64, gatePairs: 4, shards: 5, inkPots: 4, // highest, fastest sea
    lesson: "Every gate, every shard, one rising sea. Keep the light.",
    palette: { sky: "#2d1b33", floor: "#d3b58c", floorDark: "#a37f56", wall: "#4a2c44", wallTop: "#7a4a6d", water: "#5a3fb8" },
  },
];

export function levelByIndex(i) {
  return LEVELS[Math.max(0, Math.min(LEVELS.length - 1, i))];
}
