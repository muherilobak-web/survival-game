// render.js — Menggambar dunia dan antarmuka di atas kanvas: laut, zona, pohon, bangunan,
// penyintas, serigala, api, langit, hujan, lalu batang kesehatan/lapar, inventory, dan panel kerajinan.

import { WORLD_W, WORLD_H, ISLAND_CX, ISLAND_CY, ISLAND_RX, ISLAND_RY, zoneAt, isInSea } from './world.js';
import { skyColorsAt, sunPosition, isNight, isDusk, isDawn, clockText, temperatureAt } from './daynight.js';
import { RECIPES, canCraft, missingFor, nearCampfire } from './crafting.js';
import { itemName } from './gathering.js';

const VIEW_W = 1280;
const VIEW_H = 720;

// Lapisan gelap malam digambar di kanvas lepas, lalu dilubangi cahaya api dan obor.
const darkLayer = document.createElement('canvas');
darkLayer.width = VIEW_W;
darkLayer.height = VIEW_H;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawGame(ctx, game) {
  const cam = game.camera;
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  drawSky(ctx, game);
  ctx.save();
  ctx.translate(VIEW_W / 2 - cam.x, VIEW_H / 2 - cam.y);
  drawSeaAndIsland(ctx, game);
  drawNodes(ctx, game);
  drawBuildings(ctx, game);
  drawFishing(ctx, game);
  drawWolves(ctx, game);
  drawPlayer(ctx, game);
  drawParticles(ctx, game);
  drawFloaters(ctx, game);
  ctx.restore();
  drawNightDarkness(ctx, game);
  drawLowSunGrade(ctx, game);
  drawRain(ctx, game);
  drawHUD(ctx, game);
  if (game.panelOpen) drawCraftingPanel(ctx, game);
  drawBanner(ctx, game);
  drawMessage(ctx, game);
  if (game.won) drawEndScreen(ctx, game, true);
  else if (game.lost) drawEndScreen(ctx, game, false);
}

// --- Langit dan matahari ---

function drawSky(ctx, game) {
  const sky = skyColorsAt(game.time);
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, sky.top);
  g.addColorStop(0.55, sky.mid);
  g.addColorStop(1, sky.low);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const sun = sunPosition(game.time);
  if (sun.up) {
    const sx = sun.x * VIEW_W;
    const sy = sun.y * VIEW_H;
    const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, 90);
    glow.addColorStop(0, 'rgba(255,240,180,0.95)');
    glow.addColorStop(1, 'rgba(255,240,180,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - 90, sy - 90, 180, 180);
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(sx, sy, 26, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Bulan dan bintang di malam hari.
    drawStars(ctx, game);
    ctx.fillStyle = '#f4f1de';
    ctx.beginPath();
    ctx.arc(VIEW_W * 0.8, 90, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = sky.top;
    ctx.beginPath();
    ctx.arc(VIEW_W * 0.8 - 10, 82, 19, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStars(ctx, game) {
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (let i = 0; i < 90; i++) {
    const x = (i * 137.5 + 31) % VIEW_W;
    const y = (i * 89.3 + 17) % 320;
    const tw = 0.5 + 0.5 * Math.sin(game.animTime * 2 + i);
    ctx.globalAlpha = 0.3 + 0.6 * tw;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
}

// --- Laut, pulau, dan zona ---

function drawSeaAndIsland(ctx, game) {
  // Laut berombak pelan di luar pulau.
  const sea = ctx.createRadialGradient(ISLAND_CX, ISLAND_CY, 500, ISLAND_CX, ISLAND_CY, 1500);
  sea.addColorStop(0, '#2e8f86');
  sea.addColorStop(1, '#1d6f74');
  ctx.fillStyle = sea;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  // Ombak: garis-garis putih tipis yang bergerak.
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const r = 1.04 + 0.05 * Math.sin(game.animTime * 0.7 + i * 1.7);
    ctx.beginPath();
    ctx.ellipse(ISLAND_CX, ISLAND_CY, ISLAND_RX * r, ISLAND_RY * r, 0, a, a + 0.5);
    ctx.stroke();
  }
  // Pasir pulau.
  ctx.fillStyle = '#e8c97a';
  ctx.beginPath();
  ctx.ellipse(ISLAND_CX, ISLAND_CY, ISLAND_RX, ISLAND_RY, 0, 0, Math.PI * 2);
  ctx.fill();
  // Zona-zona di dalam pulau.
  zoneBlob(ctx, 880, 850, 300, 240, '#7fae4e'); // rumpun palem
  zoneBlob(ctx, 1200, 430, 330, 200, '#2f5d33'); // hutan gelap
  zoneBlob(ctx, 1680, 780, 270, 210, '#9a8d7a'); // bukit batu
  zoneBlob(ctx, 1150, 1180, 100, 80, '#7fd4c9'); // mata air
  zoneBlob(ctx, 1200, 900, 80, 60, '#5a4a42'); // kawah
  zoneBlob(ctx, 1050, 1050, 260, 180, '#8fbf5a'); // padang
  // Mata air: kolam jernih beriak.
  ctx.fillStyle = '#8fe0d4';
  ctx.beginPath();
  ctx.ellipse(1150, 1180, 82, 62, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.ellipse(1150, 1180, 55 + Math.sin(game.animTime) * 4, 40, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Kawah mengepulkan asap tipis sebagai penanda arah.
  ctx.fillStyle = '#3d2f28';
  ctx.beginPath();
  ctx.ellipse(1200, 900, 52, 36, 0, 0, Math.PI * 2);
  ctx.fill();
  // Burung camar melintas di siang hari.
  if (!isNight(game.time)) {
    ctx.strokeStyle = 'rgba(40,50,60,0.7)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const bx = ((game.animTime * 22 + i * 320) % 2200) + 100;
      const by = 300 + i * 60 + Math.sin(game.animTime + i) * 12;
      const flap = Math.sin(game.animTime * 6 + i * 2) * 5;
      ctx.beginPath();
      ctx.moveTo(bx - 12, by);
      ctx.quadraticCurveTo(bx - 4, by - 6 - flap, bx, by);
      ctx.quadraticCurveTo(bx + 4, by - 6 - flap, bx + 12, by);
      ctx.stroke();
    }
  }
}

function zoneBlob(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

// --- Sumber daya ---

function drawNodes(ctx, game) {
  for (const n of game.world.nodes) {
    if (n.amount <= 0) {
      if (n.kind === 'palm') drawStump(ctx, n);
      continue;
    }
    if (n.kind === 'palm') drawPalm(ctx, n, game);
    else if (n.kind === 'rock') drawRock(ctx, n);
    else if (n.kind === 'bush') drawBush(ctx, n);
    else if (n.kind === 'berry') drawBerryBush(ctx, n);
    else if (n.kind === 'driftwood') drawDriftwood(ctx, n);
  }
}

function drawPalm(ctx, n, game) {
  const sway = Math.sin(game.animTime * 0.8 + n.sway) * 4;
  // Bayangan memanjang saat senja: matahari rendah di barat.
  if (isDusk(game.time)) {
    ctx.strokeStyle = 'rgba(0,0,0,0.20)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(n.x, n.y);
    ctx.lineTo(n.x - 52, n.y + 8);
    ctx.stroke();
  }
  ctx.strokeStyle = '#8a6a42';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(n.x, n.y);
  ctx.quadraticCurveTo(n.x + 6 + sway, n.y - 34, n.x + 10 + sway, n.y - 62);
  ctx.stroke();
  ctx.strokeStyle = '#2f6b2f';
  ctx.lineWidth = 5;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    ctx.beginPath();
    ctx.moveTo(n.x + 10 + sway, n.y - 62);
    ctx.quadraticCurveTo(
      n.x + 10 + sway + Math.cos(a) * 22, n.y - 62 + Math.sin(a) * 14 - 8,
      n.x + 10 + sway + Math.cos(a) * 34, n.y - 62 + Math.sin(a) * 22 + 6,
    );
    ctx.stroke();
  }
  // Kelapa.
  ctx.fillStyle = '#6b4a2a';
  ctx.beginPath();
  ctx.arc(n.x + 6 + sway, n.y - 56, 4, 0, Math.PI * 2);
  ctx.arc(n.x + 14 + sway, n.y - 54, 4, 0, Math.PI * 2);
  ctx.fill();
}

function drawStump(ctx, n) {
  ctx.fillStyle = '#8a6a42';
  ctx.beginPath();
  ctx.ellipse(n.x, n.y, 10, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c9a06a';
  ctx.beginPath();
  ctx.ellipse(n.x, n.y - 2, 8, 4, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawRock(ctx, n) {
  ctx.fillStyle = '#8d8578';
  ctx.beginPath();
  ctx.moveTo(n.x - 14, n.y + 6);
  ctx.lineTo(n.x - 8, n.y - 12);
  ctx.lineTo(n.x + 6, n.y - 14);
  ctx.lineTo(n.x + 14, n.y + 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a89e8d';
  ctx.beginPath();
  ctx.moveTo(n.x - 8, n.y - 12);
  ctx.lineTo(n.x + 6, n.y - 14);
  ctx.lineTo(n.x + 2, n.y - 4);
  ctx.closePath();
  ctx.fill();
}

function drawBush(ctx, n) {
  ctx.fillStyle = '#4e7d32';
  for (const [ox, oy, r] of [[-8, 0, 10], [6, -4, 11], [0, 4, 9]]) {
    ctx.beginPath();
    ctx.arc(n.x + ox, n.y + oy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#7fae4e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(n.x - 6, n.y - 8);
  ctx.lineTo(n.x - 2, n.y - 16);
  ctx.moveTo(n.x + 4, n.y - 10);
  ctx.lineTo(n.x + 8, n.y - 18);
  ctx.stroke();
}

function drawBerryBush(ctx, n) {
  drawBush(ctx, n);
  ctx.fillStyle = '#d94f5c';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(n.x + Math.cos(a) * 9, n.y + Math.sin(a) * 6 - 2, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Bunga putih kecil.
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(n.x - 4, n.y - 12, 2, 0, Math.PI * 2);
  ctx.arc(n.x + 6, n.y - 12, 2, 0, Math.PI * 2);
  ctx.fill();
}

function drawDriftwood(ctx, n) {
  ctx.save();
  ctx.translate(n.x, n.y);
  ctx.rotate(n.sway);
  ctx.fillStyle = '#9a7a4e';
  roundRect(ctx, -18, -4, 36, 8, 4);
  ctx.fill();
  ctx.fillStyle = '#7a5c36';
  ctx.fillRect(-10, -4, 4, 8);
  ctx.restore();
}

// --- Bangunan ---

function drawBuildings(ctx, game) {
  for (const b of game.buildings) {
    if (b.type === 'campfire') drawCampfire(ctx, b, game);
    else if (b.type === 'shelter') drawShelter(ctx, b);
    else if (b.type === 'signal') drawSignalPile(ctx, b, game);
  }
}

function drawCampfire(ctx, b, game) {
  // Lingkaran batu.
  ctx.fillStyle = '#8d8578';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(b.x + Math.cos(a) * 26, b.y + Math.sin(a) * 18, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#6b4a2a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(b.x - 16, b.y + 8);
  ctx.lineTo(b.x + 16, b.y - 6);
  ctx.moveTo(b.x + 16, b.y + 8);
  ctx.lineTo(b.x - 16, b.y - 6);
  ctx.stroke();
  if (b.lit) {
    const flick = Math.sin(game.animTime * 11) * 4 + Math.sin(game.animTime * 23) * 2;
    const glow = ctx.createRadialGradient(b.x, b.y - 10, 4, b.x, b.y - 10, 70);
    glow.addColorStop(0, 'rgba(255,190,80,0.55)');
    glow.addColorStop(1, 'rgba(255,190,80,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(b.x - 70, b.y - 80, 140, 140);
    ctx.fillStyle = '#ff7a2a';
    ctx.beginPath();
    ctx.moveTo(b.x - 14, b.y + 4);
    ctx.quadraticCurveTo(b.x - 12, b.y - 26 - flick, b.x, b.y - 34 - flick);
    ctx.quadraticCurveTo(b.x + 12, b.y - 26 - flick, b.x + 14, b.y + 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd94a';
    ctx.beginPath();
    ctx.moveTo(b.x - 7, b.y + 4);
    ctx.quadraticCurveTo(b.x - 5, b.y - 16 - flick, b.x, b.y - 22 - flick);
    ctx.quadraticCurveTo(b.x + 5, b.y - 16 - flick, b.x + 7, b.y + 4);
    ctx.closePath();
    ctx.fill();
  }
}

function drawShelter(ctx, b) {
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + 12, 52, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  // Rangka kayu berbentuk segitiga, ditutup daun palem.
  ctx.fillStyle = '#3f7a34';
  ctx.beginPath();
  ctx.moveTo(b.x - 48, b.y + 10);
  ctx.lineTo(b.x, b.y - 52);
  ctx.lineTo(b.x + 48, b.y + 10);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#2f5d28';
  ctx.lineWidth = 3;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(b.x + i * 18, b.y + 10);
    ctx.lineTo(b.x + i * 8, b.y - 40);
    ctx.stroke();
  }
  ctx.fillStyle = '#1d2b18';
  ctx.beginPath();
  ctx.moveTo(b.x - 16, b.y + 10);
  ctx.lineTo(b.x, b.y - 22);
  ctx.lineTo(b.x + 16, b.y + 10);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#8a6a42';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(b.x - 48, b.y + 10);
  ctx.lineTo(b.x, b.y - 52);
  ctx.lineTo(b.x + 48, b.y + 10);
  ctx.stroke();
}

function drawSignalPile(ctx, b, game) {
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + 16, 70, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  // Tumpukan kayu besar berbentuk piramida.
  ctx.strokeStyle = '#6b4a2a';
  ctx.lineWidth = 9;
  for (let i = 0; i < 5; i++) {
    const y = b.y + 8 - i * 12;
    ctx.beginPath();
    ctx.moveTo(b.x - 44 + i * 9, y);
    ctx.lineTo(b.x + 44 - i * 9, y);
    ctx.stroke();
  }
  if (b.lit) {
    const flick = Math.sin(game.animTime * 13) * 8;
    const glow = ctx.createRadialGradient(b.x, b.y - 30, 10, b.x, b.y - 30, 150);
    glow.addColorStop(0, 'rgba(255,170,60,0.6)');
    glow.addColorStop(1, 'rgba(255,170,60,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(b.x - 150, b.y - 180, 300, 300);
    ctx.fillStyle = '#ff6a1a';
    ctx.beginPath();
    ctx.moveTo(b.x - 34, b.y - 10);
    ctx.quadraticCurveTo(b.x - 28, b.y - 70 - flick, b.x, b.y - 92 - flick);
    ctx.quadraticCurveTo(b.x + 28, b.y - 70 - flick, b.x + 34, b.y - 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd94a';
    ctx.beginPath();
    ctx.moveTo(b.x - 16, b.y - 10);
    ctx.quadraticCurveTo(b.x - 12, b.y - 50 - flick, b.x, b.y - 66 - flick);
    ctx.quadraticCurveTo(b.x + 12, b.y - 50 - flick, b.x + 16, b.y - 10);
    ctx.closePath();
    ctx.fill();
  }
}

// --- Memancing ---

function drawFishing(ctx, game) {
  const f = game.fishing;
  if (!f) return;
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(game.player.x, game.player.y - 10);
  ctx.lineTo(f.x, f.y);
  ctx.stroke();
  const bob = Math.sin(game.animTime * 4) * 2;
  ctx.fillStyle = '#e84a3a';
  ctx.beginPath();
  ctx.arc(f.x, f.y + bob, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(f.x, f.y + bob, 6, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.ellipse(f.x, f.y + 4, 14 + Math.sin(game.animTime * 3) * 3, 5, 0, 0, Math.PI * 2);
  ctx.stroke();
  if (f.state === 'bite') {
    ctx.fillStyle = '#ffdf5a';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', f.x, f.y - 24);
  }
}

// --- Serigala ---

function drawWolves(ctx, game) {
  for (const w of game.wolves) {
    const dir = w.x < game.player.x ? 1 : -1;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(w.x, w.y + 10, 26, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1c1a26';
    // Tubuh dan ekor.
    ctx.beginPath();
    ctx.ellipse(w.x, w.y, 26, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(w.x - dir * 24, w.y - 2);
    ctx.quadraticCurveTo(w.x - dir * 42, w.y - 10, w.x - dir * 40, w.y + 4);
    ctx.quadraticCurveTo(w.x - dir * 30, w.y + 6, w.x - dir * 24, w.y + 4);
    ctx.fill();
    // Kepala dan telinga.
    ctx.beginPath();
    ctx.arc(w.x + dir * 24, w.y - 8, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(w.x + dir * 18, w.y - 16);
    ctx.lineTo(w.x + dir * 20, w.y - 26);
    ctx.lineTo(w.x + dir * 25, w.y - 16);
    ctx.closePath();
    ctx.fill();
    // Moncong.
    ctx.beginPath();
    ctx.moveTo(w.x + dir * 30, w.y - 10);
    ctx.lineTo(w.x + dir * 38, w.y - 6);
    ctx.lineTo(w.x + dir * 30, w.y - 2);
    ctx.closePath();
    ctx.fill();
    // Kaki.
    ctx.strokeStyle = '#1c1a26';
    ctx.lineWidth = 4;
    for (const ox of [-14, -4, 8, 16]) {
      ctx.beginPath();
      ctx.moveTo(w.x + ox, w.y + 6);
      ctx.lineTo(w.x + ox, w.y + 14);
      ctx.stroke();
    }
    // Mata menyala.
    ctx.fillStyle = '#ffd94a';
    ctx.beginPath();
    ctx.arc(w.x + dir * 28, w.y - 11, 2.5, 0, Math.PI * 2);
    ctx.arc(w.x + dir * 22, w.y - 11, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

// --- Penyintas ---

function drawPlayer(ctx, game) {
  const p = game.player;
  const step = p.moving ? Math.sin(p.bob) * 5 : 0;
  // Bayangan memanjang saat senja.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  if (isDusk(game.time)) ctx.ellipse(p.x - 16, p.y + 16, 34, 6, 0, 0, Math.PI * 2);
  else ctx.ellipse(p.x, p.y + 16, 18, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Kaki.
  ctx.strokeStyle = '#5a3a28';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(p.x - 4, p.y + 2);
  ctx.lineTo(p.x - 6 + step, p.y + 16);
  ctx.moveTo(p.x + 4, p.y + 2);
  ctx.lineTo(p.x + 6 - step, p.y + 16);
  ctx.stroke();
  // Badan: baju robek warna tanah.
  ctx.fillStyle = '#c98f4e';
  roundRect(ctx, p.x - 11, p.y - 16, 22, 20, 6);
  ctx.fill();
  ctx.fillStyle = '#a86a32';
  ctx.fillRect(p.x - 11, p.y - 6, 22, 3);
  // Ransel kecil di punggung.
  ctx.fillStyle = '#7a5c36';
  roundRect(ctx, p.x - p.facing * 11 - 7, p.y - 14, 12, 14, 4);
  ctx.fill();
  // Kepala dan rambut.
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 24, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a2a1a';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 27, 10, Math.PI, 0);
  ctx.fill();
  // Lengan; saat menebang, lengan mengayun dengan kapak.
  const swing = p.swing > 0 ? Math.sin(p.swing * Math.PI) : 0;
  const armAngle = -0.6 - swing * 1.6;
  const hx = p.x + p.facing * 12;
  const hy = p.y - 10;
  ctx.strokeStyle = '#e8b98a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(p.x + p.facing * 8, p.y - 12);
  ctx.lineTo(hx + Math.cos(armAngle) * 10 * p.facing, hy + Math.sin(armAngle) * 10);
  ctx.stroke();
  if (p.swingKind === 'chop' && p.swing > 0) {
    // Kapak kecil di tangan.
    const ax = hx + Math.cos(armAngle) * 14 * p.facing;
    const ay = hy + Math.sin(armAngle) * 14;
    ctx.strokeStyle = '#6b4a2a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(ax + 8 * p.facing, ay - 10);
    ctx.stroke();
    ctx.fillStyle = '#c8ccd4';
    ctx.beginPath();
    ctx.moveTo(ax + 8 * p.facing, ay - 10);
    ctx.lineTo(ax + 14 * p.facing, ay - 4);
    ctx.lineTo(ax + 8 * p.facing, ay - 2);
    ctx.closePath();
    ctx.fill();
  }
  if (p.torchLit) {
    // Obor menyala di tangan.
    const tx = p.x + p.facing * 16;
    const ty = p.y - 22;
    const flick = Math.sin(game.animTime * 12) * 2;
    ctx.strokeStyle = '#6b4a2a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(p.x + p.facing * 10, p.y - 8);
    ctx.lineTo(tx, ty + 6);
    ctx.stroke();
    ctx.fillStyle = '#ff9a2a';
    ctx.beginPath();
    ctx.moveTo(tx - 5, ty + 6);
    ctx.quadraticCurveTo(tx - 4, ty - 8 - flick, tx, ty - 12 - flick);
    ctx.quadraticCurveTo(tx + 4, ty - 8 - flick, tx + 5, ty + 6);
    ctx.closePath();
    ctx.fill();
  }
  // Nama kecil di atas kepala saat adegan diam.
  if (game.sceneMode) {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Penyintas', p.x, p.y - 44);
  }
}

// --- Partikel dan teks melayang ---

function drawParticles(ctx, game) {
  for (const pt of game.particles) {
    const a = Math.max(0, 1 - pt.t / pt.life);
    ctx.globalAlpha = a * (pt.alpha ?? 0.7);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size * (1 + pt.t * 0.6), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx, game) {
  ctx.textAlign = 'center';
  ctx.font = 'bold 16px sans-serif';
  for (const f of game.floaters) {
    const a = Math.max(0, 1 - f.t / f.life);
    ctx.globalAlpha = a;
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y - f.t * 30);
  }
  ctx.globalAlpha = 1;
}

// --- Gelap malam dan hujan ---

function drawNightDarkness(ctx, game) {
  if (!isNight(game.time) && !game.sceneNight) return;
  const dctx = darkLayer.getContext('2d');
  dctx.clearRect(0, 0, VIEW_W, VIEW_H);
  dctx.globalCompositeOperation = 'source-over';
  dctx.fillStyle = 'rgba(8,12,40,0.62)';
  dctx.fillRect(0, 0, VIEW_W, VIEW_H);
  dctx.globalCompositeOperation = 'destination-out';
  const cam = game.camera;
  const toScreen = (x, y) => [x - cam.x + VIEW_W / 2, y - cam.y + VIEW_H / 2];
  const hole = (x, y, r) => {
    const [sx, sy] = toScreen(x, y);
    const g = dctx.createRadialGradient(sx, sy, 10, sx, sy, r);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    dctx.fillStyle = g;
    dctx.beginPath();
    dctx.arc(sx, sy, r, 0, Math.PI * 2);
    dctx.fill();
  };
  for (const b of game.buildings) {
    if (b.type === 'campfire' && b.lit) hole(b.x, b.y, 240);
    if (b.type === 'signal' && b.lit) hole(b.x, b.y, 320);
  }
  hole(game.player.x, game.player.y, game.player.torchLit ? 170 : 90);
  ctx.drawImage(darkLayer, 0, 0);
}

// Gradasi hangat senja/fajar dan silau matahari rendah di atas laut.
function drawLowSunGrade(ctx, game) {
  if (isDusk(game.time)) {
    ctx.fillStyle = 'rgba(255,110,30,0.17)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const sun = sunPosition(game.time);
    const sx = sun.x * VIEW_W;
    const sy = sun.y * VIEW_H;
    const glow = ctx.createRadialGradient(sx, sy, 10, sx, sy, 300);
    glow.addColorStop(0, 'rgba(255,170,60,0.5)');
    glow.addColorStop(1, 'rgba(255,170,60,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - 300, sy - 300, 600, 600);
  } else if (isDawn(game.time)) {
    ctx.fillStyle = 'rgba(255,140,70,0.10)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const sun = sunPosition(game.time);
    const sx = sun.x * VIEW_W;
    const sy = sun.y * VIEW_H;
    const glow = ctx.createRadialGradient(sx, sy, 10, sx, sy, 220);
    glow.addColorStop(0, 'rgba(255,190,110,0.30)');
    glow.addColorStop(1, 'rgba(255,190,110,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - 220, sy - 220, 440, 440);
  }
}

function drawRain(ctx, game) {
  if (!game.storm) return;
  ctx.strokeStyle = 'rgba(180,210,255,0.5)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 90; i++) {
    const x = (i * 97 + game.animTime * 300) % (VIEW_W + 40) - 20;
    const y = (i * 61 + game.animTime * 700) % (VIEW_H + 40) - 20;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 6, y + 16);
    ctx.stroke();
  }
}

// --- HUD ---

function bar(ctx, x, y, w, h, frac, color, label, value) {
  ctx.fillStyle = 'rgba(20,24,32,0.72)';
  roundRect(ctx, x - 6, y - 6, w + 12, h + 22, 8);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y + 12);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  roundRect(ctx, x + 76, y, w - 76, h, 5);
  ctx.fill();
  ctx.fillStyle = color;
  roundRect(ctx, x + 76, y, Math.max(0, (w - 76) * frac), h, 5);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(value)}`, x + w, y + 12);
}

function drawHUD(ctx, game) {
  const p = game.player;
  bar(ctx, 18, 18, 240, 14, p.health / 100, '#e84a3a', 'KESEHATAN', p.health);
  bar(ctx, 18, 52, 240, 14, p.hunger / 100, '#f2c230', 'LAPAR', p.hunger);
  // Hari, jam, dan suhu di tengah atas.
  ctx.fillStyle = 'rgba(20,24,32,0.72)';
  roundRect(ctx, VIEW_W / 2 - 130, 12, 260, 34, 10);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center';
  const temp = temperatureAt(game.time, game.storm);
  ctx.fillText(`Hari ${game.day}  •  ${clockText(game.time)}  •  ${temp}°C`, VIEW_W / 2, 35);
  // Tujuan berikutnya di kanan atas.
  ctx.fillStyle = 'rgba(20,24,32,0.72)';
  const obj = objectiveText(game);
  ctx.font = 'bold 14px sans-serif';
  const ow = ctx.measureText(obj).width + 28;
  roundRect(ctx, VIEW_W - ow - 18, 12, ow, 32, 10);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.textAlign = 'right';
  ctx.fillText(obj, VIEW_W - 32, 33);
  // Inventory delapan slot di bawah.
  drawInventory(ctx, game);
}

export function objectiveText(game) {
  switch (game.objective) {
    case 'wood':
      return `Kumpulkan kayu (${countOf(game, 'wood')}/5)`;
    case 'fire':
      return 'Bangun Api Unggun (tekan C)';
    case 'shelter':
      return 'Bangun Tempat Berlindung (tekan C)';
    case 'signal':
      return 'Bangun Tumpukan Sinyal (tekan C)';
    case 'light':
      return game.day >= 5 ? 'Nyalakan Api Sinyal!' : `Bertahan sampai hari 5 (hari ${game.day})`;
    default:
      return 'Bertahan hidup di Pulau Bara';
  }
}

function countOf(game, item) {
  let n = 0;
  for (const s of game.inventory) if (s && s.item === item) n += s.count;
  return n;
}

function drawInventory(ctx, game) {
  const slot = 56;
  const gap = 6;
  const total = 8 * slot + 7 * gap;
  const x0 = (VIEW_W - total) / 2;
  const y0 = VIEW_H - 78;
  for (let i = 0; i < 8; i++) {
    const x = x0 + i * (slot + gap);
    ctx.fillStyle = i === game.selectedSlot ? 'rgba(255,233,168,0.9)' : 'rgba(20,24,32,0.72)';
    roundRect(ctx, x, y0, slot, slot, 8);
    ctx.fill();
    ctx.strokeStyle = i === game.selectedSlot ? '#ffe9a8' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2;
    roundRect(ctx, x, y0, slot, slot, 8);
    ctx.stroke();
    const item = game.inventory[i];
    if (item) {
      drawItemIcon(ctx, item.item, x + slot / 2, y0 + slot / 2 - 2, 15);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`×${item.count}`, x + slot - 5, y0 + slot - 6);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(String(i + 1), x + 5, y0 + 13);
  }
  const sel = game.inventory[game.selectedSlot];
  if (sel) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(itemName(sel.item), VIEW_W / 2, y0 - 8);
  }
}

// Ikon barang digambar dengan bentuk, bukan gambar luar.
export function drawItemIcon(ctx, item, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  if (item === 'wood') {
    ctx.fillStyle = '#9a7a4e';
    roundRect(ctx, -s, -s * 0.35, s * 2, s * 0.7, s * 0.3);
    ctx.fill();
    ctx.fillStyle = '#c9a06a';
    ctx.beginPath();
    ctx.arc(s, 0, s * 0.35, 0, Math.PI * 2);
    ctx.fill();
  } else if (item === 'stone') {
    ctx.fillStyle = '#9a938a';
    ctx.beginPath();
    ctx.moveTo(-s, s * 0.5);
    ctx.lineTo(-s * 0.4, -s);
    ctx.lineTo(s * 0.7, -s * 0.6);
    ctx.lineTo(s, s * 0.5);
    ctx.closePath();
    ctx.fill();
  } else if (item === 'fiber') {
    ctx.strokeStyle = '#7fae4e';
    ctx.lineWidth = 3;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * s * 0.5, s);
      ctx.quadraticCurveTo(i * s * 0.6, 0, i * s * 0.4, -s);
      ctx.stroke();
    }
  } else if (item === 'berries') {
    ctx.fillStyle = '#d94f5c';
    for (const [ox, oy] of [[-0.4, 0.2], [0.4, 0.2], [0, -0.4]]) {
      ctx.beginPath();
      ctx.arc(ox * s, oy * s, s * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (item === 'fish' || item === 'cooked') {
    ctx.fillStyle = item === 'cooked' ? '#c98f4e' : '#7fb8d4';
    ctx.beginPath();
    ctx.ellipse(0, 0, s, s * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(s * 0.8, 0);
    ctx.lineTo(s * 1.4, -s * 0.5);
    ctx.lineTo(s * 1.4, s * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.arc(-s * 0.5, -s * 0.1, 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (item === 'torch') {
    ctx.strokeStyle = '#6b4a2a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-s * 0.4, s);
    ctx.lineTo(s * 0.2, -s * 0.2);
    ctx.stroke();
    ctx.fillStyle = '#ff9a2a';
    ctx.beginPath();
    ctx.moveTo(s * 0.2, -s * 0.2);
    ctx.quadraticCurveTo(s * 0.7, -s * 0.7, s * 0.2, -s * 1.1);
    ctx.quadraticCurveTo(-s * 0.3, -s * 0.7, s * 0.2, -s * 0.2);
    ctx.fill();
  } else if (item === 'spear') {
    ctx.strokeStyle = '#8a6a42';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-s, s);
    ctx.lineTo(s * 0.6, -s * 0.6);
    ctx.stroke();
    ctx.fillStyle = '#c8ccd4';
    ctx.beginPath();
    ctx.moveTo(s * 0.6, -s * 0.6);
    ctx.lineTo(s * 1.2, -s * 0.9);
    ctx.lineTo(s * 0.9, -s * 0.3);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

// --- Panel kerajinan ---

function drawCraftingPanel(ctx, game) {
  const x = VIEW_W - 330;
  const y = 60;
  const w = 312;
  const h = 64 + RECIPES.length * 62 + 52;
  ctx.fillStyle = 'rgba(24,28,38,0.92)';
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = '#ffe9a8';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 12);
  ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 17px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('KERAJINAN  (C untuk tutup)', x + 16, y + 28);
  game.panelRects = [];
  RECIPES.forEach((r, i) => {
    const ry = y + 44 + i * 62;
    const ok = canCraft(game, r);
    ctx.fillStyle = ok ? 'rgba(120,180,90,0.25)' : 'rgba(255,255,255,0.06)';
    roundRect(ctx, x + 10, ry, w - 20, 54, 8);
    ctx.fill();
    ctx.fillStyle = ok ? '#d8f2b0' : '#bbb';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(`${r.icon} ${r.name}`, x + 20, ry + 20);
    ctx.fillStyle = '#ddd';
    ctx.font = '12px sans-serif';
    const cost = Object.entries(r.cost).map(([k, n]) => `${n} ${itemName(k)}`).join(' + ');
    ctx.fillText(ok ? `Bahan: ${cost} — klik untuk buat` : `Butuh: ${missingFor(game, r).join(', ')}`, x + 20, ry + 40);
    game.panelRects.push({ x: x + 10, y: ry, w: w - 20, h: 54, recipe: r.id });
  });
  // Memasak ikan di api unggun.
  const cy = y + 44 + RECIPES.length * 62;
  const fire = nearCampfire(game, 140);
  const hasFish = countOf(game, 'fish') > 0;
  ctx.fillStyle = fire && hasFish ? 'rgba(255,170,60,0.3)' : 'rgba(255,255,255,0.06)';
  roundRect(ctx, x + 10, cy, w - 20, 40, 8);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText(fire && hasFish ? '🍳 Masak Ikan — klik untuk masak' : '🍳 Masak Ikan (butuh api + ikan mentah)', x + 20, cy + 25);
  game.panelRects.push({ x: x + 10, y: cy, w: w - 20, h: 40, recipe: '__cook' });
}

// --- Spanduk, pesan, layar akhir ---

function drawBanner(ctx, game) {
  if (!game.banner) return;
  const a = Math.max(0, 1 - game.banner.t / game.banner.life);
  ctx.globalAlpha = Math.min(1, a * 2);
  ctx.fillStyle = 'rgba(20,24,32,0.7)';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  const w = ctx.measureText(game.banner.text).width + 60;
  roundRect(ctx, VIEW_W / 2 - w / 2, 90, w, 58, 12);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(game.banner.text, VIEW_W / 2, 130);
  ctx.globalAlpha = 1;
}

function drawMessage(ctx, game) {
  if (!game.message || game.message.t > game.message.life) return;
  ctx.globalAlpha = Math.max(0, 1 - game.message.t / game.message.life);
  ctx.fillStyle = 'rgba(20,24,32,0.8)';
  ctx.font = '15px sans-serif';
  ctx.textAlign = 'center';
  const w = ctx.measureText(game.message.text).width + 30;
  roundRect(ctx, VIEW_W / 2 - w / 2, VIEW_H - 120, w, 30, 8);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillText(game.message.text, VIEW_W / 2, VIEW_H - 100);
  ctx.globalAlpha = 1;
}

function drawEndScreen(ctx, game, won) {
  ctx.fillStyle = 'rgba(10,14,28,0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#ffe9a8' : '#ff9a9a';
  ctx.font = 'bold 52px sans-serif';
  ctx.fillText(won ? 'KAPAL PENYELAMAT DATANG!' : 'PENYINTAS TUMBANG', VIEW_W / 2, 260);
  ctx.fillStyle = '#fff';
  ctx.font = '22px sans-serif';
  const lines = won
    ? [
        `Kamu bertahan ${game.day} hari di Pulau Bara.`,
        `Mengumpulkan ${game.stats.gathered} bahan, meramu ${game.stats.crafted} kali.`,
        'Api sinyalmu terlihat dari laut — kamu pulang!',
      ]
    : [
        `Kamu bertahan sampai hari ${game.day}.`,
        game.player.hunger <= 0 ? 'Lapar mengalahkanmu — makanlah lebih sering.' : 'Kesehatanmu habis — jaga api dan makan teratur.',
        'Coba lagi: kumpulkan, bangun api, lalu sinyal.',
      ];
  lines.forEach((l, i) => ctx.fillText(l, VIEW_W / 2, 320 + i * 34));
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('Tekan R untuk bermain lagi', VIEW_W / 2, 460);
}
