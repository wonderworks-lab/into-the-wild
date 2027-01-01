import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import {
  campClear,
  height,
  lamps,
  makeScene,
  path,
  pathX,
  smooth,
  stops,
  trailWidth,
  vec,
  FIRE,
} from '../src/core/shared.js';
import { navigator3D } from '../src/core/controls.js';
import { notes, subjects } from '../src/trail/ideas.js';

test('each question has one accessible stop on the causality trail', () => {
  assert.equal(subjects.length, 5);
  assert.equal(subjects[0][0], '因果');
  assert.equal(notes.length, 4);
  assert.equal(notes.length, lamps.length);
  assert.equal(stops.length, lamps.length);
  assert.match(notes.at(-1)[0], /地图/);
  for (const row of notes) {
    assert.equal(row.length, 4);
    assert.ok(row.every((text) => text.trim()));
  }
  for (const [i, { x, z, side }] of lamps.entries()) {
    assert.ok(campClear(x, z) > 2);
    assert.ok(Math.abs((x - pathX(z)) * side - trailWidth(z) - 0.27) < 1e-6);
    assert.ok(Math.abs(stops[i].y - height(x, z) - 1.38) < 1e-6);
    assert.ok(z >= -21.5 && z <= 9 && x >= -5.8 && x <= 7.4);
  }
  for (let i = 1; i < path.length; i++) assert.ok(path[i].z < path[i - 1].z);
});

test('the terrain, light and wind share one coordinate system', () => {
  const w = makeScene();
  assert.deepEqual(Object.keys(w.layers), ['sky', 'field', 'camp', 'trail', 'lights']);
  assert.equal(w.fireLight.position.y, w.height(FIRE.x, FIRE.z) + 0.65);
  for (let z = -21; z <= 9; z += 0.125) {
    const x = pathX(z);
    assert.ok(Math.abs(height(x, z) - height(x, z + 0.1)) < 0.1);
  }
  w.clock.value = 3;
  const gust = w.wind(1, 2);
  assert.ok(Math.abs(gust) <= 1);
  w.breeze.value = 0.3;
  assert.ok(Math.abs(w.wind(1, 2) - gust * 0.3) < 1e-6);
});

test('lanterns are in frame on arrival, in close-up and in the overhead view', () => {
  const noop = { addEventListener() {} };
  globalThis.window = noop;
  globalThis.matchMedia = () => ({ matches: false });
  const w = makeScene(),
    c = w.camera,
    controls = navigator3D(w, noop, {});
  const project = (p) => {
    const v = p.clone().project(c);
    assert.ok(Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && Math.abs(v.z) < 1);
    return [(1 + v.x) / 2, (1 - v.y) / 2];
  };
  for (const a of [
    360 / 800,
    412 / 860,
    390 / 844,
    768 / 1024,
    1024 / 768,
    1360 / 766,
    857 / 410,
    2560 / 1080,
  ]) {
    c.aspect = a;
    c.fov = 57 + 11 * smooth(1.18, 0.53, a);
    c.updateProjectionMatrix();
    controls.home(true);
    stops.forEach(project);
    project(vec(FIRE.x, 0.58, FIRE.z));
    controls.camp(true);
    project(w.fireLight.position);
    for (const [i, p] of stops.entries()) {
      controls.visit(i, true);
      const [x, y] = project(p);
      assert.ok(a > 1.32 ? x > 0.58 : y < 0.45);
    }
    controls.overview(true);
    for (const p of stops) {
      const [x, y] = project(p);
      assert.ok(a > 1.32 ? x > 0.55 : y < 0.545);
    }
  }
  delete globalThis.window;
  delete globalThis.matchMedia;
});

test('nested static hosting resolves all local JS, font and stylesheet paths', () => {
  const seen = new Set();
  function follow(url) {
    if (seen.has(url.href)) return;
    seen.add(url.href);
    assert.ok(existsSync(url), url.href);
    if (!/\.(js|html|css)$/.test(url.pathname) || url.pathname.includes('/vendor/')) return;
    const source = readFileSync(url, 'utf8');
    for (const [, file] of source.matchAll(/(?:from\s*|(?:src|href)=|url\()["']([^"']+)["']/g)) {
      if (file.startsWith('#') || file.startsWith('data:')) continue;
      assert.ok(file.startsWith('./') || file.startsWith('../'), file);
      follow(new URL(file, url));
    }
  }
  follow(new URL('../index.html', import.meta.url));
  assert.ok(seen.size >= 14);
});
