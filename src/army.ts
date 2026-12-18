import * as T from 'three';
import {
  Battle,
  type Pt,
  type Enemy,
  position,
  road,
  wall,
  breachSite,
  breachTime,
  W,
  H,
  clamp,
} from './battle';

// Every model is assembled in local space, with +X forward. Ground points
// are matched to the orthographic projection of the landscape.
const up = 0.77,
  depth = Math.sqrt(1 - up * up);
const white = 0xefe9cd,
  gold = 0xcf9640,
  steel = 0x8e999b,
  edge = 0xcad3cb,
  dark = 0x222029,
  iron = 0x423e3d;
const oak = 0x533321,
  wood = 0x8e6239,
  bark = 0x382316,
  green = 0x17694d,
  red = 0xa52316;
const V = T.Vector3;
const xaxis = new V(1, 0, 0);
const cube = new T.BoxGeometry();
const ball = new T.SphereGeometry(1, 9, 7);
const tube = new T.CylinderGeometry(1, 1, 1, 10);
const taper = new T.CylinderGeometry(0.68, 1, 1, 10);
const pointy = new T.ConeGeometry(1, 1, 8);

// Small variations in the grain keep sunlit timber and stone from looking polished.
function grain() {
  const surface = document.createElement('canvas');
  surface.width = surface.height = 128;
  const g = surface.getContext('2d')!;
  g.fillStyle = '#fffcf8';
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 1850; i++) {
    g.fillStyle = 'rgba(57,42,29,' + Math.random() * 0.38 + ')';
    g.fillRect(Math.random() * 128, Math.random() * 128, 1 + Math.random() * 3, 1 + Math.random() * 13);
  }
  const t = new T.CanvasTexture(surface);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const mat = new T.MeshStandardMaterial({ roughness: 0.91, map: grain() });
const metal = new T.MeshStandardMaterial({ metalness: 0.47, roughness: 0.37 });
const lit = new T.MeshBasicMaterial();
const vec = new V(),
  scale = new V(),
  rot = new T.Quaternion(),
  m = new T.Matrix4(),
  orient = new T.Euler();
class Parts {
  mesh: T.InstancedMesh;
  constructor(scene: T.Scene, g: T.BufferGeometry, material: T.Material, capacity: number) {
    this.mesh = new T.InstancedMesh(g, material, capacity);
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = material !== lit;
    this.mesh.receiveShadow = true;
    this.mesh.count = 0;
    scene.add(this.mesh);
  }
  add(matrix: T.Matrix4, color: T.Color) {
    const i = this.mesh.count;
    if (i >= this.mesh.instanceMatrix.count) return;
    this.mesh.setMatrixAt(i, matrix);
    this.mesh.setColorAt(i, color);
    this.mesh.count++;
  }
  upload() {
    this.mesh.visible = this.mesh.count > 0;
    if (!this.mesh.count) return;
    for (const a of [this.mesh.instanceMatrix, this.mesh.instanceColor]) {
      if (!a) continue;
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.mesh.count * a.itemSize);
      a.needsUpdate = true;
    }
  }
}
const swatches = new Map<number, T.Color>();
function pigment(hex: number) {
  if (!swatches.has(hex)) swatches.set(hex, new T.Color(hex));
  return swatches.get(hex)!;
}
export class Army {
  private scene = new T.Scene();
  private renderer: T.WebGLRenderer;
  private cam = new T.OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, 1, 5000);
  private sun = new T.DirectionalLight(0xffdfae, 2.4);
  private sky = new T.HemisphereLight(0xe0edff, 0xd79466, 1.78);
  private frames = Array.from({ length: 10 }, () => new T.Matrix4());
  private level = 0;
  private cubes = new Parts(this.scene, cube, mat, 13000);
  private plates = new Parts(this.scene, cube, metal, 5000);
  private round = new Parts(this.scene, ball, mat, 5800);
  private shiny = new Parts(this.scene, ball, metal, 3800);
  private beams = new Parts(this.scene, tube, mat, 4200);
  private cylinders = new Parts(this.scene, tube, metal, 3100);
  private tapered = new Parts(this.scene, taper, mat, 2400);
  private cones = new Parts(this.scene, pointy, metal, 2200);
  private glow = new Parts(this.scene, ball, lit, 1300);

  private batches = [
    this.cubes,
    this.plates,
    this.round,
    this.shiny,
    this.beams,
    this.cylinders,
    this.tapered,
    this.cones,
    this.glow,
  ];
  private portrait = false;
  private bright = 0;
  private scratch = new T.Color();
  private t = 0;
  private width = W;
  private height = H;
  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFShadowMap;
    this.sun.position.set(-490, 970, -370);
    this.sun.castShadow = true;
    Object.assign(this.sun.shadow.camera, {
      left: -1060,
      right: 1060,
      top: 1120,
      bottom: -1120,
      near: 1,
      far: 3000,
    });
    this.sun.shadow.camera.updateProjectionMatrix();
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.normalBias = 0.65;
    this.sun.shadow.bias = -0.0002;
    this.sun.shadow.radius = 2;
    const ground = new T.Mesh(new T.PlaneGeometry(3900, 3900), new T.ShadowMaterial({ opacity: 0.58 }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    ground.position.y = -0.3;
    const rim = new T.DirectionalLight(0xffcb98, 1.65);
    rim.position.set(1, 0.4, 1);
    this.scene.add(this.sky, this.sun, ground, rim);
    this.cam.position.set(0, 2000 * up, 2000 * depth);
    this.cam.lookAt(0, 0, 0);
  }
  resize(portrait: boolean, w: number, h: number) {
    this.portrait = portrait;
    this.width = portrait ? H : W;
    this.height = portrait ? W : H;
    Object.assign(this.cam, {
      left: -this.width / 2,
      right: this.width / 2,
      top: this.height / 2,
      bottom: -this.height / 2,
    });
    this.cam.updateProjectionMatrix();
    this.renderer.setPixelRatio(1);
    const ratio = Math.min(1.82, Math.max(1.15, devicePixelRatio), Math.sqrt(2950000 / (w * h)));
    this.renderer.setSize(Math.round(w * ratio), Math.round(h * ratio), false);
  }
  private frame(p: Pt, angle: number, size = 1, above = 0) {
    const x = this.portrait ? p.y : p.x,
      y = this.portrait ? W - p.x : p.y;
    this.level = 0;
    this.frames[0]!.makeRotationY(this.yaw(angle))
      .scale(scale.setScalar(size))
      .setPosition(x - this.width / 2, above, (y - this.height / 2) / up);
  }
  private yaw(a: number) {
    a -= this.portrait ? Math.PI / 2 : 0;
    return -Math.atan2(Math.sin(a) / up, Math.cos(a));
  }
  private child(x: number, y: number, z: number, yaw = 0, tilt = 0, roll = 0) {
    m.makeRotationFromEuler(orient.set(roll, yaw, tilt, 'YZX')).setPosition(x, y, z);
    this.frames[this.level + 1]!.multiplyMatrices(this.frames[this.level]!, m);
    this.level++;
  }
  private pop() {
    this.level--;
  }
  private put(
    b: Parts,
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tilt = 0,
    yaw = 0,
    roll = 0,
  ) {
    m.makeRotationFromEuler(orient.set(roll, yaw, tilt, 'YZX'))
      .scale(scale.set(w, h, d))
      .setPosition(x, y, z);
    this.draw(b, c);
  }
  private draw(batch: Parts, c: number) {
    m.premultiply(this.frames[this.level]!);
    const paint = pigment(c);
    batch.add(m, this.bright ? this.scratch.copy(paint).lerp(pigment(0xff5b22), this.bright) : paint);
  }
  private bar(
    c: number,
    x1: number,
    y1: number,
    z1: number,
    x2: number,
    y2: number,
    z2: number,
    r: number,
    b = this.cubes,
  ) {
    vec.set(x2 - x1, y2 - y1, z2 - z1);
    const length = vec.length();
    rot.setFromUnitVectors(xaxis, vec.normalize());
    m.compose(vec.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2), rot, scale.set(length, r, r));
    this.draw(b, c);
  }
  private shield(x: number, y: number, z: number, friendly: boolean, size = 1) {
    const c = friendly ? green : 0x591e17;
    this.child(x, y, z, 0.27, 0.11);
    this.put(this.cylinders, friendly ? gold : steel, 0, 0, 0, 11 * size, 2.6, 11 * size, Math.PI / 2);
    this.put(this.beams, c, 1.5, 0, 0, 9.7 * size, 1.4, 9.7 * size, Math.PI / 2);
    this.put(this.plates, friendly ? gold : steel, 2.3, 0, 0, 1.1, 17 * size, 1.6);
    this.put(this.shiny, edge, 2.8, 0, 0, 2.1, 3.8, 3.8);
    this.pop();
  }
  private warrior(kind: number, phase: number, walk: number, strike: number, seed: number) {
    const ally = kind < 0,
      chief = kind === 4,
      heavy = kind === 2 || chief;
    const suit = ally
      ? green
      : chief
        ? 0x901521
        : heavy
          ? 0x302929
          : kind === 1
            ? 0xb65a27
            : [0x691628, 0x743724, 0x4a2d24][seed % 3]!;
    const trim = ally ? gold : chief ? 0xca6233 : heavy ? steel : 0x75635c;
    const bob = Math.cos(phase * 2) * walk;
    const rider = kind === -2,
      archer = kind === -3;
    for (const s of [-1, 1]) {
      const step = walk * s * Math.sin(phase),
        lift = Math.max(0, s * walk * Math.cos(phase));
      const ankle = rider ? 2 : step * 8;
      this.bar(dark, 0, 18 + bob, s * 4, 4 + step * 4, 10 + lift * 3, s * (rider ? 9 : 4), 6);
      this.bar(
        bark,
        4 + step * 4,
        10 + lift * 3,
        s * (rider ? 9 : 4),
        ankle,
        3 + lift * 6,
        s * (rider ? 10 : 4),
        5.2,
      );
      this.put(this.cubes, dark, ankle + 1.6, 2.2 + lift * 6, s * (rider ? 10 : 4), 8, 4, 5);
    }
    this.child(0, 17 + bob, 0, 0, -0.12 - walk * 0.14 - 0.34 * strike);
    this.put(this.tapered, suit, 0, 0, 0, 9, 12, 8);
    this.put(this.tapered, heavy ? iron : suit, 0.5, 10, 0, 9, 15, 10, Math.PI);
    this.put(this.cylinders, trim, 0, 4, 0, 8.7, 2.1, 9.7);
    this.put(this.shiny, iron, 1, 12, 0, 7.6, 7.2, 9);
    this.put(this.cubes, suit, -7, 7, -0.5, 3.5, 23, 16, -0.28 - 0.16 * walk);
    this.put(this.cylinders, chief ? gold : steel, 0, 16, 0, 8.3, 1.2, 9.3);
    this.put(this.plates, gold, 7.85, 8, 0, 1.8, 2.4, 3);
    for (const s of [-1, 1]) {
      this.put(
        this.cubes,
        ally ? green : 0x903022,
        -8,
        2,
        s * 5,
        3,
        17,
        7,
        -0.45 - 0.27 * Math.cos(phase * 0.5) * walk,
      );
      if (heavy) this.put(this.plates, chief ? gold : steel, -9, 4, s * 6, 2.4, 21, 1.1, -0.38);
    }
    if (chief || (rider && seed === 0) || (kind === 0 && seed % 6 === 0)) {
      this.put(this.beams, bark, -6, 32, 8, 1.05, 62, 1.05);
      this.put(this.cones, gold, -6, 67, 8, 2, 9, 2);
      for (let q = 0; q < 7; q++) {
        const flutter = Math.sin(this.t * 6 - q * 0.6 + seed);
        this.put(
          this.cubes,
          q === 2 || q === 5 ? gold : ally ? green : red,
          -7 - 3 * q,
          53 + flutter,
          8 + flutter * 2,
          4,
          16 - q * 0.82,
          1,
          0.05 * flutter,
        );
      }
    }
    this.put(this.round, ally ? 0xbe855c : 0x564738, 2, 21, 0, 5.8, 6.1, 5.3);
    this.put(this.shiny, ally ? steel : iron, 1, 24, 0, 7.1, 6.8, 6.8);
    this.put(this.cylinders, trim, 1, 23, 0, 7.15, 1.6, 7);
    this.put(this.plates, trim, 7.3, 21, 0, 1.25, 8, 1.7);
    if (!ally) this.put(this.cones, steel, -1, 31, 0, 2.7, 7, 2.7, 0.26);
    if (ally) this.put(this.round, green, -3, 31, 0, 7, 2.6, 2.7, 0.27);
    for (const s of [-1, 1]) {
      this.put(this.shiny, trim, 0.6, 15, 9 * s, 5.6, 4.7, 5.2);
      if (!ally) this.put(this.glow, 0xff581e, 7.6, 21, s * 2.7, 1.05, 0.86, 1);
      if (heavy) {
        this.put(this.cones, edge, 1, 21, 11 * s, 2.1, 7, 2.1, 0, 0, s * 0.27);
        if (chief) this.put(this.cones, 0xbda577, -1, 29, s * 7, 3.3, 14, 3.1, 0.38, 0, s * 0.52);
      }
      const sway = s * walk * Math.sin(phase);
      this.bar(suit, 0, 14, 10 * s, 1 - sway * 3, 6, 11 * s, 5.3);
      const hand = 9 - sway * 4 + strike * 3;
      this.bar(trim, 1 - sway * 3, 6, 11 * s, hand, 8 + strike * 4, 11 * s, 4.3);
      if (archer && s === 1) {
        this.bar(bark, 14, 9, 9, 8, 25, 9, 1.8);
        this.bar(bark, 14, 9, 9, 8, -6, 9, 1.8);
        this.bar(white, 8, 25, 9, 8, -6, 9, 0.7);
      } else if (archer) {
        this.bar(wood, -4, 10, -10, -9, 28, -10, 5);
      } else if (s === 1 && kind !== 1) this.shield(hand + 1, 9, 11, ally, heavy ? 1.18 : 1);
      else {
        this.child(hand, 8 + strike * 4, s * 11, 0, (ally ? -0.38 : -0.71) - strike * 1.03 + sway * 0.17);
        if (heavy || ally) {
          this.put(this.beams, oak, 0, 7, 0, 1.22, ally ? 52 : 39, 1.22);
          if (ally) this.put(this.cones, edge, 0, 36, 0, 2.6, 10, 2.6);
          else this.put(this.plates, steel, 2, 23, 0, 13, 9, 3, -0.17);
        } else {
          this.put(this.plates, steel, 0, 10, 0, 3.1, 27, 1.9);
          this.put(this.plates, gold, 0, 0, 0, 8, 1.4, 2.5);
          this.put(this.cones, edge, 0, 25, 0, 1.9, 5, 1.8);
        }
        this.pop();
      }
    }
    this.pop();
  }
  private ram(stride: number, attack: number) {
    this.put(this.cubes, bark, 0, 16, 0, 72, 8, 36);
    for (const s of [-1, 1]) {
      for (const x of [-23, 23]) {
        this.put(this.beams, iron, x, 10, 19 * s, 10, 5, 10, 0, 0, Math.PI / 2);
        this.put(this.cylinders, steel, x, 10, 22 * s, 3, 2, 3, 0, 0, Math.PI / 2);
        this.bar(wood, x, 10, 22 * s, x + 8 * Math.cos(stride), 10 + 8 * Math.sin(stride), 22 * s, 2.6);
        this.bar(oak, x, 14, 15 * s, x, 43, 0, 4.7);
      }
      this.put(this.plates, iron, 0, 38, 10 * s, 75, 3, 28, 0, 0, s * 0.66);
      for (const x of [-32, -12, 12, 32])
        this.put(this.plates, steel, x, 40, 10 * s, 3, 2, 28, 0, 0, s * 0.66);
      this.put(this.cubes, red, 0, 23, 18 * s, 15, 14, 2);
    }
    this.put(this.beams, wood, 12 + attack * 15, 23, 0, 6.4, 92, 6.4, Math.PI / 2);
    this.put(this.cones, steel, 58 + attack * 15, 23, 0, 8, 21, 8, -Math.PI / 2);
  }
  private horse(phase: number, seed: number) {
    const coat = [0x74452a, 0x402419, 0xc7b392, 0x3e302e][seed % 4]!;
    for (const s of [-1, 1])
      for (const x of [-1, 1]) {
        const a = phase + s * 0.76 + x * 1.74,
          foot = x * 14 + Math.cos(a) * 15;
        const hoof = 3 + Math.max(0, Math.sin(a)) * 13;
        const knee = foot * 0.48 + 10 * x + 4;
        this.bar(coat, x * 15, 29, 6 * s, knee, 15 + hoof * 0.4, 6 * s, 6);
        this.bar(coat, knee, 15 + hoof * 0.4, 6 * s, foot, hoof, 6 * s, 4);
        this.put(this.cubes, dark, foot, hoof, 6 * s, 6, 4, 5);
      }
    this.child(0, 29 + Math.sin(phase * 2) * 2, 0);
    this.put(this.round, coat, 0, 1, 0, 24, 10.5, 10);
    this.put(this.round, coat, 19, 10, 0, 8.8, 17, 7.4, -0.54);
    this.put(this.round, coat, 30, 18, 0, 11, 6, 6, -0.59);
    this.put(this.round, dark, 14, 14, 0, 5, 14, 6, -0.6);
    this.put(this.round, dark, -28, -4 + Math.sin(phase) * 2, 0, 14, 4, 4, 0.5);
    for (const s of [-1, 1]) this.put(this.cones, dark, 27, 26, 4 * s, 2.1, 6, 1.9);
    this.put(this.cubes, seed ? green : 0xb78a40, 0, 1, 0, 24, 15, 21);
    this.put(this.shiny, seed ? steel : gold, 30, 19, 0, 8.4, 7.1, 7, -0.64);
    this.put(this.cubes, gold, -7, 1, 0, 2.7, 15.2, 21.5);
    this.child(0, -6, 0);
    this.warrior(-2, phase, 0, 0.68, seed);
    this.pop();
    this.pop();
  }
  private tower(k: number, level: number, aim: number, recoil: number) {
    const r = k === 0 ? 30 : 36;
    const h = (k === 0 ? 70 : 44) + level * 6;
    for (let z = 0; z < 4; z++) {
      const a = Math.PI * 0.5 * z;
      this.child(0, 0, 0, a);
      for (let i = 0; i < 5; i++) {
        const c = [0x655f57, 0x817566, 0x524e4b, 0x847b69, 0x736e60][(z * 2 + i) % 5]!;
        for (let j = 0; j < 4; j++) {
          const width = (r * 2 - i * 1.9) / 4;
          this.put(
            this.cubes,
            (i + j) % 3 === 1 ? 0xa39477 : c,
            r * (0.94 - i * 0.036),
            i * 4.4 + 2,
            (j - 1.5) * width,
            7.5,
            4.14,
            width - 0.6,
          );
        }
      }
      this.put(this.cubes, oak, r * 0.75, h * 0.5, r * 0.75, 7, h, 7);
      this.bar(wood, r * 0.79, 16, -r * 0.78, r * 0.78, h - 6, r * 0.78, 5);
      this.bar(wood, r * 0.79, 16, r * 0.78, r * 0.78, h - 6, -r * 0.78, 5);
      this.put(this.cubes, bark, r * 0.77, h - 7, 0, 8, 8, r * 2);
      this.put(this.plates, level >= 2 ? gold : iron, r * 0.81, h - 6, 0, 7, 2.5, r * 2);
      for (let i = -2; i <= 2; i++) this.put(this.cubes, oak, r, h + 4, i * r * 0.43, 5, 13, 4.6);
      this.put(this.cubes, wood, r, h + 11, 0, 4, 3.6, r * 2);
      this.put(this.cubes, green, r + 3, h - 4, 0, 1, 30, 17);
      this.put(this.plates, gold, r + 3.8, h - 16, 0, 1, 2.6, 17);
      this.put(this.cylinders, iron, r + 1, h + 11, r - 2, 3.6, 6, 3.6);
      this.put(this.glow, 0xff9632, r + 1, h + 15, r - 2, 2.5, 4 + Math.sin(this.t * 8 + z), 2.4);
      this.put(this.plates, gold, r + 4, h - 1, 0, 1, 13, 6, 0, 0, 0.56);
      if (level > 1) {
        this.put(this.cylinders, steel, r, h + 10, r, 4, 19, 4);
        this.put(this.cones, level === 3 ? gold : steel, r, h + 24, r, 4.5, 11, 4.5);
      }
      this.pop();
    }
    for (let i = -4; i <= 4; i++)
      this.put(this.cubes, i % 2 ? 0x9a6c45 : 0x70472c, i * r * 0.23, h, 0, r * 0.224, 4, r * 2);
    this.child(0, h + 1, 0, aim);
    if (k === 0) {
      for (const side of [-1, 1]) {
        this.put(this.cubes, oak, -r * 0.63, 22, side * r * 0.75, 4.6, 46, 4.6);
        this.put(this.cubes, oak, r * 0.14, 22, side * r * 0.75, 4.6, 46, 4.6);
        for (let shingle = 0; shingle < 5; shingle++) {
          this.put(
            this.cubes,
            shingle % 2 ? 0x33474b : 0x34565b,
            -10,
            60 - 3.7 * shingle,
            side * (3 + 6 * shingle),
            45,
            3.7,
            8,
            0,
            0,
            side * 0.54,
          );
        }
        this.bar(gold, 12, 61, 0, 12, 43, side * 33, 2.8);
      }
      this.put(this.cylinders, gold, -9, 61, 0, 2.4, 51, 2.4, Math.PI / 2);
      this.child(11, 0, 0, 0, -recoil * 0.35);
      this.warrior(-3, 0, 0, 0.31, 0);
      this.pop();
    } else if (k === 1) {
      this.put(this.cylinders, dark, 0, 8, 0, 13, 15, 13);
      this.child(-recoil * 8, 18, 0, 0, 0.17);
      this.put(this.cubes, bark, 0, 0, 0, 72, 9, 11);
      for (const s of [-1, 1]) {
        this.bar(wood, 15, 0, 0, 3, 0, 34 * s, 5);
        this.bar(white, 3, 1, 34 * s, -28 + recoil * 40, 1, 0, 1.4);
        this.put(this.plates, gold, 9, 0, 16 * s, 7, 7, 3);
      }
      this.put(this.plates, steel, 16, 6, 0, 46, 3, 3);
      this.put(this.cones, edge, 40, 6, 0, 4, 11, 4, -Math.PI / 2);
      this.pop();
    } else {
      for (const s of [-1, 1]) {
        this.bar(wood, -19, 0, s * 13, 1, 29, s * 13, 7);
        this.bar(wood, 21, 0, s * 13, 1, 29, s * 13, 7);
        this.put(this.cylinders, steel, 0, 25, s * 14, 5, 7, 5, 0, 0, Math.PI / 2);
      }
      this.child(0, 24, 0, 0, 0.83 - recoil * 1.6);
      this.put(this.cubes, bark, 0, 6, 0, 6, 60, 8);
      this.put(this.beams, iron, 0, 36, 0, 11, 7, 11);
      if (recoil < 0.64) {
        this.put(this.shiny, iron, 0, 41, 0, 9, 9, 9);
        this.put(this.glow, 0xff891c, 0, 46, 0, 7, 7, 7);
      }
      this.pop();
    }
    this.pop();
    this.put(this.beams, oak, -r, h + 27, -r, 1.7, 79, 1.7);
    for (let i = 0; i < 6; i++)
      this.put(
        this.cubes,
        i === 2 ? gold : green,
        -r - 3 - i * 4,
        h + 54,
        -r + Math.sin(this.t * 5 + i) * 2.1,
        4.8,
        22 - i * 1.35,
        2,
      );
  }
  private rampart() {
    // Individual blocks topple out onto the field at the southern breach.
    this.frame(breachSite, -0.39);
    const stones = [0x4e5050, 0x6a6b63, 0x696453, 0x5d5b52, 0x474843, 0x737167];
    for (let i = -6; i <= 6; i++) {
      const x = i * 16;
      for (let j = 0; j <= 5; j++) {
        if (j === 5 && i % 2 !== 0) continue;
        const n = (i + 6) * 6 + j;
        const broken = Math.abs(i) < 3 || (Math.abs(i) === 3 && j >= 3);
        const u = broken
          ? clamp((this.t - breachTime - 0.035 * Math.abs(i)) / (0.61 + 0.2 * Math.cos(n)))
          : 0;
        const h = j * 8 + 4;
        const y = h + (3 - h) * u + 4 * u * (1 - u) * (19 + Math.sin(n * 2) * 16);
        const z = u * (Math.sin(n * 29) * 64 - 14);
        this.put(
          this.cubes,
          stones[(n * 5 + Math.floor(n / 5)) % 6]!,
          x + (j % 2) * 6 + u * 31 * Math.cos(n * 16),
          y,
          z,
          15.65,
          7.88,
          (j === 4 ? 25 : 22) - u * 10,
          3 * u * Math.sin(n * 54),
          3 * u * Math.sin(n),
          u * Math.cos(n * 15),
        );
      }
      if (Math.abs(i) === 5) {
        this.put(this.cubes, 0x514f47, x, 19, -13, 15, 37, 8);
        this.put(this.cubes, 0x605e58, x, 19, 13, 15, 37, 8);
        this.put(this.beams, iron, x, 44, 0, 6, 9, 6);
        this.put(this.glow, 0xffbc60, x, 51, 0, 4, 6 + Math.sin(this.t * 12), 4);
      }
    }
  }
  private enemy(e: Enemy, fall = 0) {
    const size = [1.34, 1.17, 1.48, 1.21, 1.83][e.kind]!;
    this.frame(e, e.angle, size);
    this.bright = Math.min(1, e.flash * 5) * (1 - fall);
    const attack = e.attack < 0.31 ? Math.sin((e.attack / 0.31) * Math.PI) : 0;
    if (fall) this.child(0, fall * 5, 0, fall * 0.4, fall * 1.5);
    if (e.kind === 3) this.ram(e.stride, attack);
    else this.warrior(e.kind, e.stride, e.s > 31 && !e.stun && !fall ? 1 : 0, attack, e.id);
    this.bright = 0;
  }
  render(b: Battle, fallen: { e: Enemy; life: number }[]) {
    this.t = b.clock;
    for (const batch of this.batches) batch.mesh.count = 0;
    this.rampart();
    const day = clamp((b.clock - 57) / 6);
    this.sun.intensity = 2.75 + day * 1.08;
    this.sky.intensity = 1.82 + day * 0.34;
    for (const t of b.towers)
      if (t) {
        this.frame(t, 0.17, 1.2);
        this.tower(t.kind, t.level, this.yaw(t.aim) - this.yaw(0.17), Math.sin((t.fire / 0.32) * Math.PI));
      }
    for (const item of fallen) this.enemy(item.e, clamp(item.life * 4.1));
    for (const e of b.enemies) this.enemy(e);
    if (b.charge >= 0)
      for (let i = 0; i < 12; i++) {
        const n = b.charge - (i % 3) * 13 - Math.floor(i / 3) * 85;
        if (n < 0 || n > road.length - 1) continue;
        const p = position(n, ((i % 3) - 1) * 34);
        this.frame(p, p.angle + Math.PI, i === 0 ? 1.39 : 1.13);
        this.horse(this.t * 13 + i * 1.51, i);
      }
    if (b.shield > 0)
      for (let i = 0; i < 7; i++) {
        const p = position(wall - 24 - (i % 2) * 30, (i - 3) * 16);
        this.frame(p, p.angle + Math.PI, 1.12);
        this.warrior(-1, 0, 0, 0.5 + 0.5 * Math.sin(i + this.t * 6), i);
      }
    for (const batch of this.batches) batch.upload();
    this.renderer.render(this.scene, this.cam);
  }
}
