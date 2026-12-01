// main.js — Titik masuk Pulau Bara: merakit state game, loop utama, dan semua interaksi pemain.
// Game berjalan dari file statis tanpa jaringan: semua gambar digambar di kanvas, semua bunyi dari WebAudio.

import { createWorld, regrowAtDawn } from './world.js';
import { createSurvivor, updateSurvivor, drainHungerAndHealth, nearestInteractable, eatSelected } from './survivor.js';
import { updateDayNight, isNight, START_TIME, DAY_LENGTH } from './daynight.js';
import { startGathering, updateGathering, startFishing, updateFishing, reelIn } from './gathering.js';
import { craft, cookFish, sleepInShelter, lightSignal, nearCampfire } from './crafting.js';
import { updateWolves, updateStorm, maybeStartStorm, spawnWolves, fightWolf } from './threats.js';
import { drawGame } from './render.js';
import { createInput, sceneQuery } from './input.js';
import { createAudio } from './audio.js';
import { applyScene } from './scenes.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const audio = createAudio();

function createGame(seed) {
  const world = createWorld(seed);
  const game = {
    world,
    player: createSurvivor(world.spawn.x, world.spawn.y),
    day: 1,
    time: START_TIME,
    night: false,
    inventory: [null, null, null, null, null, null, null, null],
    selectedSlot: 0,
    buildings: [],
    wolves: [],
    storm: null,
    fishing: null,
    particles: [],
    floaters: [],
    panelOpen: false,
    panelRects: [],
    objective: 'wood',
    message: null,
    banner: { text: 'Hari 1 — Bertahanlah di Pulau Bara', t: 0, life: 4 },
    won: false,
    lost: false,
    sceneMode: false,
    sceneNight: false,
    camera: { x: world.spawn.x, y: world.spawn.y },
    animTime: 0,
    stats: { gathered: 0, crafted: 0, daysSurvived: 1 },
    audio,
    seed,
  };
  return game;
}

const q = sceneQuery();
const game = createGame(q.seed);
window.__pulauBara = game; // untuk pengujian otomatis di browser

if (q.scene) {
  applyScene(game, q.scene, q.seed);
}

function showMessage(text) {
  game.message = { text, t: 0, life: 3 };
}

// --- Interaksi ---

function doInteract() {
  const p = game.player;
  if (game.won || game.lost) return;
  // Memancing: klik saat gigitan.
  if (game.fishing) {
    if (reelIn(game)) return;
  }
  // Melawan serigala dengan tombak.
  if (fightWolf(game)) return;
  const near = nearestInteractable(p, game);
  if (near && near.type === 'building') {
    const b = near.building;
    if (b.type === 'shelter') {
      showMessage(sleepInShelter(game));
      return;
    }
    if (b.type === 'signal') {
      showMessage(lightSignal(game));
      return;
    }
    if (b.type === 'campfire' && b.lit) {
      showMessage(cookFish(game));
      return;
    }
    if (b.type === 'campfire' && !b.lit) {
      b.lit = true;
      audio.play('fire');
      showMessage('Api unggun dinyalakan lagi.');
      return;
    }
  }
  if (near && near.type === 'node') {
    if (p.action) return;
    startGathering(game, near.node);
    return;
  }
  // Berdiri di tepi pantai: lempar kail.
  const spot = game.world.fishingSpots.find(
    (s) => Math.hypot(s.x - p.x, s.y - p.y) < 90,
  );
  if (spot && !game.fishing) {
    startFishing(game);
    return;
  }
  showMessage('Tidak ada yang bisa dilakukan di sini.');
}

// Klik mouse: panel kerajinan, slot inventory, memancing, atau memungut.
function handleClick() {
  const m = input.mouse;
  if (game.panelOpen && game.panelRects) {
    for (const r of game.panelRects) {
      if (m.x >= r.x && m.x <= r.x + r.w && m.y >= r.y && m.y <= r.y + r.h) {
        if (r.recipe === '__cook') showMessage(cookFish(game));
        else showMessage(craft(game, r.recipe));
        return;
      }
    }
  }
  // Slot inventory di bawah layar.
  const slotW = 56;
  const gap = 6;
  const total = 8 * slotW + 7 * gap;
  const x0 = (1280 - total) / 2;
  const y0 = 720 - 78;
  if (m.y >= y0 && m.y <= y0 + slotW && m.x >= x0 && m.x <= x0 + total) {
    const i = Math.floor((m.x - x0) / (slotW + gap));
    if (i >= 0 && i < 8) {
      game.selectedSlot = i;
      game.player.torchLit = !!(game.inventory[i] && game.inventory[i].item === 'torch');
    }
    return;
  }
  if (game.fishing) {
    reelIn(game);
    return;
  }
  // Klik di dunia: berjalan ke sana tidak dilakukan; klik memungut yang terdekat.
  doInteract();
}

function handleKeys() {
  if (input.wasPressed('KeyC')) {
    game.panelOpen = !game.panelOpen;
    audio.ensure();
  }
  if (input.wasPressed('KeyE') || input.wasPressed('Space')) {
    audio.ensure();
    doInteract();
  }
  if (input.wasPressed('KeyQ')) {
    showMessage(eatSelected(game));
  }
  if (input.wasPressed('KeyR') && (game.won || game.lost)) {
    location.reload();
  }
  for (let i = 0; i < 8; i++) {
    if (input.wasPressed(`Digit${i + 1}`)) {
      game.selectedSlot = i;
      game.player.torchLit = !!(game.inventory[i] && game.inventory[i].item === 'torch');
    }
  }
}

// --- Loop utama ---

let last = performance.now();

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  game.animTime += dt;
  if (!game.sceneMode) {
    handleKeys();
    if (input.mouse.clicked) handleClick();
    if (!game.won && !game.lost) {
      updateSurvivor(game.player, input, dt, game);
      updateGathering(game, dt);
      updateFishing(game, dt);
      drainHungerAndHealth(game.player, dt, game);
      const wasNight = game.night;
      updateDayNight(game, dt, (day) => {
        audio.play('bell');
        game.banner = { text: `Hari ${day}`, t: 0, life: 3 };
        regrowAtDawn(game.world);
        if (day >= 5) game.objective = 'light';
      });
      game.night = isNight(game.time);
      if (game.night && !wasNight) spawnWolves(game, 1 + Math.floor(Math.random() * 2));
      updateWolves(game, dt);
      maybeStartStorm(game, dt);
      updateStorm(game, dt);
      updateCold(game, dt);
      updateParticles(game, dt);
      updateFloaters(game, dt);
      if (game.banner) {
        game.banner.t += dt;
        if (game.banner.t > game.banner.life) game.banner = null;
      }
      if (game.message) game.message.t += dt;
      // Tujuan pertama tercapai: kayu cukup untuk api unggun.
      if (game.objective === 'wood') {
        let wood = 0;
        for (const s of game.inventory) if (s && s.item === 'wood') wood += s.count;
        if (wood >= 5) game.objective = 'fire';
      }
      // Kamera mengikuti pemain.
      game.camera.x += (game.player.x - game.camera.x) * Math.min(1, dt * 4);
      game.camera.y += (game.player.y - game.camera.y) * Math.min(1, dt * 4);
      if (game.player.health <= 0) game.lost = true;
      // Derak api sesekali saat dekat api menyala.
      const fire = nearCampfire(game, 200);
      if (fire && Math.random() < dt * 2) audio.play('fire');
    }
  }
  drawGame(ctx, game);
  input.endFrame();
  requestAnimationFrame(frame);
}

// Dingin malam menguras kesehatan bila jauh dari api atau obor.
function updateCold(game, dt) {
  if (!game.night) return;
  const p = game.player;
  const fire = nearCampfire(game, 170);
  const warm = fire || p.torchLit;
  if (!warm) {
    p.health = Math.max(0, p.health - dt * 1.5);
  }
}

// Asap kawah, percik api, dan bara beterbangan.
function updateParticles(game, dt) {
  // Asap kawah.
  if (Math.random() < dt * 3) {
    game.particles.push({
      x: 1200 + (Math.random() - 0.5) * 40,
      y: 880 - Math.random() * 20,
      vx: -6, vy: -22,
      size: 6 + Math.random() * 6,
      color: '#b8b8c0',
      t: 0, life: 4, alpha: 0.3,
    });
  }
  for (const b of game.buildings) {
    if (b.type === 'campfire' && b.lit && Math.random() < dt * 8) {
      game.particles.push({
        x: b.x + (Math.random() - 0.5) * 20,
        y: b.y - 20,
        vx: (Math.random() - 0.5) * 8, vy: -30 - Math.random() * 20,
        size: 2 + Math.random() * 2,
        color: Math.random() < 0.5 ? '#ffb347' : '#ff7a2a',
        t: 0, life: 0.9, alpha: 0.9,
      });
    }
    if (b.type === 'signal' && b.lit && Math.random() < dt * 10) {
      game.particles.push({
        x: b.x + (Math.random() - 0.5) * 50,
        y: b.y - 90,
        vx: -8, vy: -40,
        size: 12 + Math.random() * 10,
        color: '#8a8a92',
        t: 0, life: 3, alpha: 0.45,
      });
    }
  }
  for (const pt of game.particles) {
    pt.t += dt;
    pt.x += (pt.vx || 0) * dt;
    pt.y += (pt.vy || -12) * dt;
  }
  game.particles = game.particles.filter((pt) => pt.t < pt.life);
  if (game.particles.length > 220) game.particles.splice(0, game.particles.length - 220);
}

function updateFloaters(game, dt) {
  for (const f of game.floaters) f.t += dt;
  game.floaters = game.floaters.filter((f) => f.t < f.life);
}

requestAnimationFrame(frame);
