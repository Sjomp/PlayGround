/* Tiny procedural WebAudio soundtrack & effects for WEGWIJS. No samples needed. */

const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24]; // major pentatonic-ish over C
const CHORDS = [
  [48, 52, 55, 59], // Cmaj7
  [53, 57, 60, 64], // Fmaj7
  [55, 59, 62, 66], // G6
  [57, 60, 64, 67], // Am7
  [50, 53, 57, 60], // Dm7-ish
  [48, 52, 55, 59]
];
const MELODY = [
  [4, 0], [6, 0.5], [7, 1], [9, 1.5], [7, 2], [6, 2.5], [4, 3],
  [2, 4], [4, 4.5], [6, 5], [7, 5.5], [6, 6], [4, 6.5], [2, 7],
  [1, 8], [2, 8.5], [4, 9], [6, 9.5], [7, 10], [9, 10.5], [7, 11],
  [6, 12], [4, 12.5], [2, 13], [1, 13.5], [0, 14], [0, 15]
];

function midiToHz(m) { return 440 * Math.pow(2, (m - 69) / 12); }

export class GameAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.muted = false;
    this.musicTimer = null;
    this.step = 0;
    this.nextNoteTime = 0;
    this.started = false;
    this.engineOsc = null;
    this.engineOsc2 = null;
    this.engineGain = null;
    this.engineGain2 = null;
    this.engineFilter = null;
    this.engineSubGain = null;
    this.turboOsc = null;
    this.turboGain = null;
    this.engineTarget = 0;
    this.profile = null;
  }

  init() {
    if (this.ctx) { this.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(ctx.destination);
    this.musicGain = ctx.createGain();
    this.musicGain.gain.value = 0.22;
    this.musicGain.connect(this.master);
    this.sfxGain = ctx.createGain();
    this.sfxGain.gain.value = 0.5;
    this.sfxGain.connect(this.master);

    // Engine hum chain
    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 55;
    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 180;
    this.engineFilter.Q.value = 1.5;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.engineOsc.start();

    // Tweede stem voor cilinder/boxer/twin-karakter en een aparte turbostem.
    this.engineOsc2 = ctx.createOscillator();
    this.engineOsc2.type = 'triangle';
    this.engineOsc2.frequency.value = 82;
    this.engineGain2 = ctx.createGain();
    this.engineGain2.gain.value = 0;
    this.engineOsc2.connect(this.engineGain2);
    this.engineGain2.connect(this.master);
    this.engineOsc2.start();

    this.turboOsc = ctx.createOscillator();
    this.turboOsc.type = 'sine';
    this.turboOsc.frequency.value = 900;
    this.turboGain = ctx.createGain();
    this.turboGain.gain.value = 0;
    this.turboOsc.connect(this.turboGain);
    this.turboGain.connect(this.master);
    this.turboOsc.start();
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  startMusic() {
    if (!this.ctx || this.started) return;
    this.started = true;
    this.step = 0;
    this.nextNoteTime = this.ctx.currentTime + 0.15;
    this.musicTimer = setInterval(() => this.schedule(), 140);
    this.schedule();
  }

  schedule() {
    if (!this.ctx || this.muted) { if (this.ctx) this.nextNoteTime = this.ctx.currentTime + 0.1; return; }
    const stepDur = 0.3; // 100 BPM eighth notes
    while (this.nextNoteTime < this.ctx.currentTime + 0.7) {
      this.playStep(this.step, this.nextNoteTime, stepDur);
      this.step = (this.step + 1) % 64;
      this.nextNoteTime += stepDur;
    }
  }

  playStep(step, time, dur) {
    const bar = Math.floor(step / 8) % CHORDS.length;
    const chord = CHORDS[bar];
    // Soft pad chord at start of each bar
    if (step % 8 === 0) {
      for (let i = 0; i < chord.length; i++) {
        const o = this.ctx.createOscillator();
        const gn = this.ctx.createGain();
        o.type = i === 0 ? 'triangle' : 'sine';
        o.frequency.value = midiToHz(chord[i] - 12);
        gn.gain.setValueAtTime(0.0001, time);
        gn.gain.linearRampToValueAtTime(i === 0 ? 0.15 : 0.085, time + 0.35);
        gn.gain.exponentialRampToValueAtTime(0.0001, time + dur * 8.4);
        o.connect(gn); gn.connect(this.musicGain);
        o.start(time); o.stop(time + dur * 8.6);
      }
    }
    // Bass pluck on beats 0 and 4
    if (step % 8 === 0 || step % 8 === 4) {
      const o = this.ctx.createOscillator();
      const gn = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.value = midiToHz(chord[0] - 24 + (step % 8 === 4 ? 7 : 0));
      gn.gain.setValueAtTime(0.0001, time);
      gn.gain.linearRampToValueAtTime(0.32, time + 0.03);
      gn.gain.exponentialRampToValueAtTime(0.0001, time + dur * 1.8);
      o.connect(gn); gn.connect(this.musicGain);
      o.start(time); o.stop(time + dur * 2);
    }
    // Gentle arpeggio/melody in a bright plucked tone
    const mel = MELODY.find((m) => m[1] === (step % 16) * 0.5 || m[1] === Math.floor(step / 2) * 0.5 + 0);
    const inBar = step % 16;
    for (const [deg, beat] of MELODY) {
      if (Math.abs(beat - inBar * 0.5) < 0.01 && (Math.floor(step / 16) % 2 === 0 || deg % 2 === 0)) {
        const note = 72 + SCALE[deg % SCALE.length] + (chord[0] - 48) * 0 - 12;
        const o = this.ctx.createOscillator();
        const gn = this.ctx.createGain();
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass'; lp.frequency.value = 1800;
        o.type = 'triangle';
        o.frequency.value = midiToHz(note);
        gn.gain.setValueAtTime(0.0001, time);
        gn.gain.linearRampToValueAtTime(0.16, time + 0.02);
        gn.gain.exponentialRampToValueAtTime(0.0001, time + dur * 1.5);
        o.connect(lp); lp.connect(gn); gn.connect(this.musicGain);
        o.start(time); o.stop(time + dur * 1.6);
      }
    }
    // Light shaker on offbeats
    if (step % 2 === 1) {
      this.noise(time, 0.045, 0.04, 5500, 9000);
    }
  }

  noise(time, dur, vol, f0 = 800, f1 = 2000) {
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'bandpass'; flt.frequency.value = (f0 + f1) / 2; flt.Q.value = 0.8;
    const gn = this.ctx.createGain();
    gn.gain.value = vol;
    src.connect(flt); flt.connect(gn); gn.connect(this.sfxGain);
    src.start(time);
  }

  tone(freq, time, dur, vol = 0.2, type = 'sine', endFreq = null) {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator();
    const gn = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, time);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, time + dur);
    gn.gain.setValueAtTime(0.0001, time);
    gn.gain.linearRampToValueAtTime(vol, time + 0.015);
    gn.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    o.connect(gn); gn.connect(this.sfxGain);
    o.start(time); o.stop(time + dur + 0.02);
  }

  sfx(name) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    if (name === 'horn') {
      this.tone(392, t, 0.34, 0.22, 'sawtooth');
      this.tone(494, t, 0.34, 0.18, 'sawtooth');
      this.tone(392, t + 0.02, 0.34, 0.1, 'square');
    } else if (name === 'hornShort') {
      this.tone(440, t, 0.12, 0.14, 'square');
    } else if (name === 'pickup') {
      this.tone(784, t, 0.12, 0.18, 'triangle');
      this.tone(988, t + 0.08, 0.14, 0.18, 'triangle');
      this.tone(1319, t + 0.17, 0.24, 0.18, 'triangle');
    } else if (name === 'complete') {
      const notes = [523, 659, 784, 1047, 1319];
      notes.forEach((n, i) => this.tone(n, t + i * 0.11, 0.34, 0.2, 'triangle'));
      this.tone(392, t, 0.8, 0.12, 'sine');
    } else if (name === 'talk') {
      this.tone(520, t, 0.07, 0.12, 'sine', 680);
    } else if (name === 'click') {
      this.tone(660, t, 0.06, 0.1, 'triangle');
    } else if (name === 'enter') {
      this.tone(300, t, 0.1, 0.16, 'triangle', 520);
      this.noise(t, 0.08, 0.08, 400, 900);
    } else if (name === 'thud') {
      this.tone(95, t, 0.22, 0.34, 'sine', 48);
      this.noise(t, 0.12, 0.14, 150, 400);
    } else if (name === 'deny') {
      this.tone(220, t, 0.12, 0.15, 'square');
      this.tone(180, t + 0.1, 0.16, 0.15, 'square');
    } else if (name === 'start') {
      [392, 523, 659, 784].forEach((n, i) => this.tone(n, t + i * 0.12, 0.42, 0.2, 'triangle'));
    } else if (name === 'shift') {
      this.noise(t, 0.045, 0.05, 900, 2400);
      this.tone(150, t, 0.06, 0.06, 'square', 105);
    } else if (name === 'backfire') {
      this.noise(t, 0.11, 0.15, 180, 700);
      this.tone(86, t, 0.13, 0.15, 'sawtooth', 48);
    } else if (name === 'buy') {
      this.tone(659, t, 0.12, 0.16, 'triangle');
      this.tone(880, t + 0.09, 0.18, 0.16, 'triangle');
      this.tone(1175, t + 0.18, 0.26, 0.14, 'triangle');
    } else if (name === 'sell') {
      this.tone(784, t, 0.12, 0.14, 'triangle');
      this.tone(587, t + 0.1, 0.18, 0.14, 'triangle');
    } else if (name === 'hitch') {
      this.tone(190, t, 0.12, 0.2, 'square', 120);
      this.noise(t, 0.08, 0.1, 300, 900);
    }
  }

  setVehicleProfile(profile) {
    this.profile = profile || null;
  }

  setEngine(ratio, active) {
    this.setEngineState(ratio, 0.35, active);
  }

  setEngineState(ratio, load = 0.4, active = true) {
    if (!this.ctx) return;
    const p = this.profile;
    const r = Math.max(0, Math.min(1, ratio || 0));
    const t = this.ctx.currentTime;
    if (!p || !p.cylinders) {
      // Elektrisch/trailer/onbekend: zachte basis brom.
      const target = active ? 0.025 + 0.06 * r : 0;
      this.engineGain.gain.setTargetAtTime(target, t, 0.12);
      this.engineOsc.frequency.setTargetAtTime(48 + 90 * r, t, 0.15);
      this.engineFilter.frequency.setTargetAtTime(160 + 420 * r, t, 0.2);
      this.engineGain2.gain.setTargetAtTime(0, t, 0.1);
      this.turboGain.gain.setTargetAtTime(0, t, 0.1);
      return;
    }
    const idle = p.idleRpm || 900;
    const red = Math.max(idle + 400, p.redlineRpm || 6000);
    const rpm = idle + (red - idle) * r;
    const cyl = Math.max(1, p.cylinders);
    // Basisfrequentie: motor-toeren omgerekend naar een hoorbare brom.
    const base = Math.max(24, (rpm / 60) * (cyl / 2) * (p.twoStroke ? 1.25 : 1) * (p.note || 1));
    const wave = ['sine', 'square', 'sawtooth', 'triangle'].includes(p.wave) ? p.wave : 'sawtooth';
    if (this.engineOsc.type !== wave) this.engineOsc.type = wave;
    const vol = (p.volume || 1);
    const target = active ? (0.022 + 0.062 * r + 0.02 * load) * vol : 0;
    this.engineGain.gain.setTargetAtTime(target, t, 0.08);
    this.engineOsc.frequency.setTargetAtTime(base, t, 0.06);
    const cutoff = Math.max(120, Math.min(5200, (p.filter || 1) * (260 + rpm * 0.32)));
    this.engineFilter.frequency.setTargetAtTime(cutoff, t, 0.09);
    // Tweede stem: hogere harmonische / boxer-onregelmaat / V-twin roffel.
    const h2 = p.boxer ? 1.5 : (p.engineType === 'twin' ? 0.5 : (p.diesel ? 0.5 : 2));
    this.engineOsc2.frequency.setTargetAtTime(base * h2 * (1 + (r - 0.5) * 0.02), t, 0.08);
    this.engineGain2.gain.setTargetAtTime(active ? target * (p.boxer ? 0.42 : 0.28) : 0, t, 0.1);
    // Turbo fluit bij toeren en gas.
    if (this.turboGain) {
      const tur = active ? (p.turbo || 0) * (0.015 + 0.05 * r * (0.5 + load)) : 0;
      this.turboGain.gain.setTargetAtTime(tur, t, 0.12);
      this.turboOsc.frequency.setTargetAtTime(700 + r * 1900 + (p.note || 1) * 140, t, 0.12);
    }
    // Aanhangerbelasting dempt iets en verlaagt de toon licht.
    if (p.mass > 5000) {
      this.engineGain.gain.setTargetAtTime(target * 0.86, t, 0.15);
    }
  }


  setMuted(m) {
    this.muted = m;
    if (!this.ctx) return;
    this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.05);
  }
}
