// Tiny synthesized SFX (own AudioContext, created on first user gesture).
// Cues are parameterized recipes so new games reuse the same palette.
export class Sfx {
  constructor(){ this.ctx = null; this.master = 0.5; }
  unlock(){
    if (this.ctx){ if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {}); return; }
    try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e){ this.ctx = null; }
  }
  tone(f0, f1, dur, type, vol){
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t0);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    g.gain.setValueAtTime(vol * this.master, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g).connect(this.ctx.destination);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }
  noise(dur, vol, fc){
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime;
    const len = Math.max(1, (dur * this.ctx.sampleRate) | 0);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = fc; f.Q.value = 0.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol * this.master, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(f).connect(g).connect(this.ctx.destination);
    src.start(t0);
  }
  play(name){
    if (!this.ctx) return;
    switch (name){
      case "swing": this.noise(0.12, 0.16, 1600); break;
      case "shot": this.noise(0.09, 0.22, 1100); this.tone(420, 90, 0.07, "square", 0.10); break;
      case "hit": this.noise(0.08, 0.24, 700); this.tone(160, 70, 0.09, "triangle", 0.18); break;
      case "clang": this.tone(2100, 1700, 0.15, "square", 0.07); this.noise(0.07, 0.16, 3200); break;
      case "parry": this.tone(2600, 2200, 0.22, "square", 0.08); this.tone(3900, 3400, 0.16, "square", 0.06); this.noise(0.07, 0.18, 3600); break;
      case "hurt": this.tone(220, 80, 0.18, "sawtooth", 0.16); break;
      case "die": this.tone(180, 40, 0.4, "sawtooth", 0.18); this.noise(0.25, 0.2, 300); break;
      case "exec": this.noise(0.2, 0.28, 900); this.tone(120, 35, 0.35, "triangle", 0.22); break;
      case "roll": this.noise(0.15, 0.12, 900); break;
      case "guard": this.tone(700, 500, 0.05, "square", 0.05); break;
      case "talk": this.tone(520 + Math.random() * 260, 380, 0.05, "square", 0.05); break;
      case "blip": this.tone(880, 880, 0.06, "square", 0.06); break;
      case "pickup": this.tone(660, 990, 0.14, "triangle", 0.14); break;
      case "reload": this.noise(0.1, 0.14, 2000); this.tone(300, 220, 0.08, "square", 0.06); break;
      case "quest": this.tone(523, 523, 0.12, "triangle", 0.14); this.tone(784, 784, 0.2, "triangle", 0.14); break;
      default: break;
    }
  }
}
