import * as T from '../../vendor/three.js';
import { flat, canvas, paint, mesh, rng, vec, mix, smooth, TAU } from '../core/shared.js';

// Seamless value noise in a single texture. Used for both the clouds and the star river.
function noiseMap() {
  const r = rng(62276),
    n = 512,
    data = new Uint8Array(n * n * 4);
  for (let i = 0; i < data.length; i++) data[i] = r() * 256;
  const t = new T.DataTexture(data, n, n);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipMapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
const vertex = `
 varying vec3 ray;
 void main(){
   ray=position;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`;
const fragment = `
uniform sampler2D noiseTex;
uniform float time, moonX;
varying vec3 ray;
float n(vec2 p){vec2 f=fract(p);return texture2D(noiseTex,(floor(p)+.5+f*f*(3.-2.*f))/512.).x;}
float fBm(vec2 p){
 float val=.54*n(p);mat2 m=mat2(1.78,1.07,-1.07,1.78);
 p=m*p;val+=.265*n(p);p=m*p;val+=.125*n(p);p=m*p;val+=.06*n(p);return val+.03*n(m*p);
}
void main(){
 vec3 d=normalize(ray);
 float h=d.y;
 if(h<-.07){gl_FragColor=vec4(.315,.321,.48,1.);return;}
 float light=pow(max(0.,dot(d,normalize(vec3(-.255,.015,-1.)))),5.);
 vec3 low=mix(vec3(.85,.535,.55),vec3(1.,.758,.475),light);
 vec3 col=mix(low,vec3(.68,.406,.514)+vec3(.185,.065,.025)*light,smoothstep(.012,.135,h));
 col=mix(col,vec3(.236,.272,.51),smoothstep(.093,.288,h));
 col=mix(col,vec3(.038,.083,.22),smoothstep(.22,.481,h));
 col=mix(col,vec3(.016,.045,.128),smoothstep(.41,.84,h));
 float axis=dot(d,normalize(vec3(.88,-.56,.48)));
 vec2 u=(d.xy+d.z*vec2(.37,.17))*5.;
 float b=fBm(u*1.12);
 float fine=fBm(u*6.8+b);
 float dust=fBm(u*20.+fine*2.);
 float milky=exp(-abs(axis+.053*(b-.5))*6.5)*smoothstep(.09,.57,h);
 col+=mix(vec3(.41,.21,.46),vec3(.12,.44,.6),b)*milky*(.32+1.3*smoothstep(.31,.81,b*.5+.3*fine+.4*dust));
 col+=vec3(.15,.11,.22)*milky*smoothstep(.48,.66,b*fine+fine*dust);
 // Flattened turbulence creates long, broken cloud banks above the sunset.
 vec2 q=vec2(atan(d.x,-d.z)*3.8,h*22.+d.x*1.9);
 q.x-=time*.008;
 float s=fBm(q*vec2(.61,.57));
 float banks=fBm(q*vec2(1.,2.7)+s*2.2)*.64+.36*s;
 float amount=smoothstep(.46,.605,banks)*smoothstep(.025,.09,h)*(1.-smoothstep(.12,.355,h));
 vec3 under=mix(vec3(1.,.62,.443),vec3(.39,.289,.498),smoothstep(.045,.227,h));
 vec3 top=mix(vec3(.71,.391,.48),vec3(.168,.235,.41),smoothstep(.04,.25,h));
 col=mix(col,mix(under,top,smoothstep(.51,.67,banks)),amount*.88);
 col+=vec3(.23,.106,.04)*light*exp(-abs(h-.055)*17.);
 // Moon is an angular disc in the sky, maintaining its phase across all cameras.
 vec3 moon=normalize(vec3(moonX,.338-.072*(1.-smoothstep(.23,.405,moonX)),-1.));
 float m=length(d-moon);
 col+=vec3(.2,.18,.115)*exp(-m*13.)+vec3(.12,.14,.26)*exp(-m*4.);
 col=mix(col,vec3(.284,.357,.542),.41*(1.-smoothstep(.028,.0295,m)));
 float mask=(1.-smoothstep(.0278,.0294,m))*smoothstep(.029,.0303,length(d-normalize(moon+vec3(.012,.009,-.003))));
 col=mix(col,vec3(1.,.947,.766),mask);
 col+=vec3(.07,.052,.013)*exp(-m*33.);
 float gr=fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.23)))*43758.5)-.5;
 gl_FragColor=vec4(col+gr*.011,1.);
}`;

// Five independently seeded ridge profiles wrap the horizon. Angular coordinates keep
// parallax small behind the navigable meadow. The foreground forest is actual geometry.
function ridgeTexture() {
  const w = 8192,
    h = 640,
    ctx = canvas(w, h),
    r = rng(101);
  const colors = [
    ['#d8898a', '#f9ae76'],
    ['#995d80', '#df8c76'],
    ['#644d75', '#b77676'],
    ['#333e68', '#676288'],
    ['#183452', '#394776'],
  ];
  function ridge(j) {
    const profile = new Float32Array(w + 1);
    const layers = [];
    for (let k = 0; k < 10; k++) {
      const N = 12 * (1 << k);
      const line = Float32Array.from({ length: N }, () => r() - 0.5);
      layers.push(line);
    }
    for (let i = 0; i <= w; i++) {
      const a = (i / w) * TAU - Math.PI;
      let v = 0;
      layers.forEach((l, k) => {
        const m = l.length,
          u = (i * m) / w,
          t = u % 1;
        v += mix(l[Math.floor(u) % m], l[(Math.floor(u) + 1) % m], t) * Math.pow(0.575, k);
      });
      const gap = Math.exp(-Math.pow((a + 0.162) / 0.19, 2));
      const peak = (c, b) => Math.max(0, 1 - Math.abs(a - c) / b);
      let y =
        0.105 -
        j * 0.026 +
        v * (0.124 - j * 0.013) +
        (0.036 + 0.021 * Math.sin(a * 11 + j)) * Math.sin(a * 4.7 + j * 1.4);
      y = mix(y, 0.052 - 0.022 * j + 0.039 * v, gap);
      if (j === 1 || j === 2)
        y += 0.099 * peak(-0.565, 0.235) + 0.112 * peak(0.48, 0.27) + 0.066 * peak(0.72, 0.24);
      if (j === 3) y += 0.055 * peak(0.38, 0.19);
      profile[i] = ((0.365 - y) / 0.49) * h;
    }
    const grad = ctx.createLinearGradient(0, 210, 0, 533);
    grad.addColorStop(0.28, colors[j][0]);
    grad.addColorStop(1, colors[j][1]);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let i = 0; i <= w; i++) ctx.lineTo(i, profile[i]);
    ctx.lineTo(w, h);
    ctx.fill();
    // Fine crags, ridges, and snow streaks on the higher slopes
    for (let i = 1; i < w - 14; i++) {
      const y = profile[i];
      const l = (profile[i + 12] - profile[i]) * (i > w / 2 ? 1 : -1);
      const shade = l < 0;
      if (j < 3 && y < 368) {
        const reach = r() * (374 - y) * 0.48;
        ctx.fillStyle = shade ? 'rgba(51,49,96,.16)' : 'rgba(255,192,163,.09)';
        ctx.beginPath();
        ctx.moveTo(i, y);
        ctx.lineTo(i + 2, y + 2);
        ctx.lineTo(i + mix(-12, 12, r()) + reach * 0.35, reach + y);
        ctx.fill();
        if (!shade && y < 303 + 16 * r()) {
          ctx.fillStyle = 'rgba(255,195,166,' + (0.1 + 0.31 * r()) + ')';
          ctx.beginPath();
          ctx.moveTo(i, y);
          ctx.lineTo(i + 1.8, y + 1);
          ctx.lineTo(i + (0.5 - r()) * 8 + 5, y + r() * (311 - y) * 0.48 + 1);
          ctx.fill();
        }
      }
      if (j >= 3) {
        const hi = (j === 3 ? 10 : 22) * (0.5 + 0.5 * Math.sin(i * 0.05) ** 2) * r();
        const rad = hi * 0.168;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(i - rad, y + 2);
        ctx.lineTo(i + 0.35, y - hi);
        ctx.lineTo(i + rad, y + 2);
        ctx.fill();
      }
    }
    const mist = ctx.createLinearGradient(0, 414, 0, 522);
    mist.addColorStop(0, '#ffd49900');
    mist.addColorStop(1, j < 3 ? '#ffb39258' : '#c787aa21');
    ctx.fillStyle = mist;
    ctx.fillRect(0, 360, w, 280);
  }
  for (let i = 0; i < 5; i++) ridge(i);
  return paint(ctx);
}
export function makeSky(w) {
  const {
    layers: { sky },
    clock,
  } = w;
  const sphere = mesh(
    new T.SphereGeometry(394, 64, 40),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { time: clock, moonX: { value: 0.382 }, noiseTex: { value: noiseMap() } },
      vertexShader: vertex,
      fragmentShader: fragment,
    }),
    sky,
  );
  // Paint sky last among opaque objects so meadow pixels can skip the expensive noise.
  sphere.renderOrder = 100;
  const r = rng(270),
    positions = [],
    info = [];
  for (let i = 0; i < 23800; i++) {
    const a = r() * TAU,
      y = r(),
      rr = Math.sqrt(1 - y * y),
      x = Math.sin(a) * rr,
      z = -Math.cos(a) * rr;
    const axis = Math.abs(0.88 * x - 0.56 * y + 0.48 * z);
    if (
      y < 0.085 ||
      (axis > 0.175 && r() < 0.63) ||
      vec(x, y, z).distanceTo(vec(0.382, 0.338, -1).normalize()) < 0.033
    )
      continue;
    positions.push(x * 349, y * 349, z * 349);
    info.push(
      0.82 + r() ** 4 * 2.14 + (r() < 0.019 ? 5.5 : 0),
      r() * TAU,
      smooth(0.085, 0.39, y) * (0.5 + r() * 0.75),
    );
  }
  const geom = new T.BufferGeometry();
  geom.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geom.setAttribute('info', new T.Float32BufferAttribute(info, 3));
  const stars = new T.Points(
    geom,
    new T.ShaderMaterial({
      uniforms: { time: clock, scale: { value: 1 } },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `attribute vec3 info;uniform float time,scale;varying float alpha,sz;
    void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);sz=info.x;
     gl_PointSize=max(1.,sz*scale*1.55);alpha=info.z*(.77+.23*sin(time*(1.+info.y*.23)+info.y));}`,
      fragmentShader: `varying float alpha,sz;void main(){vec2 a=abs(gl_PointCoord-.5)*2.;float v=length(a);
   float star=smoothstep(5.,6.,sz)*exp(-min(a.x,a.y)*13.)*(1.-v);
   gl_FragColor=vec4(vec3(.88,.9,1.),alpha*(exp(-v*v*(sz>4.?20.:3.))+star));}`,
    }),
  );
  stars.renderOrder = -90;
  sky.add(stars);
  const points = [],
    uv = [],
    idx = [];
  const n = 768;
  for (let i = 0; i <= n; i++) {
    const a = (i / n - 0.5) * TAU;
    for (let j = 0; j < 2; j++) {
      points.push(184 * Math.sin(a), 184 * (0.365 - 0.49 * j), -184 * Math.cos(a));
      uv.push(i / n, 1 - j);
    }
    const b = i * 2;
    if (i < n) idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
  }
  const ring = new T.BufferGeometry();
  ring.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  ring.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  ring.setIndex(idx);
  const mountain = mesh(
    ring,
    flat(0xffffff, { map: ridgeTexture(), side: T.DoubleSide, transparent: true, depthWrite: false }),
    sky,
  );
  mountain.renderOrder = -80;
  w.ticks.push(() => {
    sky.position.copy(w.camera.position);
    sphere.material.uniforms.moonX.value = Math.min(0.475, w.camera.aspect * 0.49);
    stars.material.uniforms.scale.value = Math.max(1, w.pixelRatio);
  });
}
