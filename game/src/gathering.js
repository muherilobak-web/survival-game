// gathering.js — Mengumpulkan: menebang palem, memungut batu, memetik serat dan beri, memancing ikan.
// Setiap aksi memberi umpan balik langsung: bunyi, ayunan, dan angka kecil yang melayang di layar.

import { addItem, addFloater } from './survivor.js';

// Nama dan hasil tiap jenis simpul sumber daya.
export const NODE_INFO = {
  palm: { verb: 'Menebang', item: 'wood', yield: 1, dur: 0.9, sound: 'chop' },
  driftwood: { verb: 'Memungut', item: 'wood', yield: 1, dur: 0.5, sound: 'pick' },
  rock: { verb: 'Memungut', item: 'stone', yield: 1, dur: 0.5, sound: 'pick' },
  bush: { verb: 'Memetik', item: 'fiber', yield: 1, dur: 0.6, sound: 'pick' },
  berry: { verb: 'Memetik', item: 'berries', yield: 2, dur: 0.6, sound: 'pick' },
};

// Mulai mengumpulkan simpul terdekat; aksi berjalan sendiri sampai selesai.
export function startGathering(game, node) {
  const info = NODE_INFO[node.kind];
  if (!info) return false;
  game.player.action = { kind: 'gather', node, t: 0, dur: info.dur };
  game.player.swingKind = node.kind === 'palm' ? 'chop' : 'pick';
  game.player.swing = 0.0001;
  return true;
}

// Lanjutkan aksi mengumpulkan yang sedang berjalan; saat selesai, hasil masuk inventory.
export function updateGathering(game, dt) {
  const p = game.player;
  if (!p.action || p.action.kind !== 'gather') return;
  const a = p.action;
  a.t += dt;
  if (a.t >= a.dur) {
    const node = a.node;
    const info = NODE_INFO[node.kind];
    p.action = null;
    if (node.amount <= 0) return;
    node.amount -= 1;
    const got = addItem(game, info.item, info.yield);
    game.stats.gathered += got;
    addFloater(game, node.x, node.y - 30, `+${got} ${itemName(info.item)}`, '#ffe9a8');
    game.audio.play(info.sound);
    if (node.kind === 'palm' && node.amount === 0) {
      addFloater(game, node.x, node.y - 60, 'Pohon tumbang!', '#fff');
    }
  }
}

// --- Memancing ---
// Lempar kail di pantai, tunggu gigitan, lalu klik tepat saat ikan menggigit (jendela singkat).

export function startFishing(game) {
  if (game.fishing) return false;
  game.fishing = {
    state: 'waiting',
    t: 0,
    waitFor: 2 + Math.random() * 3.5, // gigitan datang 2–5,5 detik kemudian
    biteWindow: 1.2,
    x: game.player.x + game.player.facing * 46,
    y: game.player.y + 26,
  };
  game.audio.play('splash');
  addFloater(game, game.player.x, game.player.y - 40, 'Kail dilempar…', '#bfe8ff');
  return true;
}

export function updateFishing(game, dt) {
  const f = game.fishing;
  if (!f) return;
  f.t += dt;
  if (f.state === 'waiting' && f.t >= f.waitFor) {
    f.state = 'bite';
    f.t = 0;
    game.audio.play('bite');
    addFloater(game, f.x, f.y - 30, 'IKAN MENGGIGIT! KLIK!', '#ffdf5a');
  } else if (f.state === 'bite' && f.t > f.biteWindow) {
    game.fishing = null;
    addFloater(game, game.player.x, game.player.y - 40, 'Ikan lepas…', '#ccc');
  }
}

// Klik / tekan E saat gigitan: ikan tertangkap.
export function reelIn(game) {
  const f = game.fishing;
  if (!f) return false;
  if (f.state === 'bite') {
    game.fishing = null;
    const got = addItem(game, 'fish', 1);
    game.stats.gathered += got;
    addFloater(game, game.player.x, game.player.y - 50, `+${got} Ikan Mentah`, '#bfe8ff');
    game.audio.play('catch');
    return true;
  }
  return false;
}

export function itemName(id) {
  const names = {
    wood: 'Kayu', stone: 'Batu', fiber: 'Serat', berries: 'Beri',
    fish: 'Ikan Mentah', cooked: 'Ikan Bakar', torch: 'Obor', spear: 'Tombak',
  };
  return names[id] || id;
}
