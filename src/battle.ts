// Map coordinates follow the 1672 by 941 aerial plate. Distances are measured along the track.
export const W = 1672,
  H = 941;
export type Pt = { x: number; y: number };
export const clamp = (a: number, l = 0, h = 1) => Math.min(Math.max(a, l), h);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
export const point = (x: number, y: number): Pt => ({ x, y });
function route(nodes: number[][]) {
  const path: Pt[] = [];
  let last: Pt | undefined;
  for (let i = 0; i < nodes.length - 1; i++) {
    const [a, b, c, d] = [-1, 0, 1, 2].map((j) => nodes[clamp(i + j, 0, nodes.length - 1)]!) as [
      number[],
      number[],
      number[],
      number[],
    ];
    for (let j = 0; j < 320; j++) {
      const t = j / 320;
      const at = (k: number) =>
        b[k]! +
        0.5 *
          t *
          (c[k]! -
            a[k]! +
            t * (2 * a[k]! - 5 * b[k]! + 4 * c[k]! - d[k]! + t * (3 * b[k]! - a[k]! - 3 * c[k]! + d[k]!)));
      const p = point(at(0), at(1));
      if (!last) {
        last = p;
        path.push(p);
      }
      while (dist(last, p) >= 1) {
        const ratio = 1 / dist(last, p);
        last = point(lerp(last.x, p.x, ratio), lerp(last.y, p.y, ratio));
        path.push(last);
      }
    }
  }
  return path;
}
export const road = route([
  [171, 468],
  [240, 467],
  [345, 463],
  [422, 482],
  [464, 546],
  [499, 629],
  [563, 670],
  [632, 666],
  [688, 618],
  [750, 491],
  [827, 393],
  [891, 290],
  [942, 219],
  [1006, 194],
  [1073, 209],
  [1127, 273],
  [1155, 397],
  [1193, 498],
  [1264, 563],
  [1345, 577],
  [1418, 534],
  [1498, 430],
  [1576, 383],
  [1625, 356],
  [1674, 323],
  [1755, 300],
]);
export const breach = route([
  [1068, 889],
  [1056, 805],
  [1004, 719],
  [933, 669],
  [894, 599],
  [822, 545],
  [750, 491],
]);
export const breachTime = 36;
export const breachSite = breach[174]!;
export const supplyCost = 180;
export const supplyTime = 25;
const join = road.findIndex((p) => dist(p, point(750, 491)) < 1.1);
export function position(s: number, lane = 0, alt = false) {
  const side = alt && s > join;
  const path = side ? breach : road;
  const n = clamp(side ? path.length - 1 - (s - join) : s, 0, path.length - 1);
  const a = path[Math.floor(n)]!,
    b = path[Math.min(Math.floor(n) + 1, path.length - 1)]!;
  const c = path[Math.max(0, Math.floor(n) - 5)]!,
    d = path[Math.min(path.length - 1, Math.floor(n) + 5)]!;
  const angle = Math.atan2(c.y - d.y, c.x - d.x) + (side ? Math.PI : 0);
  const offset = lane * (alt ? clamp(Math.abs(s - join) / 50) : 1);
  return {
    x: lerp(a.x, b.x, n % 1) - Math.sin(angle) * offset,
    y: lerp(a.y, b.y, n % 1) + Math.cos(angle) * offset,
    angle,
  };
}
export const places = [
  [315, 329],
  [366, 596],
  [590, 515],
  [713, 315],
  [819, 635],
  [981, 393],
  [1122, 657],
  [1309, 415],
  [1449, 666],
  [1492, 289],
].map((p) => point(p[0]!, p[1]!));
export const arms = [
  {
    name: 'Łucznicy',
    type: 'archer',
    price: 80,
    damage: 16,
    period: 0.62,
    range: 242,
    tip: 'Szybkie salwy na piechotę.',
  },
  {
    name: 'Balista',
    type: 'bolt',
    price: 115,
    damage: 72,
    period: 1.55,
    range: 306,
    tip: 'Ciężki bełt przebija pancerz.',
  },
  {
    name: 'Katapulta',
    type: 'fire',
    price: 145,
    damage: 48,
    period: 2.8,
    range: 264,
    tip: 'Płonące pociski rażą grupy.',
  },
] as const;
export type Weapon = (typeof arms)[number]['type'];
export const heroes = [
  {
    name: 'Hilda',
    title: 'Marszałkini Marchii',
    power: 'Szarża',
    cool: 41,
    desc: 'Jazda rusza spod bramy, tratuje wrogów i odrzuca ich w głąb doliny.',
  },
  {
    name: 'Runa',
    title: 'Łowczyni',
    power: 'Salwa',
    cool: 24,
    desc: 'Deszcz strzał spada na wszystkich wrogów. Najlepiej działa na lekką piechotę.',
  },
  {
    name: 'Bren',
    title: 'Budowniczy',
    power: 'Naprawa',
    cool: 38,
    desc: 'Natychmiast odbudowuje 35 punktów wytrzymałości bramy.',
  },
  {
    name: 'Yrsa',
    title: 'Pani grodu',
    power: 'Róg bojowy',
    cool: 35,
    desc: 'Przez 9 sekund załogi wszystkich wież strzelają dwa razy szybciej.',
  },
  {
    name: 'Dagan',
    title: 'Kapitan straży',
    power: 'Tarcze',
    cool: 29,
    desc: 'Formacja tarcz na 8 sekund zatrzymuje napastników na ostatnim zakręcie i odpycha ich spod bramy.',
  },
  {
    name: 'Varg',
    title: 'Wódz oblężenia',
    power: 'Wróg',
    cool: 0,
    desc: 'Wkracza do doliny z ciężką eskortą. Jego pancerz najłatwiej przebić z balisty.',
  },
];
export const unit = [
  { label: 'Piechur', hp: 54, speed: 91, attack: 3, armor: 1, reward: 7 },
  { label: 'Zwiadowca', hp: 39, speed: 147, attack: 2, armor: 0, reward: 5 },
  { label: 'Pancerny', hp: 124, speed: 72, attack: 6, armor: 9, reward: 10 },
  { label: 'Taran', hp: 365, speed: 60, attack: 19, armor: 14, reward: 18 },
  { label: 'Varg', hp: 655, speed: 70, attack: 23, armor: 13, reward: 45 },
];
export const wall = 306;
export type Enemy = Pt & {
  id: number;
  kind: number;
  s: number;
  lane: number;
  alt: boolean;
  angle: number;
  stride: number;
  hp: number;
  max: number;
  speed: number;
  attack: number;
  flash: number;
  stun: number;
  mark: number;
  lastCharge: number;
};
export type Tower = Pt & {
  kind: number;
  level: number;
  timer: number;
  aim: number;
  fire: number;
  spent: number;
  kills: number;
  reserve: number;
};
export type Shot = {
  start: Pt;
  end: Pt;
  life: number;
  time: number;
  type: Weapon;
  target: Enemy;
  damage: number;
  tower: Tower | null;
  burning?: boolean;
};
export type EventName =
  | 'hit'
  | 'burst'
  | 'death'
  | 'gold'
  | 'build'
  | 'charge'
  | 'horn'
  | 'wall'
  | 'heal'
  | 'volley'
  | 'gate'
  | 'break'
  | 'arrow'
  | 'fire'
  | 'bolt'
  | 'warning'
  | 'wave'
  | 'chief'
  | 'dawn';
export type BattleEvent = Pt & { name: EventName; value: number; foe?: Enemy };
export const radius = (t: Tower) => arms[t.kind]!.range + (t.level - 1) * 23;
export const damage = (t: Tower) =>
  Math.round(arms[t.kind]!.damage * [1, 1.74, 2.7][t.level - 1]! * (t.reserve > 0 ? 1.7 : 1));
export const price = (t: Tower) => Math.round(arms[t.kind]!.price * (t.level === 1 ? 0.92 : 1.35));
export const refund = (t: Tower) => Math.floor(t.spent * 0.7);
export const timeString = (n: number) =>
  String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(Math.floor(n % 60)).padStart(2, '0');
export const tick = 1 / 60;

export class Battle {
  towers: (Tower | null)[] = places.map(() => null);
  enemies: Enemy[] = [];
  shots: Shot[] = [];
  events: BattleEvent[] = [];
  clock = 0;
  gold = 325;
  gate = 100;
  kills = 0;
  wave = 0;
  dawn = false;
  lost = false;
  cool = heroes.slice(0, 5).map(() => 0);
  charge = -1;
  chargeId = 0;
  shield = 0;
  boost = 0;
  breachOpen = false;
  private next = 0;
  private serial = 0;
  private arrows = 0;
  private pulses = 0;
  private seed = 8718;
  private group = 0;
  private lastBoss = -1;
  private shortcuts = 0;
  private random() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }
  private emit(name: EventName, p: Pt = road[0]!, value = 0, foe?: Enemy) {
    this.events.push({ name, x: p.x, y: p.y, value, foe });
  }
  build(slot: number, kind: number) {
    const w = arms[kind],
      p = places[slot];
    if (!w || !p || this.towers[slot] || this.gold < w.price || this.lost) return false;
    this.gold -= w.price;
    this.towers[slot] = {
      ...p,
      kind,
      level: 1,
      spent: w.price,
      reserve: 0,
      kills: 0,
      aim: 0,
      fire: 0,
      timer: 0.28,
    };
    this.emit('build', p);
    return true;
  }
  improve(slot: number) {
    const t = this.towers[slot];
    if (!t || t.level >= 3 || price(t) > this.gold || this.lost) return false;
    this.gold -= price(t);
    t.spent += price(t);
    t.level++;
    this.emit('build', t);
    return true;
  }
  supply(slot: number) {
    const t = this.towers[slot];
    if (this.lost || !this.dawn || !t || t.level !== 3 || t.reserve > 0 || this.gold < supplyCost)
      return false;
    this.gold -= supplyCost;
    t.reserve = supplyTime;
    this.emit('build', t);
    return true;
  }
  salvage(t: Tower) {
    return this.wave ? refund(t) : t.spent;
  }
  sell(slot: number) {
    const t = this.towers[slot];
    if (!t || this.lost) return false;
    this.gold += this.salvage(t);
    this.emit('gold', t, this.salvage(t));
    this.towers[slot] = null;
    return true;
  }
  private ride() {
    this.charge = 0;
    this.chargeId++;
    this.emit('charge');
  }
  use(i: number) {
    if (this.lost || !this.wave || i < 0 || i > 4 || this.cool[i]! > 0) return false;
    if (i === 0) {
      if (this.charge >= 0) return false;
      this.ride();
    }
    if (i === 1) {
      if (!this.enemies.length) return false;
      this.emit('volley');
      for (const e of this.enemies)
        this.shots.push({
          start: point(e.x - 236, e.y - 395),
          end: point(e.x, e.y),
          target: e,
          type: 'archer',
          time: 0,
          life: 0.45 + this.random() * 0.32,
          damage: 92,
          tower: null,
        });
    }
    if (i === 2) {
      if (this.gate >= 100) return false;
      this.gate = Math.min(100, this.gate + 35);
      this.emit('heal');
    }
    if (i === 3) {
      this.boost = 9;
      this.emit('horn');
    }
    if (i === 4) {
      this.shield = 8;
      this.emit('wall', road[wall]!);
      for (const e of this.enemies) if (e.s < wall) e.stun = 0.85;
    }
    this.cool[i] = heroes[i]!.cool;
    return true;
  }
  private spawn(kind: number, alt = false, slot = 0) {
    const u = unit[kind]!;
    const lane = kind >= 3 ? 0 : (((slot + this.group) % 3) - 1) * 26 + this.random() * 5 - 2.5;
    const s = (alt ? join + breach.length - 1 : road.length - 1) - slot * 11;
    const max = Math.round(u.hp * (1 + 0.085 * (this.wave - 1) + 0.012 * Math.max(0, this.wave - 5) ** 2));
    this.enemies.push({
      id: ++this.serial,
      kind,
      s,
      lane,
      alt,
      ...position(s, lane, alt),
      stride: this.random() * 6,
      hp: max,
      max,
      speed: u.speed * (1 + Math.min(0.5, this.clock * 0.0011)) * (0.96 + this.random() * 0.07),
      attack: this.random() * 0.25 + 0.28,
      flash: 0,
      stun: 0,
      mark: 0,
      lastCharge: 0,
    });
  }
  private arrive() {
    const wave = 1 + Math.floor(this.clock / 20);
    if (wave !== this.wave) {
      this.wave = wave;
      this.group = 0;
      if (wave === 4) {
        this.dawn = true;
        this.ride();
        this.gold += 90;
        this.emit('dawn');
      } else this.emit('wave', road[0]!, wave);
    }
    if (this.clock >= breachTime - 5 && !this.breachOpen && !this.shortcuts) {
      this.shortcuts = 1;
      this.emit('warning', breachSite);
    }
    if (this.clock >= breachTime && !this.breachOpen) {
      this.breachOpen = true;
      this.emit('break', breachSite);
      for (let i = 0; i < 3; i++) this.spawn(1, true, i);
    }
    if (this.clock >= this.next) {
      const group = this.group++;
      const alt = this.breachOpen && group % 3 === 2;
      const boss = this.wave % 3 === 0 && this.lastBoss !== this.wave;
      if (boss) {
        this.lastBoss = this.wave;
        this.spawn(4);
        this.emit('chief', point(1540, 400));
      } else if (this.wave > 1 && group % 6 === 1) this.spawn(3, alt);
      else {
        const k = group % 4 === 2 ? 1 : this.wave >= 2 && group % 3 === 0 ? 2 : 0;
        const count = k === 1 || this.wave >= 3 ? 3 : 2;
        for (let i = 0; i < count; i++) this.spawn(k, alt, i);
      }
      this.next = this.clock + Math.max(0.63, 1.85 - 0.13 * (this.wave - 1));
    }
  }
  private harm(e: Enemy, raw: number, source: Tower | null = null) {
    if (e.hp <= 0) return;
    const armor = source?.kind === 1 ? 0 : unit[e.kind]!.armor;
    e.hp -= Math.max(3, raw - armor);
    e.flash = 0.12;
    if (e.hp > 0) return;
    const loot = unit[e.kind]!.reward;
    this.kills++;
    this.gold += loot;
    if (source) source.kills++;
    this.emit('death', e, loot, e);
  }
  private shoot(t: Tower | null) {
    if (!t) return;
    t.reserve = Math.max(0, t.reserve - tick);
    t.timer -= tick * (this.boost > 0 ? 2 : 1);
    t.fire = Math.max(0, t.fire - tick);
    if (t.timer > 0) return;
    const w = arms[t.kind]!;
    let victim: Enemy | undefined,
      priority = Infinity;
    for (const e of this.enemies) {
      if (e.hp <= 0 || dist(t, e) > radius(t)) continue;
      const p = e.s - (t.kind === 1 && e.kind >= 2 ? 175 : 0) + (e.mark >= e.hp ? 2600 : 0);
      if (p < priority) {
        victim = e;
        priority = p;
      }
    }
    if (!victim) return;
    const target = victim;
    t.aim = Math.atan2(target.y - t.y, target.x - t.x);
    const life = dist(t, target) / (t.kind === 2 ? 395 : 735) + 0.06;
    const end = position(Math.max(0, target.s - target.speed * life), target.lane, target.alt);
    const power = damage(t);
    target.mark += power;
    this.shots.push({
      start: point(t.x, t.y),
      end,
      time: 0,
      life,
      type: w.type,
      target,
      damage: power,
      tower: t,
      burning: t.reserve > 0,
    });
    this.emit(w.type === 'archer' ? 'arrow' : w.type, t);
    t.fire = 0.32;
    t.timer = w.period * (1 - 0.09 * (t.level - 1));
  }
  private impact(shot: Shot) {
    const { target, type, damage: amount, tower } = shot;
    target.mark = Math.max(0, target.mark - amount);
    if (type === 'fire') {
      this.emit('burst', shot.end);
      for (const e of this.enemies) {
        const d = dist(e, shot.end);
        if (d < 112) {
          this.harm(e, amount * (1 - (0.4 * d) / 112), tower);
          e.stun = Math.max(e.stun, 0.23);
        }
      }
    } else if (target.hp > 0) {
      this.harm(target, amount, tower);
      this.emit('hit', target);
      if (type === 'bolt') target.stun = 0.28;
    }
  }
  step() {
    if (this.lost) return;
    this.clock = ++this.pulses * tick;
    this.arrive();
    if (this.pulses % 60 === 0) this.gold += 3;
    this.boost = Math.max(0, this.boost - tick);
    this.shield = Math.max(0, this.shield - tick);
    for (let i = 0; i < 5; i++) this.cool[i] = Math.max(0, this.cool[i]! - tick);
    if (this.charge >= 0) {
      this.charge += tick * 368;
      if (this.charge > road.length + 150) this.charge = -1;
    }
    // March in three files. The two columns merge where the shortcut joins the main road.
    this.enemies.sort((a, b) => a.s - b.s);
    const fronts = new Map<number, number>();
    for (const e of this.enemies) {
      e.flash = Math.max(0, e.flash - tick);
      e.stun = Math.max(0, e.stun - tick);
      if (
        this.charge >= 0 &&
        e.lastCharge !== this.chargeId &&
        Math.abs(e.s - this.charge) < 44 &&
        (!e.alt || e.s < join)
      ) {
        e.lastCharge = this.chargeId;
        this.harm(e, 205);
        e.stun = 0.65;
        e.s += 64;
      }
      if (e.hp <= 0) continue;
      const barrier = this.shield > 0 ? wall : 0;
      const lane = Math.round(e.lane / 26) + (e.alt && e.s > join + 20 ? 3 : 0);
      const front = fronts.get(lane);
      const reach = barrier + 8 + Math.abs(lane) * 12;
      const stop = front === undefined ? reach : Math.max(reach, front + (e.kind >= 3 ? 33 : 15));
      const movement = Math.min(e.speed * tick, e.s - stop);
      if (e.s < stop) e.s = Math.min(stop, e.s + tick * (barrier ? 398 : 85));
      else if (movement > 0 && e.stun <= 0) {
        e.s -= movement;
        e.stride += movement * 0.119;
      } else if (e.s <= reach + 0.01 && !barrier && !e.stun) {
        e.attack -= tick;
        if (e.attack <= 0) {
          this.gate = Math.max(0, this.gate - unit[e.kind]!.attack);
          this.emit('gate', e);
          e.attack = e.kind === 3 ? 1.95 : 1.45;
          if (!this.gate) {
            this.lost = true;
            return;
          }
        }
      }
      fronts.set(lane, e.s + (e.kind >= 3 ? 38 : 17));
      Object.assign(e, position(e.s, e.lane, e.alt));
    }
    for (const t of this.towers) this.shoot(t);
    this.arrows -= tick;
    const close = this.enemies.find((e) => e.hp > 0 && e.s < 245);
    if (close && this.arrows <= 0) {
      this.arrows = 0.85;
      this.shots.push({
        start: point(130, 347),
        end: close,
        time: 0,
        life: 0.19,
        type: 'archer',
        target: close,
        damage: 15,
        tower: null,
      });
    }
    this.shots = this.shots.filter((shot) => {
      shot.time += tick;
      if (shot.type !== 'fire' && shot.target.hp > 0) shot.end = point(shot.target.x, shot.target.y);
      if (shot.time < shot.life) return true;
      this.impact(shot);
      return false;
    });
    this.enemies = this.enemies.filter((e) => e.hp > 0);
  }
}
