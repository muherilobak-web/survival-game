// scenes.js — Pose-pose untuk screenshot: tiap adegan ditata dari benih tetap,
// supaya gambar yang sama selalu lahir dari query yang sama (?scene=cover&seed=11).

import { mulberry32 } from './world.js';
import { setInventory } from './survivor.js';

// Menata game ke adegan bernama. Mengembalikan kamera yang dipakai adegan itu.
export function applyScene(game, name, seed) {
  const rand = mulberry32(seed);
  const p = game.player;
  game.sceneMode = true;
  game.sceneNight = false;
  game.panelOpen = false;
  game.wolves = [];
  game.buildings = [];
  game.particles = [];
  game.floaters = [];
  game.fishing = null;
  game.storm = null;
  game.banner = null;
  game.message = null;
  game.won = false;
  game.lost = false;
  game.animTime = 12; // waktu animasi beku: api, ombak, dan asap selalu sama
  game.camera = { x: 1200, y: 900 };

  if (name === 'cover') {
    // Siang hari kedua: menebang palem di dekat api unggun, serigala mengintai jauh di tepi hutan.
    game.day = 2;
    game.time = 0.3; // matahari tinggi
    game.objective = 'shelter';
    const palm = game.world.nodes.find((n) => n.kind === 'palm' && n.amount > 0);
    p.x = palm.x - 46;
    p.y = palm.y + 14;
    p.facing = 1;
    p.swing = 0.45;
    p.swingKind = 'chop';
    p.health = 100;
    p.hunger = 96;
    game.buildings.push({ type: 'campfire', x: p.x + 120, y: p.y + 70, lit: true, built: true });
    setInventory(game, [['wood', 7], ['stone', 4], ['fiber', 3], ['berries', 5]]);
    game.wolves.push({ x: 1250, y: 640, state: 'lurk', t: 3, growled: true });
    seedFireParticles(game, rand, 1180, 520, 0);
    seedSmoke(game, rand, 1200, 900, 8);
    game.floaters.push({ x: palm.x, y: palm.y - 70, text: '+1 Kayu', color: '#ffe9a8', t: 0.3, life: 1.4 });
    game.camera = { x: 1120, y: 900 };
    return game.camera;
  }

  if (name === 'dusk') {
    // Senja: membangun tempat berlindung di pantai timur, panel kerajinan terbuka,
    // matahari rendah di atas laut, api kecil menyala.
    game.day = 2;
    game.time = 0.5; // matahari rendah berwarna jingga
    game.objective = 'signal';
    p.x = 560;
    p.y = 1050;
    p.facing = 1;
    p.swing = 0.6;
    p.swingKind = 'chop';
    p.health = 82;
    p.hunger = 64;
    game.buildings.push({ type: 'campfire', x: 700, y: 1100, lit: true, built: true });
    game.buildings.push({ type: 'shelter', x: 560, y: 980, lit: false, built: true });
    setInventory(game, [['wood', 9], ['stone', 2], ['fiber', 5], ['fish', 2]]);
    game.panelOpen = true;
    seedSmoke(game, rand, 1200, 900, 8);
    game.camera = { x: 760, y: 980 };
    return game.camera;
  }

  if (name === 'night') {
    // Malam: dua serigala bermata menyala di tepi cahaya api, obor di tangan, lapar rendah.
    game.day = 3;
    game.time = 0.78; // tengah malam berbintang
    game.sceneNight = true;
    game.objective = 'signal';
    p.x = 1180;
    p.y = 1020;
    p.facing = -1;
    p.torchLit = true;
    p.health = 58;
    p.hunger = 22;
    game.buildings.push({ type: 'campfire', x: 1240, y: 1060, lit: true, built: true });
    game.buildings.push({ type: 'shelter', x: 1080, y: 900, lit: false, built: true });
    setInventory(game, [['wood', 6], ['torch', 1], ['spear', 1], ['cooked', 2], ['fiber', 2]]);
    game.wolves.push({ x: 1420, y: 980, state: 'lurk', t: 5, growled: true });
    game.wolves.push({ x: 1060, y: 1180, state: 'lurk', t: 2, growled: true });
    seedSmoke(game, rand, 1200, 900, 6);
    game.camera = { x: 1200, y: 1000 };
    return game.camera;
  }

  if (name === 'dawn') {
    // Fajar hari kelima: api sinyal besar berasap tebal, tempat berlindung lengkap, inventory penuh.
    game.day = 5;
    game.time = 0.0; // matahari terbit di atas laut
    game.objective = 'light';
    p.x = 1000;
    p.y = 1160;
    p.facing = 1;
    p.health = 88;
    p.hunger = 71;
    game.buildings.push({ type: 'campfire', x: 1300, y: 1080, lit: true, built: true });
    game.buildings.push({ type: 'shelter', x: 1060, y: 980, lit: false, built: true });
    game.buildings.push({ type: 'signal', x: 1240, y: 920, lit: true, built: true });
    setInventory(game, [
      ['wood', 14], ['stone', 8], ['fiber', 6], ['berries', 6],
      ['fish', 3], ['cooked', 4], ['torch', 2], ['spear', 1],
    ]);
    // Asap tebal membubung dari api sinyal.
    for (let i = 0; i < 26; i++) {
      game.particles.push({
        x: 1240 + (rand() - 0.5) * 40 - i * 3,
        y: 920 - 90 - i * 16,
        size: 14 + rand() * 14 + i * 0.6,
        color: '#8a8a92',
        t: 0,
        life: 10,
        alpha: 0.45,
      });
    }
    seedSmoke(game, rand, 1200, 900, 8);
    game.camera = { x: 1180, y: 960 };
    return game.camera;
  }

  return game.camera;
}

// Asap tipis dari kawah, ditata dari benih supaya selalu sama.
function seedSmoke(game, rand, cx, cy, n) {
  for (let i = 0; i < n; i++) {
    game.particles.push({
      x: cx + (rand() - 0.5) * 30 - i * 2,
      y: cy - 40 - i * 14,
      size: 8 + rand() * 8,
      color: '#b8b8c0',
      t: 0,
      life: 10,
      alpha: 0.35,
    });
  }
}

// Percik api kecil di sekitar api unggun.
function seedFireParticles(game, rand, x, y, n) {
  for (let i = 0; i < 6; i++) {
    game.particles.push({
      x: x + (rand() - 0.5) * 30,
      y: y - 10 - rand() * 30,
      size: 2 + rand() * 2,
      color: '#ffb347',
      t: 0,
      life: 10,
      alpha: 0.8,
    });
  }
}
