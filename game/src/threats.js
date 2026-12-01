// threats.js — Ancaman: serigala bayangan yang keluar saat malam, dan badai hujan yang datang tiba-tiba.
// Serigala takut api dan obor, bisa dilawan tombak. Badai mendinginkan udara dan bisa memadamkan api.

import { addFloater } from './survivor.js';

const WOLF_SPEED = 95;
const LURK_RADIUS = 230; // jarak mengintai dari api unggun

export function createWolf(x, y) {
  return { x, y, state: 'lurk', t: 0, growled: false, hp: 1 };
}

// Serigala muncul dari hutan saat malam tiba.
export function spawnWolves(game, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const x = 1200 + Math.cos(a) * 620;
    const y = 430 + Math.sin(a) * 220;
    game.wolves.push(createWolf(x, y));
  }
  if (n > 0) {
    addFloater(game, game.player.x, game.player.y - 60, 'Geraman dari hutan…', '#ff9a9a');
    game.audio.play('growl');
  }
}

// Perilaku serigala: mendekat, mengintai di tepi cahaya, menyerang bila pemain jauh dari api.
export function updateWolves(game, dt) {
  const p = game.player;
  const hasTorch = game.inventory.some((s) => s && s.item === 'torch');
  const hasSpear = game.inventory.some((s) => s && s.item === 'spear');
  const fire = game.buildings.find((b) => b.type === 'campfire' && b.lit);
  for (const w of game.wolves) {
    w.t += dt;
    const dPlayer = Math.hypot(w.x - p.x, w.y - p.y);
    const dFire = fire ? Math.hypot(w.x - fire.x, w.y - fire.y) : Infinity;
    const fireKeepsAway = fire && dFire < LURK_RADIUS;
    if (w.state === 'lurk') {
      // Merayap ke tepi lingkaran cahaya, tapi tidak masuk ke dalamnya.
      if (fire && dFire > LURK_RADIUS + 10) {
        moveToward(w, fire.x, fire.y, WOLF_SPEED * 0.7, dt);
      } else if (!fire && dPlayer > 140) {
        moveToward(w, p.x, p.y, WOLF_SPEED * 0.6, dt);
      }
      if (!hasTorch && dPlayer < 150 && !fireKeepsAway) w.state = 'attack';
      if (w.t > 20) w.state = 'attack';
    } else if (w.state === 'attack') {
      moveToward(w, p.x, p.y, WOLF_SPEED * 1.5, dt);
      if (hasTorch && dPlayer < 130) {
        w.state = 'flee';
        addFloater(game, w.x, w.y - 30, 'Serigala kabur dari obor!', '#ffe9a8');
      } else if (dPlayer < 34) {
        // Serangan: kesehatan berkurang, pemain terdorong.
        p.health = Math.max(0, p.health - 8);
        p.x += ((p.x - w.x) / Math.max(dPlayer, 1)) * 40;
        p.y += ((p.y - w.y) / Math.max(dPlayer, 1)) * 40;
        addFloater(game, p.x, p.y - 50, '-8 diserang serigala!', '#ff6a5a');
        game.audio.play('growl');
        w.state = 'lurk';
        w.t = 0;
      }
      if (fireKeepsAway && dPlayer > 200) w.state = 'lurk';
    } else if (w.state === 'flee') {
      moveToward(w, 1200, 430, WOLF_SPEED * 1.8, dt);
      if (Math.hypot(w.x - 1200, w.y - 430) < 120) {
        w.state = 'gone';
      }
    }
    if (!w.growled && dPlayer < 300) {
      w.growled = true;
      game.audio.play('growl');
    }
  }
  game.wolves = game.wolves.filter((w) => w.state !== 'gone');
  // Serigala pergi saat fajar.
  if (!game.night && game.wolves.length > 0) {
    game.wolves = [];
  }
}

// Lawan serigala dengan tombak: tekan E dekat serigala saat membawa tombak.
export function fightWolf(game) {
  const p = game.player;
  const hasSpear = game.inventory.some((s) => s && s.item === 'spear');
  if (!hasSpear) return false;
  for (const w of game.wolves) {
    if (Math.hypot(w.x - p.x, w.y - p.y) < 90) {
      w.state = 'flee';
      addFloater(game, w.x, w.y - 30, 'Tombak mengusir serigala!', '#ffe9a8');
      game.audio.play('thud');
      return true;
    }
  }
  return false;
}

function moveToward(w, tx, ty, speed, dt) {
  const d = Math.hypot(tx - w.x, ty - w.y);
  if (d < 1) return;
  w.x += ((tx - w.x) / d) * speed * dt;
  w.y += ((ty - w.y) / d) * speed * dt;
}

// --- Badai ---
// Badai datang tanpa diduga: hujan menurunkan suhu, menguras kesehatan, bisa memadamkan api.

export function maybeStartStorm(game, dt) {
  if (game.storm) return;
  if (Math.random() < dt * 0.004) {
    game.storm = { t: 0, dur: 22 + Math.random() * 14 };
    addFloater(game, game.player.x, game.player.y - 60, 'Badai datang! Cari perlindungan!', '#bfe8ff');
    game.audio.play('thunder');
  }
}

export function updateStorm(game, dt) {
  const s = game.storm;
  if (!s) return;
  s.t += dt;
  // Hujan menguras kesehatan bila pemain jauh dari api atau tempat berlindung.
  const shelter = game.buildings.some(
    (b) => b.type === 'shelter' && Math.hypot(b.x - game.player.x, b.y - game.player.y) < 120,
  );
  const fire = game.buildings.find((b) => b.type === 'campfire' && b.lit);
  const nearFire = fire && Math.hypot(fire.x - game.player.x, fire.y - game.player.y) < 160;
  if (!shelter && !nearFire) {
    game.player.health = Math.max(0, game.player.health - dt * 1.2);
  }
  // Api unggun yang tidak terlindung bisa padam tertiup hujan.
  if (fire && !shelter && Math.random() < dt * 0.02) {
    fire.lit = false;
    addFloater(game, fire.x, fire.y - 50, 'Api unggun padam tertiup hujan!', '#bfe8ff');
    game.audio.play('splash');
  }
  if (s.t >= s.dur) {
    game.storm = null;
    addFloater(game, game.player.x, game.player.y - 60, 'Badai reda.', '#fff');
  }
}
