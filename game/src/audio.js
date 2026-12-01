// audio.js — Semua bunyi dibuat dengan WebAudio di dalam kode: tanpa file luar.
// Petik, tebang, derak api, geraman, lonceng pergantian hari, percik air, guntur.

export function createAudio() {
  const audio = {
    ctx: null,
    muted: false,
    // AudioContext hanya dibuat setelah gestur pengguna pertama (aturan browser).
    ensure() {
      if (!this.ctx) {
        try {
          const AC = window.AudioContext || window.webkitAudioContext;
          this.ctx = new AC();
        } catch (e) {
          this.ctx = null;
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    },
    tone(freq, dur, type, vol, slideTo) {
      const ctx = this.ensure();
      if (!ctx || this.muted) return;
      const t0 = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      gain.gain.setValueAtTime(vol || 0.15, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    },
    noise(dur, vol, lowpass) {
      const ctx = this.ensure();
      if (!ctx || this.muted) return;
      const t0 = ctx.currentTime;
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol || 0.2, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      let node = src;
      if (lowpass) {
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = lowpass;
        src.connect(f);
        node = f;
      }
      node.connect(gain).connect(ctx.destination);
      src.start(t0);
    },
    play(name) {
      if (this.muted) return;
      switch (name) {
        case 'chop': // kapak menebang: ketukan kayu rendah
          this.noise(0.09, 0.35, 900);
          this.tone(140, 0.1, 'triangle', 0.2, 70);
          break;
        case 'pick': // memungut: petik pendek
          this.tone(520, 0.12, 'triangle', 0.18, 760);
          break;
        case 'splash': // kail masuk air
          this.noise(0.3, 0.25, 1200);
          this.tone(300, 0.2, 'sine', 0.1, 120);
          break;
        case 'bite': // ikan menggigit: bunyi tinggi dua kali
          this.tone(880, 0.08, 'square', 0.12);
          setTimeout(() => this.tone(880, 0.08, 'square', 0.12), 110);
          break;
        case 'catch': // ikan tertangkap: nada naik
          this.tone(440, 0.18, 'triangle', 0.2, 880);
          break;
        case 'craft': // membangun: ketukan kayu berurutan
          this.noise(0.08, 0.3, 800);
          setTimeout(() => this.noise(0.08, 0.3, 800), 120);
          setTimeout(() => this.noise(0.12, 0.35, 700), 240);
          break;
        case 'cook': // desis masakan
          this.noise(0.4, 0.18, 2500);
          break;
        case 'growl': // geraman serigala: gerigi rendah
          this.tone(70, 0.7, 'sawtooth', 0.16, 55);
          this.noise(0.6, 0.1, 300);
          break;
        case 'thunder': // guntur jauh
          this.noise(1.2, 0.3, 220);
          break;
        case 'thud': // tombak menghantam
          this.noise(0.12, 0.4, 500);
          break;
        case 'bell': // lonceng pergantian hari: dua nada pelan
          this.tone(660, 0.9, 'sine', 0.14);
          setTimeout(() => this.tone(495, 1.1, 'sine', 0.12), 350);
          break;
        case 'win': // kemenangan: tangga nada naik
          [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.tone(f, 0.5, 'triangle', 0.16), i * 160));
          break;
        case 'fire': // derak api: percik kecil acak
          this.noise(0.05, 0.12, 1800);
          break;
        default:
          break;
      }
    },
  };
  return audio;
}
