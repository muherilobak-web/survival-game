// world.js — Dunia Pulau Bara: pulau vulkanik, zona-zonanya, dan sumber daya yang tumbuh di sana.
// Semua penempatan memakai benih tetap supaya dunia yang sama selalu lahir dari benih yang sama.

export const WORLD_W = 2400;
export const WORLD_H = 1800;
export const ISLAND_CX = 1200;
export const ISLAND_CY = 900;
export const ISLAND_RX = 860;
export const ISLAND_RY = 640;

// Benih acak deterministik (mulberry32): dunia yang sama lahir dari benih yang sama.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Jarak dari titik ke pusat pulau, dinormalkan terhadap elips pulau (1 = garis pantai).
export function islandRadiusAt(x, y) {
  const dx = (x - ISLAND_CX) / ISLAND_RX;
  const dy = (y - ISLAND_CY) / ISLAND_RY;
  return Math.sqrt(dx * dx + dy * dy);
}

export function isInSea(x, y) {
  return islandRadiusAt(x, y) > 1.0;
}

export function clampToIsland(x, y, margin = 30) {
  const r = islandRadiusAt(x, y);
  const maxR = 1.0 + margin / ISLAND_RX;
  if (r <= maxR) return { x, y };
  const s = maxR / r;
  return { x: ISLAND_CX + (x - ISLAND_CX) * s, y: ISLAND_CY + (y - ISLAND_CY) * s };
}

// Zona tempat sebuah titik berdiri: pantai, palem, bukit batu, mata air, hutan gelap, kawah, atau padang.
export function zoneAt(x, y) {
  if (isInSea(x, y)) return 'sea';
  const dx = x - ISLAND_CX;
  const dy = y - ISLAND_CY;
  const crater = Math.hypot(dx, dy);
  if (crater < 70) return 'crater';
  // Mata air tawar di selatan pulau.
  if (Math.hypot(x - 1150, y - 1180) < 95) return 'spring';
  // Hutan gelap di tepi utara.
  if (Math.hypot(x - 1200, y - 430) < 330 && y < 640) return 'forest';
  // Bukit batu di sisi timur.
  if (Math.hypot(x - 1680, y - 780) < 270) return 'hill';
  // Rumpun palem di tengah-barat.
  if (Math.hypot(x - 880, y - 850) < 300) return 'grove';
  if (islandRadiusAt(x, y) > 0.82) return 'beach';
  return 'grass';
}

// Warna tanah tiap zona, dipakai gambar dunia.
export const ZONE_COLORS = {
  sea: '#2e8f86',
  deepSea: '#1d6f74',
  beach: '#e8c97a',
  grove: '#7fae4e',
  hill: '#9a8d7a',
  forest: '#2f5d33',
  spring: '#7fd4c9',
  crater: '#5a4a42',
  grass: '#8fbf5a',
};

// Satu titik sumber daya di dunia: pohon palem, batu, semak serat, perdu beri, atau kayu hanyut.
export function createWorld(seed) {
  const rand = mulberry32(seed);
  const nodes = [];
  let id = 0;
  const scatter = (cx, cy, radius, n, kind, amount) => {
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2;
      const r = Math.sqrt(rand()) * radius;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r * 0.8;
      if (isInSea(x, y)) continue;
      nodes.push({ id: id++, kind, x, y, amount, max: amount, sway: rand() * Math.PI * 2 });
    }
  };
  scatter(880, 850, 290, 26, 'palm', 3); // rumpun palem
  scatter(1200, 430, 320, 12, 'palm', 3); // palem liar di tepi hutan
  scatter(1680, 780, 260, 18, 'rock', 2); // bukit batu
  scatter(1200, 900, 90, 6, 'rock', 2); // batu di tepi kawah
  scatter(950, 1050, 320, 16, 'bush', 3); // semak serat
  scatter(700, 700, 260, 10, 'berry', 4); // perdu beri berbunga
  scatter(1400, 1150, 260, 6, 'berry', 4);
  // Kayu hanyut terdampar di pantai selatan dan barat.
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (0.15 + rand() * 0.7);
    const x = ISLAND_CX + Math.cos(a) * ISLAND_RX * (0.86 + rand() * 0.1);
    const y = ISLAND_CY + Math.sin(a) * ISLAND_RY * (0.86 + rand() * 0.1);
    nodes.push({ id: id++, kind: 'driftwood', x, y, amount: 2, max: 2, sway: rand() * Math.PI * 2 });
  }
  // Titik memancing di pantai selatan, dekat air.
  const fishingSpots = [];
  for (let i = 0; i < 4; i++) {
    const x = 800 + i * 260 + rand() * 60;
    const y = ISLAND_CY + ISLAND_RY * 0.97;
    fishingSpots.push({ x, y });
  }
  return {
    seed,
    nodes,
    fishingSpots,
    crater: { x: ISLAND_CX, y: ISLAND_CY },
    spawn: { x: 1050, y: 1080 }, // tempat penyintas terdampar, di pantai selatan
  };
}

// Setiap fajar, semak dan perdu tumbuh kembali sebagian.
export function regrowAtDawn(world) {
  for (const n of world.nodes) {
    if ((n.kind === 'bush' || n.kind === 'berry') && n.amount < n.max) n.amount += 1;
    if (n.kind === 'palm' && n.amount === 0 && Math.random() < 0.25) n.amount = 1;
  }
}
