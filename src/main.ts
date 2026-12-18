import './style.css';
import { translator, languageKey, savedLanguage, type Language, type Message } from './locale';
import {
  createIcons,
  createElement,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  Pause,
  Plus,
  Minus,
  Swords,
  Coins,
  Flag,
  Castle,
  Trophy,
  Users,
  BookOpen,
  Play,
  RotateCcw,
  X,
  BowArrow,
  Crosshair,
  Flame,
  ChevronsUp,
  Hammer,
} from 'lucide';
import {
  Battle,
  type BattleEvent,
  type Pt,
  supplyCost,
  supplyTime,
  clamp,
  tick,
  places,
  W,
  H,
  arms,
  heroes,
  timeString,
  price,
  damage,
  radius,
  point,
} from './battle';
import { Effects, sparks, drawTrail } from './effects';
import { Sound } from './sound';
import type { Army } from './army';
createIcons({
  icons: {
    Volume2,
    Maximize,
    Pause,
    Plus,
    Minus,
    Swords,
    Coins,
    Flag,
    Castle,
    Trophy,
    Users,
    BookOpen,
    Play,
    RotateCcw,
    X,
  },
});
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const dlg = (id: string) => $<HTMLDialogElement>(id);
const btn = (id: string) => $<HTMLButtonElement>(id);
function text(id: string, msg: string) {
  const e = $(id);
  if (e.textContent !== msg) e.textContent = msg;
}
const game = $('game'),
  viewport = $('viewport'),
  board = $('board'),
  shop = $('shop'),
  toast = $('broadcast');
const sfx = new Sound(),
  embers = sparks($<HTMLCanvasElement>('embers'));
let b = new Battle(),
  army: Army | undefined;
const fx = new Effects($<HTMLCanvasElement>('fx'));
let phase: 'menu' | 'loading' | 'plan' | 'live' | 'end' = 'menu';
let speed = 1,
  selected = -1,
  notice = 0,
  best = 0,
  elapsed = 0,
  previous = 0,
  acc = 0,
  dirty = false;
let portrait = false,
  z = 1,
  scale = 1,
  offsetX = 0,
  offsetY = 0,
  panX = 0,
  panY = 0;
const playing = () => phase === 'plan' || phase === 'live';
const paused = () => !!document.querySelector('dialog[open]');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let language = savedLanguage();
let tr = translator(language);
let recordSet = false;
const statKey = 'march.best.18';
try {
  best = Number(localStorage.getItem(statKey)) || 0;
} catch {}
function record() {
  $('record').hidden = !best;
  text('best', timeString(best));
}
record();
function face(el: HTMLElement, index: number) {
  el.style.setProperty('--x', (index % 3) * 50 + '%');
  el.style.setProperty('--y', Math.floor(index / 3) * 100 + '%');
}
const orders: HTMLButtonElement[] = [];
function renderCommanders() {
  $('members').replaceChildren();
  $('commanders').replaceChildren();
  orders.length = 0;
  heroes.forEach((hero, i) => {
    const member = document.createElement('div');
    member.className = 'member';
    member.innerHTML =
      '<i class="portrait"></i><div><small>' +
      tr(`${hero.name}Title`) +
      '</small><b>' +
      hero.name +
      ' · ' +
      tr(`${hero.name}Power`) +
      '</b>' +
      tr(`${hero.name}Desc`) +
      '</div>';
    face(member.querySelector('i')!, i);
    $('members').append(member);
    if (i === 5) return;
    const order = document.createElement('button');
    order.innerHTML =
      '<i class="portrait"><u hidden></u><kbd>' +
      (i + 1) +
      '</kbd></i><span>' +
      tr(`${hero.name}Power`) +
      '</span>';
    order.title = hero.name + ' · ' + tr(`${hero.name}Desc`) + ' ' + tr('cooldown') + ' ' + hero.cool + ' s.';
    order.setAttribute('aria-label', order.title);
    face(order.querySelector('i')!, i);
    order.onclick = () => orderHero(i);
    orders.push(order);
    $('commanders').append(order);
  });
}
type Notice = { title: Message; note: Message; prefix: string; suffix: string };
let currentNotice: Notice | undefined;
function renderNotice() {
  if (!currentNotice) return;
  const { title, note, prefix, suffix } = currentNotice;
  text('event', prefix + tr(title) + suffix);
  text('description', tr(note));
}
function announce(title: Message, note: Message, faceIndex = -1, seconds = 3.1, prefix = '', suffix = '') {
  currentNotice = { title, note, prefix, suffix };
  renderNotice();
  $('face').hidden = faceIndex === -1;
  if (faceIndex !== -1) face($('face'), faceIndex);
  toast.hidden = false;
  notice = seconds;
}
function orderHero(i: number) {
  if (phase !== 'live' || paused() || b.cool[i]! > 0) return;
  closeShop();
  if (b.use(i)) {
    const h = heroes[i]!;
    announce(`${h.name}Power`, `${h.name}Desc`, i, 2.25, h.name + ' · ');
  } else if (i === 2) announce('intact', 'saveRepair', 2, 1.8);
  else if (i === 0) announce('charging', 'waitCharge', 0, 1.8);
  else announce('clear', 'waitEnemy', 1, 1.8);
}
function handle(e: BattleEvent) {
  fx.handle(e);
  sfx.play(e.name, fx.project(e).x * (portrait ? W / H : 1));
  if (!reducedMotion.matches && (e.name === 'break' || e.name === 'gate')) {
    const amount = e.name === 'break' ? 4 : 1.6;
    viewport.animate(
      [0, -1, 0.86, -0.6, 0.33, 0].map((n) => ({ translate: n * amount * 0.6 + 'px ' + n * amount + 'px' })),
      { duration: 285 },
    );
  }
  switch (e.name) {
    case 'wave':
      if (e.value === 1) announce('approach', 'hold', 3);
      else if (e.value === 2) announce('ram', 'bend', 2);
      else if (notice <= 0) announce('wave', 'nextWave', -1, 1.8, '', ' ' + b.wave);
      break;
    case 'chief':
      announce('chief', 'armor', 5);
      break;
    case 'warning':
      announce('cracks', 'reinforce', 4, 3.8);
      break;
    case 'break':
      announce('breach', 'shortcut', 4, 1.8);
      break;
    case 'dawn':
      announce('dawn', 'reward', 0, 5);
      break;
  }
}
const positions = places.map((_, slot) => {
  const e = document.createElement('button');
  e.className = 'site';
  e.append(createElement(Plus));
  $('places').append(e);
  e.onclick = () => {
    if (!dragged) openShop(slot);
  };
  return e;
});
function hud() {
  text('hp', String(b.gate));
  text('gold', String(b.gold));
  text('wave', String(Math.max(1, b.wave)));
  text('goal', b.dawn ? tr('survival') : tr('untilDawn'));
  text('timer', timeString(b.dawn ? b.clock : Math.ceil(60 - b.clock)));
  $('health').style.width = b.gate + '%';
  $('health').style.background = b.gate < 36 ? '#fe6543' : '';
  board.classList.toggle('day', b.dawn);
  board.classList.toggle('breached', b.breachOpen);
  if (phase === 'plan') text('buildTip', b.towers.some(Boolean) ? tr('ready') : tr('buildTip'));
  for (const [i, el] of orders.entries()) {
    const n = Math.ceil(b.cool[i]!);
    const tag = el.querySelector('u')!;
    tag.hidden = n === 0;
    if (tag.textContent !== String(n)) tag.textContent = String(n);
    el.disabled = n !== 0;
    el.classList.toggle(
      'active',
      i === 0 ? b.charge >= 0 : i === 3 ? b.boost > 0 : i === 4 ? b.shield > 0 : false,
    );
  }
  for (const [i, t] of b.towers.entries()) {
    if (t?.level !== 3) continue;
    const el = positions[i]!;
    el.classList.toggle('supplied', t.reserve > 0);
    const tag = el.querySelector('span')!,
      label = t.reserve > 0 ? 'III · ' + Math.ceil(t.reserve) + ' s' : 'III';
    if (tag.textContent !== label) tag.textContent = label;
  }
  if (selected >= 0) {
    const t = b.towers[selected];
    if (
      t?.level === 3 &&
      (!!$('offers').querySelector('.reserve') !== t.reserve > 0 ||
        !!$('offers').querySelector('.night') === b.dawn)
    ) {
      const i = selected;
      closeShop();
      openShop(i);
    } else refreshPrices();
  }
}
function placeUI() {
  positions.forEach((el, i) => {
    const t = b.towers[i];
    const p = fx.project(places[i]!);
    el.style.left = p.x * scale + 'px';
    el.style.top = p.y * scale + 'px';
    el.classList.toggle('built', !!t);
    el.classList.toggle('supplied', !!t?.reserve);
    const title = t
      ? tr(arms[t.kind]!.type) + ', ' + tr('level') + ' ' + t.level
      : tr('site') + ' ' + (i + 1);
    el.title = title;
    el.setAttribute('aria-label', title);
    if (t) el.innerHTML = '<span>' + ['I', 'II', 'III'][t.level - 1] + '</span>';
    else el.replaceChildren(createElement(Plus));
  });
}
function closeShop() {
  selected = -1;
  shop.hidden = true;
  $('range').hidden = true;
  for (const el of positions) el.classList.remove('selected');
}
function range(size: number) {
  const circle = $('range');
  if (selected < 0 || !size) {
    circle.hidden = true;
    return;
  }
  const p = fx.project(places[selected]!);
  circle.hidden = false;
  Object.assign(circle.style, {
    width: 2 * size * scale + 'px',
    height: 2 * size * scale + 'px',
    left: p.x * scale + 'px',
    top: p.y * scale + 'px',
  });
}
function positionShop() {
  if (selected < 0) return;
  const r = positions[selected]!.getBoundingClientRect();
  const sw = shop.offsetWidth,
    sh = shop.offsetHeight;
  const right = r.right + 17,
    left = r.left - sw - 17;
  const beside = right + sw < innerWidth - 8 ? right : left > 8 ? left : -1;
  const top = beside < 0 ? (r.top > innerHeight * 0.54 ? r.top - sh - 14 : r.bottom + 14) : r.top - sh * 0.41;
  shop.style.top = clamp(top, 33, innerHeight - sh - 8) + 'px';
  shop.style.left = (beside < 0 ? (innerWidth - sw) / 2 : beside) + 'px';
}
function refreshPrices() {
  shop.querySelectorAll<HTMLButtonElement>('[data-cost]').forEach((el) => {
    el.disabled = +el.dataset.cost! > b.gold;
  });
}
const badges = [BowArrow, Crosshair, Flame, ChevronsUp, Hammer];
function offer(id: number, title: string, info: string, cost: number, r: number, fn: () => boolean) {
  const el = document.createElement('button');
  el.innerHTML =
    '<strong>' +
    title +
    '<small>' +
    info +
    '</small></strong><i>' +
    (cost < 0 ? '+' : '') +
    Math.abs(cost) +
    '</i>';
  el.prepend(createElement(badges[id]!));
  el.querySelector('i')!.append(createElement(Coins));
  el.dataset.cost = String(cost);
  el.onpointerenter = el.onfocus = () => range(r);
  el.onclick = () => {
    if (fn()) {
      closeShop();
      placeUI();
      dirty = true;
      hud();
    }
  };
  $('offers').append(el);
}
function openShop(i: number) {
  if (!playing() || paused()) return;
  if (i === selected) {
    closeShop();
    return;
  }
  closeShop();
  selected = i;
  toast.hidden = true;
  notice = 0;
  positions[i]!.classList.add('selected');
  $('offers').replaceChildren();
  shop.hidden = false;
  const t = b.towers[i];
  text('shopTitle', t ? tr(arms[t.kind]!.type) + ' · ' + ['I', 'II', 'III'][t.level - 1] : tr('build'));
  if (t) {
    $('offers').innerHTML =
      '<p>' +
      tr('damage') +
      ' ' +
      damage(t) +
      ' · ' +
      tr('range') +
      ' ' +
      radius(t) +
      '<br>' +
      tr('kills') +
      ' ' +
      t.kills +
      '</p>';
    if (t.level < 3)
      offer(
        3,
        tr('upgrade'),
        tr('damage') +
          ' ' +
          damage({ ...t, level: t.level + 1 }) +
          ' · ' +
          tr('range') +
          ' ' +
          (radius(t) + 23),
        price(t),
        radius(t) + 23,
        () => b.improve(i),
      );
    else if (!b.dawn) $('offers').innerHTML += '<p class="night">' + tr('unlock') + '</p>';
    else if (t.reserve > 0) $('offers').innerHTML += '<p class="reserve">' + tr('burning') + '</p>';
    else
      offer(2, tr('supply'), tr('boost') + ' ' + supplyTime + ' s.', supplyCost, radius(t), () =>
        b.supply(i),
      );
    offer(
      4,
      b.wave ? tr('sell') : tr('undo'),
      b.wave ? tr('partial') : tr('refund'),
      -b.salvage(t),
      radius(t),
      () => b.sell(i),
    );
    range(radius(t));
  } else {
    arms.forEach((arm, k) =>
      offer(k, tr(arm.type), tr(`${arm.type}Tip`), arm.price, arm.range, () => b.build(i, k)),
    );
    range(arms[0].range);
  }
  refreshPrices();
  positionShop();
}
$('dismiss').onclick = closeShop;
function transform() {
  const width = (portrait ? H : W) * scale * z,
    height = (portrait ? W : H) * scale * z;
  panX = clamp(panX, -Math.max(0, (width - innerWidth) / 2), Math.max(0, (width - innerWidth) / 2));
  panY = clamp(panY, -Math.max(0, (height - innerHeight) / 2), Math.max(0, (height - innerHeight) / 2));
  offsetX = (innerWidth - width) / 2 + panX;
  offsetY = (innerHeight - height) / 2 + panY;
  board.style.transform = 'translate(' + offsetX + 'px,' + offsetY + 'px) scale(' + z + ')';
  viewport.classList.toggle('zoomed', z > 1);
  btn('zoomOut').disabled = z <= 1;
  btn('zoomIn').disabled = z >= 2.25;
  positionShop();
}
function zoom(factor: number, x = innerWidth / 2, y = innerHeight / 2) {
  const before = z;
  z = clamp(z * factor, 1, 2.25);
  const ratio = z / before;
  panX = panX * ratio + (x - innerWidth / 2) * (1 - ratio);
  panY = panY * ratio + (y - innerHeight / 2) * (1 - ratio);
  closeShop();
  transform();
}
function resize() {
  if (!army) return;
  portrait = innerWidth < innerHeight * 0.93;
  const w = portrait ? H : W,
    h = portrait ? W : H;
  // Leave enough room to reach the outer build sites on short phones.
  const availableHeight = portrait ? Math.min(innerHeight * 0.93, innerHeight - 100) : innerHeight * 1.04;
  scale = Math.min(innerWidth / w, availableHeight / h);
  const width = w * scale,
    height = h * scale;
  board.classList.toggle('tall', portrait);
  board.style.width = width + 'px';
  board.style.height = height + 'px';
  army.resize(portrait, width, height);
  fx.resize(portrait, width, height);
  closeShop();
  placeUI();
  transform();
  dirty = true;
  if (playing()) render();
}
window.addEventListener('resize', resize);
$('zoomIn').onclick = () => zoom(1.42);
$('zoomOut').onclick = () => zoom(1 / 1.42);
viewport.onwheel = (e) => {
  e.preventDefault();
  zoom(e.deltaY < 0 ? 1.18 : 1 / 1.18, e.clientX, e.clientY);
};
let dragged = false;
const fingers = new Map<number, Pt>();
viewport.onpointerdown = (e) => {
  if (e.button !== 0) return;
  if (!(e.target as Element).closest('.site')) closeShop();
  if (!fingers.size) dragged = false;
  fingers.set(e.pointerId, point(e.clientX, e.clientY));
};
viewport.onpointermove = (e) => {
  const p = fingers.get(e.pointerId);
  if (!p) return;
  const x = e.clientX,
    y = e.clientY;
  if (fingers.size > 1) {
    const other = [...fingers.values()].find((t) => t !== p)!;
    const d = Math.hypot(p.x - other.x, p.y - other.y);
    if (d > 2) zoom(Math.hypot(x - other.x, y - other.y) / d, (x + other.x) / 2, (y + other.y) / 2);
    dragged = true;
  } else if (z > 1 && (dragged || Math.hypot(x - p.x, y - p.y) > 4)) {
    viewport.setPointerCapture(e.pointerId);
    dragged = true;
    closeShop();
    panX += x - p.x;
    panY += y - p.y;
    transform();
  } else return;
  p.x = x;
  p.y = y;
};
window.onpointerup = window.onpointercancel = (e) => {
  fingers.delete(e.pointerId);
};
function changeSpeed() {
  speed = speed === 1 ? 2 : 1;
  text('speed', speed + '×');
}
$('speed').onclick = changeSpeed;
function closePanels() {
  document.querySelectorAll<HTMLDialogElement>('dialog[open]').forEach((d) => d.close());
}
async function plan() {
  if (phase === 'loading') return;
  closePanels();
  closeShop();
  phase = 'loading';
  sfx.start();
  if (!army) {
    textPlay(tr('loading'));
    try {
      const [{ Army }] = await Promise.all([import('./army'), $<HTMLImageElement>('terrain').decode()]);
      army = new Army($<HTMLCanvasElement>('soldiers'));
      drawTrail($<HTMLCanvasElement>('shortcut'));
    } catch (e) {
      console.error(e);
      phase = 'menu';
      sfx.stop();
      dlg('error').showModal();
      return;
    } finally {
      textPlay(tr('play'));
    }
  }
  b = new Battle();
  phase = 'plan';
  acc = 0;
  z = 1;
  panX = panY = 0;
  elapsed = 0;
  previous = performance.now();
  speed = 1;
  text('speed', '1×');
  board.classList.remove('breached', 'day');
  fx.reset();
  sfx.play('horn');
  $('home').hidden = true;
  game.hidden = false;
  game.classList.remove('live');
  $('prepare').hidden = false;
  $('commanders').hidden = true;
  notice = 0;
  toast.hidden = true;
  resize();
  hud();
  dirty = true;
}
function textPlay(v: string) {
  $('play').querySelector('span')!.textContent = v;
}
function start() {
  if (phase !== 'plan') return;
  if (!b.towers.some(Boolean)) {
    announce('towerFirst', 'choose', 2, 3.4);
    return;
  }
  closeShop();
  phase = 'live';
  game.classList.add('live');
  $('prepare').hidden = true;
  $('commanders').hidden = false;
  fx.startBattle();
  b.step();
  previous = performance.now();
}
function finish() {
  phase = 'end';
  closeShop();
  sfx.stop();
  const n = Math.floor(b.clock);
  recordSet = n > best;
  if (recordSet) {
    best = n;
    try {
      localStorage.setItem(statKey, String(best));
    } catch {}
  }
  record();
  renderReport();
  dlg('end').showModal();
}
function renderReport() {
  text('outcome', b.dawn ? tr('survived') : tr('lost'));
  text('survival', timeString(b.clock));
  text(
    'report',
    tr('wave') +
      ' ' +
      b.wave +
      ' · ' +
      tr('kills') +
      ' ' +
      b.kills +
      '\n' +
      (recordSet ? tr('newRecord') : tr('best') + ' ' + timeString(best)),
  );
}
function home() {
  closePanels();
  closeShop();
  game.hidden = true;
  $('home').hidden = false;
  phase = 'menu';
  sfx.stop();
  record();
}
function pause() {
  if (!playing() || paused()) return;
  closeShop();
  sfx.stop();
  dlg('pauseBox').showModal();
}
function resume() {
  dlg('pauseBox').close();
  sfx.start();
  previous = performance.now();
}
function audio() {
  sfx.muted = !sfx.muted;
  if (sfx.muted) sfx.stop();
  else if (playing()) sfx.start();
  updateAudioButton();
}
function updateAudioButton() {
  const a = $('audio');
  a.replaceChildren(createElement(sfx.muted ? VolumeX : Volume2));
  a.title = sfx.muted ? tr('unmute') : tr('mute');
  a.setAttribute('aria-label', a.title);
}
$('audio').onclick = audio;
$('full').hidden = !document.fullscreenEnabled;
$('full').onclick = async () => {
  if (document.fullscreenElement) await document.exitFullscreen();
  else await document.documentElement.requestFullscreen().catch(() => {});
};
document.onfullscreenchange = updateFullscreenButton;
function updateFullscreenButton() {
  const el = $('full');
  el.replaceChildren(createElement(document.fullscreenElement ? Minimize : Maximize));
  el.title = document.fullscreenElement ? tr('exitFullscreen') : tr('fullscreen');
  el.setAttribute('aria-label', el.title);
}
$('help').onclick = $('pauseHelp').onclick = () => dlg('manual').showModal();
$('council').onclick = $('pauseRoster').onclick = () => dlg('roster').showModal();
$('pause').onclick = pause;
$('resume').onclick = resume;
$('play').onclick = $('retry').onclick = plan;
$('start').onclick = start;
dlg('pauseBox').oncancel = (e) => {
  e.preventDefault();
  resume();
};
dlg('end').oncancel = (e) => {
  e.preventDefault();
  home();
};
document
  .querySelectorAll<HTMLButtonElement>('.close')
  .forEach((el) => (el.onclick = () => el.closest('dialog')!.close()));
document.querySelectorAll<HTMLButtonElement>('.home').forEach((el) => (el.onclick = home));
document.onvisibilitychange = () => {
  if (document.hidden && phase === 'live') pause();
};
window.onkeydown = (e) => {
  if (
    e.repeat ||
    e.metaKey ||
    e.ctrlKey ||
    e.altKey ||
    (e.target instanceof Element && e.target.tagName === 'ADVENT-BADGE')
  )
    return;
  if (paused()) return;
  if (e.code === 'KeyM') audio();
  if (!playing()) return;
  if (e.code === 'Escape') {
    if (selected >= 0) closeShop();
    else pause();
    e.preventDefault();
  }
  if (e.code === 'Space' && !(e.target instanceof Element && e.target.closest('.languages'))) {
    e.preventDefault();
    pause();
  }
  if (e.key >= '1' && e.key <= '5') orderHero(Number(e.key) - 1);
  if (e.key === '+') zoom(1.4);
  if (e.key === '-') zoom(1 / 1.4);
};
function render() {
  if (dirty || phase === 'live') army!.render(b, fx.fallen);
  fx.draw(b, elapsed, phase === 'plan');
  dirty = false;
}
function loop(t: number) {
  requestAnimationFrame(loop);
  const dt = clamp((t - previous) / 1000, 0, 0.25);
  previous = t;
  if (paused()) return;
  if (phase === 'menu') {
    if (!reducedMotion.matches) embers(t / 1000);
    return;
  }
  if (!playing()) return;
  elapsed += dt;
  if (notice > 0) {
    notice -= dt;
    if (notice <= 0) toast.hidden = true;
  }
  if (phase === 'live') {
    acc += dt * speed;
    while (acc >= tick && !b.lost) {
      b.step();
      acc -= tick;
    }
    sfx.update(b);
  }
  for (const evt of b.events) handle(evt);
  b.events.length = 0;
  render();
  hud();
  if (b.lost) finish();
}

const picker = document.querySelector<HTMLElement>('#utils .languages')!;
for (const id of ['pauseBox', 'end']) $(id).append(picker.cloneNode(true));
const languageButtons = document.querySelectorAll<HTMLButtonElement>('.languages button');

function applyLanguage(next: Language) {
  language = next;
  tr = translator(next);
  document.documentElement.lang = next;
  document.querySelector<HTMLElement>('advent-badge')!.lang = next;
  document.title = tr('title') + ' · Tower defense';
  document.querySelector<HTMLMetaElement>('meta[property="og:title"]')!.content = document.title;
  document.querySelector<HTMLMetaElement>('meta[property="og:description"]')!.content = tr('social');
  document.querySelector<HTMLMetaElement>('meta[name="description"]')!.content = tr('description');
  for (const button of languageButtons) button.setAttribute('aria-pressed', String(button.lang === next));
  for (const el of document.querySelectorAll<HTMLElement>('[data-i18n]'))
    el.textContent = tr(el.dataset.i18n as Message);
  for (const el of document.querySelectorAll<HTMLElement>('[data-label]'))
    el.setAttribute('aria-label', tr(el.dataset.label as Message));
  for (const el of document.querySelectorAll<HTMLElement>('[data-title]'))
    el.title = tr(el.dataset.title as Message);
  updateAudioButton();
  updateFullscreenButton();
  renderCommanders();
  if (phase === 'loading') textPlay(tr('loading'));
  if (phase === 'end') renderReport();
  if (playing() || phase === 'end') {
    placeUI();
    if (selected >= 0) {
      const site = selected;
      closeShop();
      openShop(site);
    }
    hud();
    renderNotice();
  }
}

for (const button of languageButtons)
  button.onclick = () => {
    const next = button.lang === 'en' ? 'en' : 'pl';
    if (language === next) return;
    applyLanguage(next);
    try {
      localStorage.setItem(languageKey, next);
    } catch {
      /* Keep the choice for this visit. */
    }
  };
applyLanguage(language);
requestAnimationFrame(loop);
