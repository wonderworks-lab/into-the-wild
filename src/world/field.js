import * as T from '../../vendor/three.js';
import {
  mesh,
  rng,
  smooth,
  mix,
  TAU,
  rgb,
  height,
  canvas,
  paint,
  flat,
  onGround,
  FIRE,
  lamps,
  pathX,
  trailWidth,
  campClear,
} from '../core/shared.js';

const shader = `
uniform float time, breeze, flame; uniform vec3 hearth; uniform vec3 lantern[4];
attribute vec3 tint;attribute vec3 stalk;varying vec3 col;
void main(){
 vec3 p=position;
 float w=(.62*sin(1.8*time+.55*p.x+.39*p.z)+.38*sin(3.1*time-.26*p.x+.82*p.z))*breeze;
 float flutter=sin(2.8*time+p.x*4.5+p.z*2.)*.24+sin(p.x*12.1+time*3.)*.105;
 p.x+=stalk.x*(w+.42+flutter);p.z+=stalk.x*.36*w;p.y-=stalk.x*w*w*.18;
 vec3 c=tint*(1.+stalk.z*w*.16);
 float df=length((p-hearth)*vec3(1.,.65,1.));
 float f=flame*exp(-.64*df*df);
 c+=vec3(.87,.295,.033)*f*(.42+stalk.y*1.16);
 c+=vec3(1.,.39,.075)*flame*exp(-.64*df*df*.32)*stalk.y*.26;
 for(int i=0;i<4;i++){
  float l=distance(p,lantern[i]);c+=vec3(.85,.4,.065)*(.25+stalk.y)*exp(-.9*l*l);
 }
 float dist=distance(p,cameraPosition);
 c=mix(c,vec3(.276,.328,.505),smoothstep(8.,43.,dist)*.65);
 col=c;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;
const fs = `varying vec3 col;void main(){gl_FragColor=vec4(col,1.);}`;
function buffer() {
  const ps = [],
    cs = [],
    ws = [],
    is = [];
  function v(x, y, z, c, bend = 0, light = 0.4, wind = 0) {
    ps.push(x, y, z);
    cs.push(c.r, c.g, c.b);
    ws.push(bend, light, wind);
    return ps.length / 3 - 1;
  }
  function tri(a, b, c) {
    is.push(a, b, c);
  }
  function draw(mat, parent) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(ps, 3));
    g.setAttribute('tint', new T.Float32BufferAttribute(cs, 3));
    g.setAttribute('stalk', new T.Float32BufferAttribute(ws, 3));
    g.setIndex(is);
    return mesh(g, mat, parent);
  }
  return { v, tri, draw };
}
function trailDistance(x, z) {
  return Math.abs(x - pathX(z)) - trailWidth(z);
}
const landColor = rgb(0x12263a),
  landHi = rgb(0x254554),
  sand = rgb(0x906359);
export function makeField(w) {
  const parent = w.layers.field,
    r = rng(8041);
  const mat = new T.ShaderMaterial({
    vertexShader: shader,
    fragmentShader: fs,
    side: T.DoubleSide,
    uniforms: {
      time: w.clock,
      flame: w.fire,
      breeze: w.breeze,
      hearth: { value: w.fireLight.position },
      lantern: { value: lamps.map(({ x, z, side }) => onGround(x - 0.4 * side, z, 0.95)) },
    },
  });
  const ground = buffer(),
    n = 236;
  function mixSoil(x, z) {
    return Math.max(
      (1 - smooth(-0.28, 0.14, trailDistance(x, z))) * smooth(-31, -25, z) * (1 - smooth(2, 3.6, z)),
      1 - smooth(1.41, 2.21, campClear(x, z)),
    );
  }
  for (let i = 0; i <= n; i++) {
    const z = (i / n) * 78 - 39;
    for (let j = 0; j <= n; j++) {
      const x = (j / n) * 78 - 39,
        y = height(x, z);
      const c = landColor
        .clone()
        .lerp(landHi, 0.35 + 0.16 * Math.sin(x * 1.82 + z) + r() * 0.31)
        .lerp(sand, mixSoil(x, z) * (0.61 + r() * 0.32))
        .multiplyScalar(0.77 + r() * 0.35);
      const a = ground.v(x, y, z, c, 0, 0.2);
      if (j && i) {
        ground.tri(a, a - 1, a - n - 1);
        ground.tri(a - 1, a - n - 1, a - n - 2);
      }
    }
  }
  ground.draw(mat, parent).name = 'Meadow floor';
  const pebbles = buffer();
  for (let i = 0; i < 4400; i++) {
    const z = r() * 30 - 27,
      x = i % 4 === 0 ? FIRE.x + 3 * (r() - 0.5) : pathX(z) + (r() - 0.5) * 2.1;
    if (!mixSoil(x, z)) continue;
    const c = (r() < 0.6 ? rgb(0x513f4e) : rgb(0xc38c61)).multiplyScalar(0.6 + r() * 0.38);
    const y = height(x, z) + 0.016,
      d = 0.009 + r() ** 3 * 0.084;
    const a = pebbles.v(x, y + 0.004, z, c, 0, 0.2);
    for (let k = 0; k < 6; k++) {
      const ang = (k * TAU) / 5,
        xx = x + Math.cos(ang) * d,
        zz = z + Math.sin(ang) * d * 0.58;
      const b = pebbles.v(xx, height(xx, zz) + 0.013, zz, c, 0, 0.1);
      if (k) pebbles.tri(a, b - 1, b);
    }
  }
  pebbles.draw(mat, parent).name = 'Loose gravel';
  // Cull cells outside the camera before sending the blade vertices to the GPU.
  const cells = new Map();
  function cell(x, z) {
    const key = Math.floor(x / 8) + ',' + Math.floor(z / 8);
    if (!cells.has(key)) cells.set(key, buffer());
    return cells.get(key);
  }
  const hues = [0x365458, 0x467272, 0x217077, 0x357179, 0x798472, 0x72857f, 0x5e8d84].map(rgb);
  const blooms = [0xffd485, 0xffeec7, 0xbaa3f6, 0x95afff, 0x8f8bea, 0xf89b80].map(rgb);
  const base = rgb(0x122736);
  // Clumps share a lean, but individual stems vary in height, width and hue.
  const coarse = matchMedia('(pointer:coarse)').matches;
  for (let i = 0; i < (coarse ? 17800 : 25900); i++) {
    const a = r() * TAU,
      d = i % 3 === 0 ? Math.sqrt(r()) * 27 : Math.sqrt(r()) * 13;
    const xx = Math.cos(a) * d,
      zz = Math.sin(a) * d - 3;
    const soil = mixSoil(xx, zz);
    if (soil > r() * 0.85) continue;
    const patch =
      0.5 +
      0.24 * Math.sin(xx * 1.4 + zz * 0.83) +
      0.16 * Math.cos(zz * 2.71 - xx * 0.5) +
      0.095 * Math.sin(xx * 3.15 - zz * 2.05);
    const grass = cell(xx, zz),
      flowers = grass;
    const color = hues[Math.floor(r() * hues.length)]
      .clone()
      .multiplyScalar(0.62 + 0.4 * patch + r() * 0.21);
    const size =
      (0.16 + 0.27 * patch) *
      (0.58 + r() * 0.74) *
      (1 - 0.79 * soil) *
      mix(0.48, 1, smooth(2.7, 4, campClear(xx, zz)));
    const far = d > 11.5;
    const count = far ? 2 : 4;
    for (let j = 0; j < count; j++) {
      const x = xx + (r() - 0.5) * 0.27,
        z = zz + (r() - 0.5) * 0.27,
        y = height(x, z) - 0.045;
      const phi = r() * TAU,
        L = size * (0.6 + r() * 0.7),
        wide = (0.013 + r() * 0.016) * (far ? 2 : 1);
      const dx = Math.cos(phi) * wide,
        dz = Math.sin(phi) * wide;
      const bx = (r() - 0.5) * L * 0.81,
        bz = (r() - 0.5) * L * 0.67;
      const c = color.clone().multiplyScalar(0.6 + 0.58 * r());
      const A = grass.v(x - dx, y, z - dz, base, 0, 0.02),
        B = grass.v(x + dx, y, z + dz, base, 0, 0.02);
      const C = grass.v(x + bx, y + L, z + bz, c, 0.32 * L, 0.72, 1);
      if (far) grass.tri(A, B, C);
      else {
        const mid = base.clone().lerp(c, 0.64);
        const D = grass.v(
          x + 0.28 * bx - dx * 0.63,
          y + L * 0.56,
          z + 0.28 * bz - dz * 0.63,
          mid,
          0.115 * L,
          0.4,
          0.5,
        );
        const E = grass.v(
          x + 0.28 * bx + dx * 0.63,
          y + L * 0.56,
          z + 0.28 * bz + dz * 0.63,
          mid,
          0.115 * L,
          0.4,
          0.5,
        );
        grass.tri(A, B, D);
        grass.tri(B, D, E);
        grass.tri(D, E, C);
      }
    }
    if (far || soil > 0.3 || r() > 0.064 + patch ** 5 * 0.355) continue;
    const reed = r() > 0.75,
      fc = blooms[reed ? Math.floor(r() * 2) : Math.floor(r() * blooms.length)];
    const c = fc.clone().multiplyScalar(0.62 + r() * 0.45);
    for (let j = 0; j < 3; j++) {
      const x = xx + (r() - 0.5) * 0.28,
        z = zz + (r() - 0.5) * 0.28,
        y = height(x, z) - 0.035,
        L = size * (1.13 + 0.78 * r()) + 0.057;
      const bend = 0.28 * L,
        bx = (r() - 0.35) * 0.26,
        by = L * 0.98;
      const a = flowers.v(x - 0.009, y, z, base),
        b = flowers.v(x + 0.009, y, z, base);
      const t = flowers.v(x + bx, y + by, z, color, bend, 0.45, 1);
      flowers.tri(a, b, t);
      if (reed) {
        const tip = flowers.v(x + bx * 1.27 + 0.03, y + by + 0.105, z, c, bend + 0.045, 0.7, 1);
        for (let k = 0; k < 6; k++) {
          const l = r() * 0.082;
          const q = flowers.v(
            x + bx + (k % 2 ? 1 : -1) * (0.006 + r() * 0.008) + bx * l,
            y + by + l,
            z + 0.012,
            c,
            bend + 0.3 * l,
            0.54,
            1,
          );
          flowers.tri(t, q, tip);
        }
      } else {
        const radius = 0.017 + r() * 0.026;
        for (let k = 0; k < 5; k++) {
          const p = TAU * (k / 5) + x;
          for (const off of [-0.43, 0.43]) {
            const q = flowers.v(
              x + bx + Math.cos(p + off) * radius,
              y + by + 0.014 + Math.sin(p + off) * radius * 0.53,
              z + Math.sin(p + off) * radius,
              c,
              bend,
              0.8,
              1,
            );
            if (off > 0) flowers.tri(t, q - 1, q);
          }
        }
      }
    }
  }
  for (const [name, batch] of cells) {
    const m = batch.draw(mat, parent);
    m.name = 'Grass and asters ' + name;
    m.geometry.computeBoundingSphere();
    m.geometry.boundingSphere.radius += 0.38;
  }
  // Clumps were scattered randomly. Drawing a prefix keeps the whole meadow covered.
  let quality = 1;
  w.ticks.push(() => {
    if (quality === w.quality) return;
    quality = w.quality;
    for (const { geometry: g, name } of parent.children) {
      if (name.startsWith('Grass and asters'))
        g.setDrawRange(0, 3 * Math.floor((g.index.count * quality) / 3));
    }
  });
  pines(parent, r);
}
function pineTexture(seed) {
  const r = rng(seed),
    g = canvas(256, 640),
    lean = 14 * (r() - 0.5);
  g.fillStyle = '#d4cdce';
  g.beginPath();
  g.moveTo(120, 640);
  g.lineTo(128 + lean, 12);
  g.lineTo(136, 640);
  g.fill();
  function b(x, y, dx, dy, t, n, l) {
    g.strokeStyle = 'rgb(' + l + ',' + l + ',' + l + ')';
    g.lineWidth = t;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + dx, y + dy);
    g.stroke();
    if (!n) return;
    const num = n === 2 ? 11 : 5;
    for (let j = 1; j <= num; j++) {
      const f = (j - 0.52) / num,
        dir = r() < 0.5 ? 1 : -1;
      const sz = (1 - f * 0.72) * (0.4 + r() * 0.75);
      b(
        x + dx * f,
        y + dy * f,
        dx * 0.64 * sz,
        dy * 0.37 * sz + dir * (n === 2 ? 22 : 12) * sz,
        t * 0.45,
        n - 1,
        Math.round(l * (0.92 + 0.12 * r())),
      );
    }
  }
  for (let i = 0; i < 112; i++) {
    const f = 1 - i / 112,
      y = 18 + 530 * f,
      x = 128 + lean * (1 - f);
    const len = 3 + Math.pow(f, 0.83) * 114 * (0.27 + 0.73 * r()) * (0.83 + 0.17 * Math.cos(f * 52));
    b(x, y, (i % 2 ? 1 : -1) * len, len * (0.15 + r() * 0.57), 3 + f * 4, 2, Math.round(142 + 100 * r()));
  }
  return paint(g);
}
function pines(parent, r) {
  const mats = [0, 1, 2].map((i) => pineTexture(i + 1112));
  const geo = new T.PlaneGeometry(1, 1);
  geo.translate(0, 0.49, 0);
  const clusters = [
    [-11, -4, 3, 5],
    [-16, -15, 6, 7],
    [14, -8, 4, 6],
    [9, 8, 3, 4],
    [-9, 13, 5, 5],
    [1, 21, 9, 6],
    [-6.9, 1.5, 0.2, 5.1],
    [8.9, -0.7, 0.3, 4.9],
    [-7, -9, 1.6, 4],
    [12, -18, 4.2, 5.8],
    [-15, 2, 5, 4],
    [17, 5, 4, 6],
    [-13, -24, 4.8, 6],
    [15, 15, 5, 7],
  ];
  for (let i = 0; i < 3; i++) {
    const m = new T.MeshBasicMaterial({ map: mats[i], side: T.DoubleSide, alphaTest: 0.41 });
    const trees = new T.InstancedMesh(geo, m, 480),
      obj = new T.Object3D();
    let n = 0;
    for (const [cx, cz, spread, h] of clusters)
      for (let j = 0; j < Math.ceil(spread * 2.8); j++) {
        const x = cx + (r() - 0.5) * spread * 2.1,
          z = cz + (r() - 0.5) * spread * 1.6;
        if (Math.abs(x) < 5.9 && z < 0) continue;
        const H = h * (0.32 + 0.75 * r());
        obj.position.copy(onGround(x, z, -0.15));
        obj.scale.set(H * (0.5 + 0.21 * r()), H, 1);
        const angle = Math.atan2(x, z);
        for (let k = 0; k < 2; k++) {
          obj.rotation.set(0, angle + k * 1.54, (r() - 0.5) * 0.145);
          obj.updateMatrix();
          trees.setMatrixAt(n, obj.matrix);
          const col = rgb(0x0c2232)
            .lerp(rgb(0x405076), smooth(7, 27, Math.hypot(x, z)))
            .multiplyScalar(0.85 + r() * 0.49);
          trees.setColorAt(n++, col.convertSRGBToLinear());
        }
      }
    trees.count = n;
    trees.name = 'Firs';
    parent.add(trees);
  }
}
