import * as T from '../vendor/three.js';
import { makeScene, vec, smooth, clamp } from './core/shared.js';
import { navigator3D } from './core/controls.js';
import { ambience } from './core/sound.js';
import { makeSky } from './world/sky.js';
import { makeField } from './world/field.js';
import { makeCamp } from './world/fire.js';
import { makeLanterns } from './trail/lanterns.js';
import { subjects, notes } from './trail/ideas.js';

const $ = (id) => document.getElementById(id);
const on = (id, fn) => $(id).addEventListener('click', fn);
const setIcon = (id, s) =>
  $(id)
    .querySelector('use')
    .setAttribute('href', '#' + s);
const audio = ambience(),
  w = makeScene(),
  canvas = $('land'),
  atlas = $('atlas');
const { camera, scene } = w;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
let mode = 'intro',
  current = -1,
  topic = 0,
  controller,
  renderer,
  hintTimer,
  low = false;
const direction = vec(),
  beacons = [],
  tabs = [];
function tip(s, ms = 4200) {
  clearTimeout(hintTimer);
  $('hint').textContent = s;
  hintTimer = setTimeout(() => {
    $('hint').textContent = '';
  }, ms);
}
function setMode(next) {
  mode = next;
  document.body.dataset.mode = mode;
  $('home').hidden = mode === 'intro';
  $('start').hidden = mode !== 'intro';
  $('walk').hidden = mode !== 'walk';
  $('quiet').hidden = mode !== 'quiet';
  $('note').hidden = mode !== 'note';
  clearTimeout(hintTimer);
  $('hint').textContent = '';
  $('follow').querySelector('span').textContent =
    current < 0 ? '沿灯走' : current < 3 ? '下一盏灯' : '重走小径';
}
function enter() {
  setMode('walk');
  controller?.walk();
  tip('点地面行走  ·  拖动环顾  ·  点灯读问题', 5800);
}
function home() {
  if (!controller) {
    fallback();
    return;
  }
  current = -1;
  setMode('intro');
  controller.home();
}
function free() {
  if (camera.position.y > 4) controller?.visit(3, true);
  else controller?.cancel();
  setMode('walk');
  canvas.focus({ preventScroll: true });
}
function rest() {
  setMode('quiet');
  controller?.camp();
  tip('拖动看星空，轻点画面起身');
}
function showNote(i) {
  $('fallback').hidden = true;
  current = i;
  setMode('note');
  const [q, r, a, type] = notes[i];
  $('count').textContent = '0' + (i + 1) + ' / 04';
  $('question').textContent = q;
  $('riddle').textContent = r;
  $('answer').hidden = true;
  $('answer').querySelector('p').textContent = a;
  $('answer').querySelector('span').textContent = type;
  $('turn').textContent = '换个角度';
  $('previous').disabled = i === 0;
  $('next').querySelector('span').textContent = i === 3 ? (controller ? '回篝火' : '合上') : '下一盏';
  $('note').scrollTop = 0;
  controller?.visit(i);
  if (!$('note').contains(document.activeElement)) $('question').focus({ preventScroll: true });
}
function openChart(i = 0) {
  if (!atlas.open) atlas.showModal();
  topic = i;
  const [label, text] = subjects[i];
  tabs.forEach((b, k) => b.setAttribute('aria-pressed', String(i === k)));
  atlas.querySelector('h3').textContent = label;
  atlas.querySelector('.reading p').textContent = text;
  $('explore').textContent = i === 0 ? (controller ? '走向第一盏灯' : '读第一盏灯') : '留待探索 · 回原野';
}
function fallback() {
  controller = null;
  setMode('fallback');
  $('fallback').hidden = false;
  canvas.hidden = true;
  $('beacons').hidden = true;
  $('home').hidden = true;
  $('sound').hidden = true;
  $('mast').hidden = true;
}
function select(h) {
  if (h.kind === 'note') showNote(h.i);
  else rest();
}
subjects.forEach(([name], i) => {
  for (const map of [true, false]) {
    const b = document.createElement('button');
    b.setAttribute('aria-label', name);
    b.innerHTML =
      '<svg aria-hidden="true"><use href="#spark"/></svg><span>' +
      (map && i === 4 ? '追求' : name) +
      '</span>';
    if (map) {
      b.style.left = 10 + 20 * i + '%';
      b.style.top = [40, 20, 50, 32, 45][i] + '%';
      tabs.push(b);
    } else beacons.push(b);
    b.addEventListener('click', () => openChart(i));
    $(map ? 'topics' : 'beacons').appendChild(b);
  }
});
on('enter', enter);
on('home', home);
on('rest', rest);
on('stand', enter);
on('follow', () => showNote((current + 1) % 4));
on('chart', () => openChart(0));
on('closeAtlas', () => atlas.close());
on('explore', () => {
  atlas.close();
  if (topic === 0) showNote(0);
});
on('turn', () => {
  const a = $('answer');
  a.hidden = !a.hidden;
  if (current === 3 && controller) {
    if (a.hidden) controller.visit(3);
    else controller.overview();
  }
  $('turn').textContent = a.hidden ? '换个角度' : '收起解释';
  if (!a.hidden) $('note').scrollTop = $('note').scrollHeight;
});
on('dismiss', () => (controller ? free() : fallback()));
on('next', () => (current < 3 ? showNote(current + 1) : controller ? rest() : fallback()));
on('previous', () => {
  if (current > 0) showNote(current - 1);
});
on('retry', () => location.reload());
on('sound', async () => {
  try {
    const active = await audio.toggle();
    setIcon('sound', active ? 'soundon' : 'soundoff');
    $('sound').setAttribute('aria-pressed', String(active));
    $('sound').setAttribute('aria-label', active ? '关闭环境声' : '打开风声与篝火声');
  } catch {
    tip('浏览器暂时无法播放环境声');
  }
});
if (!document.fullscreenEnabled) $('screen').hidden = true;
on('screen', async () => {
  try {
    await (document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen());
  } catch {
    tip('浏览器暂时无法切换全屏');
  }
});
document.addEventListener('fullscreenchange', () => {
  const full = !!document.fullscreenElement;
  setIcon('screen', full ? 'shrink' : 'expand');
  $('screen').setAttribute('aria-label', full ? '退出全屏' : '全屏');
});
atlas.addEventListener('click', (e) => {
  if (e.target === atlas && e.clientX !== 0) {
    const r = atlas.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      atlas.close();
  }
});
window.addEventListener('keydown', (e) => {
  if (atlas.open || !controller) return;
  if (e.key === 'Escape') {
    if (mode === 'note') free();
    else if (mode === 'quiet') enter();
    else home();
  }
  if (e.key === 'Enter' && !e.target.closest('button') && mode === 'intro') enter();
});
function resize(reset = true) {
  const asp = innerWidth / innerHeight;
  camera.aspect = asp;
  camera.fov = 57 + 11 * smooth(1.18, 0.53, asp);
  camera.updateProjectionMatrix();
  const pixels = w.quality < 0.6 ? 410000 : low ? 810000 : 1728000;
  w.pixelRatio = Math.min(devicePixelRatio, 1.85, Math.sqrt(pixels / (innerWidth * innerHeight)));
  renderer.setPixelRatio(w.pixelRatio);
  renderer.setSize(innerWidth, innerHeight, false);
  if (reset) {
    if (mode === 'intro') controller.home(true);
    if (mode === 'note')
      current === 3 && !$('answer').hidden ? controller.overview(true) : controller.visit(current, true);
  }
}
// The atlas has five bearings. Project the stars into the camera to keep touch targets aligned.
function updateStars() {
  const width = innerWidth;
  const fovX = camera.aspect * Math.tan((camera.fov * Math.PI) / 360);
  const span = Math.min(0.73, fovX * 0.81);
  beacons.forEach((el, i) => {
    const offset = [0.075, -0.79, -0.43, 0.47, 0.81][i] * span;
    const y = [0.151, 0.172, 0.11, 0.158, 0.098][i];
    direction.set(offset, y, -1).normalize().multiplyScalar(150).add(camera.position).project(camera);
    el.hidden =
      direction.z > 1 ||
      direction.z < 0 ||
      Math.abs(direction.x) > 0.97 ||
      Math.abs(direction.y) > 0.96 ||
      mode === 'note' ||
      mode === 'quiet';
    if (!el.hidden) {
      el.style.left = ((direction.x + 1) * width) / 2 + 'px';
      el.style.top = ((1 - direction.y) * innerHeight) / 2 + 'px';
      el.style.opacity = 0.83 + 0.16 * Math.sin(w.clock.value * 1.34 + i * 2);
    }
  });
}
let last = 0,
  frames = 0,
  slow = 0,
  gl,
  fence;
function adaptQuality(dt) {
  if (frames++ < 4 || w.quality < 0.6) return;
  // Only step down on sustained GPU pressure, never a single resize or returning tab.
  slow = dt > (low ? 0.09 : 0.048) ? slow + 1 : Math.max(0, slow - 1);
  if (slow < 8) return;
  w.quality = low ? 0.49 : 0.82;
  low = true;
  slow = 0;
  resize(false);
}
function loop(t) {
  requestAnimationFrame(loop);
  if (document.hidden || atlas.open || gl.isContextLost()) return;
  // Do not let queued frames delay taps on slower devices.
  if (fence) {
    if (gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) return;
    gl.deleteSync(fence);
    fence = null;
  }
  if (reduce && !controller.traveling && t - last < 32) return;
  const dt = clamp((t - last) * 0.001, 0, 0.14);
  last = t;
  adaptQuality(dt);
  w.clock.value += dt * (reduce ? 0.22 : 1);
  controller.update(dt);
  for (const f of w.ticks) f(dt);
  updateStars();
  audio.update(camera.position.distanceTo(w.fireLight.position));
  renderer.render(scene, camera);
  if (gl.fenceSync) fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (!document.body.dataset.ok) {
    document.body.dataset.ok = '1';
    $('enter').querySelector('span').textContent = '走进原野';
    $('enter').disabled = false;
  }
}
function boot() {
  try {
    renderer = new T.WebGLRenderer({
      canvas,
      antialias: !matchMedia('(pointer: coarse) and (min-resolution: 2dppx)').matches,
      alpha: false,
      powerPreference: 'high-performance',
    });
    gl = renderer.getContext();
    makeSky(w);
    makeField(w);
    makeCamp(w);
    makeLanterns(w);
    controller = navigator3D(w, canvas, {
      mode: () => mode,
      enter,
      free,
      stand: enter,
      tip,
      modal: () => atlas.open,
      select,
    });
    resize();
    window.addEventListener('resize', () => resize());
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      fence = null;
      tip('正在恢复原野画面…', 12000);
    });
    canvas.addEventListener('webglcontextrestored', () => tip('画面已恢复'));
    requestAnimationFrame(loop);
  } catch (error) {
    console.error(error);
    fallback();
  }
}
boot();
