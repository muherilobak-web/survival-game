// daynight.js — Siklus siang dan malam Pulau Bara: langit, matahari, dan suhu.
// Satu hari berlangsung 180 detik. Siang untuk mengumpulkan, malam untuk bertahan di dekat api.

export const DAY_LENGTH = 180; // detik per hari di dalam game
export const START_TIME = 0.16; // pagi hari pertama (t ~ 0.16 = sekitar jam 08.00)

// Warna langit pada titik-titik kunci waktu (t 0..1): fajar, siang, senja, malam, fajar lagi.
const SKY_KEYS = [
  { t: 0.0, top: '#2c3a6e', mid: '#e8915a', low: '#f7c873' },
  { t: 0.08, top: '#7ec8e8', mid: '#a8dcf0', low: '#ffe9a8' },
  { t: 0.3, top: '#3fa7e0', mid: '#8fd4f2', low: '#d8f2ff' },
  { t: 0.48, top: '#5a6fb0', mid: '#e8915a', low: '#ffb347' },
  { t: 0.56, top: '#1d2450', mid: '#4a3a72', low: '#8a5578' },
  { t: 0.75, top: '#0a1030', mid: '#141c44', low: '#232c5e' },
  { t: 0.95, top: '#2c3a6e', mid: '#e8915a', low: '#f7c873' },
  { t: 1.0, top: '#2c3a6e', mid: '#e8915a', low: '#f7c873' },
];

function hexRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}

function mixHex(a, b, f) {
  const ca = hexRgb(a);
  const cb = hexRgb(b);
  const c = ca.map((v, i) => Math.round(v + (cb[i] - v) * f));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

function keyAt(t, part) {
  let prev = SKY_KEYS[0];
  let next = SKY_KEYS[SKY_KEYS.length - 1];
  for (let i = 0; i < SKY_KEYS.length; i++) {
    if (SKY_KEYS[i].t <= t) prev = SKY_KEYS[i];
    if (SKY_KEYS[i].t >= t) {
      next = SKY_KEYS[i];
      break;
    }
  }
  if (next.t === prev.t) return prev[part];
  const f = (t - prev.t) / (next.t - prev.t);
  return mixHex(prev[part], next[part], f);
}

// Tiga lapis warna langit pada waktu t.
export function skyColorsAt(t) {
  return { top: keyAt(t, 'top'), mid: keyAt(t, 'mid'), low: keyAt(t, 'low') };
}

// Apakah sekarang malam (gelap, dingin, serigala keluar). Fajar (t < 0.08 atau t >= 0.95) bukan malam.
export function isNight(t) {
  return t >= 0.56 && t < 0.95;
}

// Apakah sekarang senja (matahari rendah berwarna jingga).
export function isDusk(t) {
  return t >= 0.45 && t < 0.56;
}

// Apakah sekarang fajar (matahari terbit).
export function isDawn(t) {
  return t >= 0.95 || t < 0.08;
}

// Posisi matahari/bulan di langit, 0..1 melintasi layar.
// Matahari terbit di timur (kanan layar) dan terbenam di barat (kiri layar).
export function sunPosition(t) {
  const dayF = t / 0.56; // 0 pagi -> 1 senja
  return {
    x: 0.08 + (1 - Math.min(dayF, 1)) * 0.84,
    y: 0.62 - Math.sin(Math.min(dayF, 1) * Math.PI) * 0.5,
    up: t < 0.56,
  };
}

// Suhu udara: hangat di siang, dingin di malam, lebih dingin saat badai.
export function temperatureAt(t, storm) {
  let temp = 26;
  if (isNight(t)) temp = 9;
  else if (isDusk(t)) temp = 17;
  else if (isDawn(t)) temp = 16;
  else temp = 27;
  if (storm) temp -= 8;
  return temp;
}

// Maju waktu; saat hari berganti, bunyikan lonceng, tampilkan spanduk, dan tumbuhkan kembali semak.
export function updateDayNight(game, dt, onNewDay) {
  game.time += dt / DAY_LENGTH;
  if (game.time >= 1) {
    game.time -= 1;
    game.day += 1;
    game.stats.daysSurvived = Math.max(game.stats.daysSurvived, game.day);
    onNewDay(game.day);
  }
}

// Jam dalam format 24 jam untuk tampilan (hari dimulai pukul 06.00).
export function clockText(t) {
  const hours = 6 + t * 24;
  const h = Math.floor(hours) % 24;
  const m = Math.floor((hours - Math.floor(hours)) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
