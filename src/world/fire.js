import * as T from '../../vendor/three.js';
import {
  mesh,
  group,
  matte,
  flat,
  rod,
  rng,
  vec,
  onGround,
  FIRE,
  TAU,
  halo,
  canvas,
  paint,
} from '../core/shared.js';

export function makeCamp(w) {
  const r = rng(686),
    camp = group(w.layers.camp, onGround(FIRE.x, FIRE.z));
  const stone = new T.DodecahedronGeometry(1, 0);
  const rocks = [0x5d5461, 0x4f4851, 0x887168, 0x62585c].map((c) => matte(c, { flatShading: true }));
  mesh(new T.CylinderGeometry(0.74, 0.8, 0.1, 18), matte(0x211823), camp, vec(0, 0.035, 0));
  for (let i = 0; i < 16; i++) {
    const a = (TAU * i) / 16;
    const s = mesh(stone, rocks[i % 4], camp, vec(0.745 * Math.cos(a), 0.085, 0.745 * Math.sin(a)));
    s.rotation.set(0.36 * r(), -a + r() * 0.4, r() * 0.25);
    s.scale.set(0.15 + r() * 0.1, 0.105 + 0.125 * r(), 0.18 + 0.06 * r());
  }
  const char = matte(0x392228),
    end = matte(0xc2824e),
    red = flat(0xf24713);
  for (let i = 0; i < 9; i++) {
    const a = (i * TAU) / 9,
      p = vec(Math.cos(a), 0, Math.sin(a));
    const pos = p.clone().multiplyScalar(0.66);
    pos.y = 0.22;
    const q = p.clone().multiplyScalar(-0.15);
    q.y = 0.4 + 0.25 * r();
    rod(camp, pos, q, 0.083, char, 0.067, 9);
    rod(camp, pos, pos.clone().lerp(q, -0.033), 0.069, end, 0.069, 9);
    for (let j = 0; j < 2; j++) {
      const v = pos.clone().lerp(q, 0.35 + j * 0.15);
      v.y += 0.08;
      rod(camp, v, v.clone().add(vec(-0.2 * p.x, 0.07, -0.2 * p.z)), 0.011, red, 0.004);
    }
  }
  for (let i = 0; i < 31; i++) {
    const s = mesh(
      stone,
      r() < 0.5 ? flat(0xff9e12) : red,
      camp,
      vec((r() - 0.5) * 0.85, 0.13 + r() * 0.18, (r() - 0.5) * 0.88),
    );
    s.scale.set(0.06, 0.05, 0.07);
    s.rotation.y = r() * 5;
  }
  const flames = group(camp, vec(0, 0.19, 0));
  // A ring of tapered, twisting flame tongues with cooler edges and bright cores.
  const vs = [],
    uv = [],
    phase = [],
    idx = [];
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12,
      d = i < 3 ? 0.065 : 0.105 + 0.24 * r(),
      h = i < 3 ? 0.93 + 0.35 * r() : 0.35 + 0.61 * r(),
      width = 0.09 + 0.121 * r();
    const seed = r() * TAU;
    for (let j = 0; j <= 12; j++) {
      const t = j / 12,
        k = width * (0.42 + Math.sin(t ** 0.69 * Math.PI) * 0.71) * Math.pow(1 - t, 0.39);
      for (let b = 0; b <= 8; b++) {
        const phi = (b * TAU) / 8,
          index = vs.length / 3;
        vs.push(
          d * Math.cos(a) * (1 - t * 0.3) + Math.cos(phi) * k,
          t * h,
          d * Math.sin(a) * (1 - t * 0.3) + Math.sin(phi) * k,
        );
        uv.push(t, 1 - h / 1.25);
        phase.push(seed);
        if (j * b) idx.push(index - 10, index - 9, index, index, index - 1, index - 10);
      }
    }
  }
  const geom = new T.BufferGeometry();
  for (const [k, data, n] of [
    ['position', vs, 3],
    ['uv', uv, 2],
    ['phase', phase, 1],
  ])
    geom.setAttribute(k, new T.Float32BufferAttribute(data, n));
  geom.setIndex(idx);
  const torch = mesh(
    geom,
    new T.ShaderMaterial({
      uniforms: { time: w.clock, breeze: w.breeze },
      vertexShader: `attribute float phase;uniform float time,breeze;varying vec2 v;
   void main(){
    float u=uv.x,t=time*6.2+phase;v=uv;vec3 p=position;
    p.y*=.93+.167*sin(t)+.096*sin(t*1.5);
    p.x+=u*(.112*sin(t-4.*u)+.099*cos(t*1.32-7.*u))+.18*u*u*breeze*(.52+.5*sin(time*3.));
    p.z+=.135*u*cos(t*.72-6.*u);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   }`,
      fragmentShader: `varying vec2 v; void main(){
   float t=clamp(v.x+.18*v.y,0.,1.);
   vec3 col=mix(vec3(1.,.97,.56),vec3(1.,.575,.085),smoothstep(.14,.55,t));
   col=mix(col,vec3(1.,.17,.024),smoothstep(.52,1.,t));
   gl_FragColor=vec4(col,.64*(1.-smoothstep(.5,1.08,t)*.79));
  }`,
      side: T.FrontSide,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
    flames,
  );
  torch.renderOrder = 2;
  const corona = halo(camp, vec(0, 0.61, 0.18), 4.6, 0xff5619, 0.55, 4.3);
  const core = halo(camp, vec(0, 0.4, 0.21), 2.72, 0xff7212, 0.77, 1.93);
  for (const [ang, kind] of [
    [-0.33, 0],
    [2.9, 1],
    [4.35, 2],
  ]) {
    const x = Math.cos(ang) * 1.87,
      z = Math.sin(ang) * 1.87;
    const stool = group(camp, vec(x, onGround(x + FIRE.x, z + FIRE.z).y - 0.026, z));
    stool.rotation.y = Math.PI / 2 - ang;
    const shadowCtx = canvas(128, 64);
    const edge = shadowCtx.createLinearGradient(0, 0, 0, 64);
    edge.addColorStop(0, '#110f2200');
    edge.addColorStop(0.51, '#100a18f8');
    edge.addColorStop(1, '#110f2200');
    shadowCtx.fillStyle = edge;
    shadowCtx.fillRect(0, 0, 128, 64);
    const shade = mesh(
      new T.PlaneGeometry(1.42, 1.04),
      flat(0xffffff, { map: paint(shadowCtx), transparent: true, depthWrite: false, opacity: 0.84 }),
      stool,
      vec(0, 0.052, -0.068),
    );
    shade.rotation.x = -Math.PI / 2;
    const bark = matte(0x55322c),
      wood = matte(0xd09865),
      ring = matte(0x845534);
    const axis = vec(0.68, 0.19, 0),
      other = vec(-0.68, 0.19, 0);
    rod(stool, axis, other, 0.205, bark, 0.205, 14);
    for (let j = 0; j < 13; j++) {
      const a = (TAU * j) / 13,
        y = 0.19 + 0.2 * Math.cos(a),
        z = 0.2 * Math.sin(a);
      rod(stool, vec(-0.66, y, z), vec(0.671, y, z), 0.011, bark, 0.008, 4);
    }
    for (const sign of [-1, 1]) {
      for (const [rad, offset, mat] of [
        [0.184, 0.683, wood],
        [0.123, 0.686, ring],
        [0.114, 0.69, wood],
        [0.054, 0.694, ring],
      ]) {
        rod(stool, vec(sign * 0.68, 0.19, 0), vec(sign * offset, 0.19, 0), rad, mat, rad, 12);
      }
    }
    const geo = new T.CylinderGeometry(0.218, 0.218, 0.62, 14, 1, true, -1.6, 3.24);
    const cloth = mesh(
      geo,
      matte([0x426f7f, 0xa44438, 0x344065][kind], { side: T.DoubleSide }),
      stool,
      vec(0, 0.194, 0),
    );
    cloth.rotation.set(0, Math.PI / 2, Math.PI / 2, 'ZXY');
    for (const xx of [-0.257, 0.257]) {
      const stripe = mesh(
        new T.CylinderGeometry(0.22, 0.22, 0.021, 14, 1, true, -1.6, 3.24),
        matte(0xe5af6e, { side: T.DoubleSide }),
        stool,
        vec(xx, 0.194, 0),
      );
      stripe.rotation.copy(cloth.rotation);
    }
    if (kind == 2) {
      const book = group(stool, vec(-0.14, 0.425, 0));
      book.rotation.y = -0.24;
      for (const i of [-1, 1]) {
        const leaf = mesh(
          new T.BoxGeometry(0.19, 0.02, 0.242),
          matte(0xffe5c4),
          book,
          vec(i * 0.096, 0.01, 0),
        );
        leaf.rotation.z = i * 0.145;
        for (let j = 0; j < 5; j++)
          mesh(
            new T.BoxGeometry(0.127, 0.003, 0.005),
            matte(0xa58770),
            book,
            vec(i * 0.103, 0.023, 0.064 - j * 0.028),
          ).rotation.z = i * 0.145;
      }
    }
    const mug = matte([0x8bbdb0, 0xd3abb1, 0xf9d28d][kind]);
    rod(stool, vec(0.43, 0.385, 0), vec(0.43, 0.535, 0), 0.068, mug, 0.077, 16);
    rod(stool, vec(0.43, 0.535, 0), vec(0.43, 0.537, 0), 0.067, matte(0x291c22), 0.067, 16);
    mesh(new T.TorusGeometry(0.041, 0.01, 6, 12), mug, stool, vec(0.51, 0.47, 0));
  }
  // Individual embers follow the same gusts that bend nearby grass.
  const tex = canvas(32);
  tex.fillStyle = '#fff';
  tex.beginPath();
  tex.ellipse(16, 16, 5, 14, 0.16, 0, TAU);
  tex.fill();
  const bits = new T.BufferGeometry(),
    p = new Float32Array(94 * 3);
  const sparks = Array.from({ length: p.length / 3 }, () => [r(), r(), r()]);
  bits.setAttribute('position', new T.BufferAttribute(p, 3));
  const ember = new T.Points(
    bits,
    new T.PointsMaterial({
      size: 0.039,
      map: paint(tex),
      color: 0xffb55d,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  ember.frustumCulled = false;
  camp.add(ember);
  w.ticks.push(() => {
    const t = w.clock.value;
    const flash = 1 + 0.115 * Math.sin(11 * t) + 0.07 * Math.sin(t * 18.5) + 0.034 * Math.sin(t * 28.7);
    w.fire.value = flash;
    w.fireLight.intensity = 12 * flash;
    core.material.opacity = 0.88 * flash;
    corona.material.opacity = 0.56 * flash;
    sparks.forEach(([seed, u, v], i) => {
      const f = (t * (0.28 + v * 0.36) + seed) % 1;
      p[i * 3] =
        (u - 0.5) * 0.72 +
        Math.sin(t * 3 + seed * 71 + f * 3) * 0.15 +
        f * f * (0.53 + 0.48 * w.wind(u, 0));
      p[i * 3 + 1] = 0.27 + f * (0.68 + 2.16 * v);
      p[i * 3 + 2] = (v - 0.5) * 0.67 + Math.sin(t * 3 + u * 5) * 0.17;
    });
    bits.attributes.position.needsUpdate = true;
  });
  w.hotspots.push({ kind: 'camp', pos: vec(FIRE.x, 0.58, FIRE.z), size: 0.88 });
}
