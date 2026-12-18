import {
  type BattleEvent,
  type Pt,
  type Enemy,
  point,
  clamp,
  lerp,
  road,
  breach,
  breachTime,
  breachSite,
  position,
  wall,
  H,
  W,
  Battle,
} from './battle';
type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  age: number;
  life: number;
  color: string;
  gravity: number;
};
const rand = (d: number) => (Math.random() - 0.5) * d;
const glow = document.createElement('canvas');
glow.width = glow.height = 160;
const ctx = glow.getContext('2d')!,
  v = ctx.createRadialGradient(80, 80, 0, 80, 80, 80);
v.addColorStop(0, '#ffefe0');
v.addColorStop(0.14, '#ffb341c4');
v.addColorStop(0.46, '#ff5e113c');
v.addColorStop(1, '#ff520000');
ctx.fillStyle = v;
ctx.fillRect(0, 0, 160, 160);
// Bake the soil and wheel ruts once, on a separate layer under the moving army.
export function drawTrail(canvas: HTMLCanvasElement) {
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d')!;
  const palette = ['#583e28', '#70513b', '#a58966', '#6b583e', '#574536', '#968671', '#2f261c'];
  for (let i = 0; i < breach.length - 1; i++) {
    const p = breach[i]!,
      q = breach[i + 1]!;
    g.save();
    g.translate(p.x, p.y);
    g.rotate(Math.atan2(q.y - p.y, q.x - p.x));
    for (let j = 0; j < 90; j++) {
      const y = rand(82),
        w = Math.abs(y);
      g.globalAlpha = clamp((41 - w) / 24) * 0.67 * clamp((breach.length - i) / 45);
      g.fillStyle = palette[Math.floor(Math.random() * palette.length)]!;
      g.fillRect(rand(4), y, 1 + Math.random() * 4, 0.8 + Math.random() * 2);
    }
    for (const lane of [-17, 17]) {
      g.globalAlpha = 0.35 * clamp((breach.length - i) / 45);
      g.fillStyle = '#241e11';
      g.fillRect(0, lane, 1.4, 2 + Math.random() * 2);
      g.fillStyle = '#c9b894';
      g.fillRect(0, lane - 1, 1.2, 1.3);
    }
    g.restore();
  }
}
export class Effects {
  public fallen: { e: Enemy; life: number }[] = [];
  private g: CanvasRenderingContext2D;
  private portrait = false;
  private width = W;
  private height = H;
  private particles: Particle[] = [];
  private rewards: { text: string; x: number; y: number; age: number }[] = [];
  private last = 0;
  private light = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.g = canvas.getContext('2d')!;
  }
  resize(portrait: boolean, w: number, h: number) {
    this.portrait = portrait;
    this.width = portrait ? H : W;
    this.height = portrait ? W : H;
    const g = this.g;
    const ratio = clamp(Math.max(w / this.width, h / this.height) * devicePixelRatio, 1, 1.45);
    g.canvas.width = Math.round(this.width * ratio);
    g.canvas.height = Math.round(this.height * ratio);
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.particles = [];
    this.rewards = [];
  }
  project(p: Pt) {
    return this.portrait ? point(p.y, W - p.x) : p;
  }
  reset() {
    this.last = this.light = 0;
    this.particles = [];
    this.rewards = [];
    this.fallen = [];
  }
  startBattle() {
    this.last = 0;
  }
  private spray(x: number, y: number, n: number, speed: number, fire: boolean) {
    for (let i = 0; i < n; i++)
      this.particles.push({
        x,
        y,
        vx: rand(speed * 2),
        vy: rand(speed * 1.4) - speed * 0.52,
        size: 1.6 + Math.random() * (fire ? 4.8 : 2.5),
        age: 0,
        gravity: fire ? 155 : 230,
        life: Math.random() * 0.55 + 0.29,
        color: fire ? (i % 2 ? '#ff8b1a' : '#ffe386') : i % 2 ? '#c3a575' : '#f9eed1',
      });
  }
  handle(e: BattleEvent) {
    const p = this.project(e),
      x = p.x,
      y = p.y;
    if (e.name === 'death' && e.foe) {
      this.fallen.push({ e: { ...e.foe, flash: 0 }, life: 0 });
      this.spray(x, y, 10, 57, false);
      this.rewards.push({ x, y: y - 27, text: '+' + e.value, age: 0 });
    }
    if (e.name === 'gold') this.rewards.push({ x, y: y - 38, text: '+' + e.value, age: 0 });
    if (e.name === 'burst' || e.name === 'break' || e.name === 'gate') {
      this.spray(x, y, e.name === 'gate' ? 24 : 68, 142, true);
      if (e.name === 'break') {
        this.light = 0.34;
      }
      if (e.name === 'gate') this.light = 0.13;
    }
    if (e.name === 'build' || e.name === 'heal') this.spray(x, y, 36, 113, false);
    if (e.name === 'hit') this.spray(x, y - 14, 6, 71, true);
    if (e.name === 'dawn') this.light = 0.51;
  }
  private flame(x: number, y: number, r: number) {
    const g = this.g;
    g.drawImage(glow, x - r, y - r, r * 2, r * 2);
  }
  draw(b: Battle, elapsed: number, preview: boolean) {
    const g = this.g,
      t = b.clock,
      now = preview ? elapsed : t,
      dt = now - this.last;
    this.last = now;
    g.clearRect(0, 0, this.width, this.height);
    if (preview) {
      g.strokeStyle = '#ffcb70cc';
      g.lineWidth = 3.3;
      g.setLineDash([6, 22]);
      g.lineDashOffset = elapsed * 39;
      g.beginPath();
      for (let i = 0; i < road.length; i += 7) {
        const p = this.project(road[i]!);
        g.lineTo(p.x, p.y);
      }
      g.stroke();
      g.setLineDash([]);
    }
    if (b.clock >= breachTime - 5 && !b.breachOpen) {
      g.save();
      g.beginPath();
      for (let i = 60; i < breach.length; i += 4) {
        const p = this.project(breach[i]!);
        g.lineTo(p.x, p.y);
      }
      g.strokeStyle = '#ffb669';
      g.lineWidth = 4;
      g.setLineDash([8, 15]);
      g.stroke();
      g.restore();
    }
    g.globalCompositeOperation = 'lighter';
    const lights = [
      [140, 159, 61],
      [194, 392, 49],
      [185, 518, 53],
      [97, 691, 68],
      [1602, 267, 69],
      [1579, 119, 51],
      [1103, 880, 46],
      [673, 88, 40],
      [1547, 82, 44],
    ];
    lights.push([940, 727, 46], [1084, 665, 46]);
    if (b.breachOpen) lights.push([1027, 715, 81], [966, 744, 52]);
    if (b.gate < 70) lights.push([130, 466, 88]);
    if (b.gate < 35) lights.push([166, 365, 114], [116, 571, 106]);
    for (const [i, l] of lights.entries()) {
      const p = this.project(point(l[0]!, l[1]!));
      const r = l[2]!;
      this.flame(
        p.x,
        p.y,
        r * (0.77 + 0.13 * Math.cos(elapsed * 13 + i * 5) + 0.07 * Math.sin(elapsed * 21 + i)),
      );
      for (let j = 0; j < 8; j++) {
        const a = (elapsed * (0.62 + 0.07 * j) + j * 0.17 + i * 0.26) % 1;
        g.fillStyle = 'rgba(255,157,49,' + (1 - a) + ')';
        g.fillRect(p.x + Math.sin(j * 47 + elapsed) * 4 + 15 * a, p.y - 52 * a, 1.6, 3);
      }
    }
    if (b.boost > 0)
      for (const tower of b.towers)
        if (tower) {
          const p = this.project(tower);
          this.flame(p.x, p.y - 46, 67);
        }
    if (b.shield > 0) {
      const p = this.project(position(wall));
      this.flame(p.x, p.y - 26, 92);
    }
    for (const s of b.shots) {
      const k = s.time / s.life;
      const from = this.project(s.start),
        to = this.project(s.end);
      const fire = s.type === 'fire',
        bolt = s.type === 'bolt';
      const x = lerp(from.x, to.x, k),
        y = lerp(from.y - (s.tower ? 56 : 90), to.y - 14, k) - (fire ? 133 : 32) * 4 * k * (1 - k);
      const length = bolt ? 34 : fire ? 28 : 20;
      const a = Math.atan2(to.y - from.y + 42 - (fire ? 133 : 32) * 4 * (1 - 2 * k), to.x - from.x);
      const sx = x - Math.cos(a) * length,
        sy = y - Math.sin(a) * length;
      g.lineWidth = bolt ? 3.5 : fire ? 6 : 1.85;
      g.strokeStyle = fire ? '#fc5d12aa' : bolt ? '#ffcf6a' : '#fff3d4c7';
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(sx, sy);
      g.stroke();
      if (fire || s.burning) {
        this.flame(x, y, s.burning ? 56 : 40);
        for (let i = 0; i < 6; i++)
          this.flame(lerp(x, sx, i / 6) + rand(9), lerp(y, sy, i / 6) + rand(9), 7 + rand(7));
      }
    }
    if (b.charge > 0)
      for (let i = 0; i < 13; i++) {
        const n = b.charge - i * 25;
        if (n < 0 || n > road.length - 1) continue;
        const p = this.project(position(n, Math.sin(i * 8) * 25));
        this.flame(p.x, p.y, 25);
      }
    g.globalCompositeOperation = 'source-over';
    if (b.breachOpen && t < breachTime + 7) {
      const o = this.project(breachSite);
      for (let i = 0; i < 43; i++) {
        const a = clamp((t - breachTime - i * 0.042) / (1.7 + (i % 7) * 0.37));
        if (a === 0 || a === 1) continue;
        const x = o.x + Math.sin(i * 53) * (22 + a * 54) + a * 67,
          y = o.y + Math.cos(i * 26) * 23 - a * 110;
        const r = 10 + a * 62;
        const smoke = g.createRadialGradient(x, y, 0, x, y, r);
        smoke.addColorStop(0, '#bcaa8c');
        smoke.addColorStop(1, '#71634f00');
        g.globalAlpha = (1 - a) * 0.64;
        g.fillStyle = smoke;
        g.fillRect(x - r, y - r, r * 2, r * 2);
      }
      g.globalAlpha = 1;
    }
    for (const p of this.particles) {
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
      g.globalAlpha = clamp(1 - p.age / p.life);
      g.fillStyle = p.color;
      g.fillRect(p.x, p.y, p.size, p.size);
      if (p.color === '#ff8b1a') this.flame(p.x, p.y, p.size * 4);
    }
    this.particles = this.particles.filter((p) => p.age < p.life);
    for (const fall of this.fallen) fall.life += dt;
    this.fallen = this.fallen.filter((f) => f.life < 0.87);
    g.globalAlpha = 1;
    for (const e of b.enemies) {
      if (e.hp === e.max && e.kind < 3) continue;
      const pos = this.project(e),
        x = pos.x,
        y = pos.y - (e.kind === 4 ? 101 : e.kind === 3 ? 74 : 61),
        w = e.kind > 2 ? 74 : 36;
      g.fillStyle = '#160c0c';
      g.fillRect(x - w / 2 - 1, y - 1, w + 2, 6);
      g.fillStyle = e.kind === 4 ? '#ff852c' : '#db3d25';
      g.fillRect(x - w / 2, y, (w * e.hp) / e.max, 4);
      if (e.kind === 4) {
        g.fillStyle = 'white';
        g.font = 'bold 17px Cinzel';
        g.textAlign = 'center';
        g.fillText('Varg', x, y - 6);
      }
    }
    g.textAlign = 'center';
    g.font = 'bold 19px Inter';
    g.strokeStyle = '#251906';
    g.lineWidth = 3;
    for (const r of this.rewards) {
      r.age += dt;
      g.globalAlpha = clamp(1.7 - r.age * 2);
      g.fillStyle = '#ffe59e';
      g.strokeText(r.text, r.x, r.y - r.age * 44);
      g.fillText(r.text, r.x, r.y - r.age * 44);
    }
    g.globalAlpha = 1;
    this.rewards = this.rewards.filter((r) => r.age < 0.86);
    if (b.clock > 0 && b.clock < 60) {
      g.beginPath();
      for (let i = 0; i < 324; i++) {
        const x = (((i * 637.55 - elapsed * 256) % this.width) + this.width) % this.width;
        const y = (i * 173.71 + elapsed * (720 + (i % 20) * 7)) % this.height;
        g.moveTo(x, y);
        g.lineTo(x - 6, y + 17);
      }
      g.strokeStyle = '#c6dcf528';
      g.lineWidth = 1.4;
      g.stroke();
    }
    this.light = Math.max(0, this.light - dt * 1.7);

    if (this.light) {
      g.fillStyle = 'rgba(255,191,102,' + this.light + ')';
      g.fillRect(0, 0, this.width, this.height);
    }
  }
}

export function sparks(canvas: HTMLCanvasElement) {
  const g = canvas.getContext('2d')!;
  const dots = Array.from({ length: 142 }, () => [Math.random(), Math.random(), Math.random()] as const);
  let last = 0;
  return function (t: number) {
    if (t - last < 0.03) return;
    last = t;
    const w = innerWidth,
      h = innerHeight;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    g.clearRect(0, 0, w, h);
    g.globalCompositeOperation = 'lighter';
    for (const [a, b, size] of dots) {
      const n = (b + t * 0.053 * (0.43 + size)) % 1;
      const x = (a * w + n * 130 + Math.sin(t * 1.6 + b * 75) * 21) % w,
        y = h * (1 - n * 0.89);
      g.globalAlpha = Math.sin(n * Math.PI) * (0.23 + 0.77 * size);
      g.drawImage(glow, x - 9 * size, y - 8 * size, 18 * size, 16 * size);
      g.fillStyle = '#ffad57';
      g.fillRect(x, y, size * 2.35, size * 1.73);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  };
}
