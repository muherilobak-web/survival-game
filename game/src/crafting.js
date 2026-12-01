// crafting.js — Meramu dan membangun: api unggun, tempat berlindung, obor, tombak, tumpukan sinyal.
// Lima resep memakai bahan yang dikumpulkan; bangunan yang jadi terlihat jelas di dunia.

import { countItem, takeItem, addItem, addFloater } from './survivor.js';
import { itemName } from './gathering.js';

export const RECIPES = [
  {
    id: 'campfire', name: 'Api Unggun', icon: '🔥',
    desc: 'Cahaya, kehangatan, tempat memasak. Mengusir serigala.',
    cost: { wood: 5, stone: 3 }, kind: 'building',
  },
  {
    id: 'shelter', name: 'Tempat Berlindung', icon: '⛺',
    desc: 'Tidur melewati malam, pulihkan kesehatan.',
    cost: { wood: 8, fiber: 4 }, kind: 'building',
  },
  {
    id: 'torch', name: 'Obor', icon: '🕯️',
    desc: 'Cahaya yang dibawa berjalan. Serigala menjauh.',
    cost: { wood: 1, fiber: 1 }, kind: 'item', item: 'torch',
  },
  {
    id: 'spear', name: 'Tombak', icon: '🗡️',
    desc: 'Senjata melawan serigala. Tekan E dekat serigala.',
    cost: { wood: 2, stone: 2 }, kind: 'item', item: 'spear',
  },
  {
    id: 'signal', name: 'Tumpukan Sinyal', icon: '📶',
    desc: 'Tujuan akhir: nyalakan di hari kelima, kapal datang.',
    cost: { wood: 12 }, kind: 'building', needsFire: true,
  },
];

export function canCraft(game, recipe) {
  for (const [item, n] of Object.entries(recipe.cost)) {
    if (countItem(game, item) < n) return false;
  }
  if (recipe.needsFire && !nearCampfire(game, 160)) return false;
  return true;
}

export function missingFor(game, recipe) {
  const missing = [];
  for (const [item, n] of Object.entries(recipe.cost)) {
    const have = countItem(game, item);
    if (have < n) missing.push(`${n - have} ${itemName(item)}`);
  }
  if (recipe.needsFire && !nearCampfire(game, 160)) missing.push('dekat api unggun');
  return missing;
}

// Api unggun terdekat yang masih menyala, dalam jarak tertentu dari pemain.
export function nearCampfire(game, dist = 130) {
  for (const b of game.buildings) {
    if (b.type === 'campfire' && b.lit && Math.hypot(b.x - game.player.x, b.y - game.player.y) < dist) return b;
  }
  return null;
}

// Bangun resep: bangunan muncul di dunia, barang masuk inventory.
export function craft(game, recipeId) {
  const recipe = RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return 'Resep tidak dikenal.';
  if (!canCraft(game, recipe)) return `Bahan kurang: ${missingFor(game, recipe).join(', ')}.`;
  for (const [item, n] of Object.entries(recipe.cost)) takeItem(game, item, n);
  if (recipe.kind === 'building') {
    const spot = findBuildSpot(game);
    const b = { type: recipe.id, x: spot.x, y: spot.y, lit: recipe.id === 'campfire', built: true };
    game.buildings.push(b);
    addFloater(game, b.x, b.y - 50, `${recipe.name} dibangun!`, '#ffe9a8');
    game.audio.play('craft');
    game.stats.crafted += 1;
    if (recipe.id === 'campfire') game.objective = 'shelter';
    if (recipe.id === 'shelter') game.objective = 'signal';
    if (recipe.id === 'signal') game.objective = 'light';
    return `${recipe.name} selesai dibangun.`;
  }
  addItem(game, recipe.item, 1);
  addFloater(game, game.player.x, game.player.y - 50, `+1 ${recipe.name}`, '#ffe9a8');
  game.audio.play('craft');
  game.stats.crafted += 1;
  return `${recipe.name} dibuat.`;
}

// Titik bangun: sedikit di depan pemain, tidak menabrak bangunan lain.
function findBuildSpot(game) {
  const p = game.player;
  let x = p.x + p.facing * 70;
  let y = p.y + 40;
  for (const b of game.buildings) {
    if (Math.hypot(b.x - x, b.y - y) < 90) {
      x += 100;
      y += 30;
    }
  }
  return { x, y };
}

// Memasak ikan mentah di api unggun: ikan bakar jauh lebih mengenyangkan.
export function cookFish(game) {
  const fire = nearCampfire(game, 140);
  if (!fire) return 'Harus berdiri dekat api unggun untuk memasak.';
  if (countItem(game, 'fish') < 1) return 'Tidak ada ikan mentah di inventory.';
  takeItem(game, 'fish', 1);
  addItem(game, 'cooked', 1);
  addFloater(game, fire.x, fire.y - 50, '+1 Ikan Bakar', '#ffb347');
  game.audio.play('cook');
  return 'Ikan dimasak di api. Lapar +45 saat dimakan.';
}

// Tidur di tempat berlindung: lewati malam, pulihkan kesehatan.
export function sleepInShelter(game) {
  const shelter = game.buildings.find(
    (b) => b.type === 'shelter' && Math.hypot(b.x - game.player.x, b.y - game.player.y) < 110,
  );
  if (!shelter) return 'Berdiri dekat tempat berlindung untuk tidur.';
  game.player.health = Math.min(100, game.player.health + 40);
  game.player.hunger = Math.max(0, game.player.hunger - 20);
  game.time = 0.02; // bangun di fajar hari berikutnya
  game.day += 1;
  game.stats.daysSurvived = Math.max(game.stats.daysSurvived, game.day);
  game.audio.play('bell');
  game.banner = { text: `Hari ${game.day} — Fajar baru`, t: 0, life: 3 };
  return 'Tidur nyenyak. Kesehatan +40.';
}

// Menyalakan tumpukan sinyal di hari kelima: kapal penyelamat datang, pemain menang.
export function lightSignal(game) {
  const pile = game.buildings.find(
    (b) => b.type === 'signal' && Math.hypot(b.x - game.player.x, b.y - game.player.y) < 130,
  );
  if (!pile) return 'Berdiri dekat tumpukan sinyal untuk menyalakannya.';
  if (!nearCampfire(game, 200)) return 'Butuh api unggun menyala di dekat tumpukan sinyal.';
  if (game.day < 5) return `Kapal penyelamat baru datang di hari kelima. Sekarang hari ${game.day}.`;
  pile.lit = true;
  game.won = true;
  game.audio.play('win');
  return 'Api sinyal menyala! Kapal penyelamat mendekat!';
}
