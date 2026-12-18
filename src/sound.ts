import type { Battle, EventName } from './battle';

// Original score: low open fifths, drum skins, distant answering horns.
// Every sound is generated locally, using the audio clock as the sequencer.
export class Sound {
  muted = false;
  private ctx?: AudioContext;
  private out?: GainNode;
  private room?: ConvolverNode;
  private noise?: AudioBuffer;
  private beat = 0;
  private until = 0;
  private lastHit = 0;
  private voices = 0;
  start() {
    if (this.muted || !window.AudioContext) return;
    if (!this.ctx) {
      const c = (this.ctx = new AudioContext()),
        out = (this.out = c.createGain());
      out.gain.value = 0;
      const limit = c.createDynamicsCompressor();
      out.connect(limit).connect(c.destination);
      const ir = c.createBuffer(2, Math.floor(c.sampleRate * 1.95), c.sampleRate);
      for (let i = 0; i < 2; i++) {
        const channel = ir.getChannelData(i);
        for (let j = 0; j < ir.length; j++) channel[j] = (Math.random() * 2 - 1) * (1 - j / ir.length) ** 4;
      }
      this.room = c.createConvolver();
      this.room.buffer = ir;
      const wet = c.createGain();
      wet.gain.value = 0.29;
      this.room.connect(wet).connect(out);
      this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate);
      const n = this.noise.getChannelData(0);
      for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
    }
    void this.ctx.resume().catch(() => {});
    this.out!.gain.setTargetAtTime(0.68, this.ctx.currentTime, 0.075);
    this.until = this.ctx.currentTime;
  }
  stop() {
    if (this.ctx) this.out!.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
  }
  private note(
    hz: number,
    duration: number,
    volume: number,
    type: OscillatorType | 'noise' = 'sine',
    end = hz,
    start = 0,
    attack = 0.01,
    pan = 0,
  ) {
    if (!this.ctx || this.muted || this.voices > 87) return;
    const c = this.ctx,
      t = c.currentTime + start;
    const gain = c.createGain(),
      p = c.createStereoPanner();
    p.pan.value = pan;
    gain.connect(p);
    p.connect(this.out!);
    p.connect(this.room!);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    let src: OscillatorNode | AudioBufferSourceNode;
    if (type === 'noise') {
      const n = c.createBufferSource(),
        filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = hz;
      filter.frequency.setValueAtTime(hz, t);
      filter.frequency.exponentialRampToValueAtTime(end, t + duration);
      n.buffer = this.noise!;
      n.connect(filter).connect(gain);
      src = n;
    } else {
      const o = c.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(hz, t);
      o.frequency.exponentialRampToValueAtTime(end, t + duration);
      o.connect(gain);
      src = o;
    }
    this.voices++;
    src.onended = () => {
      this.voices--;
      gain.disconnect();
      p.disconnect();
    };
    src.start(t);
    src.stop(t + duration + 0.01);
  }
  private horn(base: number, offset = 0) {
    for (const [j, g] of [0.107, 0.061, 0.033, 0.014, 0.009, 0.006].entries()) {
      const f = base * (j + 1);
      this.note(0.984 * f, 2.4, g, 'sine', f * 1.018, offset, 0.28, -0.38);
      this.note(f * 0.996, 2, g * 0.64, 'sine', f * 1.01, offset + 0.13, 0.34, 0.54);
    }
  }
  play(name: EventName, x = 830) {
    if (!this.ctx || this.muted) return;
    const pan = Math.max(-0.8, Math.min(0.8, (x - 836) / 1050));
    if (['death', 'arrow', 'hit', 'bolt'].includes(name)) {
      if (this.ctx.currentTime - this.lastHit < 0.063) return;
      this.lastHit = this.ctx.currentTime;
    }
    switch (name) {
      case 'arrow':
      case 'bolt':
      case 'fire':
        this.note(name === 'arrow' ? 260 : 118, 0.22, 0.059, 'triangle', 72, 0, 0.005, pan);
        this.note(3900, 0.35, 0.094, 'noise', 200, 0, 0.025, pan);
        break;
      case 'death':
      case 'hit':
        this.note(1700, 0.23, 0.112, 'noise', 310, 0, 0.008, pan);
        this.note(810 + Math.random() * 280, 0.24, 0.026, 'sine', 702, 0, 0.006, pan);
        break;
      case 'wave':
      case 'warning':
      case 'chief':
        this.horn(name === 'chief' ? 65.4 : 97.99);
        break;
      case 'horn':
      case 'dawn':
      case 'charge':
        this.horn(146.84);
        this.horn(220, 0.45);
        if (name === 'dawn') this.horn(293.67, 1);
        if (name === 'charge')
          for (let i = 0; i < 49; i++)
            this.note(
              110 + Math.random() * 30,
              0.165,
              0.142,
              'triangle',
              45,
              i * 0.102,
              0.01,
              Math.sin(i * 0.15) * 0.64,
            );
        break;
      case 'gate':
      case 'break':
      case 'burst':
        this.note(168, 0.7, 0.25, 'sine', 29, 0, 0.006, pan);
        this.note(920, 1.3, 0.32, 'noise', 92, 0, 0.013, pan);
        break;
      case 'build':
      case 'wall':
      case 'heal':
      case 'gold':
        this.note(191, 0.44, 0.17, 'triangle', 90);
        this.note(1174, 0.42, 0.045);
        this.note(1760, 0.48, 0.026, 'sine', 1760, 0.078);
        break;
      case 'volley':
        this.note(2600, 1.4, 0.32, 'noise', 320, 0, 0.27);
        break;
    }
  }
  update(b: Battle) {
    if (!this.ctx || this.muted || this.ctx.currentTime < this.until) return;
    const i = this.beat++,
      s = i % 16;
    this.until = this.ctx.currentTime + (b.gate < 40 ? 0.265 : 0.375);
    if (s % 4 === 0) {
      const base = [73.42, 73.42, 58.27, 65.41, 73.42, 87.3, 65.41, 55][Math.floor(i / 8) % 8]!;
      this.note(base, 3.8, 0.128, 'triangle', base * 0.996, 0, 0.48);
      this.note(base * 1.5, 4, 0.065, 'triangle', base * 1.505, 0.1, 0.76);
      this.note(455, 2.68, 0.125, 'noise', 163, 0, 0.42);
    }
    if (s % 4 === 0 || s === 7 || s === 13 || s === 15) {
      this.note(106, 0.65, s % 4 === 0 ? 0.194 : 0.135, 'sine', 41);
      this.note(586, 0.27, 0.12, 'noise', 125);
    }
    if (s === 14) this.note(2600, 0.32, 0.048, 'noise', 640);
  }
}
