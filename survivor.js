// survivor.js — Si penyintas: gerakan, rasa lapar, kesehatan, dan interaksi dengan dunia.
// Kontrol: WASD atau panah untuk bergerak, Shift untuk berlari, E atau Spasi untuk berinteraksi.

import { clampToIsland } from './world.js';

export const WALK_SPEED = 170;
export const RUN_SPEED = 265;

export function createSurvivor(x, y) {
  return {
    x, y,
    facing: 1, // 1 menghadap kanan, -1 menghadap kiri
    moving: false,
    running: false,
    swing: 0, // 0..1 kemajuan ayunan (menebang / memungut)
    swingKind: null,
    action: null, // { kind, target, t, dur } aksi mengumpulkan yang sedang berjalan
    chopTarget: null,
    health: 100,
    hunger: 100,
    torchLit: false,
    bob: 0, // fase langkah kaki untuk animasi jalan
  };
}

// Satu langkah simulasi: gerak, lari menguras lapar, ayunan berdenyut.
export function updateSurvivor(player, input, dt, game) {
  let dx = 0;
  let dy = 0;
  if (input.isDown('KeyW') || input.isDown('ArrowUp')) dy -= 1;
  if (input.isDown('KeyS') || input.isDown('ArrowDown')) dy += 1;
  if (input.isDown('KeyA') || input.isDown('ArrowLeft')) dx -= 1;
  if (input.isDown('KeyD') || input.isDown('ArrowRight')) dx += 1;
  const len = Math.hypot(dx, dy);
  player.moving = len > 0 && !player.action;
  player.running = player.moving && (input.isDown('ShiftLeft') || input.isDown('ShiftRight'));
  if (player.moving) {
    dx /= len;
    dy /= len;
    const speed = player.running ? RUN_SPEED : WALK_SPEED;
    const nx = player.x + dx * speed * dt;
    const ny = player.y + dy * speed * dt;
    const clamped = clampToIsland(nx, ny);
    player.x = clamped.x;
    player.y = clamped.y;
    if (dx !== 0) player.facing = dx > 0 ? 1 : -1;
    player.bob += dt * (player.running ? 13 : 9);
    // Berlari menguras lapar lebih cepat.
    if (player.running) player.hunger = Math.max(0, player.hunger - dt * 1.1);
  }
  if (player.swing > 0) {
    player.swing += dt * 2.2;
    if (player.swing >= 1) {
      player.swing = 0;
      player.swingKind = null;
    }
  }
}

// Lapar berkurang terus-menerus; bila kosong, kesehatan ikut berkurang.
export function drainHungerAndHealth(player, dt, game) {
  const working = player.action ? 1.6 : 1.0;
  player.hunger = Math.max(0, player.hunger - dt * 0.55 * working);
  if (player.hunger <= 0) {
    player.health = Math.max(0, player.health - dt * 2.0);
  }
}

// Titik interaksi terdekat: simpul sumber daya, bangunan, atau serigala dalam jangkauan.
export function nearestInteractable(player, game) {
  let best = null;
  let bestD = 78;
  for (const n of game.world.nodes) {
    if (n.amount <= 0) continue;
    const d = Math.hypot(n.x - player.x, n.y - player.y);
    if (d < bestD) {
      bestD = d;
      best = { type: 'node', node: n, dist: d };
    }
  }
  for (const b of game.buildings) {
    const d = Math.hypot(b.x - player.x, b.y - player.y);
    if (d < 95 && d < bestD + 30) {
      if (!best || d < bestD) {
        bestD = d;
        best = { type: 'building', building: b, dist: d };
      }
    }
  }
  return best;
}

// --- Inventory delapan slot ---
// Tiap jenis barang menempati satu slot dan menumpuk sampai batasnya.

export const STACK_LIMITS = {
  wood: 20, stone: 20, fiber: 20, berries: 10,
  fish: 10, cooked: 10, torch: 3, spear: 1,
};

export function addItem(game, item, n) {
  const limit = STACK_LIMITS[item] ?? 10;
  let left = n;
  for (const slot of game.inventory) {
    if (left <= 0) break;
    if (slot && slot.item === item && slot.count < limit) {
      const room = limit - slot.count;
      const take = Math.min(room, left);
      slot.count += take;
      left -= take;
    }
  }
  while (left > 0) {
    const empty = game.inventory.findIndex((s) => s === null);
    if (empty < 0) break;
    const take = Math.min(limit, left);
    game.inventory[empty] = { item, count: take };
    left -= take;
  }
  return n - left;
}

export function countItem(game, item) {  let n = 0;
  for (const slot of game.inventory) if (slot && slot.item === item) n += slot.count;
  return n;
}

export function takeItem(game, item, n) {
  let left = n;
  for (let i = 0; i < game.inventory.length && left > 0; i++) {
    const slot = game.inventory[i];
    if (slot && slot.item === item) {
      const take = Math.min(slot.count, left);
      slot.count -= take;
      left -= take;
      if (slot.count <= 0) game.inventory[i] = null;
    }
  }
  return n - left;
}

// Mengisi inventory dari daftar [barang, jumlah] — dipakai adegan screenshot.
export function setInventory(game, pairs) {
  game.inventory = [null, null, null, null, null, null, null, null];
  pairs.forEach(([item, count], i) => {
    if (i < 8) game.inventory[i] = { item, count };
  });
}

// Angka kecil yang melayang di layar sebagai umpan balik aksi.
export function addFloater(game, x, y, text, color) {
  game.floaters.push({ x, y, text, color: color || '#fff', t: 0, life: 1.4 });
}

// Makan dari slot inventory yang dipilih: beri mentah sedikit, ikan bakar banyak.
export function eatSelected(game) {
  const slot = game.inventory[game.selectedSlot];
  if (!slot) return 'Kosong.';
  if (slot.item === 'berries') {
    slot.count -= 1;
    if (slot.count <= 0) game.inventory[game.selectedSlot] = null;
    game.player.hunger = Math.min(100, game.player.hunger + 14);
    game.player.health = Math.min(100, game.player.health + 2);
    return 'Beri dimakan. Lapar +14.';
  }
  if (slot.item === 'cooked') {
    slot.count -= 1;
    if (slot.count <= 0) game.inventory[game.selectedSlot] = null;
    game.player.hunger = Math.min(100, game.player.hunger + 45);
    game.player.health = Math.min(100, game.player.health + 8);
    return 'Ikan bakar dimakan. Lapar +45.';
  }
  if (slot.item === 'fish') {
    return 'Ikan mentah tidak enak dimakan. Masak dulu di api unggun.';
  }
  return 'Barang ini tidak bisa dimakan.';
}
