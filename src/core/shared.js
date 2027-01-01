import * as T from '../../vendor/three.js';

export const TAU = 2 * Math.PI;
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => {
  const u = clamp((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};
export function rng(s = 9) {
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
export const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const rgb = (hex) => new T.Color(hex).convertLinearToSRGB();
export function canvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c.getContext('2d');
}
export function paint(ctx) {
  const t = new T.CanvasTexture(ctx.canvas);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
export function mesh(g, m, parent, p = vec()) {
  const obj = new T.Mesh(g, m);
  obj.position.copy(p);
  parent.add(obj);
  return obj;
}
export function group(parent, p = vec()) {
  const obj = new T.Group();
  obj.position.copy(p);
  parent.add(obj);
  return obj;
}
export const flat = (c, opts) => new T.MeshBasicMaterial({ color: c, ...opts });
export const matte = (c, opts) => new T.MeshLambertMaterial({ color: c, ...opts });
const cylinders = new Map();
export function rod(parent, a, b, r, mat, top = r, n = 8) {
  const d = b.clone().sub(a),
    id = [top / r, n].join('/');
  if (!cylinders.has(id)) cylinders.set(id, new T.CylinderGeometry(top / r, 1, 1, n));
  const m = mesh(cylinders.get(id), mat, parent, a.clone().lerp(b, 0.5));
  m.scale.set(r, d.length(), r);
  m.quaternion.setFromUnitVectors(vec(0, 1, 0), d.normalize());
  return m;
}
let haloTexture;
export function haloTex() {
  if (haloTexture) return haloTexture;
  const shine = canvas(128);
  const grad = shine.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [x, y] of [
    [0, 1],
    [0.06, 0.8],
    [0.15, 0.48],
    [0.32, 0.22],
    [0.6, 0.065],
    [1, 0],
  ])
    grad.addColorStop(x, 'rgba(255,255,255,' + y + ')');
  shine.fillStyle = grad;
  shine.fillRect(0, 0, 128, 128);
  haloTexture = paint(shine);
  return haloTexture;
}
export function halo(parent, p, size, color, opacity = 0.5, h = size) {
  const s = new T.Sprite(
    new T.SpriteMaterial({
      map: haloTex(),
      blending: T.AdditiveBlending,
      transparent: true,
      color,
      opacity,
      depthWrite: false,
      fog: false,
    }),
  );
  s.scale.set(size, h, 1);
  s.position.copy(p);
  parent.add(s);
  return s;
}
// Coordinates in metres. North is negative Z. All positions derive from this terrain.
export const FIRE = { x: -1.06, z: 0.15 };
export const route = [
  [0, 3.6],
  [0.95, 1.1],
  [2.3, -1.6],
  [2.65, -3.6],
  [1.3, -5.4],
  [-0.95, -7.5],
  [-1.12, -9.1],
  [0.35, -10.8],
  [3.75, -13.5],
  [4, -15.3],
  [2.4, -17.4],
  [1.55, -19.6],
  [4, -22],
  [6.4, -24.6],
  [6.7, -27],
  [5, -31],
];
const curve = new T.CatmullRomCurve3(route.map(([x, z]) => vec(x, 0, z)));
export const path = curve.getPoints(220);
export function pathX(z) {
  if (z > path[0].z) return 0;
  for (let i = 1; i < path.length; i++)
    if (path[i].z < z)
      return mix(path[i - 1].x, path[i].x, (z - path[i - 1].z) / (path[i].z - path[i - 1].z));
  return 5;
}
export function trailWidth(z) {
  return 0.34 + 0.36 * smooth(-25, 1, z);
}
export function campClear(x, z) {
  return Math.hypot(x - FIRE.x, z - FIRE.z);
}
export function height(x, z) {
  const d = Math.hypot(x, z);
  const w = smooth(1.65, 9, d),
    s = smooth(4, 16, Math.abs(x));
  const incline =
    0.48 * Math.sin(0.51 * x + z * 0.35) +
    0.31 * Math.cos(0.36 * x - 0.45 * z) +
    0.19 * Math.cos(z * 0.93 + 0.27 * x);
  const hills = Math.sin(0.26 * x + 0.16 * z) * 1.5 + 0.92 * Math.cos(z * 0.29 - x * 0.23);
  return (
    w * (0.26 * incline + s * (1.25 + hills) + 0.37 * Math.sin(-z * 0.34) + 0.035 * Math.sin(x * 3 + z)) -
    smooth(23, 42, d) * 5
  );
}
export const onGround = (x, z, y = 0) => vec(x, height(x, z) + y, z);
export const lamps = [
  [-1.45, 1],
  [-6.64, -1],
  [-10.69, 1],
  [-15.2, -1],
].map(([z, side]) => ({ x: pathX(z) + side * (trailWidth(z) + 0.27), z, side }));
// The lantern hangs from a beam. Its height is measured at the post, even on a slope.
export const fixture = { beam: 1.91, arm: 0.4, drop: 0.53 };
export const stops = lamps.map(({ x, z, side }) =>
  onGround(x, z, fixture.beam - fixture.drop).add(vec(-fixture.arm * side, 0, 0)),
);
export const colors = { night: 0x0c1735, sun: 0xffb476, ember: 0xff7530, brass: 0xe7b359, dew: 0xa4f1de };
export function makeScene() {
  const scene = new T.Scene();
  scene.background = new T.Color(0x344666);
  const camera = new T.PerspectiveCamera(58, 1, 0.04, 465);
  camera.rotation.order = 'YXZ';
  const layers = {};
  for (const name of ['sky', 'field', 'camp', 'trail', 'lights']) {
    layers[name] = group(scene);
    layers[name].name = name;
  }
  const sun = new T.DirectionalLight(0xffc88d, 1.45);
  sun.position.set(-9, 5, -15);
  const ambient = new T.HemisphereLight(0xc2d5ff, 0x827496, 1.21);
  const fireLight = new T.PointLight(0xff802b, 21, 5.5, 1.75);
  fireLight.position.copy(onGround(FIRE.x, FIRE.z, 0.65));
  const lampLight = new T.PointLight(0xffb653, 3, 3.6, 1.7);
  layers.lights.add(sun, ambient, fireLight, lampLight);
  const clock = { value: 0 },
    breeze = { value: 1 },
    fire = { value: 1 };
  return {
    scene,
    camera,
    layers,
    sun,
    ambient,
    fireLight,
    lampLight,
    clock,
    breeze,
    fire,
    lamps,
    stops,
    height,
    wind: (x, z) =>
      breeze.value *
      (0.62 * Math.sin(1.8 * clock.value + 0.55 * x + 0.39 * z) +
        0.38 * Math.sin(3.1 * clock.value - 0.26 * x + 0.82 * z)),
    ticks: [],
    hotspots: [],
    quality: 1,
  };
}
