import * as T from '../../vendor/three.js';
import { vec, mix, smooth, clamp, onGround, height, FIRE, stops, pathX, campClear } from './shared.js';
const gap = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
export function navigator3D(w, canvas, events) {
  const camera = w.camera,
    keys = new Set(),
    ray = new T.Raycaster();
  const floor = w.layers.field.getObjectByName('Meadow floor');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let yaw = 0,
    pitch = 0,
    run = null,
    target = null,
    press = null,
    velocity = 0;
  const aspect = () => camera.aspect;
  function entry() {
    const portrait = smooth(1.2, 0.52, aspect());
    return [
      vec(
        0.15 * portrait,
        2.23 + portrait * 0.27,
        6.95 + 2.05 * portrait + Math.max(0, 0.48 - aspect()) * 14,
      ),
      0,
      -0.02 + portrait * 0.035,
    ];
  }
  function look(v, p, offset = 0) {
    return Math.atan2(p.x - v.x, v.z - p.z) + offset;
  }
  function frame() {
    camera.rotation.set(pitch, -yaw, 0, 'YXZ');
    camera.updateMatrixWorld();
  }
  function move(p, angle, tilt, seconds = 1.4, immediate = false) {
    target = null;
    keys.clear();
    velocity = 0;
    if (immediate || reduced) {
      run = null;
      camera.position.copy(p);
      yaw = angle;
      pitch = tilt;
      frame();
      return;
    }
    run = {
      start: performance.now(),
      seconds,
      a: camera.position.clone(),
      b: p,
      angle: yaw + gap(yaw, angle),
      yaw,
      pitch,
      tilt,
    };
  }
  function home(now = false) {
    move(...entry(), 1.45, now);
  }
  function walk(now = false) {
    const narrow = smooth(1.13, 0.48, aspect());
    move(vec(0.1 + 0.43 * narrow, 1.78 - 0.17 * narrow, 4.74 + 2.71 * narrow), 0.018, -0.113, 1.7, now);
  }
  function camp(now = false) {
    const eye = onGround(FIRE.x + 0.61, FIRE.z + 2.29, 1.095);
    move(eye, look(eye, vec(FIRE.x, 0, FIRE.z)), -0.057, 1.55, now);
  }
  function visit(i, now = false) {
    const p = stops[i],
      wide = aspect() > 1.32;
    const x = mix(pathX(p.z + 2.12), p.x, 0.5),
      z = p.z + 2.25;
    const eye = onGround(x, z, 1.54);
    const y = look(eye, p, wide ? -Math.atan(0.24 * aspect()) : 0);
    const tilt = Math.atan2(p.y - eye.y, Math.hypot(eye.x - p.x, eye.z - p.z)) - (wide ? 0.014 : 0.225);
    move(eye, y, tilt, 1.48, now);
  }
  function overview(now = false) {
    // Keep the whole illuminated trail clear of the reading panel.
    const wide = aspect() > 1.32;
    const eye = wide ? vec(1.3 - 4.15 * aspect(), 15, 6.25) : vec(1.05, 19.7, 6.25);
    move(eye, 0, wide ? -0.88 : -1.15, 2.65, now);
  }
  function release() {
    target = null;
    run = null;
    if (events.mode() !== 'walk' || camera.position.y > 4) events.free();
  }
  function safe(x, z) {
    const zz = clamp(z, -21.5, 9);
    const xx = clamp(x, -5.8, 7.4);
    if (campClear(xx, zz) < 1.1) return null;
    return [xx, zz];
  }
  function groundClick(x, y) {
    if (events.mode() === 'quiet') {
      events.stand();
      return;
    }
    const pt = vec();
    // Hit the visible lamp first, with a minimum touch target on small screens.
    let best = 1.01,
      hit;
    for (const h of w.hotspots) {
      pt.copy(h.pos).project(camera);
      if (pt.z <= -1 || pt.z >= 1) continue;
      const dist = camera.position.distanceTo(h.pos);
      const radius = clamp(
        (h.size * innerHeight) / (dist * 2 * Math.tan((camera.fov * Math.PI) / 360)),
        h.kind === 'note' ? 23 : 34,
        innerHeight * 0.26,
      );
      const diff =
        Math.hypot(((pt.x + 1) * innerWidth) / 2 - x, ((1 - pt.y) * innerHeight) / 2 - y) / radius;
      if (diff < best) {
        best = diff;
        hit = h;
      }
    }
    if (hit) {
      events.select(hit);
      return;
    }
    if (events.mode() === 'intro') {
      events.enter();
      return;
    }
    if (events.mode() === 'note') {
      events.free();
      return;
    }
    ray.setFromCamera({ x: (2 * x) / innerWidth - 1, y: 1 - (2 * y) / innerHeight }, camera);
    const point = ray.intersectObject(floor, false)[0]?.point;
    if (!point) {
      events.tip('拖动看天空，轻点脚下的草地行走');
      return;
    }
    const [xx, zz] = safe(point.x, point.z) || [];
    if (xx === undefined) {
      events.select({ kind: 'camp' });
      return;
    }
    if (xx !== point.x || zz !== point.z) events.tip('先走到草坡边，远方留给下一次探索');
    run = null;
    target = vec(xx, 0, zz);
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    press = { x: e.clientX, y: e.clientY, ox: e.clientX, oy: e.clientY, moved: false };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!press || !e.isPrimary) return;
    if (!press.moved && Math.hypot(e.clientX - press.ox, e.clientY - press.oy) > 6) {
      press.moved = true;
      if (events.mode() !== 'quiet') release();
      else run = null;
    }
    if (press.moved) {
      const factor = (camera.fov * 0.01745) / innerHeight;
      yaw -= (e.clientX - press.x) * factor;
      pitch = clamp(pitch + (e.clientY - press.y) * factor, -1.07, 1.12);
      press.x = e.clientX;
      press.y = e.clientY;
      frame();
    }
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!press || !e.isPrimary) return;
    const p = press;
    press = null;
    if (!p.moved) groundClick(e.clientX, e.clientY);
  });
  canvas.addEventListener('pointercancel', () => (press = null));
  window.addEventListener('keydown', (e) => {
    if (!e.key.startsWith('Arrow') || events.modal() || e.altKey || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    release();
    keys.add(e.key);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key));
  window.addEventListener('blur', () => {
    keys.clear();
    press = null;
    velocity = 0;
  });
  function update(dt) {
    if (events.modal()) {
      keys.clear();
      return;
    }
    if (run) {
      const m = run,
        t = clamp((performance.now() - m.start) / (m.seconds * 1000));
      const u = smooth(0, 1, t);
      camera.position.lerpVectors(m.a, m.b, u);
      camera.position.y += 0.115 * Math.sin(Math.PI * u);
      yaw = mix(m.yaw, m.angle, u);
      pitch = mix(m.pitch, m.tilt, u);
      if (t === 1) run = null;
    } else if (!press) {
      const turn = Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft'));
      const speed = Number(keys.has('ArrowUp')) - Number(keys.has('ArrowDown'));
      yaw += turn * dt * 1.5;
      velocity = mix(velocity, speed * 2.85, clamp(dt * 10));
      const p = camera.position;
      if (target || Math.abs(velocity) > 0.02) {
        const delta = target
          ? vec(target.x - p.x, 0, target.z - p.z)
          : vec(Math.sin(yaw), 0, -Math.cos(yaw));
        const len = delta.length();
        const step = target ? Math.min(len, dt * Math.min(3.7, len * 4 + 0.34)) : velocity * dt;
        delta.normalize().multiplyScalar(step);
        const dest = safe(p.x + delta.x, p.z + delta.z);
        if (!dest) {
          target = null;
          velocity = 0;
        } else {
          p.x = dest[0];
          p.z = dest[1];
          p.y = mix(p.y, 1.56 + height(p.x, p.z), clamp(dt * 8));
          if (target && len < 0.045) target = null;
        }
      }
    }
    frame();
  }
  return {
    home,
    walk,
    camp,
    visit,
    overview,
    update,
    cancel: () => {
      target = null;
      run = null;
      velocity = 0;
      keys.clear();
    },
    get traveling() {
      return !!run;
    },
  };
}
