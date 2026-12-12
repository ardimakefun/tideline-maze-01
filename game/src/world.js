// world.js — one job: the eight fold-gardens. Each level is a different
// biome with its own palette, a bigger hedge, more fox sentries, and from
// garden three on a second fold lever, so later gardens are harder for a
// reason the player can see: more ground, more patrols, two quadrants
// whose rims move when folded.

export const BIOMES = [
  {
    name: 'Spring Hedge', seed: 1103515245, w: 15, h: 11, loops: 10,
    sentries: 1, foldCorners: ['se'], parSeconds: 75, parSteps: 64,
    sky: ['#bfe8c8', '#eaf7d8'], floorA: '#f3e9c8', floorB: '#e9dcb4',
    path: '#d9c48f', hedgeTop: '#3f9e4d', hedgeSide: '#256b35',
    hedgeLeaf: '#7ed491', accent: '#ffcf3f', decor: 'flower',
    ink: '#173d22', panel: 'rgba(20,52,30,0.88)',
  },
  {
    name: 'Autumn Orchard', seed: 123456789, w: 17, h: 12, loops: 12,
    sentries: 2, foldCorners: ['sw'], parSeconds: 95, parSteps: 82,
    sky: ['#ffd9a0', '#fff0d6'], floorA: '#f7e3bd', floorB: '#eecfa0',
    path: '#dcae72', hedgeTop: '#c96a1e', hedgeSide: '#8a4210',
    hedgeLeaf: '#ffb03a', accent: '#d63c2a', decor: 'apple',
    ink: '#4a2408', panel: 'rgba(66,32,8,0.88)',
  },
  {
    name: 'Snow Pine', seed: 987654321, w: 17, h: 13, loops: 13,
    sentries: 2, foldCorners: ['ne', 'sw'], parSeconds: 110, parSteps: 96,
    sky: ['#b9d9f2', '#eef7ff'], floorA: '#ffffff', floorB: '#dcebf7',
    path: '#b7d3ea', hedgeTop: '#17635e', hedgeSide: '#0c3f3c',
    hedgeLeaf: '#bfe8dd', accent: '#ff5a4e', decor: 'pine',
    ink: '#10333d', panel: 'rgba(14,44,54,0.88)',
  },
  {
    name: 'Desert Cactus', seed: 555555557, w: 19, h: 13, loops: 15,
    sentries: 3, foldCorners: ['nw', 'se'], parSeconds: 120, parSteps: 108,
    sky: ['#ffe3ae', '#fff6dd'], floorA: '#f6dfae', floorB: '#ecc98d',
    path: '#d9a960', hedgeTop: '#4d8f3a', hedgeSide: '#2f5c22',
    hedgeLeaf: '#9fd66e', accent: '#e4572e', decor: 'cactus',
    ink: '#4d2c0c', panel: 'rgba(74,40,10,0.88)',
  },
  {
    name: 'Night Firefly', seed: 20261212, w: 19, h: 14, loops: 16,
    sentries: 3, foldCorners: ['nw', 'se'], parSeconds: 135, parSteps: 122,
    sky: ['#232c5e', '#453173'], floorA: '#39437c', floorB: '#313b6e',
    path: '#5565b3', hedgeTop: '#1b6b3a', hedgeSide: '#0e4423',
    hedgeLeaf: '#5eeaa0', accent: '#ffe95e', decor: 'firefly',
    ink: '#eef3ff', panel: 'rgba(16,20,52,0.9)',
  },
  {
    name: 'Rose Court', seed: 777000111, w: 21, h: 14, loops: 18,
    sentries: 4, foldCorners: ['ne', 'sw'], parSeconds: 150, parSteps: 138,
    sky: ['#ffd7e6', '#fff2f6'], floorA: '#fff6f8', floorB: '#fce7ec',
    path: '#f4c9d4', hedgeTop: '#93304f', hedgeSide: '#5e1a30',
    hedgeLeaf: '#ff9ebb', accent: '#ffb300', decor: 'rose',
    ink: '#471126', panel: 'rgba(64,16,34,0.88)',
  },
  {
    name: 'Bamboo Hollow', seed: 314159265, w: 21, h: 15, loops: 20,
    sentries: 4, foldCorners: ['ne', 'sw'], parSeconds: 165, parSteps: 152,
    sky: ['#d8f3c0', '#f4ffe0'], floorA: '#eef3cf', floorB: '#dde8b2',
    path: '#c2d184', hedgeTop: '#2e7d32', hedgeSide: '#1b4d1f',
    hedgeLeaf: '#a5e06b', accent: '#ff8f00', decor: 'bamboo',
    ink: '#1d3d17', panel: 'rgba(22,54,20,0.88)',
  },
  {
    name: 'Ember Court', seed: 271828182, w: 23, h: 16, loops: 24,
    sentries: 5, foldCorners: ['nw', 'se'], parSeconds: 190, parSteps: 176,
    // Pale ash-sand floor against near-black basalt hedge: the corridors
    // read at a glance instead of brown dissolving into brown.
    sky: ['#3a1c10', '#5c2812'], floorA: '#d9ab72', floorB: '#c7955c',
    path: '#eec98f', hedgeTop: '#38200f', hedgeSide: '#1e1008',
    hedgeLeaf: '#ff8a3d', accent: '#ffd54f', decor: 'ember',
    ink: '#fff3e0', panel: 'rgba(44,22,14,0.9)',
  },
];

export function levelSpec(index) {
  return BIOMES[Math.max(0, Math.min(BIOMES.length - 1, index))];
}

export function starRating(spec, seconds, steps, heartsLost) {
  let stars = 1;
  if (seconds <= spec.parSeconds && heartsLost === 0) stars = 3;
  else if (seconds <= spec.parSeconds * 1.5 && steps <= spec.parSteps * 1.6) stars = 2;
  return stars;
}

export function levelScore(spec, seconds, steps, heartsLost, folds) {
  const timeBonus = Math.max(0, Math.round((spec.parSeconds * 1.6 - seconds) * 12));
  const stepBonus = Math.max(0, Math.round((spec.parSteps * 1.8 - steps) * 6));
  return Math.max(100, 500 + timeBonus + stepBonus - heartsLost * 150 - folds * 10);
}
