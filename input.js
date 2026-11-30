// input.js — Masukan keyboard dan mouse: WASD/panah, Shift lari, E/Spasi interaksi, C panel kerajinan,
// angka 1–8 memilih slot, Q makan, klik mouse untuk memungut, memancing, dan memilih.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    pressed: new Set(), // tombol yang baru ditekan sejak frame terakhir
    mouse: { x: 0, y: 0, clicked: false, worldX: 0, worldY: 0 },
    isDown(code) {
      return this.keys.has(code);
    },
    wasPressed(code) {
      return this.pressed.has(code);
    },
    endFrame() {
      this.pressed.clear();
      this.mouse.clicked = false;
    },
  };
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) input.pressed.add(e.code);
    input.keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.code);
  });
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
    input.mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
  });
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
    input.mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
    input.mouse.clicked = true;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  return input;
}

// Query adegan dari URL, misal ?scene=cover&seed=11 — dipakai screenshot yang bisa diulang.
export function sceneQuery() {
  const q = new URLSearchParams(window.location.search);
  return { scene: q.get('scene') || null, seed: parseInt(q.get('seed') || '7', 10) || 7 };
}
