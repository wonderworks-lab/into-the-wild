import * as T from '../../vendor/three.js';
import {
  mesh,
  group,
  rod,
  halo,
  haloTex,
  vec,
  onGround,
  lamps,
  stops,
  fixture,
  clamp,
  rng,
  TAU,
  canvas,
  paint,
  matte,
  flat,
  pathX,
} from '../core/shared.js';

function parchment(special) {
  const g = canvas(256),
    r = rng(779),
    grad = g.createLinearGradient(0, 0, 0, 256);
  for (const [a, c] of [
    [0, '#aa3811'],
    [0.12, '#ff9b2d'],
    [0.4, '#ffe794'],
    [0.52, '#fffbd8'],
    [0.8, '#ffb329'],
    [1, '#c45108'],
  ])
    grad.addColorStop(a, c);
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#8430054a';
  for (let i = 0; i <= 256; i += 14) g.fillRect(0, i, 256, 0.8);
  for (let i = 0; i < 4600; i++) {
    g.fillStyle = r() < 0.5 ? '#ffefc724' : '#7e410c15';
    g.fillRect(r() * 256, r() * 256, 0.75, 1 + r() * 3);
  }
  g.fillStyle = '#92310a8c';
  for (let i = 0; i < 256; i += 32) {
    g.fillRect(i, 0, 1.2, 256);
  }
  for (let i = 0; i < 4; i++) {
    g.save();
    g.translate(32 + 64 * i, 130);
    g.scale(1, 1.52);
    g.fillStyle = special ? '#87450b' : '#9b531038';
    g.beginPath();
    for (let j = 0; j < 8; j++) {
      const a = (j * TAU) / 8,
        rad = j % 2 === 0 ? 22 : 6;
      g.lineTo(Math.sin(a) * rad, Math.cos(a) * rad);
    }
    g.fill();
    g.restore();
  }
  return paint(g);
}
export function makeLanterns(w) {
  const { trail } = w.layers;
  const wood = matte(0x533333),
    brass = matte(0xd18b43),
    dark = matte(0x28192a),
    thread = matte(0xc56528);
  const paper = [flat(0xffffff, { map: parchment(false) }), flat(0xffffff, { map: parchment(true) })];
  lamps.forEach(({ x, z, side }, i) => {
    const base = group(trail, onGround(x, z));
    base.rotation.y = side === 1 ? 0 : Math.PI;
    const H = fixture.beam;
    rod(base, vec(0, -0.18), vec(0, H + 0.16), 0.058, wood, 0.043);
    rod(base, vec(-0.54, H), vec(0.12, H), 0.037, wood, 0.035);
    rod(base, vec(0, H - 0.34), vec(-0.26, H), 0.019, brass);
    rod(base, vec(0, 0), vec(0, 0.28), 0.079, dark, 0.075);
    for (const y of [0.25, H - 0.09, H + 0.095]) rod(base, vec(0, y - 0.02), vec(0, y + 0.02), 0.06, brass);
    const lamp = group(base, vec(-fixture.arm, H));
    lamp.name = 'Lantern ' + (i + 1);
    rod(lamp, vec(), vec(0, -0.235), 0.009, brass);
    const paperShape = [
      [0.078, -0.78],
      [0.16, -0.728],
      [0.201, -0.61],
      [0.206, -0.47],
      [0.176, -0.36],
      [0.1, -0.287],
    ].map(([a, b]) => new T.Vector2(a, b));
    mesh(new T.LatheGeometry(paperShape, 20), paper[i === 3 ? 1 : 0], lamp);
    rod(lamp, vec(0, -0.32), vec(0, -0.194), 0.209, dark, 0.033, 8);
    rod(lamp, vec(0, -0.327), vec(0, -0.303), 0.208, brass, 0.22, 8);
    rod(lamp, vec(0, -0.81), vec(0, -0.747), 0.087, dark, 0.142, 12);
    rod(lamp, vec(0, -0.815), vec(0, -0.796), 0.084, brass, 0.103, 12);
    rod(lamp, vec(0, -0.81), vec(0, -0.916), 0.015, thread);
    if (i === 3) {
      const star = new T.Shape();
      for (let k = 0; k < 8; k++) {
        const a = (TAU * k) / 8,
          rad = k % 2 ? 0.044 : 0.142;
        const u = Math.sin(a) * rad,
          v = Math.cos(a) * rad;
        if (k === 0) star.moveTo(u, v);
        else star.lineTo(u, v);
      }
      star.closePath();
      mesh(
        new T.ExtrudeGeometry(star, {
          depth: 0.018,
          bevelSize: 0.008,
          bevelThickness: 0.01,
          bevelSegments: 2,
        }),
        flat(0xffdd76),
        lamp,
        vec(0, -1.033, 0),
      );
      halo(lamp, vec(0, -1.034, -0.06), 0.78, 0xffc974, 0.9);
    } else {
      rod(lamp, vec(0, -1.06), vec(0, -0.916), 0.046, thread, 0.017);
    }
    const aura = halo(lamp, vec(0, -0.54, side * 0.08), 2.84, 0xff8e33, 0.65);
    halo(lamp, vec(0, -0.54, side * 0.16), 1.19, 0xffae52, 0.57);
    const v = stops[i].clone(),
      center = vec(0, -fixture.drop, 0);
    w.hotspots.push({ kind: 'note', i, pos: v, size: 0.4 });
    w.ticks.push(() => {
      const t = w.clock.value;
      lamp.rotation.z = 0.115 * side * w.wind(x, z);
      lamp.rotation.x = 0.05 * Math.sin(x + t * 1.65) * w.breeze.value;
      lamp.rotation.y = 0.09 * Math.sin(t * 1.51 + i);
      aura.material.opacity = 0.64 + 0.07 * Math.sin(t * 2 + i);
      lamp.localToWorld(v.copy(center));
    });
  });
  w.ticks.push(() => {
    const nearest = w.hotspots
      .filter((h) => h.kind === 'note')
      .sort(
        (a, b) => a.pos.distanceToSquared(w.camera.position) - b.pos.distanceToSquared(w.camera.position),
      )[0];
    w.lampLight.position.copy(nearest.pos).add(vec(0, 0.13, 0.22));
  });
  motes(w);
  // A single thread of light is only visible when seen from above.
  const traces = [];
  for (let j = 0; j < 125; j++) {
    const z = 1 - j * 0.154;
    traces.push(...onGround(pathX(z), z, 0.18).toArray());
  }
  const gems = new T.BufferGeometry();
  gems.setAttribute('position', new T.Float32BufferAttribute(traces, 3));
  const contour = new T.Points(
    gems,
    new T.PointsMaterial({
      size: 0.43,
      map: haloTex(),
      color: 0xffcf65,
      opacity: 0,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  trail.add(contour);
  w.ticks.push(() => {
    const v = clamp((w.camera.position.y - 3) / 10);
    contour.visible = v > 0.03;
    contour.material.opacity = v * (0.74 + 0.17 * Math.sin(w.clock.value * 2));
  });
}
function motes(w) {
  const r = rng(7693);
  const data = [];
  for (let i = 0; i < 310; i++) {
    const z = r() * 28 - 21,
      x = (r() - 0.5) * 23;
    data.push([x, onGround(x, z, 0.12 + r() ** 2 * 1.17).y, z, r() * TAU, r()]);
  }
  for (let i = 0; i < 120; i++) {
    const z = r() * 22 - 20,
      x = pathX(z) + (r() - 0.5) * 1.3;
    data.push([x, onGround(x, z, 0.078 + r() * 0.11).y, z, r() * TAU, 0.05 + r() * 0.28]);
  }
  const p = new Float32Array(data.length * 3),
    f = new Float32Array(data.length),
    geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(p, 3));
  geo.setAttribute('pulse', new T.BufferAttribute(f, 1));
  const points = new T.Points(
    geo,
    new T.ShaderMaterial({
      uniforms: { size: { value: 1 } },
      depthWrite: false,
      transparent: true,
      blending: T.AdditiveBlending,
      vertexShader: `attribute float pulse;uniform float size;varying float light;void main(){
 vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;
 gl_PointSize=size*clamp(163./(-v.z),4.,44.)*(.4+pulse*.83);light=pulse;}`,
      fragmentShader: `varying float light;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(1.,.79,.31,light*(exp(-d*d*6.)*.5+1.-smoothstep(.02,.17,d)));}`,
    }),
  );
  points.frustumCulled = false;
  w.layers.trail.add(points);
  w.ticks.push(() => {
    const t = w.clock.value;
    points.material.uniforms.size.value = w.pixelRatio;
    data.forEach(([x, y, z, b, u], i) => {
      const k = t * (0.31 + u * 0.23) + b;
      p[i * 3] = x + 0.39 * Math.sin(k) + 0.14 * Math.sin(t + z);
      p[i * 3 + 1] = y + 0.22 * u * Math.cos(k * 2 + b);
      p[i * 3 + 2] = z + 0.23 * Math.sin(k * 1.8);
      f[i] = Math.pow(0.5 + 0.5 * Math.sin(b * 4 + t * (u + 0.89)), 2) * (0.32 + 0.65 * u);
    });
    geo.attributes.position.needsUpdate = true;
    geo.attributes.pulse.needsUpdate = true;
  });
}
