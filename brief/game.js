import * as THREE from 'three';
import { buildArm } from './arm.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { clone as skClone } from './vendor/SkeletonUtils.js';
{
const $ = id => document.getElementById(id);
const GREEN = 0x3fd47a;
const loadEl = $('load'), startBtn = $('start');
const isTouch = matchMedia('(pointer:coarse)').matches;
if (isTouch) $('mob').classList.remove('hide');

/* ---------- renderer + post ---------- */
const canvas = $('c');
// graphics quality: guessed from the graphics chip on first run, changeable from the HUD, remembered
const QUALITY = { level: (() => { let q = null; try { q = localStorage.getItem('briefQuality'); } catch (e) { } if (q === 'low' || q === 'medium' || q === 'high') return q;
  let gpu = ''; try { const gl = document.createElement('canvas').getContext('webgl'); const ext = gl && gl.getExtension('WEBGL_debug_renderer_info'); gpu = String(gl ? gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) : '').toLowerCase(); } catch (e) { }
  const weak = isTouch || /intel|uhd|iris|hd graphics|mali|adreno|powervr|swiftshader|llvmpipe|vega [0-9] |radeon\(tm\) graphics/.test(gpu) || (navigator.hardwareConcurrency || 8) <= 4;
  const strong = /rtx|rx [5-9][0-9]{3}|gtx 1[0-9]{3}|apple m[1-9] (pro|max|ultra)/.test(gpu);
  return weak ? 'low' : strong ? 'high' : 'medium'; })() };
try { QUALITY.chosen = localStorage.getItem('briefQualityChosen') === '1'; } catch (e) { }   // a setting the player picked is never overridden
const QSET = {
  low: { pr: .8, prMin: .5, fogNear: 18, fogFar: 115, shadow: 1024, spotShadows: false, normals: false, walkers: 14, traffic: 4, moonEvery: 5, rigNear: 22 },
  medium: { pr: 1, prMin: .6, fogNear: 24, fogFar: 160, shadow: 2048, spotShadows: true, normals: true, walkers: 24, traffic: 7, moonEvery: 3, rigNear: 30 },
  high: { pr: 1.5, prMin: .7, fogNear: 30, fogFar: 210, shadow: 2048, spotShadows: true, normals: true, walkers: 38, traffic: 10, moonEvery: 3, rigNear: 35 } };
let QS = QSET[QUALITY.level];
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, QS.pr));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
const scene = new THREE.Scene();
if (location.search.includes('trace')) { const _add = scene.add.bind(scene); scene.add = (...objs) => { const st = (new Error().stack || '').split('\n')[2] || ''; for (const o of objs) o.userData.from = st.trim().slice(3, 60); return _add(...objs); }; }
scene.background = new THREE.Color(0x1b1e25);
const OUT_FOG = scene.fog = new THREE.Fog(0x272b33, QS.fogNear, QS.fogFar);
const camera = new THREE.PerspectiveCamera(72, 1, 0.05, 900);
scene.add(camera); camera.layers.enable(1);

const rtC = new THREE.WebGLRenderTarget(2, 2);
rtC.depthTexture = new THREE.DepthTexture(2, 2); rtC.depthTexture.type = THREE.UnsignedIntType;
rtC.texture.generateMipmaps = true; rtC.texture.minFilter = THREE.LinearMipmapLinearFilter;
const rtN = new THREE.WebGLRenderTarget(2, 2);
const normalMat = new THREE.MeshNormalMaterial({ side: THREE.DoubleSide });
const post = new THREE.ShaderMaterial({
  uniforms: { tC: { value: rtC.texture }, tD: { value: rtC.depthTexture }, tN: { value: rtN.texture }, useN: { value: QS.normals ? 1 : 0 }, taps: { value: QS.normals ? 8 : 4 }, wet: { value: 1 }, bloomQ: { value: QS.normals ? 1 : 0 }, upV: { value: new THREE.Vector3(0, 1, 0) }, invProj: { value: new THREE.Matrix4() }, camWorld: { value: new THREE.Matrix4() }, res: { value: new THREE.Vector2(2, 2) }, time: { value: 0 }, near: { value: camera.near }, far: { value: camera.far }, flick: { value: 1 }, rainAmt: { value: 1 } },
  vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader: `
  varying vec2 vUv;uniform sampler2D tC,tD,tN;uniform vec2 res;uniform float time,near,far,flick,rainAmt,useN,taps,wet,bloomQ;uniform vec3 upV;uniform mat4 invProj,camWorld;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float lin(vec2 uv){float z=texture2D(tD,uv).r*2.-1.;return 2.*near*far/(far+near-z*(far-near));}
  float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}
  void main(){
    vec2 px=1./res;float st=floor(time*8.);
    vec2 cell=floor(vUv*res/7.);
    vec2 j=(vec2(h(cell+st),h(cell+st+9.1))-.5)*px*.7;
    vec2 uv=vUv+j;
    float d0=lin(uv);vec3 n0=texture2D(tN,uv).xyz*2.-1.;
    float t=clamp(res.y/640.,1.,2.4);
    float ink=0.;
    vec2 o[8];o[0]=vec2(t,0.);o[1]=vec2(-t,0.);o[2]=vec2(0.,t);o[3]=vec2(0.,-t);o[4]=vec2(.7,.7)*t;o[5]=vec2(-.7,.7)*t;o[6]=vec2(.7,-.7)*t;o[7]=vec2(-.7,-.7)*t;
    for(int i=0;i<8;i++){
      if(float(i)>=taps)break;
      vec2 u=uv+o[i]*px;
      float d=lin(u);
      ink=max(ink,smoothstep(.03,.07,abs(d-d0)/min(d,d0)));
      if(useN>.5){vec3 n=texture2D(tN,u).xyz*2.-1.;ink=max(ink,smoothstep(.2,.4,1.-dot(n,n0))*.8);}
    }
    ink*=(1.-smoothstep(40.,105.,d0))*.85;
    vec3 lc=texture2D(tC,vUv).rgb;
    // glow: the blurred mip levels of the frame, only what's brighter than a threshold (lamps, lit windows, headlamps)
    vec3 g2=texture2D(tC,vUv,2.5).rgb,g4=texture2D(tC,vUv,4.5).rgb,g6=texture2D(tC,vUv,6.).rgb;
    vec3 glow=max(g4-.5,0.)*.55+max(g6-.38,0.)*.8; if(bloomQ>.5)glow+=max(g2-.62,0.)*.35;
    // wet streets: where the surface faces up and lies at your feet's level, it's wet; puddles come and go across the
    // ground (fixed to the world, not the screen), darkening it and catching streaks of whatever light stands above
    if(wet>0.&&useN>.5){
      float gnd=smoothstep(.78,.93,dot(n0,upV));
      if(gnd>0.){
        float z=texture2D(tD,vUv).r*2.-1.;vec4 vp=invProj*vec4(vUv*2.-1.,z,1.);vp/=vp.w;vec3 wp=(camWorld*vp).xyz;
        float lvl=(1.-smoothstep(.35,.7,abs(wp.y-(camWorld[3].y-1.62))))*smoothstep(-6.27,-6.12,wp.y);   // not the sea itself
        vec2 q=wp.xz*.32;vec2 iq=floor(q),fq=fract(q);fq=fq*fq*(3.-2.*fq);
        float pn=mix(mix(h(iq),h(iq+vec2(1.,0.)),fq.x),mix(h(iq+vec2(0.,1.)),h(iq+vec2(1.,1.)),fq.x),fq.y);
        q=wp.xz*1.1;iq=floor(q);fq=fract(q);fq=fq*fq*(3.-2.*fq);pn=pn*.7+.3*mix(mix(h(iq+7.),h(iq+vec2(8.,7.)),fq.x),mix(h(iq+vec2(7.,8.)),h(iq+vec2(8.,8.)),fq.x),fq.y);
        float puddle=smoothstep(.5,.62,pn),w=gnd*lvl*wet*(.35+.65*puddle)*(1.-smoothstep(30.,90.,d0));
        vec3 refl=vec3(0.);float st=.012+.02*smoothstep(3.,25.,d0);
        for(int i=1;i<9;i++){float fi=float(i);vec3 s=texture2D(tC,vUv+vec2(0.,fi*st),3.).rgb;refl+=max(s-.3,0.)*(1.-fi/9.);}
        lc=mix(lc,lc*.62,w*puddle*.8)+refl*w*.32;
      }
    }
    // a gentle filmic curve: highlights roll off instead of clipping, then a cool cast in the shadows and a warm one in the light
    vec3 x=(lc+glow*.6)*1.18;vec3 ac=clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);
    vec3 col=pow(mix(clamp(x,0.,1.),ac,.65),vec3(.4545));
    float L=lum(col);col*=mix(vec3(.95,.98,1.05),vec3(1.04,1.,.93),smoothstep(.2,.8,L));
    col=mix(col,vec3(.04,.035,.03),ink*(1.-smoothstep(.9,1.4,lum(glow)*3.)));
    // rain streaks
    float r=0.;
    for(int L=0;L<3;L++){
      float fl=float(L);
      vec2 p=vUv*vec2(res.x/res.y,1.)*vec2(70.+fl*30.,7.+fl*2.);
      p.x+=p.y*.22;p.y+=time*(4.5+fl*1.6);
      vec2 id=floor(p);vec2 f=fract(p);float hh=h(id+fl*17.);
      float x=abs(f.x-.5-(hh-.5)*.6);
      r=max(r,step(.86,hh)*smoothstep(.07,.0,x)*smoothstep(0.,.35,f.y)*smoothstep(1.,.75,f.y)*(.55-fl*.13));
    }
    col=mix(col,vec3(.82,.85,.9),r*.32*rainAmt);
    // scratches, grain, vignette, flicker
    float sc=step(.9996,h(vec2(floor(vUv.x*260.),st)))*step(.8,h(vec2(st,3.)));
    col=mix(col,vec3(.85),sc*.35);
    col+=(h(vUv*res+fract(time)*91.)-.5)*.09;
    vec2 q=vUv-.5;col*=1.-dot(q,q)*1.25;
    col*=flick;
    gl_FragColor=vec4(col,1.);
  }`,
  depthTest: false, depthWrite: false
});
const postScene = new THREE.Scene();
const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post));

function resize() {
  const w = innerWidth, h = innerHeight, pr = renderer.getPixelRatio();
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  rtC.setSize(w * pr, h * pr); rtN.setSize(w * pr, h * pr);
  post.uniforms.res.value.set(w * pr, h * pr);
}
addEventListener('resize', resize); resize();

/* ---------- materials ---------- */
// light in five soft bands rather than three hard ones: still drawn, less cartoon
const grad = new THREE.DataTexture(new Uint8Array([58, 92, 138, 196, 255]), 5, 1, THREE.RedFormat);
grad.minFilter = grad.magFilter = THREE.LinearFilter; grad.needsUpdate = true;
const gradSoft = new THREE.DataTexture(new Uint8Array([78, 128, 190, 236, 255]), 5, 1, THREE.RedFormat); gradSoft.minFilter = gradSoft.magFilter = THREE.LinearFilter; gradSoft.needsUpdate = true;
// rigged people (see toonPerson): loaded before anything is built
const SKINMAT = new Map();
const RIGS = [], WPOOL = []; let RIGF = 1;
const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3();
const HEIGHT = { trench: 1.82, lady: 1.66, newsboy: 1.42, gent: 1.78, scarfgirl: 1.62, heavy: 1.86, bobby: 1.9, vera: 1.68 };
// CC0 scanned surfaces from Poly Haven (see tex/CREDITS.txt): photo colour plus a normal map for the bumps, 512px so they stay light
async function loadScans() {
  const want = ['cobblestone_square', 'concrete_tiles', 'asphalt_02', 'brick_wall_001', 'pebble_ground_01', 'plastered_wall_02', 'sandstone_blocks_04', 'brown_planks_04', 'bark_brown_02', 'roof_slates_02', 'painted_plaster_wall'], norm = QUALITY.level !== 'low', noN = new Set(['brick_wall_001', 'plastered_wall_02', 'brown_planks_04', 'painted_plaster_wall']);
  const one = f => fetch('tex/' + f + '.jpg').then(r => r.ok ? r.blob() : null).then(b => b && createImageBitmap(b)).catch(() => null);
  const out = {}; await Promise.all(want.flatMap(n => [one(n + '_diff').then(i => out[n] = i), norm && !noN.has(n) ? one(n + '_nor_gl').then(i => out[n + '_n'] = i) : null])); return out;
}
// a repeating texture from a scan; normal maps go in as data, not colour
function scanTex(name, normal) { const im = SCAN[normal ? name + '_n' : name]; if (!im) return null;
  const t = new THREE.Texture(im); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = normal ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = QUALITY.level === 'low' ? 2 : 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; return t; }
// toon material options for a scanned surface, falling back to the hand-drawn one if the scan didn't load
function scanMat(name, fallback, rep, extra = {}) { const m = scanTex(name); if (!m) return { map: fallback(), ...extra };
  const n = scanTex(name, true); m.repeat.set(rep, rep); const o = { map: m, ...extra }; if (n) { n.repeat.set(rep, rep); o.normalMap = n; o.normalScale = new THREE.Vector2(.9, .9); } return o; }
const [HUMAN, SCAN] = await Promise.all([loadHumans(), loadScans()]);
/* ---------- surface detail: every plain toon surface picks up the grain of a real scanned material, projected from the
   three world axes (no UVs needed), so stone looks like stone blocks, timber like planks, a pillar box like painted iron.
   The kinds are packed as greyscale into the channels of two small atlases; a baked group carries its kind per vertex. ---------- */
const DK = { none: 0, grain: 1, stone: 2, wood: 3, bark: 4, slate: 5, pebble: 6, leaf: 7, paint: 8, plaster: 9 };
let DKOFF = 0;   // people switch it off while they're being built: skin and cloth keep their own look
const DET = (() => {
  const on = !!(SCAN.plastered_wall_02 && SCAN.sandstone_blocks_04);   // built whatever the level, switched by dOn so changing graphics takes effect at once
  if (!on) return { on: false };
  const S = 256, atlas = names => { const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), out = g.createImageData(S, S);
    names.forEach((n, ch) => { const im = n === '@leaf' ? leafDetail() : SCAN[n]; if (!im) { for (let i = 0; i < S * S; i++) out.data[i * 4 + ch] = 128; return; }
      g.drawImage(im, 0, 0, S, S); const d = g.getImageData(0, 0, S, S).data, L = new Float32Array(S * S); let m = 0;
      for (let i = 0; i < S * S; i++) { L[i] = d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11; m += L[i]; } m /= S * S; let v = 0; for (let i = 0; i < S * S; i++) v += (L[i] - m) ** 2; const sd = Math.sqrt(v / (S * S)) || 1;
      for (let i = 0; i < S * S; i++) out.data[i * 4 + ch] = Math.max(0, Math.min(255, 128 + (L[i] - m) / sd * 42)); });
    const t = new THREE.DataTexture(out.data, S, S, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; };
  // leaves: clusters of small lit-and-shaded leaves, drawn rather than scanned (no free scan of a canopy tiles well)
  const leafDetail = () => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#3a3a3a'; g.fillRect(0, 0, 256, 256); let sd = 7; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 2600; i++) { const x = r() * 256, y = r() * 256, a = r() * 6.3, L = 5 + r() * 7, v = 60 + r() * 150 | 0;
      for (const [dx, dy] of [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]]) { g.save(); g.translate(x + dx, y + dy); g.rotate(a); const gr = g.createLinearGradient(0, -L / 3, 0, L / 3); gr.addColorStop(0, `rgb(${v + 40},${v + 40},${v + 40})`); gr.addColorStop(1, `rgb(${v * .55 | 0},${v * .55 | 0},${v * .55 | 0})`); g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, L, L * .42, 0, 0, 7); g.fill(); g.restore(); } }
    return c; };
  const A1 = atlas(['plastered_wall_02', 'sandstone_blocks_04', 'brown_planks_04', 'bark_brown_02']), A2 = atlas(['roof_slates_02', 'pebble_ground_01', '@leaf', 'painted_plaster_wall']);
  const V = (a, b, c, d) => new THREE.Vector4(a, b, c, d);
  //            weights in atlas 1 (plaster, stone, planks, bark)  atlas 2 (slate, pebbles, brick, paint)   metres a tile, strength
  const K = [[V(0, 0, 0, 0), V(0, 0, 0, 0), 1, 0], [V(1, 0, 0, 0), V(0, 0, 0, 0), 2.6, .34], [V(.15, .85, 0, 0), V(0, 0, 0, 0), 2.0, 1.1], [V(0, 0, 1, 0), V(0, 0, 0, 0), 1.3, .7],
    [V(0, 0, 0, 1), V(0, 0, 0, 0), 1.2, .7], [V(0, 0, 0, 0), V(1, 0, 0, 0), 2.6, .6], [V(0, 0, 0, 0), V(0, 1, 0, 0), 1.4, .7], [V(0, 0, 0, 0), V(0, 0, 1, 0), .8, 1.0],
    [V(.55, 0, 0, 0), V(0, 0, 0, .45), 1.1, .75], [V(.6, 0, 0, 0), V(0, 0, 0, .4), 2.2, .7]];
  return { on: true, u: { dOn: { value: QUALITY.level === 'low' ? 0 : 1 }, dA1: { value: A1 }, dA2: { value: A2 }, dW1: { value: K.map(k => k[0]) }, dW2: { value: K.map(k => k[1]) }, dSS: { value: K.map(k => new THREE.Vector2(k[2], k[3])) } } };
})();
function addDetail(mat, kind, perVertex = false) {
  if (!DET.on || mat.userData.dkPatched) return mat; mat.userData.dkPatched = true; const idx = typeof kind === 'number' ? kind : (DK[kind] ?? 1); if (!perVertex && !idx) return mat;
  mat.userData.dk = idx; const prevOBC = mat.onBeforeCompile;
  mat.onBeforeCompile = sh => { if (prevOBC) prevOBC(sh); Object.assign(sh.uniforms, DET.u); sh.uniforms.dKindU = { value: idx };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float dKindU;' + (perVertex ? 'attribute float dKind;' : '') + 'flat varying float vDK;varying vec3 vDW;varying vec3 vDN;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 dwp = vec4(transformed, 1.); vec3 dn = objectNormal;
        #ifdef USE_INSTANCING
          dwp = instanceMatrix * dwp; dn = mat3(instanceMatrix) * dn;
        #endif
        dwp = modelMatrix * dwp; vDW = dwp.xyz; vDN = normalize(mat3(modelMatrix) * dn); vDK = ${perVertex ? 'dKind' : 'dKindU'};`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float dOn;uniform sampler2D dA1;uniform sampler2D dA2;uniform vec4 dW1[10];uniform vec4 dW2[10];uniform vec2 dSS[10];flat varying float vDK;varying vec3 vDW;varying vec3 vDN;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        { int k = int(vDK + .5); vec2 ss = dSS[k];
          if (ss.y > 0. && dOn > .5) { vec3 bw = pow(abs(normalize(vDN)), vec3(4.)); bw /= bw.x + bw.y + bw.z + 1e-4; vec3 p = vDW / ss.x;
            vec4 a1 = texture2D(dA1, p.zy) * bw.x + texture2D(dA1, p.xz) * bw.y + texture2D(dA1, p.xy) * bw.z;
            vec4 a2 = texture2D(dA2, p.zy) * bw.x + texture2D(dA2, p.xz) * bw.y + texture2D(dA2, p.xy) * bw.z;
            float d = dot(a1, dW1[k]) + dot(a2, dW2[k]); diffuseColor.rgb *= clamp(1. + (d - .5) * 2. * ss.y, .35, 1.6); } }`); };
  mat.customProgramCacheKey = () => 'dk' + (perVertex ? 'v' : 'u'); return mat;
}
const isGreen = c => { const k = new THREE.Color(c); return k.g > k.r * 1.12 && k.g > k.b * 1.02 && k.g < .9; };
const toon = (color, extra = {}) => { const { detail, ...rest } = extra, m = new THREE.MeshToonMaterial({ color, gradientMap: grad, ...rest });
  if (!DKOFF && !rest.transparent && (!rest.map || detail)) addDetail(m, detail ?? (isGreen(color) ? 'leaf' : 'grain')); else m.userData.dk = DK[detail] || 0; return m; };


function facadeTextures() {
  const W = 512, H = 336, cw = 64, rh = 56; // 8 cols x 6 floors, 16px per metre
  const a = document.createElement('canvas'); a.width = W; a.height = H;
  const e = document.createElement('canvas'); e.width = W; e.height = H;
  const g = a.getContext('2d'), x = e.getContext('2d');
  g.fillStyle = '#c9c9c9'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#bdbdbd'; for (let y = 0; y < H; y += 6) g.fillRect(0, y, W, 1);
  x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let r = 0; r < 6; r++) {
    const y0 = H - (r + 1) * rh;
    g.fillStyle = '#222'; g.fillRect(0, y0 + rh - 3, W, 3);
    for (let c = 0; c < 8; c++) {
      const x0 = c * cw, lit = rnd() < (r === 0 ? .55 : .3);
      if (r === 0) {
        const wx = x0 + 5, wy = y0 + 10, ww = cw - 10, wh = rh - 16;
        g.fillStyle = lit ? '#f4f1e8' : '#2b2b2b'; g.fillRect(wx, wy, ww, wh);
        g.strokeStyle = '#111'; g.lineWidth = 4; g.strokeRect(wx, wy, ww, wh);
        if (rnd() < .5) { for (let k = 0; k < 6; k++) { g.fillStyle = k % 2 ? '#f0f0f0' : '#1a1a1a'; g.fillRect(x0 + 2 + k * (cw - 4) / 6, y0 + 2, (cw - 4) / 6 + 1, 8); } }
        if (lit) { x.fillStyle = '#fff'; x.fillRect(wx, wy, ww, wh); }
      } else {
        const wx = x0 + 19, wy = y0 + 12, ww = 26, wh = 32;
        g.fillStyle = lit ? '#f4f1e8' : '#2f2f2f'; g.fillRect(wx, wy, ww, wh);
        g.strokeStyle = '#111'; g.lineWidth = 3; g.strokeRect(wx, wy, ww, wh);
        g.beginPath(); g.moveTo(wx + ww / 2, wy); g.lineTo(wx + ww / 2, wy + wh); g.moveTo(wx, wy + wh * .45); g.lineTo(wx + ww, wy + wh * .45); g.lineWidth = 2; g.stroke();
        g.fillStyle = '#111'; g.fillRect(wx - 3, wy + wh, ww + 6, 4);
        if (lit) { x.fillStyle = '#fff'; x.fillRect(wx + 2, wy + 2, ww - 4, wh - 4); if (rnd() < .4) { x.fillStyle = '#000'; x.fillRect(wx + 2, wy + 2, ww * .35, wh - 4); g.fillStyle = '#3a3a3a'; g.fillRect(wx + 2, wy + 2, ww * .35, wh - 4); } }
      }
    }
  }
  const ta = new THREE.CanvasTexture(a), te = new THREE.CanvasTexture(e);
  for (const t of [ta, te]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; }
  return [ta, te];
}


// a scan as pure tone: greyscale, mean pulled to mid-grey and contrast evened out, so it can texture any colour without tinting it
const GREYSCAN = {};
function greyScan(name) { if (GREYSCAN[name] !== undefined) return GREYSCAN[name]; const im = SCAN[name]; if (!im) return GREYSCAN[name] = null;
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); g.drawImage(im, 0, 0, S, S); const D = g.getImageData(0, 0, S, S), d = D.data, L = new Float32Array(S * S); let m = 0;
  for (let i = 0; i < S * S; i++) { L[i] = d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11; m += L[i]; } m /= S * S; let v = 0; for (let i = 0; i < S * S; i++) v += (L[i] - m) ** 2; const sd = Math.sqrt(v / (S * S)) || 1;
  for (let i = 0; i < S * S; i++) { const q = Math.max(0, Math.min(255, 128 + (L[i] - m) / sd * 38)); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = q; d[i * 4 + 3] = 255; } g.putImageData(D, 0, 0); return GREYSCAN[name] = c; }
/* ---------- facade styles: each plot along a street gets one, so terraces read as separate houses ---------- */
function facadeStyles() {
  const PX = 16, H = 336, out = [];
  const mk = (tileW, draw) => {
    // drawn at 16 px a metre, rendered sharper where the graphics allow
    const SC = QUALITY.level === 'low' ? 1 : 1.5, W = Math.round(tileW * PX), a = document.createElement('canvas'), e = document.createElement('canvas'); a.width = e.width = Math.round(W * SC); a.height = e.height = Math.round(H * SC);
    const g = a.getContext('2d'), x = e.getContext('2d'); g.scale(SC, SC); x.scale(SC, SC); x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
    let sd = out.length * 977 + 13; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    const win = (wx, wy, ww, wh, o = {}) => { const lit = rnd() < (o.lit ?? .3);
      if (lit) { const lg = g.createRadialGradient(wx + ww * .5, wy + wh * .55, 2, wx + ww * .5, wy + wh * .55, Math.max(ww, wh) * .7); lg.addColorStop(0, '#fbf4e2'); lg.addColorStop(1, '#d9c79f'); g.fillStyle = lg; }
      else { const dg = g.createLinearGradient(wx, wy, wx + ww * .6, wy + wh); dg.addColorStop(0, '#4a5058'); dg.addColorStop(.45, '#2a2d33'); dg.addColorStop(1, '#1c1d20'); g.fillStyle = dg; }   // night sky caught in the glass
      g.fillRect(wx, wy, ww, wh);
      if (lit && rnd() < .5) { g.fillStyle = rnd() < .5 ? 'rgba(120,70,50,.55)' : 'rgba(90,95,70,.5)'; g.fillRect(wx, wy, ww * .22, wh); g.fillRect(wx + ww * .78, wy, ww * .22, wh); }   // curtains drawn back
      g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(wx - 2, wy + wh + 3, ww + 4, 2);
      g.strokeStyle = '#141414'; g.lineWidth = o.frame ?? 3; g.strokeRect(wx, wy, ww, wh);
      g.lineWidth = 1.6; g.beginPath(); const cols = o.cols ?? 2, rows = o.rows ?? 2; for (let k = 1; k < cols; k++) { g.moveTo(wx + ww * k / cols, wy); g.lineTo(wx + ww * k / cols, wy + wh); } for (let k = 1; k < rows; k++) { g.moveTo(wx, wy + wh * k / rows); g.lineTo(wx + ww, wy + wh * k / rows); } g.stroke();
      if (lit) { x.fillStyle = '#fff'; x.fillRect(wx + 2, wy + 2, ww - 4, wh - 4); if (rnd() < .45) { x.fillStyle = '#000'; x.fillRect(wx + 2, wy + 2, ww * .4, wh - 4); g.fillStyle = '#4a4540'; g.fillRect(wx + 2, wy + 2, ww * .4, wh - 4); } } };
    draw(g, W, H, rnd, win);
    // the real surface under the paint: a scanned render, stucco or flint, laid over the drawn facade in soft light so each house keeps its own colour
    { const SKIN = ['painted_plaster_wall', null, 'plastered_wall_02', 'painted_plaster_wall', 'plastered_wall_02', 'painted_plaster_wall', 'pebble_ground_01'][out.length], gs = SKIN && greyScan(SKIN);
      if (gs) { const pt = g.createPattern(gs, 'repeat'); pt.setTransform(new DOMMatrix().scale(SKIN === 'pebble_ground_01' ? 26 / 256 : 52 / 256)); g.save(); g.globalCompositeOperation = 'soft-light'; g.globalAlpha = SKIN === 'pebble_ground_01' ? .55 : .9; g.fillStyle = pt; g.fillRect(0, 0, W, H); g.restore(); } }
    // weather: grime rising from the pavement and hanging under the cornice, rain streaks, then a plaster grain over all
    { const gr = g.createLinearGradient(0, H - 70, 0, H); gr.addColorStop(0, 'rgba(30,26,22,0)'); gr.addColorStop(1, 'rgba(30,26,22,.32)'); g.fillStyle = gr; g.fillRect(0, H - 70, W, 70);
      const tg = g.createLinearGradient(0, 0, 0, 36); tg.addColorStop(0, 'rgba(20,20,20,.28)'); tg.addColorStop(1, 'rgba(20,20,20,0)'); g.fillStyle = tg; g.fillRect(0, 0, W, 36);
      for (let k = 0; k < W / 5; k++) { const x0 = rnd() * W, y0 = rnd() * H, len = 20 + rnd() * 90, sg = g.createLinearGradient(0, y0, 0, y0 + len); sg.addColorStop(0, 'rgba(38,34,30,.16)'); sg.addColorStop(1, 'rgba(38,34,30,0)'); g.fillStyle = sg; g.fillRect(x0, y0, 1.2 + rnd() * 2.6, len); }
      const im = g.getImageData(0, 0, a.width, a.height), D = im.data; let q = 1234567 + out.length * 7919;
      for (let i = 0; i < D.length; i += 4) { q = (q * 1103515245 + 12345) >>> 0; const n = ((q >>> 16) & 255) / 255 - .5, v = n * 16; D[i] += v; D[i + 1] += v; D[i + 2] += v * .9; }
      g.putImageData(im, 0, 0); }
    const ta = new THREE.CanvasTexture(a), te = new THREE.CanvasTexture(e);
    for (const t of [ta, te]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; }
    out.push({ map: ta, emis: te, tileW });
  };
  const floors = (H, fh, n) => [...Array(n)].map((_, r) => H - (r + 1) * fh * 16);
  // 0 Regency stucco: rusticated ground floor, tall first-floor windows behind an iron balcony, cornice lines
  mk(6, (g, W, H, rnd, win) => { g.fillStyle = '#d2d0ca'; g.fillRect(0, 0, W, H); const fy = floors(H, 3.6, 6);
    g.fillStyle = '#b9b7b0'; for (let y = fy[0]; y < H; y += 9) g.fillRect(0, y, W, 1.5);
    fy.forEach((y0, r) => { g.fillStyle = '#9d9b95'; g.fillRect(0, y0 + 56, W, 2); for (let c = 0; c < 2; c++) { const cx = c * W / 2 + W / 4;
      if (r === 0) { win(cx - 14, y0 + 14, 28, 38, { cols: 2, rows: 3, lit: .45 }); if (c === 1) { g.fillStyle = '#1d1d1d'; g.fillRect(cx - 30, y0 + 18, 14, 40); } }
      else if (r === 1) { win(cx - 12, y0 + 6, 24, 46, { cols: 2, rows: 4 }); g.strokeStyle = '#111'; g.lineWidth = 2; g.strokeRect(cx - 20, y0 + 36, 40, 16); for (let k = 0; k < 9; k++) { g.beginPath(); g.moveTo(cx - 20 + k * 5, y0 + 36); g.lineTo(cx - 20 + k * 5, y0 + 52); g.stroke(); } }
      else { win(cx - 11, y0 + 12, 22, 34, { cols: 2, rows: 3 }); g.fillStyle = '#a9a7a1'; g.fillRect(cx - 14, y0 + 8, 28, 4); } } }); });
  // 1 Victorian brick: dark brick, stone lintels and sills, arched heads
  mk(5, (g, W, H, rnd, win) => { if (SCAN.brick_wall_001) { const pt = g.createPattern(SCAN.brick_wall_001, 'repeat'); pt.setTransform(new DOMMatrix().scale(40 / 512)); g.fillStyle = pt; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(120,116,110,.35)'; g.fillRect(0, 0, W, H); }
    else { g.fillStyle = '#7d7873'; g.fillRect(0, 0, W, H); g.fillStyle = '#6a6560'; for (let y = 0; y < H; y += 4) { g.fillRect(0, y, W, 1); for (let x0 = (y / 4) % 2 ? 0 : 6; x0 < W; x0 += 12) g.fillRect(x0, y, 1, 4); } }
    floors(H, 3.4, 6).forEach((y0, r) => { for (let c = 0; c < 2; c++) { const cx = c * W / 2 + W / 4;
      if (r === 0) { g.fillStyle = '#2a2a2a'; g.fillRect(cx - 16, y0 + 8, 32, 46); win(cx - 14, y0 + 10, 28, 30, { cols: 3, rows: 1, lit: .5 }); }
      else { g.fillStyle = '#cfcac0'; g.beginPath(); g.arc(cx, y0 + 16, 13, Math.PI, 0); g.fill(); win(cx - 10, y0 + 16, 20, 30, { cols: 2, rows: 2 }); g.fillStyle = '#cfcac0'; g.fillRect(cx - 13, y0 + 46, 26, 4); } } }); });
  // 2 Georgian: flat render, three twelve-pane sashes per floor, smaller attic
  mk(8, (g, W, H, rnd, win) => { g.fillStyle = '#c4c2bc'; g.fillRect(0, 0, W, H);
    floors(H, 3.5, 6).forEach((y0, r) => { g.fillStyle = '#aeaca6'; g.fillRect(0, y0 + 54, W, 2); for (let c = 0; c < 3; c++) { const cx = (c + .5) * W / 3;
      if (r === 0 && c === 1) { g.fillStyle = '#222'; g.fillRect(cx - 10, y0 + 12, 20, 44); g.fillStyle = '#d8d6d0'; g.beginPath(); g.arc(cx, y0 + 12, 10, Math.PI, 0); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 2; g.stroke(); }
      else win(cx - 11, y0 + (r > 3 ? 18 : 10), 22, r > 3 ? 26 : 38, { cols: 3, rows: 4 }); } }); });
  // 3 shop parade: big shop windows under a dark fascia, plain flats above
  mk(7, (g, W, H, rnd, win) => { g.fillStyle = '#bfbdb7'; g.fillRect(0, 0, W, H); const fy = floors(H, 3.6, 6);
    g.fillStyle = '#1c1c1c'; g.fillRect(0, fy[0], W, 12); g.fillStyle = '#3a3a3a'; g.fillRect(0, fy[0] + 12, W, 46);
    win(6, fy[0] + 15, W * .62, 38, { cols: 3, rows: 1, lit: .7, frame: 4 }); g.fillStyle = '#262626'; g.fillRect(W * .62 + 12, fy[0] + 15, W - W * .62 - 18, 43);
    fy.slice(1).forEach(y0 => { for (let c = 0; c < 2; c++) win(c * W / 2 + W / 4 - 12, y0 + 12, 24, 34, { cols: 2, rows: 2 }); g.fillStyle = '#a5a39d'; g.fillRect(0, y0 + 55, W, 2); }); });
  // 4 Art Deco: smooth white, wide steel windows with horizontal glazing bars, a vertical fin
  mk(9, (g, W, H, rnd, win) => { g.fillStyle = '#dedcd6'; g.fillRect(0, 0, W, H); g.fillStyle = '#c7c5bf'; g.fillRect(W * .5 - 5, 0, 10, H);
    floors(H, 3.3, 6).forEach((y0, r) => { g.fillStyle = '#b6b4ae'; g.fillRect(0, y0 + 50, W, 3); for (const c of [0, 1]) win(c ? W * .5 + 10 : 8, y0 + 12, W * .5 - 18, 30, { cols: 4, rows: 3, frame: 2 }); }); });
  // 5 fisherman's cottage: painted render, small windows, plank door
  mk(4.5, (g, W, H, rnd, win) => { g.fillStyle = '#cbc7bd'; g.fillRect(0, 0, W, H);
    floors(H, 3.0, 7).forEach((y0, r) => { if (r === 0) { g.fillStyle = '#2b2622'; g.fillRect(8, y0 + 10, 18, 38); g.fillStyle = '#3c3530'; for (let k = 0; k < 3; k++) g.fillRect(9 + k * 6, y0 + 10, 1, 38); win(36, y0 + 16, 26, 22, { cols: 3, rows: 2, lit: .5 }); }
      else win(W / 2 - 12, y0 + 12, 24, 24, { cols: 2, rows: 2 }); }); });
  // 6 Brighton flint: knapped cobbles with brick quoins round the windows
  mk(5, (g, W, H, rnd, win) => { g.fillStyle = '#4e4d4a'; g.fillRect(0, 0, W, H);
    for (let k = 0; k < W * H / 26; k++) { const v = 90 + rnd() * 70 | 0; g.fillStyle = `rgb(${v},${v - 2},${v - 6})`; g.beginPath(); g.ellipse(rnd() * W, rnd() * H, 3 + rnd() * 2.5, 2.5 + rnd() * 2, rnd() * 3, 0, 7); g.fill(); }
    floors(H, 3.1, 7).forEach((y0, r) => { const cx = W / 2; g.fillStyle = '#8c857c'; for (let q = 0; q < 6; q++) { g.fillRect(cx - 18 - (q % 2) * 4, y0 + 8 + q * 7, 8 + (q % 2) * 4, 6); g.fillRect(cx + 10, y0 + 8 + q * 7, 8 + (q % 2) * 4, 6); }
      win(cx - 10, y0 + 10, 20, 32, { cols: 2, rows: 3 }); g.fillStyle = '#8c857c'; g.fillRect(cx - 14, y0 + 4, 28, 6); }); });
  return out;
}

/* ---------- geometry helpers ---------- */
function pip(x, z, P) {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const xi = P[i][0], zi = P[i][1], xj = P[j][0], zj = P[j][1];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c;
  }
  return c;
}
const area = P => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
function gravelTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#b9b2a5'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) { const v = 150 + (i * 53) % 80; g.fillStyle = `rgb(${v},${v - 4},${v - 12})`; g.fillRect((i * 97) % 256, (i * 61 + (i >> 4)) % 256, 2 + i % 2, 2); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function settTexture(light) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = light ? '#8d8a84' : '#3e3e40'; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) for (let x = ((y / 16) % 2) * 12; x < 256 + 24; x += 24) { const v = (light ? 150 : 82) + ((x * 13 + y * 7) % 23); g.fillStyle = `rgb(${v},${v},${v + 2})`; g.beginPath(); g.roundRect ? g.roundRect(x - 11, y + 1.5, 22, 13, 4) : g.rect(x - 11, y + 1.5, 22, 13); g.fill(); g.strokeStyle = light ? '#6a6762' : '#232325'; g.lineWidth = 1.5; g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function flagTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#8f8d88'; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 64) for (let x = ((y / 64) % 2) * 32; x < 288; x += 64) { const v = 140 + ((x * 3 + y * 5) % 17); g.fillStyle = `rgb(${v},${v - 1},${v - 4})`; g.fillRect(x - 31, y + 1, 62, 62); g.strokeStyle = '#6e6c68'; g.lineWidth = 2; g.strokeRect(x - 31, y + 1, 62, 62); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function flatShape(P, y, color, extra) {
  const v = P.map(p => new THREE.Vector2(p[0], p[1]));
  const tris = THREE.ShapeUtils.triangulateShape(v, []);
  const pos = [];
  for (const t of tris) for (const k of t) pos.push(P[k][0], y, P[k][1]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  const uv = []; for (let i = 0; i < pos.length; i += 3) uv.push(pos[i] / 4, pos[i + 2] / 4); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const m = new THREE.Mesh(g, toon(color, { side: THREE.DoubleSide, ...extra })); m.receiveShadow = true; return m;
}

/* ---------- world state ---------- */
const solids = [];               // {P, minx,maxx,minz,maxz}
const grid = new Map(); const CELL = 16;
const roadSegs = new Map();      // street names
let land = null, piers = [], parks = [];
/* ---------- the seafront is on two levels: the upper promenade at street level, then a 5 m drop (the arches) to the
   lower promenade and the beach. SF holds the wall line, a raster of the lower zone, and the staircases between ---------- */
const PIER_ENTR = { x: 0, z: 0 };
let QUIET = null;        // the frontage: {x, z, nx, nz, ux, uz, W, door: [x, z]}
const PUB_IN = { x: 1500, z: 1500, W: 15, D: 10, H: 3.8 };
const PUB = { inside: false, man: null, manPos: null, barman: null, lights: [] };
let WESTPIER = null; let PIER_CHIPS = null, GDOOR = null, TEA = null; const PAVCLUES = [];   // the fish and chip stand on the Palace Pier: a stop on the middleman's trail
const SF = { LOW: -5, ok: false, wall: [], edge: null, stairs: [], mask: null, x0: -440, z0: 150, res: .5, w: 0, h: 0, entr: null };
function computeSeafront(data) {
  const UP = new Set(["King's Road", 'Grand Junction Road', 'Marine Parade']), segs = [];
  for (const [P, t, n] of data.r) if (UP.has(n) && /primary|trunk|secondary/.test(t)) for (let k = 0; k < P.length - 1; k++) segs.push([P[k], P[k + 1]]);
  const C = data.coast, coastZ = x => { for (let i = 0; i < C.length - 1; i++) { const a = C[i], b = C[i + 1]; if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0]) return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return null; };
  const X0 = -440, X1 = 700, step = 2, raw = [];
  for (let x = X0; x <= X1; x += step) { let zr = -1e9; for (const [p, q] of segs) if ((p[0] - x) * (q[0] - x) <= 0 && p[0] !== q[0]) zr = Math.max(zr, p[1] + (q[1] - p[1]) * (x - p[0]) / (q[0] - p[0])); raw.push(zr > -1e8 ? zr : null); }
  // fill gaps, then smooth hard so the wall runs in long, clean lines
  for (let i = 0; i < raw.length; i++) if (raw[i] === null) { let j = i; while (j < raw.length && raw[j] === null) j++; const a = raw[i - 1] ?? raw[j], b = raw[j] ?? a; for (let k = i; k < j; k++) raw[k] = a + (b - a) * (k - i + 1) / (j - i + 1); i = j; }
  const sm = raw.map((_, i) => { let s = 0, n = 0; for (let k = -8; k <= 8; k++) { const v = raw[i + k]; if (v != null) { s += v; n++; } } return s / n; });
  const samples = sm.map((zr, i) => { const x = X0 + i * step, cz = coastZ(x); const wz = zr + 15; return { x, wz, cz, low: cz !== null && cz - wz > 6 }; });
  // the outline of street-level land: coast to the west and east, the top of the wall in between
  const west = C.filter(([x]) => x < X0), east = C.filter(([x]) => x > X1);
  SF.edge = [...west.map(([x, z]) => [x, z]), ...samples.map(s => [s.x, s.low ? s.wz : (s.cz ?? s.wz)]), ...east.map(([x, z]) => [x, z])];
  SF.wall = [];
  for (let i = 0; i < samples.length; i += 2) { const s = samples[i]; if (!s.low) continue; const p = samples[Math.max(0, i - 2)], q = samples[Math.min(samples.length - 1, i + 2)];
    let tx = q.x - p.x, tz = q.wz - p.wz; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l; let nx = tz, nz = -tx; if (nz > 0) { nx = -nx; nz = -nz; }     // inland normal
    const d = (s.cz - s.wz) / -nz; SF.wall.push([s.x, s.wz, d, s.x - nx * d, s.wz - nz * d, nx, nz]); }
  // the pier is entered at street level: keep a raised approach between the wall and the deck
  const PP = data.pier.find(p => p.length > 40) || data.pier[0];
  designPier(data);
  // raster of the lower zone
  const W = SF.w = Math.round(1160 / SF.res), H = SF.h = Math.round(560 / SF.res), cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
  const X = x => (x - SF.x0) / SF.res, Z = z => (z - SF.z0) / SF.res;
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.beginPath();
  SF.edge.forEach(([x, z], i) => i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z)));
  g.lineTo(X(SF.edge[SF.edge.length - 1][0]), Z(2000)); g.lineTo(X(SF.edge[0][0]), Z(2000)); g.closePath(); g.fill();
  g.strokeStyle = '#000'; g.lineWidth = 1.1 / SF.res; g.beginPath(); SF.wall.forEach(([x, z], i) => i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))); g.stroke();
  SF.mask = g.getImageData(0, 0, W, H).data; SF.ok = true;
  // staircases: along the wall on the lower side, every ~85 m, plus one either side of the pier entrance
  const wl = SF.wall; let run = 0, last = -1e9;
  for (let i = 1; i < wl.length - 4; i++) { run += Math.hypot(wl[i][0] - wl[i - 1][0], wl[i][1] - wl[i - 1][1]);
    const nearEntr = SF.entr && (Math.abs(wl[i][0] - SF.entr[0]) < 9 || Math.abs(wl[i][0] - SF.entr[1]) < 9);
    if ((run - last > 85 && run > 30) || (nearEntr && run - last > 30)) { const a = wl[i], b = wl[Math.min(wl.length - 1, i + 3)]; let ux = b[0] - a[0], uz = b[1] - a[1]; const l = Math.hypot(ux, uz) || 1; ux /= l; uz /= l;
      const nx = -a[5], nz = -a[6];                                  // seaward
      if (SF.entr && a[0] > SF.entr[0] - 2 && a[0] < SF.entr[1] + 2) continue;
      if (nearEntr && a[0] < SF.entr[0]) { ux = -ux; uz = -uz; }   // the flight beside the pier runs away from it
      if (nz < .6 || a[2] < 14) continue;
      // a double flight, like a V seen from the beach: two stairs come down the face of the wall towards each other and meet on one landing
      let j = i, dist = 0; while (j < wl.length - 1 && dist < 23.5) { dist += Math.hypot(wl[j + 1][0] - wl[j][0], wl[j + 1][1] - wl[j][1]); j++; } if (dist < 23) continue;
      const e2 = wl[j], f2 = wl[Math.max(0, j - 3)]; let vx = f2[0] - e2[0], vz = f2[1] - e2[1]; const vl = Math.hypot(vx, vz) || 1; vx /= vl; vz /= vl;
      const id = 'v' + i; SF.stairs.push({ x: a[0] + nx * .05, z: a[1] + nz * .05, ux, uz, nx, nz, L: 11, W: 2.6, grp2: id }, { x: e2[0] - e2[5] * .05, z: e2[1] - e2[6] * .05, ux: vx, uz: vz, nx: -e2[5], nz: -e2[6], L: 11, W: 2.6, grp2: id });
      last = run + 24; } }
}
/* the Palace Pier, laid out from the 1930s plan: a semicircular forecourt off the promenade with stalls round the
   crescent, the clock archway, an 18 m neck with the glazed windscreen down the middle, the Winter Garden half way out
   on a wider stretch, and a broad pier head with the theatre at the end. The axis follows the real pier. */
function designPier(data) {
  const O = data.pier.find(p => p.length > 40) || data.pier[0]; if (!O) return; SF.pierOld = O;
  let minz = 1e9, maxz = -1e9; for (const [, z] of O) { minz = Math.min(minz, z); maxz = Math.max(maxz, z); }
  let sx = 0, sz = 0, sxz = 0, szz = 0, n = 0;
  for (let z = minz + 4; z < maxz - 4; z += 3) { let xl = null, xr = null; for (let x = 360; x < 580; x += .5) if (pip(x, z, O)) { if (xl === null) xl = x; xr = x; } if (xl === null) continue; const c = (xl + xr) / 2; sx += c; sz += z; sxz += c * z; szz += z * z; n++; }
  const b = (n * sxz - sx * sz) / (n * szz - sz * sz), a0 = (sx - b * sz) / n;
  const dl = Math.hypot(b, 1), d = [b / dl, 1 / dl], p = [d[1], -d[0]], T = [a0 + b * minz, minz];
  const P = (s, h) => [T[0] + d[0] * s + p[0] * h, T[1] + d[1] * s + p[1] * h];
  const we = SF.wall.reduce((m, e) => !m || Math.abs(e[0] - T[0]) < Math.abs(m[0] - T[0]) ? e : m, null);
  const sW = we ? (we[1] - T[1]) / d[1] : -30, R = 12, sC = sW + 19, s0 = sW - 1, sEnd = maxz - minz + 4;
  const sWG0 = sC + 70, sWG1 = sWG0 + 56, sH0 = sEnd - 118, NW = 9, WGW = 21, HW = 34;
  const ramp = (s, s0, s1, w0, w1) => w0 + (w1 - w0) * Math.max(0, Math.min(1, (s - s0) / (s1 - s0)));
  const hw = s => { if (s < sC + 3) return R; if (s < sC + 11) return ramp(s, sC + 3, sC + 11, R, NW);
    if (s < sWG0 - 6) return NW; if (s < sWG0) return ramp(s, sWG0 - 6, sWG0, NW, WGW); if (s < sWG1) return WGW; if (s < sWG1 + 6) return ramp(s, sWG1, sWG1 + 6, WGW, NW);
    if (s < sH0 - 8) return NW; if (s < sH0) return ramp(s, sH0 - 8, sH0, NW, HW); if (s > sEnd - 6) return ramp(s, sEnd - 6, sEnd, HW, HW - 6); return HW; };
  const poly = [];
  // the land end follows the sea wall itself, a hand's breadth under the paving, so the promenade runs straight onto the planks
  const WSH = SF.wall.map(e => [(e[0] - T[0]) * d[0] + (e[1] - T[1]) * d[1], (e[0] - T[0]) * p[0] + (e[1] - T[1]) * p[1], e[0], e[1]]);
  const sEdge = h => { let best = null; for (let i = 0; i < WSH.length - 1; i++) { const a = WSH[i], b = WSH[i + 1]; if (Math.hypot(b[2] - a[2], b[3] - a[3]) > 9) continue; if ((a[1] - h) * (b[1] - h) > 0 || a[1] === b[1]) continue;
    const t = (h - a[1]) / (b[1] - a[1]), sv = a[0] + (b[0] - a[0]) * t; if (best === null || Math.abs(sv - sW) < Math.abs(best - sW)) best = sv; } return (best === null || Math.abs(best - sW) > 14 ? sW : best) - .4; };
  const eL = sEdge(-R), eR = sEdge(R);
  for (let h = -R; h <= R + .01; h += 1) poly.push(P(sEdge(h), h));
  for (let s = Math.ceil(eR + 1); s <= sEnd; s += 2) poly.push(P(s, hw(s)));
  for (let s = sEnd; s >= eL + 1; s -= 2) poly.push(P(s, -hw(s)));
  let sMax = -1e9; for (let h = -R; h <= R; h += 1) sMax = Math.max(sMax, sEdge(h));
  data.pier = [poly];
  SF.pa = { T, d, p, P, sC, sW, s0, sMax, sEdge, R, sWG0, sWG1, sH0, sEnd, NW, WGW, HW, hw, ry: Math.atan2(d[0], d[1]) };
  SF.pier = poly; SF.entr = null;
}
function pierStairs() {
  // a flight down to the beach from each end of the forecourt crescent
  const A = SF.pa; if (!A) return; SF.stairs = SF.stairs.filter(st => Math.hypot(st.x - A.T[0], st.z - A.T[1]) > 55);
  const poly = SF.pier, dPoly = (x, z) => { let m = 1e9; for (let k = 0; k < poly.length; k++) { const a = poly[k], b = poly[(k + 1) % poly.length], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)); m = Math.min(m, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t)); } return pip(x, z, poly) ? -m : m; };
  const wl = SF.wall, hOf = e => (e[0] - A.T[0]) * A.p[0] + (e[1] - A.T[1]) * A.p[1];
  for (const sg of [-1, 1]) { const cand = wl.map((e, i) => [e, i]).filter(([e]) => sg * hOf(e) > 0 && Math.abs(hOf(e)) < 90).sort((a, b) => Math.abs(hOf(a[0])) - Math.abs(hOf(b[0]))); let n = 0;
    for (const [e, i] of cand) { const f = wl[Math.min(wl.length - 1, i + 2)], g = wl[Math.max(0, i - 2)]; let vx = f[0] - g[0], vz = f[1] - g[1]; const l = Math.hypot(vx, vz) || 1; vx /= l; vz /= l;
      if ((vx * A.p[0] + vz * A.p[1]) * sg < 0) { vx = -vx; vz = -vz; } const sx = -e[5], sz = -e[6]; if (sz < .4) continue; const ux = vx, uz = vz;    // down along the face of the wall, away from the pier
      const st = { x: e[0] + sx * .05, z: e[1] + sz * .05, ux, uz, nx: sx, nz: sz, L: 11, W: 2.6, grp: 'pier' + sg, pier: true };
      let ok = true; for (let a = -1; a <= st.L + 1.5 && ok; a += .75) for (const b of [-.6, st.W / 2, st.W + .6]) if (dPoly(st.x + ux * a + sx * b, st.z + uz * a + sz * b) < 1.2) { ok = false; break; }
      if (!ok) continue; SF.stairs.push(st); if (++n >= 12) break; } }
}
function isLower(x, z) { if (!SF.ok) return false; const i = Math.round((x - SF.x0) / SF.res), j = Math.round((z - SF.z0) / SF.res); if (i < 0 || j < 0 || i >= SF.w || j >= SF.h) return false; return SF.mask[(j * SF.w + i) * 4] > 127; }
// flights down the sea wall start with a level landing at promenade height, then the steps
const STAIR_LAND = 2.6;
function stairY(s, a) { a = Math.max(0, Math.min(s.L, a)); if (!s.grp2 && !s.pier) return SF.LOW * a / s.L; return a <= STAIR_LAND ? 0 : SF.LOW * (a - STAIR_LAND) / (s.L - STAIR_LAND); }
function nearStair(x, z, m = 1.2) { return !!SF.stairs && SF.stairs.some(s => { const dx = x - s.x, dz = z - s.z, a = dx * s.ux + dz * s.uz, b = dx * s.nx + dz * s.nz; return a > -m && a < s.L + m && b > -m && b < s.W + m; }); }
function stairAt(x, z) { for (const s of SF.stairs) { const dx = x - s.x, dz = z - s.z, a = dx * s.ux + dz * s.uz, b = dx * s.nx + dz * s.nz; if (a >= -.3 && a <= s.L && b >= -.35 && b <= s.W + .1) return stairY(s, a); } return null; }
// ground height; 'high' prefers the pier deck when standing over it
const inEntr = (x, z) => SF.entr && x > SF.entr[0] && x < SF.entr[1] && z < SF.entr[2] && z > SF.entr[2] - 60;
function lowerY(x, z) {
  const W = SF.wall; if (!W.length) return SF.LOW; let lo = 0, hi = W.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (W[m][0] < x) lo = m; else hi = m; }
  const e = Math.abs(W[lo][0] - x) < Math.abs(W[hi][0] - x) ? W[lo] : W[hi], f = (x - e[3]) * e[5] + (z - e[4]) * e[6], d = e[2];
  if (f >= d - 9.5) return SF.LOW;
  if (f >= -1.5) return SF.LOW + .03 - 1.13 * (1 - Math.max(0, Math.min(1, (f + 1.5) / (d - 8))));
  return Math.max(-6.4, SF.LOW - 1.1 - (-1.5 - f) / 4.5 * .3);
}
function groundAt(x, z, high = true) { const st = stairAt(x, z); if (st !== null) return st; if (high && ((SF.pier && pip(x, z, SF.pier)) || inEntr(x, z))) return 0; return isLower(x, z) ? lowerY(x, z) : 0; }

const lamps = [], STREETLAMP = { ims: [], good: [] };
const interact = [];
let lanesTarget = new THREE.Vector3(200, 0, 40);
const facadeEdges = [];
// every footpath segment, gridded, so benches, trees and planting can keep off the walks
const PATHG = new Map();
function pathNear(x, z, r) { const l = PATHG.get(Math.floor(x / 10) + ',' + Math.floor(z / 10)); if (l) for (const [a, c] of l) if (segDist(x, z, a, c) < r) return true; return false; }
const namedB = new Map(), roadPt = new Map(), namedPoly = new Map(), vehWays = [], footWays = [];

function addSolid(P) {
  let minx = 1e9, maxx = -1e9, minz = 1e9, maxz = -1e9;
  for (const [x, z] of P) { minx = Math.min(minx, x); maxx = Math.max(maxx, x); minz = Math.min(minz, z); maxz = Math.max(maxz, z); }
  const s = { P, minx, maxx, minz, maxz }; solids.push(s);
  for (let cx = Math.floor(minx / CELL); cx <= Math.floor(maxx / CELL); cx++)
    for (let cz = Math.floor(minz / CELL); cz <= Math.floor(maxz / CELL); cz++) {
      const k = cx + ',' + cz; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(s);
    }
}
// two storeys on the seafront: things on the pier deck only block you up there ('hi'), its legs only underneath ('lo')
let LEVEL = 'hi';
function blockedPt(x, z) {
  const l = grid.get(Math.floor(x / CELL) + ',' + Math.floor(z / CELL));
  if (l) for (const s of l) if ((!s.lvl || s.lvl === LEVEL) && x > s.minx && x < s.maxx && z > s.minz && z < s.maxz && pip(x, z, s.P)) return true;
  if (LEVEL !== 'in' && land && !pip(x, z, land) && (LEVEL === 'lo' || !piers.some(p => pip(x, z, p)))) return true;
  for (const c of circles) if ((!c[3] || c[3] === LEVEL) && Math.hypot(x - c[0], z - c[1]) < c[2]) return true;
  return false;
}
const TAPE_POSTS = [[.8, 7.6], [11.6, 7.4], [12.4, 13.4], [1.4, 13.9]];
function crossesTape(ax, az, bx, bz) {
  for (let i = 0; i < 4; i++) { const [cx, cz] = TAPE_POSTS[i], [dx, dz] = TAPE_POSTS[(i + 1) % 4];
    const d1 = (bx - ax) * (cz - az) - (bz - az) * (cx - ax), d2 = (bx - ax) * (dz - az) - (bz - az) * (dx - ax), d3 = (dx - cx) * (az - cz) - (dz - cz) * (ax - cx), d4 = (dx - cx) * (bz - cz) - (dz - cz) * (bx - cx);
    if ((d1 > 0) !== (d2 > 0) && (d3 > 0) !== (d4 > 0)) return true; }
  return false;
}
const circles = [[0, 0, 3.6], [0, 2.9, 1.4], [0, -2.9, 1.4], [2.9, 0, 1.4], [-2.9, 0, 1.4]];
function blocked(x, z) {
  const r = .42;
  return blockedPt(x, z) || blockedPt(x + r, z) || blockedPt(x - r, z) || blockedPt(x, z + r) || blockedPt(x, z - r) || (typeof dynBlocked === 'function' && dynBlocked(x, z));
}
// the playable patch of Brighton: Clock Tower, Churchill Square, the Lanes, the Pavilion, down to the pier
const BOUND = [[-245, -75], [-60, -95], [120, -80], [300, -15], [468, 75], [470, 300], [525, 425], [600, 428], [648, 445], [648, 578], [470, 572], [430, 556], [400, 550], [250, 550], [100, 496], [0, 463], [-150, 420], [-245, 394]];
const inBound = (x, z) => pip(x, z, BOUND) || piers.some(p => pip(x, z, p));
const inRegion = (x, z) => x > -420 && x < 660 && z > -260 && z < 640;

const SITE = [-214, -80, 46, 152]; // Churchill Square: a whole block boarded up for the new shopping parade
const inSite = (x, z, p = 0) => x > SITE[0] - p && x < SITE[1] + p && z > SITE[2] - p && z < SITE[3] + p;
const SHELTERS = [], PILASTERS = { mesh: null, list: [] };   // party-wall pilasters, kept so shopfronts can stop them at the fascia
function nearRoad(data, x, z, want) {
  let best = 1e9, bp = null;
  for (const r of data.r) { if (!/primary|secondary|tertiary|trunk|residential|unclassified|living/.test(r[1])) continue;
    const L = r[0]; for (let k = 0; k < L.length - 1; k++) { const a = L[k], c = L[k + 1], dx = c[0] - a[0], dz = c[1] - a[1], l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)), px = a[0] + t * dx, pz = a[1] + t * dz, d = Math.hypot(x - px, z - pz); if (d < best) { best = d; bp = [px, pz, dx, dz]; } } }
  return want ? bp : best;
}
// a Brighton & Hove style bus shelter: slim dark frame, glass back and ends, flat roof, perch bench, flag pole by the kerb
// a hipped roof over a w × d rectangle, h tall, with a short ridge along the long side (bell-cast eaves come from a flare board)
function hipRoof(w, d, h) {
  const hw = w / 2, hd = d / 2, r = Math.max(0, hw - hd) * .9, P = [[-hw, 0, -hd], [hw, 0, -hd], [hw, 0, hd], [-hw, 0, hd], [-r, h, 0], [r, h, 0]];
  const T = [[0, 4, 5], [0, 5, 1], [1, 5, 2], [2, 5, 4], [2, 4, 3], [3, 4, 0]], pos = [];
  for (const t of T) for (const i of t) pos.push(...P[i]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
function busShelters(data) {
  const frame = toon(0x2a2d30), glass = new THREE.MeshToonMaterial({ color: 0xbfd0d6, transparent: true, opacity: .28, depthWrite: false }), roofM = toon(0x3a3d40), bench = toon(0x55585c);
  const flagTex = canvasTex(128, 160, (g, w, h) => { g.fillStyle = '#f4f1e8'; g.fillRect(0, 0, w, h); g.fillStyle = '#b3262a'; g.beginPath(); g.arc(64, 58, 46, 0, 7); g.fill(); g.fillStyle = '#f4f1e8'; g.fillRect(14, 48, 100, 20);
    g.fillStyle = '#1a1a1a'; g.font = 'bold 15px Georgia'; g.textAlign = 'center'; g.fillText('BUS STOP', 64, 63); g.font = 'bold 22px Georgia'; g.fillText('7  14  N7', 64, 140); g.strokeStyle = '#1a1a1a'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6); });
  const flagM = toon(0xffffff, { map: flagTex }), flagTex2 = flagTex.clone(); flagTex2.wrapS = THREE.RepeatWrapping; flagTex2.repeat.x = -1; flagTex2.needsUpdate = true; const flagM2 = toon(0xffffff, { map: flagTex2 });
  for (let [P, cx, cz] of SHELTERS) {
    const rp = nearRoad(data, cx, cz, true); if (!rp) continue;
    { const dd = Math.hypot(cx - rp[0], cz - rp[1]); if (dd > 7) { const k = 7.2 / dd, ox = cx, oz = cz; cx = rp[0] + (cx - rp[0]) * k; cz = rp[1] + (cz - rp[1]) * k; P = P.map(([x, z]) => [x - ox + cx, z - oz + cz]); } }  // stand it at the kerb
    if (SF.pier && pip(cx, cz, SF.pier)) continue;
    let ux = rp[2], uz = rp[3]; const ul = Math.hypot(ux, uz) || 1; ux /= ul; uz /= ul;
    let nx = rp[0] - cx, nz = rp[1] - cz; const along = nx * ux + nz * uz; nx -= along * ux; nz -= along * uz; const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl; // toward the road
    let ext = 0; for (const p of P) ext = Math.max(ext, Math.abs((p[0] - cx) * ux + (p[1] - cz) * uz));
    const L = Math.min(6.5, Math.max(3.2, ext * 2)), D = 1.35, H = 2.45;
    const g = new THREE.Group(); g.position.set(cx, 0, cz); g.rotation.y = Math.atan2(ux, uz) - Math.PI / 2; scene.add(g); (window.__shel = window.__shel || []).push([+cx.toFixed(1), +cz.toFixed(1), +(nx).toFixed(2), +(nz).toFixed(2)]);
    // local frame: x along the road, z toward the road (open side)
    const toRoad = new THREE.Vector3(nx, 0, nz).applyAxisAngle(new THREE.Vector3(0, 1, 0), -g.rotation.y); const s = toRoad.z >= 0 ? 1 : -1;
    const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); return o; };
    // a seafront-style Victorian shelter: cream cast-iron columns with capitals, green boarding below small-paned glazing,
    // curly brackets under the eaves, a scalloped valance and a verdigris pagoda roof with a finial
    const cream = toon(0xe9e3d2), greenB = toon(0x2f4a3c), verd = toon(0x6f9488), wood = toon(0x7a5c42);
    const col = (x, z) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(.055, .065, H - .2, 10), cream); c.position.set(x, (H - .2) / 2 + .1, z); g.add(c);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(.12, .06, .16, 10), cream); cap.position.set(x, H - .02, z); g.add(cap);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(.1, .12, .2, 10), cream); base.position.set(x, .1, z); g.add(base);
      for (const d of [-1, 1]) { const br = new THREE.Mesh(new THREE.TorusGeometry(.28, .022, 5, 10, Math.PI / 2), cream); br.position.set(x + d * .28, H - .3, z); br.rotation.set(0, 0, d > 0 ? Math.PI / 2 : 0); g.add(br); } };
    const zb = -s * D / 2, zf = s * D / 2 * .8;
    for (const x of [-L / 2, 0, L / 2]) col(x, zb);
    for (const x of [-L / 2, L / 2]) col(x, zf);
    // back and side screens: boarded dado, then glazing with bars
    box(L, .95, .05, greenB, 0, .55, zb); box(L, .05, .07, cream, 0, 1.04, zb);
    box(L, H - 1.25, .015, glass, 0, 1.05 + (H - 1.25) / 2, zb);
    for (let k = 1; k < 8; k++) box(.025, H - 1.25, .03, cream, -L / 2 + k * L / 8, 1.05 + (H - 1.25) / 2, zb);
    box(L, .025, .03, cream, 0, 1.6, zb);
    for (const x of [-L / 2, L / 2]) { const dw = Math.abs(zf - zb); box(.05, .95, dw, greenB, x, .55, (zf + zb) / 2); box(.015, H - 1.25, dw, glass, x, 1.05 + (H - 1.25) / 2, (zf + zb) / 2); box(.03, .025, dw, cream, x, 1.6, (zf + zb) / 2); }
    // eaves beam and the scalloped valance all round
    const ew = L + .5, ed = Math.abs(zf - zb) + .5, ezc = (zf + zb) / 2;
    box(ew, .14, ed, cream, 0, H + .02, ezc);
    const sc = new THREE.CylinderGeometry(.07, .07, .02, 10, 1, false, 0, Math.PI); sc.rotateX(Math.PI / 2); sc.rotateZ(Math.PI);
    const scal = []; for (let x = -ew / 2 + .07; x < ew / 2; x += .15) { scal.push([x, ezc + ed / 2, 0], [x, ezc - ed / 2, 0]); } for (let z = -ed / 2 + .07; z < ed / 2; z += .15) { scal.push([ew / 2, ezc + z, 1], [-ew / 2, ezc + z, 1]); }
    const sIM = new THREE.InstancedMesh(sc, cream, scal.length), M4 = new THREE.Matrix4(), Q4 = new THREE.Quaternion(); scal.forEach(([x, z, r], i) => { Q4.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r ? Math.PI / 2 : 0); M4.compose(new THREE.Vector3(x, H - .05, z), Q4, new THREE.Vector3(1, 1, 1)); sIM.setMatrixAt(i, M4); }); g.add(sIM);
    // pagoda roof: a hipped cone flared at the eaves, in weathered copper, with a ball finial
    const roof = new THREE.Mesh(hipRoof(ew + .1, ed + .1, .95), toon(0x6f9488, { side: THREE.DoubleSide })); roof.position.set(0, H + .14, ezc); g.add(roof);
    const flare = new THREE.Mesh(new THREE.BoxGeometry(ew + .12, .06, ed + .12), verd); flare.position.set(0, H + .12, ezc); g.add(flare);
    for (const sx of [-1, 1]) { const fin = new THREE.Mesh(new THREE.SphereGeometry(.08, 10, 8), cream); fin.position.set(sx * Math.max(0, (ew - ed) / 2) * .9, H + 1.12, ezc); g.add(fin); const sp = new THREE.Mesh(new THREE.ConeGeometry(.025, .28, 6), cream); sp.position.set(fin.position.x, H + 1.3, ezc); g.add(sp); }
    // slatted bench along the back
    for (let k = 0; k < 3; k++) box(L * .8, .04, .09, wood, 0, .5, zb + s * (.12 + k * .11));
    for (let k = 0; k < 2; k++) box(L * .8, .09, .03, wood, 0, .75 + k * .14, zb + s * .06);
    for (const x of [-L * .35, 0, L * .35]) box(.04, .5, .3, cream, x, .25, zb + s * .22);
    // timetable board at one end, framed in cream
    box(.6, .8, .03, toon(0xe8e4d8), L / 2 - .5, 1.45, zb + s * .05); box(.66, .86, .02, cream, L / 2 - .5, 1.45, zb + s * .035);
    // flag pole at the kerb a little ahead
    const fx = L / 2 + .9, fz = s * (D / 2 + .5);
    box(.07, 3.0, .07, toon(0x2f4a3c), fx, 1.5, fz); box(.14, .2, .14, toon(0x2f4a3c), fx, .1, fz); { const kb = new THREE.Mesh(new THREE.SphereGeometry(.06, 8, 6), toon(0xe9e3d2)); kb.position.set(fx, 3.04, fz); g.add(kb); }
    // the flag hangs off the pole on a bracket, toward the road, both faces printed
    { const fz2 = fz + s * .32, plate = new THREE.Mesh(new THREE.BoxGeometry(.02, .62, .5), [flagM, flagM2, frame, frame, frame, frame]); plate.position.set(fx, 2.62, fz2); g.add(plate);
      for (const y of [2.86, 2.38]) box(.03, .03, .1, frame, fx, y, fz + s * .06); }
    g.traverse(o => { if (o.isMesh && o.material !== glass) o.castShadow = true; }); bakeVC(g);
    // a thin solid for the back panel so you can't walk through the glass
    g.updateMatrixWorld(); const c = [[-L / 2, -s * D / 2 - .1], [L / 2, -s * D / 2 - .1], [L / 2, -s * D / 2 + .1], [-L / 2, -s * D / 2 + .1]].map(([x, z]) => { const v = new THREE.Vector3(x, 0, z).applyMatrix4(g.matrixWorld); return [v.x, v.z]; });
    addSolid(area(c) < 0 ? c.reverse() : c);
  }
}
/* ---------- Western Road frontage: a terrace of shops and flats in front of the Churchill Square works, so the site sits
   behind the street, where the real one was, rather than on it ---------- */
function westernTerrace(data) {
  const ze = x => -9 + (x + 168) * (11 / 84), ul = Math.hypot(84, 11), ux = 84 / ul, uz = 11 / ul, nx = -uz, nz = ux;
  const boxes = data.b.map(b => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of b[0]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } return [x0, x1, z0, z1]; });
  let t = 0, k = 0; const x00 = -204, z00 = ze(-204) + 4.8, END = 118;
  while (t < END) { const w = 9 + ((k * 7919) % 5), d = 13 + (k % 3);
    if (t + w > END) break;
    const A = [x00 + ux * t, z00 + uz * t], B = [A[0] + ux * w, A[1] + uz * w], C = [B[0] + nx * d, B[1] + nz * d], D = [A[0] + nx * d, A[1] + nz * d], P = [A, B, C, D];
    const bx = [Math.min(...P.map(p => p[0])), Math.max(...P.map(p => p[0])), Math.min(...P.map(p => p[1])), Math.max(...P.map(p => p[1]))];
    const clash = boxes.some(o => o[0] < bx[1] - .5 && o[1] > bx[0] + .5 && o[2] < bx[3] - .5 && o[3] > bx[2] + .5);
    if (!clash) data.b.push([P, 10 + ((k * 31) % 6), null]);
    t += w; k++; }
}
function tidyMap(data) {
  // a jagged notch in the mapped outline of the block beside the designer's twitten stood out into the lane like a free-standing slab
  const drop = new Set(['234,127', '235,126', '236,127']);
  for (const b of data.b) { const P = b[0]; if (!P || !P.some(p => p[0] === 235 && p[1] === 126) || !P.some(p => p[0] === 237 && p[1] === 126)) continue; b[0] = P.filter(p => !drop.has(p[0] + ',' + p[1])); }
}
function buildCity(data) {
  tidyMap(data);
  const FSTY = facadeStyles(), PLOT = FSTY.map(() => ({ p: [], n: [], u: [], c: [] })), PIL = [], PIPE = [];
  const wp = [], wn = [], wu = [], wc = [], rp = [], chim = [], cp = [], mp = [], dormers = [];
  const TINTS = [0xd6d6d6, 0xd9d0bf, 0xc8cdd3, 0xe0d8c6, 0xbdbdbd, 0xd4cbc0, 0xcfd4cb].map(h => new THREE.Color(h));
  const pTop = (data.pier.find(p => p.length > 40) || data.pier[0] || [[0, 0]]).reduce((m, p) => p[1] < m[1] ? p : m, [0, 1e9]);
  data.b.forEach((b, i) => {
    let P = b[0];
    let cx = 0, cz = 0; for (const p of P) { cx += p[0]; cz += p[1]; } cx /= P.length; cz /= P.length;
    if (b[2] && !namedB.has(b[2])) namedB.set(b[2], [cx, cz]);
    if (!inRegion(cx, cz) && !(b[2] && /Pier/.test(b[2]))) return;
    if (Math.hypot(cx, cz) < 7) return; // the Clock Tower is modelled by hand
    if (b[2] !== 'Shelter Hall' && SF.ok && (Math.abs(area(P)) < 150 ? (isLower(cx, cz) || P.some(([x, z]) => isLower(x, z))) : (isLower(cx, cz) && P.filter(([x, z]) => isLower(x, z)).length > P.length * .6))) { (window.__beachCut = window.__beachCut || []).push([b[2] || '', Math.round(cx), Math.round(cz), Math.round(Math.abs(area(P)))]); return; } if (SF.ok && b[2] !== 'Shelter Hall' && (isLower(cx, cz) || P.filter(([x, z]) => isLower(x, z)).length > P.length * .3)) (window.__beachKeep = window.__beachKeep || []).push([b[2] || '', Math.round(cx), Math.round(cz), Math.round(Math.abs(area(P))), P.filter(([x, z]) => isLower(x, z)).length + '/' + P.length]); // the map's little kiosks and huts on the beach and lower prom: not in this game
    if ((SF.pier && (pip(cx, cz, SF.pier) || P.some(([x, z]) => pip(x, z, SF.pier)))) || (SF.pierOld && pip(cx, cz, SF.pierOld))) return; // the Palace Pier is modelled by hand
    if (cx > SITE[0] - 4 && cx < SITE[1] + 4 && cz > SITE[2] - 4 && cz < SITE[3] + 4) return; // Churchill Square building site
    { const A = Math.abs(area(P)); if (!b[2] && (((b[1] === 3 || b[1] === 4) && A < 35 && nearRoad(data, cx, cz) < 26) || (b[1] === 4.2 && A < 40 && nearRoad(data, cx, cz) < 45) || (!b[1] && A <= 14 && nearRoad(data, cx, cz) < 8))) { SHELTERS.push([P, cx, cz]); return; } } // OSM bus shelters
    if (b[2] === 'Royal Pavilion') { namedPoly.set(b[2], P); addSolid(P); return; } // hand-built too
    if (b[2] === 'Brighton Aquarium') { namedPoly.set(b[2], P); return; } // hand-built: aquarium()
    if (b[2] === 'Brighton War Memorial') { namedPoly.set(b[2], P); return; } // hand-built: warMemorial()
    { const cx = P.reduce((a, q) => a + q[0], 0) / P.length, cz = P.reduce((a, q) => a + q[1], 0) / P.length; if (b[2] === 'Shelter Hall') return;   // hand-built on the seafront
    if (b[2] === 'South Gate' || Math.hypot(cx - 433.5, cz - 22) < 3) { namedPoly.set(b[2] === 'South Gate' ? 'South Gate' : 'North Gate', P); return; } }   // hand-built: pavilionGates()
    if (b[2] === 'Brighton Town Hall' || b[2] === 'Theatre Royal') { namedPoly.set(b[2], P); addSolid(area(P) < 0 ? P.slice().reverse() : P); return; } // hand-built: landmarks()
    let h = b[1] || (9 + ((i * 2654435761) % 1000) / 1000 * 9);
    // it's the 1930s: no post-war tower blocks. Anything taller than a grand hotel comes down to a six-storey block
    if (h > 22 && !/Grand Hotel|Queens Hotel|Royal Albion|Harbour Hotel/.test(b[2] || '')) h = 18 + ((i * 7) % 5);
    if (b[2] && /Pier/.test(b[2])) h = Math.min(h, 4);
    if (area(P) < 0) P = P.slice().reverse();
    const tint = TINTS[i % TINTS.length];
    if (h > 7 && Math.abs(area(P)) > 45 && i % 3 !== 1) { const k = i % P.length; chim.push([cx + (P[k][0] - cx) * .7, h, cz + (P[k][1] - cz) * .7, i * .7]); }
    // split every frontage into house-width plots; each plot gets its own style, tint and height
    let seed = (i * 2654435761) >>> 0; const rr = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
    const pool = h < 8 ? [5, 6, 3, 1, 5] : h > 15 ? [0, 4, 2, 0, 3, 1] : [0, 1, 2, 3, 6, 0, 1, 5];
    let prev = -1;
    // round corners and bows are drawn as runs of short edges: treat each run as one curved wall, one style and tint,
    // the facade texture wrapping on round it without restarting, the light shading smoothly across it
    // a round corner comes in from the map as a handful of flat facets: round it off properly (two passes of corner-cutting along each
    // run of short, gently turning edges) so the wall, its texture and its outline all follow a true curve
    { const n0 = P.length, L0 = P.map((a, k) => { const c = P[(k + 1) % n0]; return Math.hypot(c[0] - a[0], c[1] - a[1]); });
      const ang = k => { const a = P[(k + n0 - 1) % n0], b = P[k], c = P[(k + 1) % n0]; const u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - b[0], c[1] - b[1]], lu = Math.hypot(...u) || 1, lv = Math.hypot(...v) || 1; return Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / (lu * lv)))); };
      const soft = P.map((_, k) => L0[k] < 3.5 && L0[(k + n0 - 1) % n0] < 3.5 && ang(k) > .03 && ang(k) < .75);   // a vertex in the middle of a curve
      if (n0 > 4 && n0 < 400 && soft.some(Boolean) && !soft.every(Boolean)) { let Q = P.map(p => [p[0], p[1], 0]); soft.forEach((sf, k) => { Q[k][2] = sf ? 1 : 0; });
        for (let it = 0; it < 2; it++) { const R = []; for (let k = 0; k < Q.length; k++) { const a = Q[k], b = Q[(k + 1) % Q.length];
            if (a[2]) { const pa = Q[(k + Q.length - 1) % Q.length]; R.push([a[0] * .5 + pa[0] * .25 + b[0] * .25, a[1] * .5 + pa[1] * .25 + b[1] * .25, 1]); } else R.push(a);
            if (a[2] || b[2]) R.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, a[2] && b[2] ? 1 : 0]); }
          Q = R; }
        if (Q.length < 900) P = Q.map(q => [q[0], q[1]]); } }
    const EN = P.map((a, k) => { const c = P[(k + 1) % P.length], dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz) || 1; return [dz / l, -dx / l, l]; });
    const turn = (k1, k2) => Math.acos(Math.max(-1, Math.min(1, EN[k1][0] * EN[k2][0] + EN[k1][1] * EN[k2][1])));
    const curved = EN.map((e, k) => e[2] < 3.5 && (turn(k, (k + P.length - 1) % P.length) < .75 || turn(k, (k + 1) % P.length) < .75) && (EN[(k + P.length - 1) % P.length][2] < 3.5 || EN[(k + 1) % P.length][2] < 3.5));
    let run = null;
    for (let k = 0; k < P.length; k++) {
      const a = P[k], c = P[(k + 1) % P.length];
      const dx = c[0] - a[0], dz = c[1] - a[1], len = Math.hypot(dx, dz); if (len < .01) continue;
      const nx = dz / len, nz = -dx / len, ux = dx / len, uz = dz / len;
      const kp = (k + P.length - 1) % P.length, kn = (k + 1) % P.length, cv = curved[k];
      if (cv && !(run && curved[kp])) { let st0 = pool[(rr() * pool.length) | 0]; run = { st: st0, tint: tint.clone().multiplyScalar(.9 + rr() * .2), u: ((rr() * 4) | 0) * .5 }; (window.__curves = window.__curves || []).push([a[0], a[1], nx, nz, h]); } else if (!cv) run = null;
      const sm = (k2) => { const m = [nx + EN[k2][0], nz + EN[k2][1]], l = Math.hypot(m[0], m[1]) || 1; return [m[0] / l, m[1] / l]; };
      const NA = cv && curved[kp] ? sm(kp) : [nx, nz], NC = cv && curved[kn] ? sm(kn) : [nx, nz];
      const n = len < 6 ? 1 : Math.max(1, Math.round(len / (5 + rr() * 4)));
      for (let q = 0; q < n; q++) {
        let st = pool[(rr() * pool.length) | 0]; if (st === prev && rr() < .75) st = pool[(pool.indexOf(st) + 1) % pool.length]; if (run) st = run.st; prev = st;
        const t0 = len * q / n, t1 = len * (q + 1) / n, pl = t1 - t0;
        const hp = h + (n > 1 || len > 6 ? [0, .7, 1.4, 2.3, 0, .4][(rr() * 6) | 0] : 0);
        const x0 = a[0] + ux * t0, z0 = a[1] + uz * t0, x1 = a[0] + ux * t1, z1 = a[1] + uz * t1;
        const tl = FSTY[st].tileW, uo = run ? run.u : ((rr() * 4) | 0) * .5, u0 = uo, u1 = uo + pl / tl, v1 = hp / 21; if (run) run.u = u1;
        const T = PLOT[st]; T.p.push(x0, 0, z0, x1, 0, z1, x1, hp, z1, x0, 0, z0, x1, hp, z1, x0, hp, z0);
        let tv = tint.clone().multiplyScalar(.9 + rr() * .2); if (rr() < .18) tv.lerp(new THREE.Color([0xe9dccb, 0xd9e1e6, 0xe6d9dc, 0xdfe3d6][(rr() * 4) | 0]), .55); if (run) tv = run.tint;
        { const fa = n > 1 ? [nx, nz] : NA, fc = n > 1 ? [nx, nz] : NC; for (const N of [fa, fc, fc, fa, fc, fa]) { T.n.push(N[0], 0, N[1]); T.c.push(tv.r, tv.g, tv.b); } }
        T.u.push(u0, 0, u1, 0, u1, v1, u0, 0, u1, v1, u0, v1);
        // cornice at this plot's own height
        if (pl > 1.5 || run) { const ox = nx * .32, oz = nz * .32, y0 = hp - .5, y1 = hp - .1;
          cp.push(x0 + ox, y0, z0 + oz, x1 + ox, y0, z1 + oz, x1 + ox, y1, z1 + oz, x0 + ox, y0, z0 + oz, x1 + ox, y1, z1 + oz, x0 + ox, y1, z0 + oz,
                  x0, y0, z0, x1, y0, z1, x1 + ox, y0, z1 + oz, x0, y0, z0, x1 + ox, y0, z1 + oz, x0 + ox, y0, z0 + oz,
                  x0 + ox, y1, z0 + oz, x1 + ox, y1, z1 + oz, x1, y1, z1, x0 + ox, y1, z0 + oz, x1, y1, z1, x0, y1, z0); }
        // party-wall pilaster (and now and then a downpipe) between neighbouring houses
        if (q > 0 && h > 5) { PIL.push([x0 + nx * .12, z0 + nz * .12, Math.max(hp, PLOT.lastH ?? hp) + .25, Math.atan2(ux, uz)]); if (rr() < .4) PIPE.push([x0 + nx * .2 + ux * .35, z0 + nz * .2 + uz * .35, Math.min(hp, PLOT.lastH ?? hp) - .4]); }
        PLOT.lastH = hp;
      }
      if (len > 6 && h > 6) facadeEdges.push([a, c, ux, uz, nx, nz, len, h]);
    }
    const tris = THREE.ShapeUtils.triangulateShape(P.map(p => new THREE.Vector2(p[0], p[1])), []);
    const ar = Math.abs(area(P));
    if (h > 7 && ar > 50 && ar < 3000 && i % 4 !== 0) {
      let mr = 0; for (const p of P) mr += Math.hypot(p[0] - cx, p[1] - cz); mr /= P.length;
      const f = Math.max(.45, 1 - 1.9 / mr), I = P.map(p => [cx + (p[0] - cx) * f, cz + (p[1] - cz) * f]), top = h + 2.6;
      for (let k = 0; k < P.length; k++) { const a = P[k], c = P[(k + 1) % P.length], ia = I[k], ic = I[(k + 1) % P.length];
        mp.push(a[0], h, a[1], c[0], h, c[1], ic[0], top, ic[1], a[0], h, a[1], ic[0], top, ic[1], ia[0], top, ia[1]);
        const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
        if (len > 6 && (k + i) % 2 === 0) { const nx = (c[1] - a[1]) / len, nz = -(c[0] - a[0]) / len; dormers.push([(a[0] + c[0] + ia[0] + ic[0]) / 4 + nx * .3, h + 1.1, (a[1] + c[1] + ia[1] + ic[1]) / 4 + nz * .3, Math.atan2(nx, nz)]); }
      }
      for (const t of tris) for (const k of t) rp.push(I[k][0], top, I[k][1]);
    } else for (const t of tris) for (const k of t) rp.push(P[k][0], h, P[k][1]);
    addSolid(P); solids[solids.length - 1].bld = h;   // a real building, with a facade: walls fit for posters and plates
  });
  FSTY.forEach((st, k) => { const T = PLOT[k]; if (!T.p.length) return;
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(T.p, 3)); wg.setAttribute('normal', new THREE.Float32BufferAttribute(T.n, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(T.u, 2)); wg.setAttribute('color', new THREE.Float32BufferAttribute(T.c, 3));
    const walls = new THREE.Mesh(wg, toon(0xffffff, { vertexColors: true, map: st.map, emissiveMap: st.emis, emissive: 0xffd99a, emissiveIntensity: .9, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide })); walls.castShadow = walls.receiveShadow = true; scene.add(walls); });
  { const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Yv = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
    const pg = new THREE.BoxGeometry(.42, 1, .3); pg.translate(0, .5, 0); const pm = new THREE.InstancedMesh(pg, toon(0xd9d6cf), PIL.length);
    PIL.forEach(([x, z, hh, r], k) => { Q.setFromAxisAngle(Yv, r); M.compose(new THREE.Vector3(x, 0, z), Q, new THREE.Vector3(1, hh, 1)); pm.setMatrixAt(k, M); }); pm.castShadow = pm.receiveShadow = true; scene.add(pm); PILASTERS.mesh = pm; PILASTERS.list = PIL;
    const dg = new THREE.CylinderGeometry(.06, .06, 1, 6); dg.translate(0, .5, 0); const dm = new THREE.InstancedMesh(dg, toon(0x2a2a2a), PIPE.length);
    PIPE.forEach(([x, z, hh], k) => { M.compose(new THREE.Vector3(x, 0, z), Q.identity(), new THREE.Vector3(1, hh, 1)); dm.setMatrixAt(k, M); }); scene.add(dm); PILASTERS.pipes = dm; PILASTERS.pipeList = PIPE; }
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3));
  const rn = new Float32Array(rp.length); for (let i = 1; i < rn.length; i += 3) rn[i] = 1;
  rg.setAttribute('normal', new THREE.BufferAttribute(rn, 3));
  chimneys(chim);
  const mk2 = (arr, col) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, toon(col, { side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
  mk2(cp, 0xe8e3d8); mk2(mp, 0x50565f);
  if (dormers.length) { const dg = new THREE.BoxGeometry(1.3, 1.4, 1.2); const dm = new THREE.InstancedMesh(dg, toon(0xe8e3d8), dormers.length); const wg = new THREE.BoxGeometry(.7, .8, .05); const wm = new THREE.InstancedMesh(wg, new THREE.MeshBasicMaterial({ color: 0xf2cf86 }), dormers.length); const rg2 = new THREE.ConeGeometry(.95, .6, 4); rg2.rotateY(Math.PI / 4); const rm2 = new THREE.InstancedMesh(rg2, toon(0x50565f), dormers.length);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), O = new THREE.Vector3(1, 1, 1), Y = new THREE.Vector3(0, 1, 0);
    dormers.forEach(([x, y, z, r], k) => { Q.setFromAxisAngle(Y, r); M.compose(V.set(x, y, z), Q, O); dm.setMatrixAt(k, M); M.compose(V.set(x + Math.sin(r) * .61, y - .05, z + Math.cos(r) * .61), Q, O); wm.setMatrixAt(k, M); M.compose(V.set(x, y + 1.0, z), Q, new THREE.Vector3(1, 1, 1.1)); rm2.setMatrixAt(k, M); });
    dm.castShadow = rm2.castShadow = true; scene.add(dm, wm, rm2); }
  const roofs = new THREE.Mesh(rg, toon(0x6a6a6e, { side: THREE.DoubleSide, detail: 'slate' })); roofs.castShadow = true; scene.add(roofs);

  // land, sea, pier
  const coast = data.coast;
  land = [...coast, [coast[coast.length - 1][0], -3000], [coast[0][0], -3000]];
  { const top = SF.edge ? SF.edge.map(e => [e[0], e[1]]) : coast; const landTop = [...top, [top[top.length - 1][0], -3000], [top[0][0], -3000]]; const lm = flatShape(landTop, 0, SCAN.concrete_tiles ? new THREE.Color(1.35, 1.58, 1.9) : 0xffffff, scanMat('concrete_tiles', flagTexture, 1.5)); lm.userData.noDrop = true; scene.add(lm); }
  const sea = [...coast, [coast[coast.length - 1][0], 3000], [coast[0][0], 3000]];
  { const sm = flatShape(sea, -6.3, 0x3a3a3a); sm.material = seaMat(); sm.userData.noDrop = true; scene.add(sm); }
  piers = data.pier;
  for (const p of piers) {
    const m = flatShape(p, .05, 0xa59f94); m.userData.noDrop = true; scene.add(m);
    addPierLegs(p);
  }
  parks = data.parks.filter(([p]) => p.some(([x, z]) => inRegion(x, z)));
  for (const [p] of parks) scene.add(flatShape(p, .04, 0x5f8f62));

  // roads as ribbons + street names + lamps
  const W = { trunk: 12, primary: 10, secondary: 9, tertiary: 8, residential: 7, unclassified: 7, living_street: 5, primary_link: 7, pedestrian: 5, service: 4.6 };
  const veh = [], ped = [];
  const lampSpots = [];
  for (const [P, t, name] of data.r) {
    if (!P.some(([x, z]) => inRegion(x, z))) continue;
    if (P.some(([x, z]) => inSite(x, z, 1)) && !/primary|secondary|tertiary/.test(t)) continue;
    if (name) for (let k = 0; k < P.length - 1; k++) {
      const a = P[k], c = P[k + 1];
      const key = Math.floor((a[0] + c[0]) / 50) + ',' + Math.floor((a[1] + c[1]) / 50);
      if (!roadSegs.has(key)) roadSegs.set(key, []); roadSegs.get(key).push([a, c, name]);
    }
    if (name && !roadPt.has(name)) roadPt.set(name, P[P.length >> 1]);
    if (name === 'Meeting House Lane') { const top = P.reduce((m, p) => p[1] < m[1] ? p : m, P[0]); if (top[1] < lanesTarget.z || lanesTarget.z === 40) lanesTarget.set(top[0], 0, top[1]); }
    const w0 = W[t];
    if (P.length > 1 && (t === 'footway' || t === 'pedestrian')) footWays.push({ P, w: w0 || 0 });
    if (P.length > 1 && /^(footway|path|pedestrian|cycleway|steps|bridleway|living_street)$/.test(t)) for (let k = 0; k < P.length - 1; k++) { const a = P[k], c = P[k + 1];
      for (let gx = Math.floor((Math.min(a[0], c[0]) - 4) / 10); gx <= Math.floor((Math.max(a[0], c[0]) + 4) / 10); gx++) for (let gz = Math.floor((Math.min(a[1], c[1]) - 4) / 10); gz <= Math.floor((Math.max(a[1], c[1]) + 4) / 10); gz++) { const kk = gx + ',' + gz; if (!PATHG.has(kk)) PATHG.set(kk, []); PATHG.get(kk).push([a, c]); } }
    if (!w0) continue;
    // fit each segment's width to the street: keep at least a 2.2m pavement before the buildings
    const probe = (x, z, nx, nz) => { for (let d = 1; d < 14; d += .5) if (blockedPt(x + nx * d, z + nz * d)) return d; return 14; };
    const ws = [];
    for (let k = 0; k < P.length - 1; k++) {
      const a = P[k], c = P[k + 1], dx = c[0] - a[0], dz = c[1] - a[1], len = Math.hypot(dx, dz) || 1, nx = -dz / len, nz = dx / len;
      let lim = 99; for (const f of [.25, .5, .75]) { const x = a[0] + dx * f, z = a[1] + dz * f; lim = Math.min(lim, probe(x, z, nx, nz), probe(x, z, -nx, -nz)); }
      const isPed = t === 'pedestrian' || t === 'living_street';
      ws.push(isPed ? Math.max(2.4, Math.min(w0, lim * 2 - .4)) : Math.max(t === 'service' ? 3.2 : 4.2, Math.min(w0, (lim - 2.2) * 2)));
    }
    { const sorted = ws.slice().sort((p, q) => p - q), wq = sorted[Math.floor(sorted.length * .3)]; for (let k = 0; k < ws.length; k++) ws[k] = wq; }
    const wAvg = ws[0];
    if (t !== 'pedestrian' && t !== 'living_street' && P.length > 1) vehWays.push({ P, w: wAvg, ws, t });
    const mid = P[P.length >> 1], garden = parks.some(([pp]) => pip(mid[0], mid[1], pp));
    const arr = t === 'pedestrian' || t === 'living_street' ? (garden ? ped : null) : veh;
    let run = 0;
    for (let k = 0; k < P.length - 1; k++) {
      const w = ws[k];
      const a = P[k], c = P[k + 1], dx = c[0] - a[0], dz = c[1] - a[1], len = Math.hypot(dx, dz); if (len < .01) continue;
      const ux = dx / len, uz = dz / len, nx = -uz * w / 2, nz = ux * w / 2, ex = ux * w / 2, ez = uz * w / 2;
      const ax = a[0] - ex, az = a[1] - ez, cx = c[0] + ex, cz = c[1] + ez;
      if (arr) arr.push(ax + nx, az + nz, cx + nx, cz + nz, cx - nx, cz - nz, ax + nx, az + nz, cx - nx, cz - nz, ax - nx, az - nz);
      if (t !== 'pedestrian') for (let s = (28 - run % 28); s < len; s += 28) {
        const side = ((run + s) / 28 | 0) % 2 ? 1 : -1, off = w / 2 + 1.0;
        lampSpots.push([a[0] + ux * s - uz * off * side, a[1] + uz * s + ux * off * side]);
      }
      run += len;
    }
  }
  const ribbon = (arr, y, tex, color) => {
    const pos = new Float32Array(arr.length / 2 * 3), uv = new Float32Array(arr.length);
    for (let i = 0, j = 0; i < arr.length; i += 2, j += 3) { pos[j] = arr[i]; pos[j + 1] = y; pos[j + 2] = arr[i + 1]; uv[i] = arr[i] / 3.2; uv[i + 1] = arr[i + 1] / 3.2; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const n = new Float32Array(pos.length); for (let i = 1; i < n.length; i += 3) n[i] = 1; g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
    const rm = new THREE.Mesh(g, toon(color, { map: tex, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })); rm.receiveShadow = true; scene.add(rm);
  };
  for (const [P, t] of data.r) { if (t !== 'footway' && t !== 'path') continue; const mid = P[P.length >> 1]; if (!inRegion(mid[0], mid[1]) || !parks.some(([pp]) => pip(mid[0], mid[1], pp))) continue;
    for (let k = 0; k < P.length - 1; k++) { const a = P[k], c = P[k + 1], dx = c[0] - a[0], dz = c[1] - a[1], len = Math.hypot(dx, dz); if (len < .01) continue; const w = 2.6, ux = dx / len, uz = dz / len, nx = -uz * w / 2, nz = ux * w / 2, ex = ux * w / 2, ez = uz * w / 2;
      const ax = a[0] - ex, az = a[1] - ez, cx = c[0] + ex, cz = c[1] + ez; ped.push(ax + nx, az + nz, cx + nx, cz + nz, cx - nx, cz - nz, ax + nx, az + nz, cx - nx, cz - nz, ax - nx, az - nz); } }
  ribbon(ped, .045, gravelTexture(), 0xffffff);

  // lamp posts (instanced)
  const good = lampSpots.filter(([x, z]) => !blockedPt(x, z) && Math.hypot(x, z) > 5);
  const postG = new THREE.CylinderGeometry(.07, .11, 4.2, 8); postG.translate(0, 2.1, 0);
  const lampG = new THREE.CylinderGeometry(.32, .2, .55, 6); lampG.translate(0, 4.5, 0);
  const capG = new THREE.ConeGeometry(.42, .35, 6); capG.translate(0, 4.95, 0);
  const mk = (g, m) => { const im = new THREE.InstancedMesh(g, m, good.length); scene.add(im); return im; };
  const ip = mk(postG, toon(0x1c1c1c)), il = mk(lampG, new THREE.MeshBasicMaterial({ color: 0xffe3a6 })), ic = mk(capG, toon(0x1c1c1c)); ip.castShadow = ic.castShadow = true;
  const beamG = new THREE.ConeGeometry(2.7, 4.35, 24, 1, true); beamG.translate(0, 4.35 / 2, 0);
  const beamM = new THREE.MeshBasicMaterial({ color: 0xffd98c, transparent: true, opacity: .16, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  beamM.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vH;varying vec3 vNv;varying vec3 vVv;').replace('#include <project_vertex>', '#include <project_vertex>\nvH=position.y/4.35;vNv=normalize(normalMatrix*normal);vVv=-mvPosition.xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH;varying vec3 vNv;varying vec3 vVv;').replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'float e=abs(dot(normalize(vNv),normalize(vVv)));vec4 diffuseColor=vec4(diffuse,opacity*pow(clamp(vH,0.,1.),1.4)*smoothstep(.05,.7,e));'); };
  const beams = mk(beamG, beamM); beams.layers.set(1);
  const mtx = new THREE.Matrix4();
  good.forEach(([x, z], i) => { mtx.makeTranslation(x, 0, z); ip.setMatrixAt(i, mtx); il.setMatrixAt(i, mtx); ic.setMatrixAt(i, mtx); beams.setMatrixAt(i, mtx); lamps.push(new THREE.Vector3(x, 4.5, z)); });
  STREETLAMP.ims = [ip, il, ic, beams]; STREETLAMP.good = good;
}
function addPierLegs(P) {
  // cast-iron piles on a 6 m grid, tied by girders under the deck and X-bracing between, so you can walk underneath
  const ironM = toon(0x4a3122), pts = new Set(); let minx = 1e9, maxx = -1e9, minz = 1e9, maxz = -1e9;
  for (const [x, z] of P) { minx = Math.min(minx, x); maxx = Math.max(maxx, x); minz = Math.min(minz, z); maxz = Math.max(maxz, z); }
  const ins = (x, z) => pip(x, z, P), legs = [], gx = [], gz = [], br = [];
  const x0 = Math.floor(minx / 6) * 6, z0 = Math.floor(minz / 6) * 6;
  for (let x = x0; x < maxx; x += 6) for (let z = z0; z < maxz; z += 6) if (ins(x, z)) { legs.push([x, z]); pts.add(x + ',' + z); }
  for (const [x, z] of legs) { if (pts.has((x + 6) + ',' + z)) { gx.push([x + 3, z]); br.push([x + 3, z, 0]); } if (pts.has(x + ',' + (z + 6))) { gz.push([x, z + 3]); br.push([x, z + 3, 1]); } }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1), V = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), Xa = new THREE.Vector3(1, 0, 0), Za = new THREE.Vector3(0, 0, 1);
  const inst = (geo, arr, fn) => { const im = new THREE.InstancedMesh(geo, ironM, arr.length); arr.forEach((e, i) => { fn(e); im.setMatrixAt(i, M.compose(V, Q, S)); }); im.castShadow = true; im.userData.noDrop = true; scene.add(im); };
  const leg = new THREE.CylinderGeometry(.22, .28, 9, 8); leg.translate(0, -4.5, 0);
  inst(leg, legs, ([x, z]) => { V.set(x, 0, z); Q.identity(); });
  inst(new THREE.BoxGeometry(6, .45, .2), gx, ([x, z]) => { V.set(x, -.45, z); Q.identity(); });
  inst(new THREE.BoxGeometry(.2, .45, 6), gz, ([x, z]) => { V.set(x, -.45, z); Q.identity(); });
  const d = new THREE.BoxGeometry(.09, .09, 1); 
  // X-bracing in every bay, in two tiers, with a horizontal tie between them: the criss-cross lattice you see from the beach
  for (const lv of [-1.9, -4.9]) for (const s of [1, -1]) inst(d, br, ([x, z, ax]) => { V.set(x, lv, z); const len = Math.hypot(6, 3); S.set(1, 1, len); Q.setFromUnitVectors(Za, ax ? new THREE.Vector3(0, 3 * s, 6).normalize() : new THREE.Vector3(6, 3 * s, 0).normalize()); });
  S.set(1, 1, 1); inst(new THREE.BoxGeometry(6, .16, .12), gx, ([x, z]) => { V.set(x, -3.4, z); Q.identity(); }); inst(new THREE.BoxGeometry(.12, .16, 6), gz, ([x, z]) => { V.set(x, -3.4, z); Q.identity(); });
  S.set(1, 1, 1);
  for (const [x, z] of legs) circles.push([x, z, .45, 'lo']);
}

/* ---------- set pieces ---------- */
function clockTower() {
  const t = new THREE.Group(), stone = toon(0xe2ddd2, { detail: 'stone' }), dark = toon(0x2a2a2a), shade = toon(0xc9c3b6, { detail: 'stone' });
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; t.add(o); return o; };
  const archShape = (w, h) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(-w / 2, h - w / 2); s.absarc(0, h - w / 2, w / 2, Math.PI, 0, true); s.lineTo(w / 2, 0); s.lineTo(-w / 2, 0); return new THREE.ShapeGeometry(s, 12); };
  add(new THREE.BoxGeometry(7.6, .25, 7.6), shade, 0, .12, 0); add(new THREE.BoxGeometry(7, .25, 7), stone, 0, .37, 0);
  add(new THREE.BoxGeometry(4.8, 4.2, 4.8), stone, 0, 2.6, 0);
  const ped = new THREE.Shape(); ped.moveTo(-1.9, 0); ped.lineTo(1.9, 0); ped.lineTo(0, 1.1); ped.lineTo(-1.9, 0);
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Group(); f.rotation.y = i * Math.PI / 2; t.add(f);
    const put = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; f.add(o); return o; };
    for (const x of [-1.35, 1.35]) { put(new THREE.CylinderGeometry(.22, .26, 3.3, 12), stone, x, 2.15, 2.85); put(new THREE.BoxGeometry(.6, .25, .6), shade, x, .62, 2.85); put(new THREE.BoxGeometry(.6, .2, .6), shade, x, 3.9, 2.85); }
    put(new THREE.BoxGeometry(3.9, .35, 1.0), stone, 0, 4.15, 2.75);
    const pd = put(new THREE.ExtrudeGeometry(ped, { depth: .9, bevelEnabled: false }), stone, 0, 4.3, 2.3);
    put(new THREE.ConeGeometry(.12, .5, 6), stone, 0, 5.6, 2.75);
    const door = put(archShape(1.3, 2.4), dark, 0, .5, 2.42);
    const ring = put(new THREE.TorusGeometry(.75, .07, 6, 20, Math.PI), shade, 0, 2.2, 2.43);
    // shaft windows and clock
    put(archShape(.55, 1.2), dark, 0, 9.2, 1.71); put(archShape(.55, 1.2), dark, 0, 11.8, 1.71);
    const face = put(new THREE.CircleGeometry(1.35, 40), new THREE.MeshBasicMaterial({ color: 0xffe8b4 }), 0, 16.9, 2.12);
    put(new THREE.TorusGeometry(1.38, .13, 8, 40), dark, 0, 16.9, 2.13);
    for (let k = 0; k < 12; k++) { const tk = put(new THREE.BoxGeometry(.07, .26, .02), dark, Math.sin(k * Math.PI / 6) * 1.12, 16.9 + Math.cos(k * Math.PI / 6) * 1.12, 2.14); tk.rotation.z = -k * Math.PI / 6; }
    const now = new Date(), hr = (now.getHours() % 12 + now.getMinutes() / 60) * Math.PI / 6, mn = now.getMinutes() * Math.PI / 30;
    for (const [len, ang, w] of [[.65, hr, .1], [1.0, mn, .07]]) { const hg = new THREE.BoxGeometry(w, len, .03); hg.translate(0, len / 2, 0); const hd = put(hg, dark, 0, 16.9, 2.16); hd.rotation.z = -ang; }
    put(new THREE.ExtrudeGeometry((() => { const s = new THREE.Shape(); s.moveTo(-1.9, 0); s.quadraticCurveTo(0, 1.1, 1.9, 0); s.lineTo(-1.9, 0); return s; })(), { depth: .3, bevelEnabled: false }), stone, 0, 18.75, 1.85);
  }
  add(new THREE.BoxGeometry(3.4, 10.4, 3.4), stone, 0, 9.9, 0);
  for (const [x, z] of [[-1.7, -1.7], [1.7, -1.7], [-1.7, 1.7], [1.7, 1.7]]) { add(new THREE.BoxGeometry(.45, 10.4, .45), shade, x, 9.9, z); add(new THREE.ConeGeometry(.28, 1.4, 4), stone, x * 1.35, 5.4, z * 1.35).rotation.y = Math.PI / 4; add(new THREE.ConeGeometry(.22, 1.1, 4), stone, x * 1.12, 19.5, z * 1.12).rotation.y = Math.PI / 4; }
  add(new THREE.BoxGeometry(4.0, .45, 4.0), dark, 0, 15.1, 0); add(new THREE.BoxGeometry(4.2, 3.6, 4.2), stone, 0, 16.95, 0); add(new THREE.BoxGeometry(4.5, .4, 4.5), dark, 0, 18.9, 0);
  add(new THREE.CylinderGeometry(1.8, 1.9, 1.0, 20), stone, 0, 19.6, 0);
  add(new THREE.LatheGeometry([[0, 0], [1.75, 0], [2.0, .5], [2.05, 1.2], [1.7, 2.2], [1.0, 3.0], [.45, 3.6], [.18, 4.1], [0, 4.4]].map(([r, y]) => new THREE.Vector2(r, y)), 24), toon(0xa9a49b, { detail: 'paint' }), 0, 20.1, 0);
  for (let k = 0; k < 8; k++) { const rib = add(new THREE.TorusGeometry(1.85, .05, 4, 16, Math.PI * .55), dark, 0, 20.4, 0); rib.rotation.set(0, k * Math.PI / 4, Math.PI * .2); rib.scale.set(.95, 1.2, .95); }
  const mast = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 24.3, 0), new THREE.Vector3(.15, 25.2, 0), new THREE.Vector3(-.12, 26.1, 0), new THREE.Vector3(0, 27, 0)]), 12, .06, 6), dark); t.add(mast);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(.42, 18, 14), new THREE.MeshBasicMaterial({ color: 0xffd36e })); ball.position.y = 27.3; t.add(ball);
  const glow = new THREE.PointLight(0xffd36e, 10, 20, 1.5); glow.position.y = 27; t.add(glow);
  const clockLight = new THREE.PointLight(0xffe2a0, 8, 12, 1.5); clockLight.position.y = 16.9; t.add(clockLight);
  scene.add(t); bakeVC(t);
}
function chalkTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.strokeStyle = '#fff'; g.lineWidth = 7; g.lineCap = g.lineJoin = 'round';
  g.beginPath(); g.moveTo(88, 60); g.lineTo(170, 52); g.lineTo(178, 176); g.lineTo(150, 186); g.lineTo(96, 190); g.closePath(); // sheet
  g.moveTo(170, 90); g.quadraticCurveTo(215, 80, 232, 40); g.moveTo(90, 100); g.quadraticCurveTo(50, 120, 28, 86); // arms
  g.moveTo(110, 190); g.quadraticCurveTo(100, 225, 74, 240); g.moveTo(158, 186); g.quadraticCurveTo(178, 220, 206, 232); // legs
  g.stroke();
  const t = new THREE.CanvasTexture(c); return t;
}
function tapeTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 48; const g = c.getContext('2d');
  g.fillStyle = '#efeee9'; g.fillRect(0, 0, 512, 48); g.fillStyle = '#111'; g.font = 'bold 26px "Special Elite", monospace';
  g.fillText('CREATIVE DEPT · DO NOT CROSS ·', 8, 33);
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}
const markers = [];
const POLICE_YELLOW = 0xf2c230;
// every painted sign goes through here: text is never allowed to run off its board — if a line is too long for the space
// either side of where it's anchored, it's squeezed to fit (cellW: the width of one board when several share a canvas)
function canvasTex(w, h, draw, cellW = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), fill = g.fillText.bind(g), stroke = g.strokeText.bind(g);
  const fit = (x, mw) => { const left = Math.floor(x / cellW) * cellW, pad = cellW * .05, a = g.textAlign; let room = a === 'center' ? 2 * Math.min(x - left, left + cellW - x) - 2 * pad : a === 'right' || a === 'end' ? x - left - pad : left + cellW - x - pad; room = Math.max(8, room); return mw ? Math.min(mw, room) : room; };
  g.fillText = (t, x, y, mw) => fill(t, x, y, fit(x, mw)); g.strokeText = (t, x, y, mw) => stroke(t, x, y, fit(x, mw));
  draw(g, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
function marker(n, x, z, ry = 0) {
  // yellow A-frame evidence marker with a black number, like a real scene-of-crime tent
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
  const tex = canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#f2c230'; c.fillRect(0, 0, w, h); c.fillStyle = '#111'; c.font = 'bold 84px Georgia, serif'; c.textAlign = 'center'; c.fillText(String(n), 64, 98); c.strokeStyle = '#111'; c.lineWidth = 6; c.strokeRect(5, 5, 118, 118); });
  const face = new THREE.MeshBasicMaterial({ map: tex }), edge = toon(POLICE_YELLOW);
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.2, .22, .01), [edge, edge, edge, edge, face, face]); p.position.set(0, .1, s * .045); p.rotation.x = -s * .42; g.add(p); }
  g.traverse(o => o.isMesh && (o.castShadow = true));
  markers.push({ g, card: g, ring: { visible: true }, n });
  return g;
}
function paperTex(lines, ink = '#333', hand = false) {
  return canvasTex(256, 340, (c, w, h) => {
    c.fillStyle = '#f1ece0'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(0,0,0,.06)'; c.fillRect(0, 0, w, 6);
    c.fillStyle = ink; c.font = hand ? '30px Caveat, cursive' : '15px "Special Elite", monospace';
    lines.forEach((l, i) => c.fillText(l, 18, 40 + i * (hand ? 38 : 20)));
  });
}
function tornShape(w, h, seed) {
  const s = new THREE.Shape(); let r = seed; const rnd = () => (r = (r * 9301 + 49297) % 233280) / 233280;
  s.moveTo(-w / 2, -h / 2); for (let x = -w / 2; x <= w / 2; x += w / 8) s.lineTo(x, -h / 2 + rnd() * h * .12);
  s.lineTo(w / 2, h / 2); for (let x = w / 2; x >= -w / 2; x -= w / 8) s.lineTo(x, h / 2 - rnd() * h * .14); s.lineTo(-w / 2, -h / 2);
  const g = new THREE.ShapeGeometry(s); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5); return g;
}
function crimeScene() {
  const bx = 6.6, bz = 10.6;
  // chalk outline of the victim
  const chalk = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.4), new THREE.MeshBasicMaterial({ map: chalkTexture(), transparent: true, depthWrite: false }));
  chalk.rotation.x = -Math.PI / 2; chalk.rotation.z = .4; chalk.position.set(bx, .06, bz); scene.add(chalk);
  // the brief: forty pages scattered where it fell, paper-clipped, coffee ring on page one
  const briefTex = paperTex(['CLIENT BRIEF — CONFIDENTIAL', '', 'Objective: met.', 'Audience: delighted.', 'Budget: under.', 'Deadline: a day early.', '', 'Rounds of feedback: 0', 'Status: KILLED IT']);
  const plain = paperTex(['', '  ...signed off first time...', '', '  ...every box ticked...', '', '  ...client in happy tears...']);
  const sheet = new THREE.PlaneGeometry(.42, .58); sheet.rotateX(-Math.PI / 2);
  [[0, 0, .4, briefTex], [.35, .25, 1.1, plain], [-.3, .4, -.3, plain], [.55, -.4, 2.2, plain], [-.6, -.2, .9, plain], [.1, .7, -1.2, plain]].forEach(([dx, dz, r, t], i) => {
    const m = new THREE.Mesh(sheet, toon(0xffffff, { map: t, side: THREE.DoubleSide })); m.position.set(bx + dx, .07 + i * .004, bz + dz); m.rotation.y = r; m.receiveShadow = true; scene.add(m);
  });
  const clip = new THREE.Mesh(new THREE.TorusGeometry(.05, .008, 6, 16), toon(0xbdbdbd)); clip.rotation.x = -Math.PI / 2; clip.scale.y = 2.2; clip.position.set(bx - .12, .09, bz - .2); scene.add(clip);
  const cup = new THREE.Group(); cup.position.set(bx + .9, .07, bz + .55); cup.rotation.z = Math.PI / 2; cup.rotation.y = .6; scene.add(cup);
  cup.add(new THREE.Mesh(new THREE.CylinderGeometry(.045, .035, .1, 14, 1, true), toon(0xf4f1ea, { side: THREE.DoubleSide })));
  const spill = new THREE.Mesh(new THREE.CircleGeometry(.32, 20), toon(0x3b2e25)); spill.rotation.x = -Math.PI / 2; spill.scale.set(1.4, 1, 1); spill.position.set(bx + 1.15, .062, bz + .6); scene.add(spill);
  // police tape: yellow, strung between striped barriers
  const tapeTex = canvasTex(1024, 64, (c, w, h) => { c.fillStyle = '#f2c230'; c.fillRect(0, 0, w, h); c.fillStyle = '#111'; c.font = 'bold 40px Georgia, serif'; for (let x = 10; x < w; x += 512) c.fillText('POLICE LINE · DO NOT CROSS ·', x, 46); });
  tapeTex.wrapS = THREE.RepeatWrapping;
  const posts = TAPE_POSTS;
  const stripes = canvasTex(256, 32, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#111' : '#efede6'; c.beginPath(); c.moveTo(i * 32, 0); c.lineTo(i * 32 + 32, 0); c.lineTo(i * 32 + 16, h); c.lineTo(i * 32 - 16, h); c.fill(); } });
  const poleT = canvasTex(32, 256, (c, w, h) => { for (let k = 0; k < 8; k++) { c.fillStyle = k % 2 ? '#111' : '#f2c230'; c.fillRect(0, k * 32, w, 32); } });
  posts.forEach(([x, z], i) => {
    const bar = new THREE.Group(); bar.position.set(x, 0, z); scene.add(bar);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(.2, .24, .08, 16), toon(0x2a2a2a)); base.position.y = .04; bar.add(base);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, .95, 10), toon(0xffffff, { map: poleT })); pole.position.y = .55; bar.add(pole);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(.05, 10, 8), toon(0x2a2a2a)); knob.position.y = 1.04; bar.add(knob);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(.06, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffb347 })); lamp.position.y = 1.12; bar.add(lamp); blinkers.push(lamp);
    bar.traverse(o => o.isMesh && (o.castShadow = true));
    const [x2, z2] = posts[(i + 1) % 4], len = Math.hypot(x2 - x, z2 - z); circles.push([x, z, .5]);
    const tt = tapeTex.clone(); tt.needsUpdate = true; tt.repeat.set(len / 3, 1);
    const sag = new THREE.Group(); sag.position.set((x + x2) / 2, .97, (z + z2) / 2); sag.rotation.y = -Math.atan2(z2 - z, x2 - x); scene.add(sag);
    const geo = new THREE.PlaneGeometry(len, .1, 16, 1); const p = geo.attributes.position; for (let k = 0; k < p.count; k++) { const u = p.getX(k) / len; p.setY(k, p.getY(k) - (.25 - u * u) * .5); } geo.computeVertexNormals();
    const tape = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tt })); sag.add(tape); tapes.push(tape);
    const back = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tt })); back.rotation.y = Math.PI; back.position.z = -.002; sag.add(back);
  });
  // evidence: the receipt, and the torn note in four scraps
  const rec = new THREE.Mesh(tornShape(.14, .32, 7), toon(0xffffff, { map: paperTex(['THE QUIET MAN', '  West Street', '----------------', '2 x PINT BITTER', '      1/-', 'SALOON  23:41', '----------------', 'THANK YOU']), side: THREE.DoubleSide }));
  rec.rotation.x = -Math.PI / 2; rec.rotation.z = .8; rec.position.set(10.2, .07, 9.0); scene.add(rec);
  const noteTex = paperTex(['The brief never', 'stood a chance.', 'Drinks after.', 'The usual place.', '              —'], '#1d7f45', true); drawG(noteTex.image.getContext('2d'), 150, 182, 44); noteTex.needsUpdate = true;
  [[0, 0, .3], [.35, .15, -.6], [-.2, .4, 1.4], [.25, -.35, 2.4]].forEach(([dx, dz, r], i) => {
    const m = new THREE.Mesh(tornShape(.24, .12, 11 + i * 5), toon(0xffffff, { map: noteTex, side: THREE.DoubleSide }));
    const uv = m.geometry.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setY(k, (3 - i + uv.getY(k)) / 4);
    m.rotation.x = -Math.PI / 2; m.rotation.z = r; m.position.set(3.4 + dx, .07 + i * .003, 12.2 + dz); scene.add(m); flutter.push({ m, ph: i * 1.7 });
  });
  marker(1, bx - .9, bz - .9, .5); marker(2, 10.6, 8.4, -.4); marker(3, 3.0, 11.5, .9);
  // the working scene: floodlight, evidence case, the sergeant's crate and clipboard, and the killer's own pen
  { const put = (geo, m, x, y, z, par) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; (par || scene).add(o); return o; };
    const blk = toon(0x1f1f1f), metal = toon(0x8a8a8a), wood = toon(0x8a7457);
    // floodlight on a tripod, aimed at the chalk outline
    const fl = new THREE.Group(); fl.position.set(11.3, 0, 13.0); fl.rotation.y = Math.atan2(bx - 11.3, bz - 13.0); scene.add(fl);
    for (let k = 0; k < 3; k++) { const a = k * Math.PI * 2 / 3, leg = put(new THREE.CylinderGeometry(.018, .022, 1.75), blk, Math.sin(a) * .28, .84, Math.cos(a) * .28, fl); leg.rotation.set(-Math.cos(a) * .32, 0, Math.sin(a) * .32); }
    put(new THREE.CylinderGeometry(.02, .02, .5), blk, 0, 1.85, 0, fl);
    const head = new THREE.Group(); head.position.y = 2.1; head.rotation.x = .55; fl.add(head);
    put(new THREE.BoxGeometry(.42, .32, .2), blk, 0, 0, 0, head); const glow = put(new THREE.PlaneGeometry(.36, .26), new THREE.MeshBasicMaterial({ color: 0xfff0c8 }), 0, 0, .101, head); glow.castShadow = false;
    for (let k = -2; k <= 2; k++) put(new THREE.BoxGeometry(.008, .26, .02), blk, k * .07, 0, .11, head);
    const cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(11.3, 1.9, 13.0), new THREE.Vector3(11.5, .3, 13.2), new THREE.Vector3(12.0, .02, 13.6), new THREE.Vector3(13.5, .02, 14.4)]), 20, .012, 6), blk); scene.add(cable);
    { const pc = document.createElement('canvas'); pc.width = pc.height = 128; const x = pc.getContext('2d'), gr = x.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, 'rgba(255,236,190,.55)'); gr.addColorStop(1, 'rgba(255,236,190,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 4), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(pc), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); pool.rotation.x = -Math.PI / 2; pool.rotation.z = -Math.atan2(bx - 11.3, bz - 13.0); pool.position.set(bx + .8, .075, bz + .6); pool.layers.set(1); scene.add(pool);
      const bg = new THREE.ConeGeometry(1.6, 4.2, 20, 1, true); bg.rotateX(-Math.PI / 2); bg.translate(0, 0, 2.1); const beam = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: .06, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); beam.position.set(11.3, 2.1, 13.0); beam.lookAt(bx, 0, bz); beam.layers.set(1); scene.add(beam); }
    // evidence case lying open: bags and tags
    const cs = new THREE.Group(); cs.position.set(8.9, 0, 13.0); cs.rotation.y = .3; scene.add(cs);
    put(new THREE.BoxGeometry(.62, .14, .42), toon(0x3a3a3a), 0, .07, 0, cs); const lid = put(new THREE.BoxGeometry(.62, .04, .42), toon(0x3a3a3a), 0, .2, -.23, cs); lid.rotation.x = -1.35; lid.position.set(0, .3, -.21);
    put(new THREE.BoxGeometry(.58, .01, .38), toon(0xc9c3b4), 0, .145, 0, cs);
    for (let k = 0; k < 3; k++) { const bag = put(new THREE.BoxGeometry(.14, .012, .2), toon(0xe8ecef, { transparent: true, opacity: .75 }), -.18 + k * .18, .16, .02, cs); bag.rotation.y = (k - 1) * .2; put(new THREE.BoxGeometry(.06, .013, .04), toon(0xf2c230), -.18 + k * .18, .167, -.06, cs); }
    // the sergeant's crate with clipboard and a mug, and a folding stool
    put(new THREE.BoxGeometry(.6, .45, .45), wood, 2.1, .225, 8.6).rotation.y = .4;
    const clip = put(new THREE.BoxGeometry(.24, .012, .32), toon(0x6b5a45), 2.1, .46, 8.6); clip.rotation.y = .7;
    const sheet = put(new THREE.PlaneGeometry(.2, .27), toon(0xffffff, { map: paperTex(['STATEMENT LOG', '', 'Vera — flowers', 'saw a tall man,', 'green scarf.', '', 'Brief: flawless.']) }), 2.1, .468, 8.6); sheet.rotation.set(-Math.PI / 2, 0, .7);
    put(new THREE.CylinderGeometry(.045, .04, .1, 12), toon(0xe8e3d8), 2.3, .5, 8.45);
    const stool = new THREE.Group(); stool.position.set(2.9, 0, 9.3); scene.add(stool);
    put(new THREE.BoxGeometry(.36, .03, .3), toon(0x5a4a3a), 0, .46, 0, stool); for (const sx of [-1, 1]) { const l = put(new THREE.CylinderGeometry(.012, .012, .62), metal, sx * .13, .23, 0, stool); l.rotation.x = sx * .5; }
    circles.push([2.1, 8.6, .5], [8.9, 13.0, .4], [11.3, 13.0, .4]);
    // the designer's fountain pen, cap off, green ink on the setts
    const pen = new THREE.Group(); pen.position.set(7.7, .03, 11.5); pen.rotation.y = 1.1; scene.add(pen);
    put(new THREE.CylinderGeometry(.009, .009, .13, 10), toon(0x1d7f45), 0, 0, 0, pen).rotation.z = Math.PI / 2;
    put(new THREE.ConeGeometry(.009, .03, 10), toon(0xd9c27a), .08, 0, 0, pen).rotation.z = -Math.PI / 2;
    const cap = put(new THREE.CylinderGeometry(.01, .01, .06, 10), toon(0x1d7f45), -.05, 0, .09, pen); cap.rotation.z = Math.PI / 2; cap.rotation.y = .6;
    const ink = new THREE.Mesh(new THREE.CircleGeometry(.07, 14), toon(0x1d7f45)); ink.rotation.x = -Math.PI / 2; ink.scale.set(1.4, 1, 1); ink.position.set(7.82, .061, 11.48); scene.add(ink);
    // a page torn from a sketchbook: the winning logo, drawn once and right first time
    const sk = canvasTex(256, 340, (c, w, h) => { c.fillStyle = '#f1ecdf'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(0,0,0,.12)'; c.lineWidth = 1; for (let y = 40; y < h; y += 24) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } drawG(c, 58, 60, 140); c.font = '20px Georgia, serif'; c.fillStyle = '#333'; c.textAlign = 'center'; c.fillText('v1 — FINAL', 128, 250); c.fillText('(no notes)', 128, 278); });
    const page = new THREE.Mesh(new THREE.PlaneGeometry(.3, .4), toon(0xffffff, { map: sk, side: THREE.DoubleSide })); page.rotation.set(-Math.PI / 2, 0, -.5); page.position.set(5.2, .066, 9.3); scene.add(page);
  }
  // police box (the one blue thing on the street)
  let PB_WIN = null, PB_PNL = null;
  const pb = new THREE.Group(); pb.position.set(17.6, 0, -3.6); pb.rotation.y = -Math.PI / 2 + .3; scene.add(pb);
  const blue = toon(0x2c4f8f, { detail: 'paint' }), signT = canvasTex(256, 48, (c, w, h) => { c.fillStyle = '#111'; c.fillRect(0, 0, w, h); c.fillStyle = '#f3efe4'; c.font = 'bold 30px Georgia, serif'; c.textAlign = 'center'; c.fillText('POLICE  BOX', 128, 35); });
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.5, 1.3), blue); box.position.y = 1.35; pb.add(box);
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.5, .1, 1.5), toon(0x203a6a)); base.position.y = .05; pb.add(base);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.42, .3, 1.42), blue); roof.position.y = 2.75; pb.add(roof);
  const roof2 = new THREE.Mesh(new THREE.BoxGeometry(1.2, .14, 1.2), blue); roof2.position.y = 2.97; pb.add(roof2);
  const lampT = new THREE.Mesh(new THREE.CylinderGeometry(.08, .1, .22, 12), new THREE.MeshBasicMaterial({ color: 0xfff1c4 })); lampT.position.y = 3.15; pb.add(lampT);
  for (let k = 0; k < 4; k++) { const f = new THREE.Group(); f.rotation.y = k * Math.PI / 2; pb.add(f); const sg = new THREE.Mesh(new THREE.PlaneGeometry(1.1, .2), new THREE.MeshBasicMaterial({ map: signT })); sg.position.set(0, 2.75, .715); f.add(sg);
    for (let r = 0; r < 2; r++) for (let q = 0; q < 2; q++) { const w = new THREE.Mesh(new THREE.PlaneGeometry(.22, .22), PB_WIN || (PB_WIN = new THREE.MeshBasicMaterial({ color: 0xf2cf86 }))); w.position.set(-.27 + q * .25 + (q ? .29 : 0) * 0, 2.25 - r * .26, .656); f.add(w); w.position.x = (q ? .14 : -.14); }
    for (let r = 0; r < 3; r++) { const pnl = new THREE.Mesh(new THREE.BoxGeometry(.9, .5, .02), PB_PNL || (PB_PNL = toon(0x24447d, { detail: 'paint' }))); pnl.position.set(0, 1.55 - r * .58, .66); f.add(pnl); } }
  pb.traverse(o => o.isMesh && (o.castShadow = true)); bakeStatic(pb); circles.push([17.6, -3.6, 1.0]);
  const pbl = new THREE.PointLight(0xfff1c4, 6, 8, 1.6); pbl.position.set(17.6, 3.2, -3.6); scene.add(pbl);
  // North Street is shut: a ROAD CLOSED barrier and a jam of cars waiting behind it
  const rc = canvasTex(256, 96, (c, w, h) => { c.fillStyle = '#efede6'; c.fillRect(0, 0, w, h); c.strokeStyle = '#b3261e'; c.lineWidth = 10; c.strokeRect(5, 5, w - 10, h - 10); c.fillStyle = '#111'; c.font = 'bold 34px Georgia, serif'; c.textAlign = 'center'; c.fillText('ROAD CLOSED', 128, 46); c.font = '20px Georgia, serif'; c.fillText('POLICE  ·  DIVERSION', 128, 76); });
  const ux = .96, uz = .27; // North Street heading east from the tower
  for (const [d, off] of [[21.5, -2.9], [21.5, -.2], [21.5, 2.5]]) {
    const x = 4 + ux * d - uz * off, z = 9 + uz * d + ux * off;
    const bar = new THREE.Group(); bar.position.set(x, 0, z); bar.rotation.y = Math.atan2(ux, uz); scene.add(bar);
    const board = new THREE.Mesh(new THREE.BoxGeometry(2.8, .24, .05), [toon(0x111111), toon(0x111111), toon(0x111111), toon(0x111111), toon(0xffffff, { map: stripes }), toon(0xffffff, { map: stripes })]); board.position.y = 1.0; bar.add(board);
    for (const sx of [-1.2, 1.2]) for (const f of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(.05, 1.1, .05), toon(0x2a2a2a)); leg.position.set(sx, .52, f * .16); leg.rotation.x = -f * .3; bar.add(leg); }
    if (off === 0) { const sg = new THREE.Mesh(new THREE.BoxGeometry(1.3, .5, .03), [toon(0x111111), toon(0x111111), toon(0x111111), toon(0x111111), new THREE.MeshBasicMaterial({ map: rc }), new THREE.MeshBasicMaterial({ map: rc })]); sg.position.y = 1.5; bar.add(sg); }
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(.08, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffb347 })); lamp.position.set(1.2, 1.18, 0); bar.add(lamp); blinkers.push(lamp);
    bar.traverse(o => o.isMesh && (o.castShadow = true)); circles.push([x, z, .7]);
  }
  ['saloon', 'van', 'taxi', 'saloon', 'bus'].forEach((type, i) => {
    const d = 27 + i * 6.2 + (type === 'bus' ? 2.5 : 0), off = 2.0, x = 4 + ux * d + uz * off, z = 9 + uz * d - ux * off;
    if (blockedPt(x, z)) return;
    const v = makeVehicle(type); v.userData.beams.forEach(b => b.visible = false); v.position.set(x, 0, z); v.rotation.y = Math.atan2(ux, uz); scene.add(v); QUEUE.push({ x, z, v });
    circles.push([x, z, 1.1], [x - ux * 1.5, z - uz * 1.5, 1.1], [x + ux * 1.5, z + uz * 1.5, 1.1]);
  });
  // the police car parked inside the cordon
  { const pc = makeVehicle('saloon'); pc.userData.beams.forEach(b => b.visible = false); pc.userData.body.traverse(o => { if (o.isMesh && o.material && o.material.color && o.material.color.getHex() !== 0xffffff && o.material.gradientMap) { const c = o.material.color.getHex(); if (c === 0x6e6e6e || c === 0x8c8c8c || c === 0x4a4a4a) o.material = toon(0x161616); } });
    const ps = canvasTex(128, 40, (c, w, h) => { c.fillStyle = '#efede6'; c.fillRect(0, 0, w, h); c.fillStyle = '#111'; c.font = 'bold 26px Georgia, serif'; c.textAlign = 'center'; c.fillText('POLICE', 64, 29); });
    const sg = new THREE.Mesh(new THREE.BoxGeometry(.7, .22, .12), [toon(0x111111), toon(0x111111), toon(0x111111), toon(0x111111), new THREE.MeshBasicMaterial({ map: ps }), new THREE.MeshBasicMaterial({ map: ps })]); sg.position.set(0, 1.86, -.2); pc.userData.body.add(sg);
    // red and blue lamps either side of the sign, washing the street in turn
    for (const [x, col] of [[-.48, 0xff2a2a], [.48, 0x2a6bff]]) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(.11, 14, 10, 0, Math.PI * 2, 0, Math.PI * .6), new THREE.MeshBasicMaterial({ color: col })); lamp.position.set(x, 1.8, -.2); pc.userData.body.add(lamp);
      const pl = new THREE.PointLight(col, 0, 22, 1.4); pl.position.set(x * 2, 2.4, -.2); pc.userData.body.add(pl);
      const glow = new THREE.Mesh(new THREE.SphereGeometry(.45, 12, 8), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .25, depthWrite: false, blending: THREE.AdditiveBlending })); glow.position.copy(lamp.position); glow.layers.set(1); pc.userData.body.add(glow);
      SIREN.push({ lamp, pl, glow, col, ph: x < 0 ? 0 : Math.PI });
    }
    pc.position.set(13.2, 0, -5.5); pc.rotation.y = Math.atan2(.32, -.95); scene.add(pc); circles.push([13.2, -5.5, 1.2], [13.6, -6.7, 1.2], [12.8, -4.3, 1.2]); }
  // a bobby keeping the crowd back
  const bob = toonPerson('bobby'); bob.g.position.set(-.6, 0, 11.2); bob.g.rotation.y = .35; scene.add(bob.g); circles.push([-.6, 11.2, .5]); guards.push(bob); bob.g.userData.greet = ['g_p2'];
  // the police photographer's camera on its tripod
  const cam = new THREE.Group(); cam.position.set(10.6, 0, 12.4); cam.rotation.y = Math.atan2(bx - 10.6, bz - 12.4); scene.add(cam);
  for (let k = 0; k < 3; k++) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(.015, .02, 1.45), toon(0x3a3028)); const a = k * Math.PI * 2 / 3; leg.position.set(Math.sin(a) * .22, .7, Math.cos(a) * .22); leg.rotation.set(-Math.cos(a) * .3, 0, Math.sin(a) * .3); cam.add(leg); }
  const body = new THREE.Mesh(new THREE.BoxGeometry(.24, .24, .2), toon(0x1f1f1f)); body.position.y = 1.48; cam.add(body);
  const bellows = new THREE.Mesh(new THREE.CylinderGeometry(.09, .12, .22, 4), toon(0x2a2a2a)); bellows.rotation.x = Math.PI / 2; bellows.rotation.y = Math.PI / 4; bellows.position.set(0, 1.48, .2); cam.add(bellows);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, .06, 14), toon(0x9a9a9a)); lens.rotation.x = Math.PI / 2; lens.position.set(0, 1.48, .33); cam.add(lens);
  const flash = new THREE.Mesh(new THREE.CylinderGeometry(.14, .02, .12, 16, 1, true), toon(0xd9d9d9, { side: THREE.DoubleSide })); flash.position.set(.2, 1.75, .1); flash.rotation.x = Math.PI / 2 - .3; cam.add(flash);
  cam.traverse(o => o.isMesh && (o.castShadow = true));
  flashLight = new THREE.PointLight(0xffffff, 0, 14, 1.2); flashLight.position.set(10.6, 1.8, 12.4); scene.add(flashLight);
}
const FX = [], KEEP_CLEAR = [[443.8, 323, 10.5]];
const SIREN = [], blinkers = [], tapes = [], flutter = [], guards = [], QUEUE = []; let flashLight = null, flashT = 6;
/* ---------- characters ---------- */
let torchLens = null;
const SKIN = 0xe4d6c8;
const clampN = (v, a) => Math.max(-a, Math.min(a, v));
function roundedBox(w, h, d, r, seg = 5) {
  const g = new THREE.BoxGeometry(w, h, d, seg, seg, seg), p = g.attributes.position, v = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); c.set(clampN(v.x, w / 2 - r), clampN(v.y, h / 2 - r), clampN(v.z, d / 2 - r)); v.sub(c); if (v.lengthSq() > 0) v.normalize().multiplyScalar(r); v.add(c); p.setXYZ(i, v.x, v.y, v.z); }
  g.deleteAttribute('normal'); const m = THREE.BufferGeometryUtils ? g : g; const out = g.toNonIndexed(); out.computeVertexNormals(); return out;
}
function digit(lens, r, curl, mat, nail) {
  let parent = null, root = null;
  lens.forEach((L, i) => {
    const j = new THREE.Group(), rr = r * (1 - i * .08);
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(rr, Math.max(.001, L - rr), 6, 12), mat); m.rotation.x = Math.PI / 2; m.position.z = -L / 2; m.scale.set(1, 1, .9); j.add(m);
    if (i === lens.length - 1 && nail) { const n = new THREE.Mesh(new THREE.SphereGeometry(rr * .8, 10, 8), nail); n.scale.set(.85, .35, 1.1); n.position.set(0, rr * .72, -L * .62); j.add(n); }
    if (i > 0) { const k = new THREE.Mesh(new THREE.SphereGeometry(rr * 1.04, 10, 8), mat); j.add(k); }
    j.rotation.x = -curl[i];
    if (parent) { j.position.z = -lens[i - 1]; parent.add(j); } else root = j;
    parent = j;
  });
  return root;
}
function realHand(side, curls, thumb, wrap) {
  // cartoon glove, same family as the townsfolk: puffy palm, three fat fingers and a thumb, flared cuff
  // wrist at origin, fingers along -z, back of hand +y; side 1 = right hand (thumb on -x)
  const g = new THREE.Group(), gw = toon(0xd9ae8c), ink = toon(0x111111);   // the detective's own bare hands
  const palm = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), gw); palm.scale.set(.05, .024, .05); palm.position.z = -.05; g.add(palm);
  const FX = [-.028, .002, .031], FR = .0145;
  FX.forEach((fx, i) => {
    const x = side * fx, L = [.03, .027, .024][i], c = curls[i] || curls[0];
    if (wrap) {
      // finger follows a circle round the barrel: find the barrel centre in this finger's plane
      const t = (x - wrap.c[0]) / wrap.d[0], cy = wrap.c[1] + wrap.d[1] * t, cz = wrap.c[2] + wrap.d[2] * t, R = wrap.r + FR * .95;
      const a0 = Math.atan2(0 - cy, -.088 - cz), pts = [new THREE.Vector3(x, 0, -.07)];
      for (let k = 0; k <= 10; k++) { const a = a0 - k / 10 * (wrap.sweep - i * .15); pts.push(new THREE.Vector3(x, cy + Math.sin(a) * R, cz + Math.cos(a) * R)); }
      const curve = new THREE.CatmullRomCurve3(pts), tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, FR, 10, false), gw); g.add(tube);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(FR, 12, 10), gw); tip.position.copy(pts[pts.length - 1]); g.add(tip);
      const kn = new THREE.Mesh(new THREE.SphereGeometry(FR * 1.05, 12, 10), gw); kn.position.copy(pts[0]); g.add(kn);
    } else {
      const d = digit([L, L * .85, L * .7], FR, c, gw); d.position.set(x, .002, -.085); d.rotation.y = side * (.08 - i * .08); g.add(d);
    }
  });
  // two ink stitch lines on the back of the glove, like the townsfolk wear
  // knuckle creases rather than glove stitching
  for (const k of [-1, 0, 1]) { const l = new THREE.Mesh(new THREE.SphereGeometry(.006, 8, 6), toon(0xc89a78)); l.position.set(side * k * .029, .022, -.082); l.scale.set(1.4, .5, 1); g.add(l); }
  const tb = new THREE.Group(); tb.position.set(side * -.042, -.006, -.035); tb.rotation.set(thumb[0], side * thumb[1], side * thumb[2]); g.add(tb);
  const tm = new THREE.Mesh(new THREE.SphereGeometry(.02, 12, 10), gw); tm.scale.set(.9, .85, 1.3); tm.position.z = -.008; tb.add(tm);
  const t = digit([.03, .024], .0145, [thumb[3], thumb[4]], gw); t.position.z = -.02; tb.add(t);
  const cuff = new THREE.Mesh(new THREE.LatheGeometry([[.034, -.015], [.038, 0], [.046, .006], [.048, .05], [.045, .055]].map(([r, y]) => new THREE.Vector2(r, y)), 24), gw); cuff.rotation.x = -Math.PI / 2; cuff.position.z = .045; cuff.material = toon(0xe4e0d6, { side: THREE.DoubleSide }); g.add(cuff);   // white shirt cuff under the coat sleeve
  const wrist = new THREE.Mesh(new THREE.CylinderGeometry(.03, .034, .06, 16), gw); wrist.rotation.x = Math.PI / 2; wrist.position.z = .02; g.add(wrist);
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(.05, .058, .2, 20), toon(0x2b2b2b)); sleeve.rotation.x = Math.PI / 2; sleeve.position.z = .17; g.add(sleeve);
  g.traverse(o => { if (o.isMesh) o.castShadow = false; });
  return g;
}
function humanHand(side, curl, thumbCurl) { return realHand(side, [curl[0], curl[1] ?? curl[0], curl[2] ?? curl[0], curl[3] ?? curl[0]].map(c => [c, c * .95, c * .7]), [.2, .7, .3, thumbCurl[0], thumbCurl[1]]); }
const hands = new THREE.Group(); camera.add(hands);
const basisQ = (X, Y) => { X = X.clone().normalize(); Y = Y.clone().sub(X.clone().multiplyScalar(Y.dot(X))).normalize(); const Z = new THREE.Vector3().crossVectors(X, Y); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)); };
// right hand: wrapped round the torch barrel, thumb by the switch
const handR = new THREE.Group(); hands.add(handR);
// one continuous arm, built in camera space: coat sleeve from the bottom-right corner, white glove cuff tucked
// into it, a fat three-finger cartoon fist round the barrel, torch angled down at the street ahead
const TORCH_AIM = new THREE.Vector3(-.6, -2.3, -9), TORCH_LOOK = new THREE.Vector3(-3.6, -3.1, -7.2);
// the torch hand, built from Harry's reference photo (see arm.js), posed relative to the eye as in that photo
const ARM = buildArm(THREE, toon, { tail: .045, dg: .35, u: -10, f: 0, D: new THREE.Vector3(-.252, -.31, -.917), N: new THREE.Vector3(.81, .525, .255), P: new THREE.Vector3(.24, -.2, -.48), s: 1.15 });
torchLens = ARM.userData.lens;
handR.add(ARM);
TORCH_AIM.copy(ARM.userData.lamp).addScaledVector(ARM.userData.dir.clone().multiplyScalar(.45).add(new THREE.Vector3(0, -.32, -1)).normalize(), 9);
const handRBase = { p: new THREE.Vector3(0, 0, 0), q: new THREE.Quaternion() };
handR.position.copy(handRBase.p); handR.quaternion.copy(handRBase.q);
// left hand: open notebook held up, thumb across the page
const handL = new THREE.Group(); hands.add(handL);
const book = new THREE.Group(); handL.add(book);
{
  const cover = new THREE.Mesh(roundedBox(.17, .008, .118, .003), toon(0x2a2624)); book.add(cover);
  const c = document.createElement('canvas'); c.width = 512; c.height = 360; const x = c.getContext('2d');
  x.fillStyle = '#efe9dc'; x.fillRect(0, 0, 512, 360); x.fillStyle = '#d9d1bf'; x.fillRect(250, 0, 12, 360);
  x.strokeStyle = '#b9c4cf'; x.lineWidth = 1.5; for (let i = 0; i < 12; i++) { x.beginPath(); x.moveTo(16, 40 + i * 26); x.lineTo(240, 40 + i * 26); x.moveTo(272, 40 + i * 26); x.lineTo(496, 40 + i * 26); x.stroke(); }
  x.fillStyle = '#2b2b2b'; x.font = '22px Caveat, cursive';
  ['Case No. 1 — the Brief', 'found 00:10, Clock Tower', 'no struggle, no feedback', 'two pints of bitter?', 'who signs with G?'].forEach((t, i) => x.fillText(t, 22, 60 + i * 26));
  x.strokeStyle = '#2b2b2b'; x.lineWidth = 2; x.strokeRect(300, 40, 160, 110); x.beginPath(); x.moveTo(300, 40); x.lineTo(460, 150); x.stroke(); x.fillText('suspects:', 290, 200); x.fillStyle = '#1d7f45'; x.fillText('green scarf?', 300, 232);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  for (const s of [-1, 1]) { const pg = new THREE.Mesh(new THREE.BoxGeometry(.081, .006, .11), toon(0xefe9dc)); pg.position.set(s * .041, .007, 0); pg.rotation.z = s * -.07; book.add(pg); }
  const page = new THREE.Mesh(new THREE.PlaneGeometry(.162, .108), new THREE.MeshBasicMaterial({ map: t })); page.rotation.x = -Math.PI / 2; page.position.y = .0128; book.add(page);
  const hl = realHand(-1, [[.15, .1, .05], [.15, .1, .05], [.2, .1, .05], [.25, .15, .05]], [.2, .9, -.1, .25, .2]);
  hl.rotation.z = Math.PI; hl.rotation.y = -.2; hl.position.set(-.04, -.03, .13); book.add(hl);
  // thumb laid over the front of the page
}
const handLBase = { p: new THREE.Vector3(-.2, -.19, -.38), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(1.05, .38, .18)) };
// the tea, carried in the left hand: an enamel mug, hand wrapped round it, steam curling off the top
const mugHand = new THREE.Group(); hands.add(mugHand); const MUGBASE = new THREE.Vector3(-.2, -.15, -.42); mugHand.position.copy(MUGBASE); mugHand.visible = false;
{ const enamel = toon(0xece8de), rim = toon(0x1f3a5c);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(.034, .031, .07, 20, 1, true), toon(0xece8de, { side: THREE.DoubleSide })); mugHand.add(body);
  const base = new THREE.Mesh(new THREE.CircleGeometry(.031, 20), enamel); base.rotation.x = -Math.PI / 2; base.position.y = -.034; mugHand.add(base);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(.034, .003, 6, 24), rim); lip.rotation.x = Math.PI / 2; lip.position.y = .035; mugHand.add(lip);
  const tea = new THREE.Mesh(new THREE.CircleGeometry(.032, 20), toon(0x8a5a32)); tea.rotation.x = -Math.PI / 2; tea.position.y = .026; mugHand.add(tea);
  const hdl = new THREE.Mesh(new THREE.TorusGeometry(.019, .005, 6, 14, Math.PI * 1.2), enamel); hdl.position.set(.038, .002, 0); hdl.rotation.z = -Math.PI * .6; mugHand.add(hdl);
  const hm = realHand(-1, [[.95, .9, .6], [1, .95, .6], [1, .95, .6], [.95, .9, .6]], [.2, .7, .4, .5, .4]); hm.scale.setScalar(.95); hm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(-.5, -.8, .33).normalize()); hm.position.set(-.04, -.035, .015); mugHand.add(hm);
  
  const steamT = canvasTex(64, 64, (c, w, h) => { const g = c.createRadialGradient(32, 32, 2, 32, 32, 30); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
  const puffs = [...Array(5)].map((_, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(.05, .05), new THREE.MeshBasicMaterial({ map: steamT, transparent: true, depthWrite: false })); mugHand.add(m); return m; });
  mugHand.userData.steam = t => puffs.forEach((m, i) => { const k = ((t * .5 + i / 5) % 1); m.position.set(Math.sin(t * 2 + i) * .012 * k, .04 + k * .09, 0); m.scale.setScalar(.6 + k * 1.4); m.material.opacity = (1 - k) * .8; });
  mugHand.rotation.set(.12, .3, .05); mugHand.traverse(o => { if (o.isMesh) o.castShadow = false; }); }
let torchUp = 1, bookShow = 0, bookFlash = 0, mugUp = 0;
handL.position.copy(handLBase.p); handL.quaternion.copy(handLBase.q);
const torchLight = new THREE.SpotLight(0xfff0d2, 0, 45, .42, .45, 1.1);
torchLight.position.copy(ARM.userData.lamp); camera.add(torchLight);
torchLight.target.position.copy(TORCH_AIM); camera.add(torchLight.target);
torchLight.castShadow = true; torchLight.shadow.mapSize.set(1024, 1024); torchLight.shadow.camera.near = .3; torchLight.shadow.camera.far = 45; torchLight.shadow.bias = -.0004;
let torchOn = true; torchLight.shadow.autoUpdate = false;
// drawn first-person hands (cut from the reference art); they still get the ink, grain and lighting passes
const hudScene = new THREE.Scene(), hudCam = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1);
const sprite = url => { const t = new THREE.TextureLoader().load(url); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false })); hudScene.add(m); return m; };
const sprR = sprite('hand_torch.png'), sprL = sprite('hand_book.png'); sprR.visible = sprL.visible = false;
const sprBase = { R: new THREE.Vector3(), L: new THREE.Vector3() };
function layoutHands() {
  const asp = innerWidth / innerHeight; hudCam.left = -asp; hudCam.right = asp; hudCam.updateProjectionMatrix();
  const k = Math.min(1, asp / 1.4), hr = .95 * Math.max(.75, k), wr = hr * 498 / 417, hl = .95 * Math.max(.75, k), wl = hl * 510 / 454;
  sprR.scale.set(wr, hr, 1); sprL.scale.set(wl, hl, 1);
  sprBase.R.set(asp - wr / 2 + wr * .08, -1 + hr / 2 - hr * .1, 0); sprBase.L.set(-asp + wl / 2 - wl * .12, -1 + hl / 2 - hl * .16, 0);
  sprR.position.copy(sprBase.R); sprL.position.copy(sprBase.L);
}
layoutHands(); addEventListener('resize', layoutHands);

function noirWoman() {
  const g = new THREE.Group();
  const skin = toon(0xcbc4b8), coatM = toon(0x6b6b6b), dark = toon(0x1b1b1b), stock = toon(0x333333), fur = toon(0xd9d9d9), glove = toon(0x2a2a2a);
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(.05, .04, .5, 12), stock); leg.position.set(s * .085, .3, 0); g.add(leg);
    const shoe = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), dark); shoe.scale.set(.05, .04, .11); shoe.position.set(s * .085, .045, .035); g.add(shoe);
    const heel = new THREE.Mesh(new THREE.BoxGeometry(.03, .05, .03), dark); heel.position.set(s * .085, .025, -.05); g.add(heel);
  }
  const prof = [[0, .5], [.29, .5], [.26, .7], [.21, .95], [.17, 1.08], [.2, 1.24], [.215, 1.36], [.19, 1.44], [.1, 1.5], [0, 1.5]].map(([r, y]) => new THREE.Vector2(r, y));
  const torso = new THREE.Group(); g.add(torso);
  const coat = new THREE.Mesh(new THREE.LatheGeometry(prof, 28), coatM); coat.scale.z = .72; torso.add(coat);
  const belt = new THREE.Mesh(new THREE.TorusGeometry(.17, .018, 8, 28), dark); belt.rotation.x = Math.PI / 2; belt.scale.y = .72; belt.position.y = 1.08; torso.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(.06, .045, .02), toon(0xcfcfcf)); buckle.position.set(0, 1.08, .125); torso.add(buckle);
  for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(.014, 8, 6), dark); b.position.set(.06, .95 - i * .14, .16 - i * .005 + (i > 0 ? .02 * i : 0)); torso.add(b); }
  const collar = new THREE.Mesh(new THREE.TorusGeometry(.11, .05, 10, 24), fur); collar.rotation.x = Math.PI / 2; collar.scale.y = .8; collar.position.y = 1.47; torso.add(collar);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(.042, .048, .09, 12), skin); neck.position.y = 1.54; torso.add(neck);
  // head
  const head = new THREE.Group(); head.position.y = 1.66; g.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(.1, 24, 18), skin); skull.scale.set(1, 1.16, 1.06); head.add(skull);
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(.07, 16, 12), skin); jaw.scale.set(1, .8, 1); jaw.position.set(0, -.06, .035); head.add(jaw);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(.013, .035, 10), skin); nose.rotation.x = Math.PI / 2 + .35; nose.position.set(0, -.008, .112); head.add(nose);
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(.0095, 10, 8), dark); p.scale.set(1, 1.3, .6); p.position.set(s * .036, .022, .1); head.add(p);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(.038, .007, .01), dark); brow.position.set(s * .04, .062, .097); brow.rotation.z = s * .22; head.add(brow);
    const ear = new THREE.Mesh(new THREE.SphereGeometry(.02, 10, 8), skin); ear.scale.set(.5, 1, .8); ear.position.set(s * .1, .0, .0); head.add(ear);
  }
  const lips = new THREE.Mesh(new THREE.CapsuleGeometry(.009, .03, 4, 8), toon(0x4a4a4a)); lips.rotation.z = Math.PI / 2; lips.position.set(0, -.055, .1); head.add(lips);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(.108, 22, 14, 0, Math.PI * 2, 0, Math.PI * .55), toon(0x2e2e2e)); hair.scale.set(1.02, 1.15, 1.08); hair.rotation.x = -.35; hair.position.set(0, .01, -.01); head.add(hair);
  const curls = [[-.085, -.06, .03], [.085, -.06, .03], [-.07, -.08, -.04], [.07, -.08, -.04]];
  for (const c of curls) { const k = new THREE.Mesh(new THREE.SphereGeometry(.032, 10, 8), toon(0x2e2e2e)); k.position.set(...c); head.add(k); }
  const hatProf = [[0, .17], [.06, .165], [.1, .14], [.115, .09], [.12, .045], [.17, .02], [.175, .005], [.11, .01], [0, .01]].map(([r, y]) => new THREE.Vector2(r, y));
  const hat = new THREE.Mesh(new THREE.LatheGeometry(hatProf, 28), toon(0x232323)); hat.position.set(0, .06, -.025); hat.rotation.set(-.38, 0, .12); head.add(hat);
  const ribbon = new THREE.Mesh(new THREE.TorusGeometry(.118, .012, 6, 28), toon(0xd5d5d5)); ribbon.rotation.x = Math.PI / 2; ribbon.position.y = .085; hat.add(ribbon);
  const flower = new THREE.Mesh(new THREE.SphereGeometry(.03, 10, 8), toon(GREEN)); flower.position.set(.11, .09, .03); hat.add(flower);
  // arms (shoulder > elbow > hand)
  const arm = (s) => {
    const sh = new THREE.Group(); sh.position.set(s * .2, 1.4, 0); torso.add(sh);
    const ua = new THREE.Mesh(new THREE.CapsuleGeometry(.052, .2, 4, 12), coatM); ua.position.y = -.13; sh.add(ua);
    const el = new THREE.Group(); el.position.y = -.27; sh.add(el);
    const fa = new THREE.Mesh(new THREE.CapsuleGeometry(.046, .18, 4, 12), coatM); fa.position.y = -.12; el.add(fa);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(.046, .016, 6, 16), fur); cuff.rotation.x = Math.PI / 2; cuff.position.y = -.22; el.add(cuff);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), glove); hand.scale.set(.032, .055, .045); hand.position.y = -.27; el.add(hand);
    const th = new THREE.Mesh(new THREE.CapsuleGeometry(.011, .03, 4, 8), glove); th.position.set(s * -.02, -.255, .03); th.rotation.x = .6; el.add(th);
    return { sh, el };
  };
  const L = arm(-1), Rm = arm(1);
  L.sh.rotation.set(-.35, 0, -.1); L.el.rotation.set(-1.25, 0, .25);   // cradling flowers
  Rm.sh.rotation.set(.05, 0, .14); Rm.el.rotation.set(-.2, 0, -.05);
  const bouquet = new THREE.Group(); bouquet.position.set(-.05, 1.08, .28); torso.add(bouquet);
  const wrap = new THREE.Mesh(new THREE.ConeGeometry(.08, .26, 12, 1, true), toon(0xeeeeea, { side: THREE.DoubleSide })); wrap.rotation.x = Math.PI - .5; bouquet.add(wrap);
  for (let i = 0; i < 7; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(.035, 8, 6), toon(i % 3 ? 0xf6f6f6 : GREEN)); f.position.set(Math.cos(i * 2.4) * .05, .14 + Math.sin(i) * .02, -.07 + Math.sin(i * 2.4) * .05); bouquet.add(f); }
  // flower cart
  const cart = new THREE.Group(); cart.position.set(1.05, 0, .2); cart.rotation.y = -.3; g.add(cart);
  const tub = new THREE.Mesh(new THREE.BoxGeometry(1.3, .5, .8), toon(0x7c7c7c)); tub.position.y = .8; cart.add(tub);
  const rim = new THREE.Mesh(new THREE.BoxGeometry(1.36, .05, .86), dark); rim.position.y = 1.06; cart.add(rim);
  for (const s of [-1, 1]) {
    const wh = new THREE.Mesh(new THREE.TorusGeometry(.33, .035, 6, 22), dark); wh.position.set(s * .5, .35, .44); cart.add(wh);
    for (let k = 0; k < 4; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(.015, .62, .015), dark); sp.position.copy(wh.position); sp.rotation.z = k * Math.PI / 4; cart.add(sp); }
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, .7), dark); handle.rotation.z = Math.PI / 2 - .3; handle.position.set(.95, .95, s * .3); cart.add(handle);
  }
  for (let i = 0; i < 22; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(.075, 8, 6), toon(i % 5 ? 0xf0f0f0 : GREEN)); f.position.set(-.55 + (i % 8) * .155, 1.12 + (i % 3) * .04, -.25 + Math.floor(i / 8) * .25); cart.add(f); }
  const sign = new THREE.Mesh(new THREE.BoxGeometry(.5, .2, .02), toon(0xf2f2ee)); sign.position.set(0, .8, .41); cart.add(sign);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return { g, head, torso, L, R: Rm };
}

/* ---------- the Royal Pavilion (hand-built) ---------- */
function archTexture(cols, rows) {
  const c = document.createElement('canvas'); c.width = 128 * cols; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#e7e3d9'; g.fillRect(0, 0, c.width, 256);
  g.fillStyle = '#d6d1c4'; for (let y = 0; y < 256; y += 9) g.fillRect(0, y, c.width, 1);
  for (let i = 0; i < cols; i++) {
    const x0 = i * 128;
    // ground-floor cusped arch
    g.fillStyle = (i % 3 === 1) ? '#3a3328' : '#f2cf86'; g.strokeStyle = '#111'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(x0 + 28, 250); g.lineTo(x0 + 28, 175);
    g.quadraticCurveTo(x0 + 30, 148, x0 + 46, 140); g.quadraticCurveTo(x0 + 52, 128, x0 + 64, 112);
    g.quadraticCurveTo(x0 + 76, 128, x0 + 82, 140); g.quadraticCurveTo(x0 + 98, 148, x0 + 100, 175);
    g.lineTo(x0 + 100, 250); g.closePath(); g.fill(); g.stroke();
    // upper window with a pierced screen
    g.fillStyle = '#f6dd9e'; g.fillRect(x0 + 40, 30, 48, 62); g.strokeRect(x0 + 40, 30, 48, 62);
    g.lineWidth = 2; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(x0 + 40, 30 + k * 16); g.lineTo(x0 + 88, 46 + k * 16); g.moveTo(x0 + 88, 30 + k * 16); g.lineTo(x0 + 40, 46 + k * 16); g.stroke(); }
    g.fillStyle = '#111'; g.fillRect(x0 + 34, 92, 60, 5);
  }
  g.fillStyle = '#111'; g.fillRect(0, 100, c.width, 4); g.fillRect(0, 0, c.width, 6);
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function pavilion() {
  const P = namedPoly.get('Royal Pavilion'); if (!P) return;
  let cx = 0, cz = 0; P.forEach(p => { cx += p[0]; cz += p[1]; }); cx /= P.length; cz /= P.length;
  let sxx = 0, szz = 0, sxz = 0; P.forEach(([x, z]) => { sxx += (x - cx) ** 2; szz += (z - cz) ** 2; sxz += (x - cx) * (z - cz); });
  const ang = .5 * Math.atan2(2 * sxz, sxx - szz); let ax = Math.cos(ang), az = Math.sin(ang); if (az < 0) { ax = -ax; az = -az; }
  const G = new THREE.Group(); G.position.set(cx, 0, cz); G.rotation.y = Math.atan2(ax, az); scene.add(G);
  const stone = toon(0xe9e5db, { detail: 'plaster', emissive: 0xffe9c0, emissiveIntensity: .14 }), trim = toon(0x2a2a2a), domeM = toon(0xf1eee6, { detail: 'plaster', emissive: 0xfff0d0, emissiveIntensity: .12 });
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; G.add(o); return o; };
  const L = 86, W = 24, H = 9;
  // walls with arch facades
  const wall = (len, x, z, ry) => {
    const t = archTexture(1, 1); t.repeat.set(len / 5.5, 1);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(len, H), toon(0xffffff, { map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .35, side: THREE.DoubleSide }));
    m.position.set(x, H / 2, z); m.rotation.y = ry; m.receiveShadow = true; G.add(m);
  };
  add(new THREE.BoxGeometry(W - .2, H - .1, L - .2), stone, 0, H / 2, 0);
  wall(L, -W / 2, 0, -Math.PI / 2); wall(L, W / 2, 0, Math.PI / 2); wall(W, 0, -L / 2, Math.PI); wall(W, 0, L / 2, 0);
  // roof parapet with little pinnacles
  add(new THREE.BoxGeometry(W + .6, .9, L + .6), trim, 0, H + .1, 0);
  add(new THREE.BoxGeometry(W - 1, .6, L - 1), stone, 0, H + .5, 0);
  const pinG = new THREE.ConeGeometry(.22, 1.3, 6);
  for (let z = -L / 2; z <= L / 2; z += 4) for (const x of [-W / 2, W / 2]) add(pinG, stone, x, H + 1.2, z);
  for (let x = -W / 2 + 4; x < W / 2; x += 4) for (const z of [-L / 2, L / 2]) add(pinG, stone, x, H + 1.2, z);
  // west colonnade (faces the gardens)
  const colG = new THREE.CylinderGeometry(.28, .32, 5, 10);
  for (let z = -L / 2 + 2; z <= L / 2 - 2; z += 4) add(colG, stone, -W / 2 - 3, 2.5, z);
  add(new THREE.BoxGeometry(3.4, .55, L - 2), stone, -W / 2 - 1.5, 5.25, 0);
  add(new THREE.BoxGeometry(3.6, .25, L - 1.6), trim, -W / 2 - 1.5, 5.62, 0);
  const archShape = new THREE.Shape(); archShape.moveTo(-2, 0); archShape.lineTo(2, 0); archShape.lineTo(2, 1.6); archShape.lineTo(-2, 1.6); archShape.lineTo(-2, 0);
  const hole = new THREE.Path(); hole.moveTo(-1.7, 0); hole.lineTo(-1.7, .55); hole.quadraticCurveTo(-1.5, 1.05, -.9, 1.15); hole.quadraticCurveTo(-.3, 1.25, 0, 1.5); hole.quadraticCurveTo(.3, 1.25, .9, 1.15); hole.quadraticCurveTo(1.5, 1.05, 1.7, .55); hole.lineTo(1.7, 0); hole.lineTo(-1.7, 0);
  archShape.holes.push(hole);
  const archG = new THREE.ShapeGeometry(archShape, 10);
  for (let z = -L / 2 + 4; z <= L / 2 - 2; z += 4) { const a = add(archG, toon(0xe9e5db, { detail: 'plaster', side: THREE.DoubleSide }), -W / 2 - 3, 3.4, z); a.rotation.y = -Math.PI / 2; }
  // onion dome helper
  const onion = (r, h) => new THREE.LatheGeometry([[0, 0], [r * .9, 0], [r, h * .1], [r * 1.12, h * .28], [r * 1.05, h * .45], [r * .8, h * .6], [r * .45, h * .75], [r * .18, h * .88], [r * .06, h * .96], [0, h]].map(([a, b]) => new THREE.Vector2(a, b)), 32);
  const tent = (r, h) => new THREE.LatheGeometry([[0, 0], [r, 0], [r * .96, h * .08], [r * .8, h * .25], [r * .58, h * .45], [r * .36, h * .65], [r * .18, h * .82], [r * .07, h * .94], [0, h]].map(([a, b]) => new THREE.Vector2(a, b)), 32);
  const finial = (x, y, z, s = 1) => { add(new THREE.CylinderGeometry(.08 * s, .08 * s, 2 * s, 6), trim, x, y + s, z); add(new THREE.SphereGeometry(.25 * s, 10, 8), trim, x, y + .6 * s, z); add(new THREE.SphereGeometry(.18 * s, 10, 8), trim, x, y + 1.4 * s, z); };
  // the great onion dome over the Saloon
  add(new THREE.CylinderGeometry(7.6, 7.6, 3, 32), stone, 3, H + 1.5, 0);
  add(new THREE.TorusGeometry(7.7, .2, 6, 40), trim, 3, H + 3, 0).rotation.x = Math.PI / 2;
  add(onion(7.4, 15), domeM, 3, H + 3, 0); finial(3, H + 18, 0, 1.6);
  for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, r = 8.15; const dmd = add(new THREE.BoxGeometry(.7, .7, .12), toon(0x2c2c2c), 3 + Math.cos(a) * r, H + 7.2, Math.sin(a) * r); dmd.rotation.set(0, -a + Math.PI / 2, Math.PI / 4); }
  for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2; add(new THREE.ConeGeometry(.25, .9, 4), stone, 3 + Math.cos(a) * 7.7, H + 3.4, Math.sin(a) * 7.7); }
  for (let z = -L / 2 + 2; z <= L / 2 - 2; z += 1.2) add(new THREE.BoxGeometry(.08, .7, .08), trim, -W / 2 - 3, 6.1, z);
  add(new THREE.BoxGeometry(.12, .08, L - 2), trim, -W / 2 - 3, 6.45, 0);
  // tent domes over the Music Room (north) and Banqueting Room (south)
  for (const z of [-L / 2 + 11, L / 2 - 11]) {
    add(new THREE.CylinderGeometry(6.4, 6.4, 2.6, 28), stone, 1, H + 1.3, z);
    add(new THREE.TorusGeometry(6.5, .18, 6, 36), trim, 1, H + 2.6, z).rotation.x = Math.PI / 2;
    add(tent(7, 10), domeM, 1, H + 2.6, z);
    const cap = add(onion(.9, 2.2), domeM, 1, H + 12.3, z); finial(1, H + 14.4, z, .8);
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; add(new THREE.ConeGeometry(.35, 1.6, 6), stone, 1 + Math.cos(a) * 6.4, H + 3.4, z + Math.sin(a) * 6.4); }
  }
  // smaller onion domes
  for (const [x, z] of [[-6, -20], [-6, 20], [8, -22], [8, 22], [-6, 0]]) {
    add(new THREE.CylinderGeometry(2, 2, 1.8, 20), stone, x, H + .9, z);
    add(onion(2.1, 4.6), domeM, x, H + 1.8, z); finial(x, H + 6.3, z, .6);
  }
  // minarets
  for (const [x, z] of [[-W / 2 + .8, -9], [-W / 2 + .8, 9], [W / 2 - .8, -9], [W / 2 - .8, 9], [-W / 2 + .8, -30], [-W / 2 + .8, 30], [W / 2 - .8, -30], [W / 2 - .8, 30], [-W / 2 + .8, -L / 2 + 1], [-W / 2 + .8, L / 2 - 1]]) {
    add(new THREE.CylinderGeometry(.55, .62, 9, 8), stone, x, H + 4.5, z);
    add(new THREE.CylinderGeometry(.85, .85, .35, 8), trim, x, H + 6.5, z);
    add(onion(.75, 2), domeM, x, H + 9, z); finial(x, H + 10.9, z, .45);
  }
  // porte-cochère on the garden side
  const pz = 0, px = -W / 2 - 8;
  for (const [dx, dz] of [[-3.5, -3.5], [-3.5, 3.5], [3.5, -3.5], [3.5, 3.5]]) add(new THREE.BoxGeometry(1, 6, 1), stone, px + dx, 3, pz + dz);
  add(new THREE.BoxGeometry(8.6, 1.4, 8.6), stone, px, 6.7, pz);
  for (const ry of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) { const a = add(new THREE.ShapeGeometry(archShape, 10), toon(0xe9e5db, { detail: 'plaster', side: THREE.DoubleSide }), px + Math.sin(ry) * 4.3, 4.2, pz + Math.cos(ry) * 4.3); a.scale.set(1.7, 1.2, 1); a.rotation.y = ry; }
  add(new THREE.CylinderGeometry(2.8, 2.8, 1.4, 24), stone, px, 8.1, pz);
  add(onion(3, 6.5), domeM, px, 8.8, pz); finial(px, 15.2, pz, .8);
  // keep the porch solid
  const wp = new THREE.Vector3(px, 0, pz).applyMatrix4(G.matrixWorld.compose(G.position, G.quaternion, G.scale));
  circles.push([wp.x, wp.z, 5.5]);
}

/* ---------- traffic + passers-by ---------- */
const SHADES = [0x2a2a2a, 0x555555, 0x8a8a8a, 0x1a1a1a, 0xb0b0b0];
function makeCar(shade) {
  const g = new THREE.Group(), paint = toon(shade ?? SHADES[Math.random() * SHADES.length | 0]), dark = toon(0x141414), chrome = toon(0xdedede), glass = toon(0x3c3c3c);
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  add(new THREE.BoxGeometry(1.5, .55, 3.9), paint, 0, .78, 0);
  add(new THREE.BoxGeometry(1.1, .5, 1.5), paint, 0, 1.05, -1.2);
  add(new THREE.BoxGeometry(1.0, .7, .08), chrome, 0, .98, -1.97);
  for (let i = -3; i <= 3; i++) add(new THREE.BoxGeometry(.03, .6, .09), dark, i * .13, .98, -1.98);
  add(new THREE.BoxGeometry(1.42, .78, 1.9), paint, 0, 1.43, .55);
  add(new THREE.BoxGeometry(1.46, .5, 1.5), glass, 0, 1.5, .55);
  add(new THREE.BoxGeometry(1.2, .5, .06), glass, 0, 1.5, -.42).rotation.x = -.15;
  add(new THREE.CylinderGeometry(.72, .72, 1.95, 16, 1, false, -Math.PI / 2, Math.PI), paint, 0, 1.78, .55).rotation.set(Math.PI / 2, 0, Math.PI / 2);
  const fender = new THREE.CylinderGeometry(.5, .5, .36, 16, 1, false, -Math.PI / 2, Math.PI); fender.rotateZ(Math.PI / 2);
  for (const sx of [-1, 1]) for (const sz of [-1.25, 1.3]) {
    add(fender, paint, sx * .78, .55, sz).rotation.x = 0;
    const w = add(new THREE.CylinderGeometry(.38, .38, .24, 16), dark, sx * .8, .38, sz); w.rotation.z = Math.PI / 2;
    const hub = add(new THREE.CylinderGeometry(.16, .16, .26, 12), chrome, sx * .8, .38, sz); hub.rotation.z = Math.PI / 2;
  }
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(.25, .06, 1.6), dark, sx * .86, .35, .05);
  add(new THREE.BoxGeometry(1.6, .12, .12), chrome, 0, .42, -2.05); add(new THREE.BoxGeometry(1.6, .12, .12), chrome, 0, .42, 2.0);
  const spare = add(new THREE.CylinderGeometry(.36, .36, .2, 16), dark, 0, 1.0, 2.05); spare.rotation.x = Math.PI / 2;
  const lamp = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (const sx of [-1, 1]) { add(new THREE.SphereGeometry(.16, 12, 10), chrome, sx * .62, 1.08, -1.85); add(new THREE.CircleGeometry(.12, 12), lamp, sx * .62, 1.08, -2.02).rotation.y = Math.PI; add(new THREE.SphereGeometry(.07, 8, 6), toon(0x777777), sx * .6, .95, 2.0); }
  const beamG = new THREE.ConeGeometry(1.6, 9, 18, 1, true); beamG.rotateX(Math.PI / 2); beamG.translate(0, 0, -4.5);
  for (const sx of [-1, 1]) { const b = new THREE.Mesh(beamG, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .07, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); b.position.set(sx * .62, 1.05, -2.05); b.rotation.x = -.08; b.layers.set(1); g.add(b); }
  return g;
}
function makePerson() {
  const female = Math.random() < .45;
  const g = new THREE.Group(), coatM = toon([0x3a3a3a, 0x6a6a6a, 0x8c8c8c, 0x242424][Math.random() * 4 | 0]), dark = toon(0x1b1b1b), skin = toon(0xcbc4b8), trou = toon(0x2c2c2c);
  const add = (geo, m, par, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; par.add(o); return o; };
  const hip = new THREE.Group(); hip.position.y = .92; g.add(hip);
  const legs = [-1, 1].map(s => {
    const h = new THREE.Group(); h.position.x = s * .1; hip.add(h);
    add(new THREE.CapsuleGeometry(.06, .3, 4, 8), female ? toon(0x3a3a3a) : trou, h, 0, -.22, 0);
    const k = new THREE.Group(); k.position.y = -.44; h.add(k);
    add(new THREE.CapsuleGeometry(.05, .3, 4, 8), female ? toon(0x3a3a3a) : trou, k, 0, -.2, 0);
    const sh = add(new THREE.SphereGeometry(1, 10, 8), dark, k, 0, -.43, .05); sh.scale.set(.055, .045, .12);
    return { h, k };
  });
  const prof = female ? [[0, -.42], [.3, -.42], [.26, -.1], [.18, .15], [.21, .32], [.22, .44], [.18, .52], [.08, .57], [0, .57]] : [[0, -.38], [.29, -.38], [.27, 0], [.23, .2], [.25, .4], [.26, .5], [.2, .56], [.09, .6], [0, .6]];
  const coat = add(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 20), coatM, hip, 0, 0, 0); coat.scale.z = .72;
  add(new THREE.TorusGeometry(female ? .18 : .23, .02, 6, 20), dark, hip, 0, female ? .16 : .2, 0).rotation.x = Math.PI / 2;
  add(new THREE.CylinderGeometry(.045, .05, .08, 10), skin, hip, 0, .64, 0);
  const head = new THREE.Group(); head.position.y = .76; hip.add(head);
  add(new THREE.SphereGeometry(.1, 16, 12), skin, head, 0, 0, 0).scale.set(1, 1.15, 1.05);
  add(new THREE.ConeGeometry(.014, .035, 8), skin, head, 0, -.01, .11).rotation.x = Math.PI / 2 + .3;
  for (const s of [-1, 1]) add(new THREE.SphereGeometry(.01, 8, 6), dark, head, s * .035, .02, .095);
  if (female) {
    const hat = add(new THREE.LatheGeometry([[0, .17], [.1, .14], [.12, .05], [.17, .02], [.11, .01], [0, .01]].map(([r, y]) => new THREE.Vector2(r, y)), 20), dark, head, 0, .055, -.02); hat.rotation.x = -.3;
    add(new THREE.SphereGeometry(.105, 12, 8, 0, Math.PI * 2, 0, Math.PI * .55), toon(0x2e2e2e), head, 0, 0, -.02).scale.set(1.05, 1.1, 1.1);
  } else {
    add(new THREE.CylinderGeometry(.21, .21, .015, 20), dark, head, 0, .085, 0);
    add(new THREE.CylinderGeometry(.1, .115, .13, 16), dark, head, 0, .15, 0);
    add(new THREE.TorusGeometry(.112, .012, 6, 20), toon(0x8a8a8a), head, 0, .1, 0).rotation.x = Math.PI / 2;
  }
  const arms = [-1, 1].map(s => {
    const sh = new THREE.Group(); sh.position.set(s * (female ? .22 : .26), .5, 0); hip.add(sh);
    add(new THREE.CapsuleGeometry(.05, .22, 4, 8), coatM, sh, 0, -.13, 0);
    const e = new THREE.Group(); e.position.y = -.28; sh.add(e);
    add(new THREE.CapsuleGeometry(.045, .2, 4, 8), coatM, e, 0, -.12, 0);
    add(new THREE.SphereGeometry(.04, 8, 6), female ? toon(0x2a2a2a) : skin, e, 0, -.27, 0);
    return { sh, e };
  });
  if (!female && Math.random() < .5) { const brolly = new THREE.Group(); arms[1].e.add(brolly); brolly.position.set(0, -.27, 0); add(new THREE.CylinderGeometry(.01, .01, .9), dark, brolly, 0, .45, 0); const can = add(new THREE.ConeGeometry(.55, .3, 8, 1, true), dark, brolly, 0, .95, 0); can.material = toon(0x1b1b1b, { side: THREE.DoubleSide }); arms[1].sh.userData.brolly = true; }
  return { g, legs, arms, hip, head };
}
const traffic = [], walkers = [];
function pathLen(P) { let s = 0; for (let i = 0; i < P.length - 1; i++) s += Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]); return s; }
function along(P, s, off) {
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[i], b = P[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (s <= l || i === P.length - 2) { const t = Math.min(1, s / (l || 1)), dx = (b[0] - a[0]) / (l || 1), dz = (b[1] - a[1]) / (l || 1); return [a[0] + (b[0] - a[0]) * t + dz * off, a[1] + (b[1] - a[1]) * t - dx * off, dx, dz]; }
    s -= l;
  }
  return [P[0][0], P[0][1], 1, 0];
}
const CORDON = [6.6, 10.6];
const closedWay = w => w.closed ??= w.P.some((p, i) => i < w.P.length - 1 && segDist(CORDON[0], CORDON[1], p, w.P[i + 1]) < 16);
function nearWays(list, minLen) {
  const out = [];
  for (const w of list) { if (w.t === 'service' || w.P.some(([x, z]) => isLower(x, z)) || (w.len ??= pathLen(w.P)) < minLen || closedWay(w)) continue; if (w.P.some(([x, z]) => Math.hypot(x - player.x, z - player.z) < 170 && inBound(x, z))) out.push(w); }
  return out;
}
let spawnT = 0;
function inView(x, z) { const dx = x - player.x, dz = z - player.z, d = Math.hypot(dx, dz); if (d > 110) return false; if (d < 4) return true; return (dx * -Math.sin(yaw) + dz * -Math.cos(yaw)) / d > .45; }
function updateLife(dt, t) {
  spawnT -= dt;
  if (spawnT <= 0) {
    spawnT = .7 + Math.random() * 1.0;
    if (traffic.length < QS.traffic && Math.random() < .85) {
      const c = nearWays(vehWays, 70); const w = c[Math.random() * c.length | 0];
      if (w) {
        const rev = Math.random() < .5, P = rev ? w.P.slice().reverse() : w.P;
        const sp0 = along(P, 0, 0); if (inView(sp0[0], sp0[1]) && Math.hypot(sp0[0] - player.x, sp0[1] - player.z) < 90) { /* never pop a car into view */ } else {
        const r = Math.random(), type = w.w >= 9 && r < .4 ? 'bus' : r < .45 ? 'taxi' : r < .8 ? 'saloon' : 'van';
        const car = makeVehicle(type); scene.add(car);
        traffic.push({ obj: car, P, len: w.len, s: 0, v: type === 'bus' ? 6.5 : 8 + Math.random() * 4, off: Math.min(type === 'bus' ? 2.6 : 2.2, w.w * .28), cur: 0 }); }
      }
    }
    for (let rep = 0; rep < 4; rep++) if (walkers.length < QS.walkers && Math.random() < .85) {
      const pool = Math.random() < .5 ? footWays : vehWays, c = nearWays(pool, 40); let w = c[Math.random() * c.length | 0];
      // footpaths drawn down the middle of a street are no use to a pedestrian: they keep to the pavement
      if (w && pool === footWays) { let on = 0, n = 0; for (let k = 0; k < w.P.length; k++) { n++; if (roadAt(w.P[k][0], w.P[k][1]) > .4) on++; } if (on > n * .34) w = null; }
      if (w) {
        const rev = Math.random() < .5, P = rev ? w.P.slice().reverse() : w.P;
        const p = WPOOL.length > 6 || (WPOOL.length && Math.random() < .7) ? WPOOL.splice(Math.random() * WPOOL.length | 0, 1)[0] : toonPerson(PED_KEYS[Math.random() * PED_KEYS.length | 0], { seed: Math.random() * 1000 }); p.g.rotation.set(0, 0, 0); scene.add(p.g);
        const off = w.w ? (w.w / 2 + 1.4) * (Math.random() < .5 ? 1 : -1) : (Math.random() - .5);
        let s0 = 0; for (let k = 0; k < 12; k++) { const tr = Math.random() * w.len * .8; const [px, pz] = along(P, tr, off); if (!inView(px, pz) || Math.hypot(px - player.x, pz - player.z) > 70) { s0 = tr; break; } }
        walkers.push({ p, P, len: w.len, s: s0, v: 1.1 + Math.random() * .5, off, ph: Math.random() * 6, veh: pool === vehWays, ex: 0 });
      }
    }
  }
  for (let i = traffic.length - 1; i >= 0; i--) {
    const c = traffic[i];
    const [x, z, dx, dz] = along(c.P, c.s, c.off);
    const ahead = (player.x - x) * dx + (player.z - z) * dz, side = Math.abs((player.x - x) * dz - (player.z - z) * dx);
    const blockedByYou = ahead > 0 && ahead < 9 && side < 2;
    let want = blockedByYou ? 0 : c.v;
    { const fx = x + dx * 6, fz = z + dz * 6; if (Math.hypot(fx - 6.6, fz - 10.6) < 12 || Math.hypot(fx - 6.6, fz - 10.6) < Math.hypot(x - 6.6, z - 10.6) && Math.hypot(x - 6.6, z - 10.6) < 14) want = 0; }
    for (const o of traffic) { if (o === c) continue; const ox = o.obj.position.x - x, oz = o.obj.position.z - z, ah = ox * dx + oz * dz; if (ah > 0 && ah < (c.obj.userData.half || 2) + (o.obj.userData.half || 2) + 2.2 && Math.abs(ox * dz - oz * dx) < 1.6) { want = 0; break; } }
    for (const q of QUEUE) { const ox = q.x - x, oz = q.z - z, ah = ox * dx + oz * dz; if (ah > 0 && ah < 7 && Math.abs(ox * dz - oz * dx) < 1.8) { want = 0; break; } }
    c.stuck = want === 0 && c.stopAt == null ? (c.stuck || 0) + dt : 0;
    c.blockT = blockedByYou ? (c.blockT || 0) + dt : 0; if (c.blockT > 1.1 && !c.honked) { c.honked = true; sfxAt('horn', x, z, .8, c.obj.userData.type === 'bus' ? .8 : 1.05); } if (!blockedByYou) c.honked = false;
    { const sp = spatial(x, z); if (sp.vol > .02 && SFX.engine) { if (!c.snd) c.snd = sfx('engine', 0, 1, 0, true); c.snd.g.gain.value = sp.vol * (c.obj.userData.type === 'bus' ? .5 : .32); c.snd.p.pan.value = sp.pan * .8; c.snd.s.playbackRate.value = (c.obj.userData.type === 'bus' ? .55 : .7) + c.cur / 16; } else if (c.snd) { c.snd.s.stop(); c.snd = null; } }
    if (c.stopAt != null) { const rem = c.stopAt - c.s; want = rem > .3 ? Math.min(c.v, rem * 1.1 + .8) : 0; if (rem <= .3 && c.cur < .4 && taxi && taxi.ent === c && !taxi.arrived) { taxi.arrived = true; sfxAt('horn', x, z, .9, 1.1); toast('Your cab is here. Walk up to it and press E.'); } }
    c.cur += (want - c.cur) * Math.min(1, dt * (want ? 1.2 : 4));
    c.s += c.cur * dt;
    c.obj.position.set(x, groundAt(x, z), z);
    if (c.obj.userData.wheels) { for (const wl of c.obj.userData.wheels) wl.rotation.x -= c.cur * dt / c.obj.userData.wheelR; c.obj.userData.body.position.y = c.cur > .5 ? Math.abs(Math.sin(t * 7 + i)) * .035 : Math.sin(t * 2) * .01; c.obj.userData.body.scale.y = 1 + (c.cur < .5 ? Math.sin(t * 2.4 + i) * .012 : 0); }
    const ry = Math.atan2(-dx, -dz); let d = ry - c.obj.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); c.obj.rotation.y += d * Math.min(1, dt * 6);
    if (c.stopAt == null && c.s > c.len && inView(x, z)) { c.s = c.len; c.cur = 0; c.v = 0; }
    if (c.stopAt == null && (c.s > c.len || c.stuck > 30 || Math.hypot(x - player.x, z - player.z) > 240) && !inView(x, z)) { if (c.snd) c.snd.s.stop(); scene.remove(c.obj); traffic.splice(i, 1); }
  }
  for (let i = walkers.length - 1; i >= 0; i--) {
    const w = walkers[i];
    // keep to the pavement: where the kerb sits further out than the street's average width, step out to it; at a crossing there's no pavement, so just cross
    if (w.veh) { const sg = Math.sign(w.off) || 1; let k = 0; while (k < 8) { const [qx, qz] = along(w.P, w.s, w.off + sg * k * .5); if (roadAt(qx, qz) < .35) break; k++; } const want = k < 8 ? k * .5 : 0; w.ex += (want - w.ex) * Math.min(1, dt * 3); }
    const [x, z, dx, dz] = along(w.P, w.s, w.off + (Math.sign(w.off) || 1) * (w.ex || 0));
    const close = Math.hypot(player.x - x, player.z - z) < 1.6;
    if (!close) { w.s += w.v * dt; w.ph += w.v * dt * 4.2; }
    w.p.g.position.set(x, groundAt(x, z), z);
    const ry = Math.atan2(dx, dz); let d = ry - w.p.g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); w.p.g.rotation.y += d * Math.min(1, dt * 5);
    rubberWalk(w.p, w.ph, !close);
    if (close) w.p.head.rotation.y = Math.max(-.8, Math.min(.8, Math.atan2(player.x - x, player.z - z) - w.p.g.rotation.y));
    else w.p.head.rotation.y *= .9;
    if (w.s > w.len || Math.hypot(x - player.x, z - player.z) > 160) { if (inView(x, z)) { w.P = w.P.slice().reverse(); w.s = Math.max(0, w.len - w.s); w.off = -w.off; } else { scene.remove(w.p.g); if (WPOOL.length < 40) WPOOL.push(w.p); walkers.splice(i, 1); } }
  }
}
function dynBlocked(x, z) {
  for (const c of traffic) { const p = c.obj.position, ry = c.obj.rotation.y, fx = -Math.sin(ry), fz = -Math.cos(ry); const hl = c.obj.userData.half || 2, wd = c.obj.userData.type === 'bus' ? 1.35 : 1.05; for (let k = -hl + .6; k <= hl - .5; k += 1) if (Math.hypot(x - p.x - fx * k, z - p.z - fz * k) < wd) return true; }
  for (const w of walkers) if (Math.hypot(x - w.p.g.position.x, z - w.p.g.position.z) < .45) return true;
  for (const T of TRAMS) { const p = T.g.position, ry = T.g.rotation.y, fx = Math.sin(ry), fz = Math.cos(ry); for (let k = -4; k <= 4; k += 1) if (Math.hypot(x - p.x - fx * k, z - p.z - fz * k) < 1.35) return true; }
  return false;
}

/* ---------- kerbs, trees ---------- */
function segDist(x, z, a, b) { const vx = b[0] - a[0], vz = b[1] - a[1], L = vx * vx + vz * vz || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (z - a[1]) * vz) / L)); return Math.hypot(x - a[0] - vx * t, z - a[1] - vz * t); }
const roadGrid = new Map();
function onRoad(x, z, pad = 0, skip = -1) {
  const l = roadGrid.get(Math.floor(x / 20) + ',' + Math.floor(z / 20)); if (!l) return false;
  for (const g of l) if (g.wi !== skip && segDist(x, z, g.a, g.b) < g.w / 2 + pad) return true;
  return false;
}
function kerbsAndTrees() {
  vehWays.forEach((w, wi) => { for (let i = 0; i < w.P.length - 1; i++) {
    const a = w.P[i], b = w.P[i + 1], sw = w.ws ? w.ws[i] : w.w, pad = sw / 2 + 3;
    for (let cx = Math.floor((Math.min(a[0], b[0]) - pad) / 20); cx <= Math.floor((Math.max(a[0], b[0]) + pad) / 20); cx++)
      for (let cz = Math.floor((Math.min(a[1], b[1]) - pad) / 20); cz <= Math.floor((Math.max(a[1], b[1]) + pad) / 20); cz++) { const k = cx + ',' + cz; if (!roadGrid.has(k)) roadGrid.set(k, []); roadGrid.get(k).push({ a, b, w: sw, wi }); }
  } });
  roadSurface();
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
  // trees in the parks and gardens
  const T = []; const pavC = namedB.get('Royal Pavilion');
  for (const [P] of parks) {
    let minx = 1e9, maxx = -1e9, minz = 1e9, maxz = -1e9;
    for (const [x, z] of P) { minx = Math.min(minx, x); maxx = Math.max(maxx, x); minz = Math.min(minz, z); maxz = Math.max(maxz, z); }
    for (let x = minx + 3; x < maxx; x += 11) for (let z = minz + 3; z < maxz; z += 11) {
      const jx = x + Math.sin(x * 12.9 + z * 3.1) * 3, jz = z + Math.cos(x * 4.7 - z * 7.3) * 3;
      if (!inBound(jx, jz) || !pip(jx, jz, P) || onRoad(jx, jz, 2.5) || pathNear(jx, jz, 2.8) || blockedPt(jx, jz)) continue;
      if (Math.sin(jx * 1.7 + jz * 2.3) > .45) continue; // leave clearings
      if (KEEP_CLEAR.some(([cx, cz, r]) => Math.hypot(jx - cx, jz - cz) < r)) continue;
      if (pavC && jx < pavC[0] + 5 && jx > pavC[0] - 75 && Math.abs(jz - pavC[1]) < 48) continue; // the Pavilion lawn
      T.push([jx, jz]);
    }
  }
  let st = 0;
  for (const w of vehWays) { if (w.w < 8) continue; for (let i = 0; i < w.P.length - 1 && st < 140; i++) {
    const a = w.P[i], b = w.P[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 20) continue;
    const ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len;
    for (let d = 10; d < len - 6; d += 26) { const side = ((d / 26 | 0) + i) % 2 ? 1 : -1, off = w.w / 2 + 2.3, x = a[0] + ux * d - uz * off * side, z = a[1] + uz * d + ux * off * side;
      if (Math.sin(x * 2.1 + z * 1.3) < .1 || !inBound(x, z) || blockedPt(x, z) || blockedPt(x - uz * side * 2.5, z + ux * side * 2.5) || onRoad(x, z, .5) || Math.hypot(x, z) < 12) continue;
      T.push([x, z, 1]); st++; } } }
  plantTrees(T);
  T.forEach(([x, z]) => addSolid([[x - .4, z - .4], [x + .4, z - .4], [x + .4, z + .4], [x - .4, z + .4]]));
  return;
  const trunkG = new THREE.CylinderGeometry(.18, .3, 3.4, 8); trunkG.translate(0, 1.7, 0);
  const blobG = new THREE.IcosahedronGeometry(1, 1);
  const trunks = new THREE.InstancedMesh(trunkG, toon(0x2b2b2b), T.length);
  const blobs = new THREE.InstancedMesh(blobG, toon(0x707070), T.length * 4);
  trunks.castShadow = blobs.castShadow = true; blobs.receiveShadow = true;
  T.forEach(([x, z], i) => {
    const s = .85 + (Math.sin(i * 7.7) + 1) * .3;
    m.compose(v.set(x, 0, z), q.identity(), new THREE.Vector3(s, s, s)); trunks.setMatrixAt(i, m);
    [[0, 4.4, 0, 2.1], [1.1, 3.8, .5, 1.5], [-1, 3.9, -.6, 1.6], [.2, 5.4, -.3, 1.4]].forEach(([dx, dy, dz, r], k) => {
      const rr = r * s; m.compose(v.set(x + dx * s, dy * s, z + dz * s), q.setFromEuler(e.set(i, k, 0)), new THREE.Vector3(rr, rr * .9, rr)); blobs.setMatrixAt(i * 4 + k, m);
    });
    addSolid([[x - .35, z - .35], [x + .35, z - .35], [x + .35, z + .35], [x - .35, z + .35]]);
  });
  scene.add(trunks, blobs);
}


/* ---------- roads: one mask from the real centrelines, kerbs traced round its edge ---------- */
const RM = { res: .3, x0: -420, z0: -260, w: 0, h: 0, data: null };
function roadAt(x, z) { const i = Math.round((x - RM.x0) / RM.res), j = Math.round((z - RM.z0) / RM.res); if (i < 0 || j < 0 || i >= RM.w || j >= RM.h) return 0; return RM.data[j * RM.w + i] / 255; }
function roadSurface() {
  const res = RM.res, x0 = RM.x0, z0 = RM.z0, Wm = 1080, Hm = 900, W = RM.w = Math.round(Wm / res), H = RM.h = Math.round(Hm / res);
  const A = document.createElement('canvas'); A.width = W; A.height = H; const a = A.getContext('2d');
  a.fillStyle = '#000'; a.fillRect(0, 0, W, H); a.strokeStyle = '#fff'; a.lineCap = 'round'; a.lineJoin = 'round';
  // a service lane only gets a road surface if it actually leads off a street; otherwise it stays pavement
  const nearStreet = e => { let best = 9, bp = null; for (const o of vehWays) { if (o.t === 'service') continue; for (let k = 0; k < o.P.length - 1; k++) { const p = o.P[k], q = o.P[k + 1], dx = q[0] - p[0], dz = q[1] - p[1], l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((e[0] - p[0]) * dx + (e[1] - p[1]) * dz) / l2)), px = p[0] + t * dx, pz = p[1] + t * dz, d = Math.hypot(e[0] - px, e[1] - pz); if (d < best) { best = d; bp = [px, pz, d]; } } } return bp; };
  for (const w of vehWays) if (w.t === 'service') { w.ends = [nearStreet(w.P[0]), nearStreet(w.P[w.P.length - 1])]; w.skip = !w.ends[0] && !w.ends[1]; }
  for (const w of vehWays) { if (w.skip) continue; a.lineWidth = (w.ws ? w.ws[0] : w.w) / res; a.beginPath(); w.P.forEach(([x, z], k) => { const px = (x - x0) / res, pz = (z - z0) / res; k ? a.lineTo(px, pz) : a.moveTo(px, pz); }); a.stroke(); }
  // lanes and mews that stop just short of a street get joined onto it
  for (const w of vehWays) { if (w.t !== 'service' || w.skip) continue;
    [w.P[0], w.P[w.P.length - 1]].forEach((e, i) => { const bp = w.ends[i]; if (bp && bp[2] > .3) { a.lineWidth = w.w / res; a.beginPath(); a.moveTo((e[0] - x0) / res, (e[1] - z0) / res); a.lineTo((bp[0] - x0) / res, (bp[1] - z0) / res); a.stroke(); } }); }
  // the promenade footway carries straight on along the top of the sea wall across the land end of the pier: no road runs up to the planks
  if (SF.pa && SF.wall) { const A2 = SF.pa, Wf = 6.2, band = SF.wall.filter(e => { const sv = (e[0] - A2.T[0]) * A2.d[0] + (e[1] - A2.T[1]) * A2.d[1], hv = (e[0] - A2.T[0]) * A2.p[0] + (e[1] - A2.T[1]) * A2.p[1]; return hv > -A2.R - 7 && hv < A2.R + 8 && Math.abs(sv - A2.sEdge(hv) - .4) < 2.5; });
    if (band.length > 2) { a.fillStyle = '#000'; a.beginPath(); band.forEach((e, k) => { const x = (e[0] - e[5] * .6 - x0) / res, z = (e[1] - e[6] * .6 - z0) / res; k ? a.lineTo(x, z) : a.moveTo(x, z); });
      for (let k = band.length - 1; k >= 0; k--) { const e = band[k]; a.lineTo((e[0] + e[5] * Wf - x0) / res, (e[1] + e[6] * Wf - z0) / res); } a.closePath(); a.fill(); } }
  // the Clock Tower stands on its own paved island
  a.fillStyle = '#000'; a.beginPath(); a.arc((0 - x0) / res, (0 - z0) / res, 6.5 / res, 0, Math.PI * 2); a.fill();
  // round the corners where streets meet, the way a kerb line really curves
  const B = document.createElement('canvas'); B.width = W; B.height = H; const b = B.getContext('2d');
  b.filter = `blur(${1.6 / res}px)`; b.drawImage(A, 0, 0); b.filter = 'none';
  const img = b.getImageData(0, 0, W, H).data, D = RM.data = new Uint8Array(W * H);
  for (let k = 0; k < W * H; k++) D[k] = img[k * 4];
  // road surface: setts, cut to the mask
  const C = document.createElement('canvas'); C.width = W / 2; C.height = H / 2; const c = C.getContext('2d'); c.drawImage(B, 0, 0, W / 2, H / 2);
  const alpha = new THREE.CanvasTexture(C); alpha.flipY = false; alpha.colorSpace = THREE.NoColorSpace;
  const sett = settTexture(false);
  const plane = new THREE.PlaneGeometry(Wm, Hm); plane.rotateX(-Math.PI / 2); plane.translate(x0 + Wm / 2, .02, z0 + Hm / 2);
  const pp = plane.attributes.position, uv = plane.attributes.uv; for (let k = 0; k < pp.count; k++) uv.setXY(k, pp.getX(k) / 3.2, pp.getZ(k) / 3.2);
  alpha.repeat.set(3.2 / Wm, 3.2 / Hm); alpha.offset.set(-x0 / Wm, -z0 / Hm);
  // the road surface is split: street level, and the lower promenade roads (Madeira Drive) 5 m down
  const C2 = document.createElement('canvas'); C2.width = C.width; C2.height = C.height; const c2 = C2.getContext('2d'); c2.drawImage(C, 0, 0);
  if (SF.ok) { const k = 1 / (res * 2), path = g => { g.beginPath(); SF.edge.forEach(([x, z], i) => i ? g.lineTo((x - x0) * k, (z - z0) * k) : g.moveTo((x - x0) * k, (z - z0) * k)); g.lineTo((SF.edge[SF.edge.length - 1][0] - x0) * k, (2000 - z0) * k); g.lineTo((SF.edge[0][0] - x0) * k, (2000 - z0) * k); g.closePath();
    };
    c.save(); c.globalCompositeOperation = 'destination-out'; path(c); c.fillStyle = '#000'; c.fill(); c.restore();
    c2.save(); c2.globalCompositeOperation = 'destination-in'; path(c2); c2.fillStyle = '#fff'; c2.fill(); c2.restore();
    if (SF.entr) { const rx = (SF.entr[0] - x0) * k, rw = (SF.entr[1] - SF.entr[0]) * k, rh = (SF.entr[2] - z0) * k; c.drawImage(C2, rx, 0, rw, rh, rx, 0, rw, rh); c2.clearRect(rx, 0, rw, rh); }
    alpha.needsUpdate = true; }
  const rmO = scanMat('cobblestone_square', () => sett, 1.6), rm = new THREE.Mesh(plane, toon(SCAN.cobblestone_square ? 0x8a8a90 : 0xffffff, { ...rmO, alphaMap: alpha, alphaTest: .5, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })); rm.receiveShadow = true; rm.userData.noDrop = true; scene.add(rm);
  if (SF.ok) { const alpha2 = new THREE.CanvasTexture(C2); alpha2.flipY = false; alpha2.colorSpace = THREE.NoColorSpace; alpha2.repeat.copy(alpha.repeat); alpha2.offset.copy(alpha.offset);
    const rl = new THREE.Mesh(plane.clone().translate(0, SF.LOW, 0), toon(SCAN.asphalt_02 ? 0x9c9ca0 : 0xffffff, { ...scanMat('asphalt_02', () => sett, 1.2), alphaMap: alpha2, alphaTest: .5, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })); rl.receiveShadow = true; rl.userData.noDrop = true; scene.add(rl); }
  // marching squares at the 50% line -> continuous kerb lines
  const T = 128, val = (i, j) => D[j * W + i];
  const ek = (i, j, d) => (j * W + i) * 2 + d; // edge id: d=0 horizontal (i,j)-(i+1,j), d=1 vertical (i,j)-(i,j+1)
  const pt = new Map(), adj = new Map();
  const ept = (i, j, d) => { const id = ek(i, j, d); if (!pt.has(id)) { const v0 = val(i, j), v1 = d ? val(i, j + 1) : val(i + 1, j), t = (T - v0) / (v1 - v0); pt.set(id, [x0 + (i + (d ? 0 : t)) * res, z0 + (j + (d ? t : 0)) * res]); } return id; };
  const link = (p, q) => { (adj.get(p) || adj.set(p, []).get(p)).push(q); (adj.get(q) || adj.set(q, []).get(q)).push(p); };
  for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) {
    const a0 = val(i, j) >= T, a1 = val(i + 1, j) >= T, a2 = val(i + 1, j + 1) >= T, a3 = val(i, j + 1) >= T;
    const cs = a0 | a1 << 1 | a2 << 2 | a3 << 3; if (cs === 0 || cs === 15) continue;
    const top = () => ept(i, j, 0), right = () => ept(i + 1, j, 1), bot = () => ept(i, j + 1, 0), left = () => ept(i, j, 1);
    switch (cs) {
      case 1: case 14: link(left(), top()); break; case 2: case 13: link(top(), right()); break;
      case 3: case 12: link(left(), right()); break; case 4: case 11: link(right(), bot()); break;
      case 6: case 9: link(top(), bot()); break; case 7: case 8: link(left(), bot()); break;
      case 5: link(left(), top()); link(right(), bot()); break; case 10: link(top(), right()); link(left(), bot()); break;
    }
  }
  const seen = new Set(), lines = [];
  for (const start of adj.keys()) { if (seen.has(start)) continue; const L = [start]; seen.add(start);
    for (const dir of [0, 1]) { let cur = start; for (;;) { const nx = (adj.get(cur) || []).find(n => !seen.has(n)); if (nx == null) break; seen.add(nx); dir ? L.unshift(nx) : L.push(nx); cur = nx; } }
    if (L.length > 6) lines.push(L.map(id => pt.get(id))); }
  const dp = (P, eps) => { if (P.length < 3) return P; const a = P[0], b = P[P.length - 1]; let md = 0, mi = 0; for (let k = 1; k < P.length - 1; k++) { const d = segDist(P[k][0], P[k][1], a, b); if (d > md) { md = d; mi = k; } } return md > eps ? dp(P.slice(0, mi + 1), eps).slice(0, -1).concat(dp(P.slice(mi), eps)) : [a, b]; };
  const pos = [], nor = [], H0 = .02, H1 = .14, TW = .3;
  const quad = (p0, p1, p2, p3, n) => { pos.push(...p0, ...p1, ...p2, ...p0, ...p2, ...p3); for (let k = 0; k < 6; k++) nor.push(...n); };
  for (const L0 of lines) {
    const L = dp(L0, .04);
    for (let k = 0; k < L.length - 1; k++) {
      const [ax, az] = L[k], [bx, bz] = L[k + 1], len = Math.hypot(bx - ax, bz - az); if (len < .01) continue;
      let nx = -(bz - az) / len, nz = (bx - ax) / len; const mx = (ax + bx) / 2, mz = (az + bz) / 2;
      if (roadAt(mx + nx * .4, mz + nz * .4) > roadAt(mx - nx * .4, mz - nz * .4)) { nx = -nx; nz = -nz; } // n points onto the pavement
      if (blockedPt(mx + nx * .2, mz + nz * .2) || !inBound(mx, mz)) continue;
      const a0 = [ax, H0, az], b0 = [bx, H0, bz], a1 = [ax, H1, az], b1 = [bx, H1, bz], a2 = [ax + nx * TW, H1, az + nz * TW], b2 = [bx + nx * TW, H1, bz + nz * TW], a3 = [ax + nx * (TW + .22), 0, az + nz * (TW + .22)], b3 = [bx + nx * (TW + .22), 0, bz + nz * (TW + .22)];
      quad(a0, b0, b1, a1, [-nx, 0, -nz]); quad(a1, b1, b2, a2, [0, 1, 0]); quad(a2, b2, b3, a3, [nx * .5, .86, nz * .5]);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  const km = new THREE.Mesh(g, toon(0xa8a49c, { side: THREE.DoubleSide, detail: 'stone' })); km.receiveShadow = true; scene.add(km);
  window.__kerb = { lines: lines.length, tris: pos.length / 9, kl: lines.map(L => dp(L, .04)) };
}

/* ---------- taxi ---------- */
let taxi = null;
function nearestRoad(x, z) {
  let best = null;
  for (const w of vehWays) {
    w.len ??= pathLen(w.P);
    let acc = 0;
    for (let i = 0; i < w.P.length - 1; i++) {
      const a = w.P[i], b = w.P[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const vx = b[0] - a[0], vz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (z - a[1]) * vz) / (l * l || 1)));
      const d = Math.hypot(x - a[0] - vx * t, z - a[1] - vz * t);
      if (!best || d < best.d) best = { w, s: acc + t * l, d };
      acc += l;
    }
  }
  return best;
}
function taxiSign() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 48; const g = c.getContext('2d');
  g.fillStyle = '#f4f2ea'; g.fillRect(0, 0, 128, 48); g.fillStyle = '#111'; g.font = 'bold 34px serif'; g.textAlign = 'center'; g.fillText('TAXI', 64, 36);
  const s = new THREE.Mesh(new THREE.BoxGeometry(.7, .26, .16), [toon(0xf4f2ea), toon(0xf4f2ea), toon(0xf4f2ea), toon(0xf4f2ea), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c) }), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c) })]);
  return s;
}
function summonTaxi(dest) {
  const nr = nearestRoad(player.x, player.z);
  closePanel();
  if (!nr || nr.d > 70) { ride(dest); return; }
  let P = nr.w.P, stop = nr.s; const len = nr.w.len;
  if (stop < 40) { P = P.slice().reverse(); stop = len - stop; }
  const car = makeVehicle('taxi'); scene.add(car);
  const ent = { obj: car, P, len, s: Math.max(0, stop - 75), v: 11, off: Math.min(2.2, nr.w.w * .25), cur: 11, stopAt: stop };
  traffic.push(ent); taxi = { ent, dest, arrived: false };
  narrate(['taxi']); toast('A cab is on its way. It will pull up on the nearest road.');
}
interact.push({
  get x() { return taxi && taxi.arrived ? taxi.ent.obj.position.x : 1e6; }, get z() { return taxi && taxi.arrived ? taxi.ent.obj.position.z : 1e6; },
  r: 4.2, label: 'Get in the taxi',
  use() { const d = taxi.dest; sfx('door', .7); if (taxi.ent.snd) taxi.ent.snd.s.stop(); scene.remove(taxi.ent.obj); traffic.splice(traffic.indexOf(taxi.ent), 1); taxi = null; ride(d, true); }
});
let toastT = 0;
function toast(msg) { const el = $('toast'); el.textContent = msg; el.classList.remove('hide'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.add('hide'), 3200); }

/* ---------- charm: trees, chimneys, signs, gulls, puddles, bicycle ---------- */
const SWAY = { value: 0 };
function swayMat(mat, amp) {
  const prev = mat.onBeforeCompile, pk = mat.customProgramCacheKey ? mat.customProgramCacheKey() : ''; mat.customProgramCacheKey = () => pk + '|sway' + amp;
  mat.onBeforeCompile = sh => { if (prev) prev(sh);
    sh.uniforms.uT = SWAY;
    sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 ip = instanceMatrix[3].xyz;
      #else
        vec3 ip = vec3(0.);
      #endif
      float sw = sin(uT * 1.3 + ip.x * .21 + ip.z * .17) * ${amp.toFixed(4)} * max(0., position.y);
      transformed.x += sw; transformed.z += sw * .6;`);
  };
  return mat;
}
function mergeGeos(list) {
  const parts = list.map(g => (g.index ? g.toNonIndexed() : g));
  let n = 0; parts.forEach(g => n += g.attributes.position.count);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2); let o = 0;
  parts.forEach(g => { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2); o += g.attributes.position.count; });
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return out;
}
function leafTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#7fae74'; g.fillRect(0, 0, 512, 512);
  let s = 3; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 420; i++) {
    const x = r() * 512, y = r() * 512, rad = 14 + r() * 22;
    g.fillStyle = ['#6e9f66', '#8dbb7f', '#5f8f5a', '#9cc58c'][i % 4]; g.beginPath(); g.arc(x, y, rad, Math.PI, 0); g.fill();
    g.strokeStyle = 'rgba(32,52,30,.75)'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, rad, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function barkTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#6b5a4c'; g.fillRect(0, 0, 128, 256); g.strokeStyle = '#3b3029'; g.lineWidth = 3;
  for (let i = 0; i < 14; i++) { g.beginPath(); let x = i * 9 + 4; g.moveTo(x, 0); for (let y = 0; y < 256; y += 16) { x += Math.sin(y * .05 + i) * 3; g.lineTo(x, y); } g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 3); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const clump = (r, x, y, z, sx = 1, sy = .85, sz = 1) => { const g = new THREE.SphereGeometry(r, 20, 14); g.scale(sx, sy, sz); g.translate(x, y, z); return g; };
const limb = (pts, r0, r1) => { const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))); const g = new THREE.TubeGeometry(curve, 14, 1, 8); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const seg = Math.floor(i / 9) / 14, c = curve.getPointAt(Math.min(1, seg)), rr = r0 + (r1 - r0) * seg; const v = new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i)).sub(c).normalize().multiplyScalar(rr).add(c); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; };
const TREE_TYPES = [
  { // gnarly oak
    trunk: mergeGeos([limb([[0, 0, 0], [.3, 1.4, 0], [-.1, 2.6, .1], [.1, 3.4, 0]], .45, .25), limb([[.05, 2.6, 0], [1.2, 3.4, .3], [2.2, 4.1, .4]], .2, .08), limb([[0, 2.9, 0], [-1.3, 3.6, -.3], [-2.1, 4.3, -.2]], .2, .08), limb([[.1, 3.3, 0], [.2, 4.4, -.9], [.3, 5, -1.4]], .16, .07)]),
    crown: mergeGeos([clump(2.0, 0, 5.4, 0), clump(1.6, 2.1, 4.6, .4), clump(1.6, -2.1, 4.8, -.3), clump(1.4, .3, 5.4, -1.6), clump(1.3, .2, 6.6, .3), clump(1.2, 1.2, 5.8, 1.1)])
  },
  { // tall street tree
    trunk: mergeGeos([limb([[0, 0, 0], [.2, 2, 0], [-.15, 3.8, 0], [0, 4.8, 0]], .28, .14), limb([[0, 3.6, 0], [.8, 4.6, .2]], .1, .05), limb([[0, 3.9, 0], [-.7, 4.9, -.1]], .1, .05)]),
    crown: mergeGeos([clump(1.5, 0, 5.6, 0, 1, 1.15, 1), clump(1.1, .8, 4.9, .2), clump(1.1, -.8, 5.0, -.2), clump(.9, 0, 6.9, 0)])
  },
  { // round lollipop with a twist
    trunk: limb([[0, 0, 0], [.4, 1.2, 0], [-.3, 2.4, .1], [.1, 3.5, 0]], .25, .15),
    crown: mergeGeos([clump(1.9, 0, 4.9, 0, 1, .95, 1), clump(1.0, 1.3, 4.3, .5), clump(1.0, -1.2, 4.4, -.6), clump(.9, .1, 6.1, .2)])
  },
  { // wide spreading
    trunk: mergeGeos([limb([[0, 0, 0], [0, 1.6, 0], [.1, 2.4, 0]], .38, .26), limb([[.1, 2.2, 0], [1.6, 2.9, 0], [3, 3.5, .2]], .18, .07), limb([[0, 2.3, 0], [-1.6, 3.0, .1], [-2.9, 3.5, -.1]], .18, .07)]),
    crown: mergeGeos([clump(1.7, 0, 4.2, 0, 1.4, .7, 1.2), clump(1.4, 2.8, 4.0, .2, 1.1, .7, 1), clump(1.4, -2.8, 4.0, -.1, 1.1, .7, 1), clump(1.2, 0, 4.9, .3, 1, .7, 1)])
  }
];
const GREENS = [0xffffff, 0xe8f2e2, 0xd6e6cf, 0xf4fff0].map(h => new THREE.Color(h));
function plantTrees(T) {
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  const leafMat = swayMat(toon(0xffffff, { map: leafTexture(), detail: 'leaf' }), .02), barkMat = swayMat(toon(SCAN.bark_brown_02 ? 0xb0aaa0 : 0xffffff, SCAN.bark_brown_02 ? (() => { const o = scanMat('bark_brown_02', barkTexture, 1); o.map.repeat.set(1.5, 2.5); o.normalMap && o.normalMap.repeat.set(1.5, 2.5); return o; })() : { map: barkTexture() }), .006);
  TREE_TYPES.forEach((tt, ti) => {
    const mine = T.filter(p => (p[2] ?? ((Math.floor(p[0]) * 7 + Math.floor(p[1]) * 3) & 3)) === ti);
    if (!mine.length) return;
    const tm = new THREE.InstancedMesh(tt.trunk, barkMat, mine.length);
    const cm = new THREE.InstancedMesh(tt.crown, leafMat, mine.length);
    tm.castShadow = cm.castShadow = true; cm.receiveShadow = tm.receiveShadow = true;
    mine.forEach(([x, z], i) => {
      const s = .85 + ((Math.sin(x * 3.1 + z) + 1) / 2) * .4;
      q.setFromAxisAngle(v.set(0, 1, 0), x * 1.7 + z); m.compose(v.set(x, 0, z), q, sc.set(s, s, s));
      tm.setMatrixAt(i, m); cm.setMatrixAt(i, m); cm.setColorAt(i, GREENS[(i + ti) % GREENS.length]);
    });
    scene.add(tm, cm);
  });
}
function chimneys(list) {
  if (!list.length) return;
  const stackG = new THREE.BoxGeometry(1.1, 1.8, .7); stackG.translate(0, .9, 0);
  const potG = new THREE.CylinderGeometry(.13, .16, .55, 8); potG.translate(0, .27, 0);
  const st = new THREE.InstancedMesh(stackG, toon(0x8f8a84), list.length), pt = new THREE.InstancedMesh(potG, toon(0x5e5650), list.length * 2);
  st.castShadow = pt.castShadow = true;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), ax = new THREE.Vector3(0, 1, 0);
  list.forEach(([x, y, z, r], i) => {
    q.setFromAxisAngle(ax, r); m.compose(v.set(x, y, z), q, one); st.setMatrixAt(i, m);
    for (const k of [-1, 1]) { m.compose(v.set(x + Math.cos(r) * k * .3, y + 1.8, z - Math.sin(r) * k * .3), q, one); pt.setMatrixAt(i * 2 + (k > 0), m); }
  });
  scene.add(st, pt);
}
const SHOPS = [
  ['Kerning & Sons', 'Typesetters'], ["Pantone's", 'Paints & Inks'], ['The Golden Ratio', 'Free House'], ['Lorem Ipsum', 'Tea Rooms'],
  ['Bleed & Margin', 'Printers'], ['The Drop Shadow', 'Inn'], ['Helvetica', 'Hats & Gloves'], ['Grid Iron', 'Hardware'],
  ['Vector & Raster', 'Photographers'], ['The Serif', 'Barber'], ['Ampersand', 'Antiques'], ['Comic Sans', 'Joke Shop'],
  ['The Rule of Thirds', 'Gin Palace'], ['Baseline', 'Bakery'], ['Swatch & Co.', 'Drapers'], ['Ligature', 'Locksmiths'],
  ['White Space', 'Laundry'], ['The Final Draft', 'Public House'], ['Gutter', 'Plumbers'], ['Widow & Orphan', 'Booksellers']
];
function signTexture(i) {
  const [a, b] = SHOPS[i % SHOPS.length], dark = i % 3 === 0;
  const c = document.createElement('canvas'); c.width = 320; c.height = 200; const g = c.getContext('2d');
  g.fillStyle = dark ? '#1c1c1c' : '#ece7da'; g.fillRect(0, 0, 320, 200);
  g.strokeStyle = dark ? '#e8c46a' : '#1c1c1c'; g.lineWidth = 8; g.strokeRect(10, 10, 300, 180); g.lineWidth = 2; g.strokeRect(22, 22, 276, 156);
  g.fillStyle = dark ? '#f3ead2' : '#1c1c1c'; g.textAlign = 'center';
  let fs = 44; g.font = `${fs}px Limelight, Georgia, serif`; while (g.measureText(a).width > 260 && fs > 20) g.font = `${--fs}px Limelight, Georgia, serif`;
  g.fillText(a, 160, 100); g.font = '24px "Special Elite", monospace'; g.fillStyle = dark ? '#e8c46a' : '#5a5a5a'; g.fillText(b, 160, 146);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function shopSigns() {
  const out = []; let n = 0;
  for (const s of solids) {
    if (n >= 46) break;
    const P = s.P; if (P.length < 4) continue;
    const ccw = area(P) > 0;
    for (let k = 0; k < P.length && n < 46; k++) {
      const a = P[k], b = P[(k + 1) % P.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < 7) continue;
      const dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len; let nx = dz, nz = -dx; if (!ccw) { nx = -nx; nz = -nz; }
      const t = .25 + ((k * 13 + n * 7) % 10) / 20, mx = a[0] + (b[0] - a[0]) * t, mz = a[1] + (b[1] - a[1]) * t;
      if (!inBound(mx, mz) || Math.hypot(mx - 120, mz - 120) > 260) continue;
      if (!onRoad(mx + nx * 5, mz + nz * 5, 1) && !footWays.some(w => w.P.some(([x, z]) => Math.hypot(x - mx, z - mz) < 7))) continue;
      if (blockedPt(mx + nx * 1.2, mz + nz * 1.2)) continue;
      if (occupied.some(([ox, oz, r]) => Math.hypot(mx - ox, mz - oz) < r + 1.2)) continue;
      if (((mx * 7 + mz * 3) | 0) % 3) continue;
      out.push([mx, mz, nx, nz, n++]); occupied.push([mx, mz, 2]); break;
    }
  }
  const dark = toon(0x1a1a1a);
  for (const [x, z, nx, nz, i] of out) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = -Math.atan2(nz, nx); scene.add(g);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.4, .06, .06), dark); arm.position.set(.7, 3.6, 0); g.add(arm);
    const brace = new THREE.Mesh(new THREE.BoxGeometry(.9, .04, .04), dark); brace.position.set(.38, 3.35, 0); brace.rotation.z = .55; g.add(brace);
    const curl = new THREE.Mesh(new THREE.TorusGeometry(.12, .025, 6, 14), dark); curl.position.set(1.3, 3.72, 0); g.add(curl);
    const tex = signTexture(i), face = new THREE.MeshBasicMaterial({ map: tex }), edge = toon(0x2a2a2a);
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.2, .75, .06), [edge, edge, edge, edge, face, face]);
    board.position.set(.75, 3.15, 0); board.castShadow = true; g.add(board);
    swings.push({ g: board, ph: i * 1.3 });
  }
}
const swings = [];
function puddles() {
  const pts = [];
  for (const w of vehWays.concat(footWays)) for (let i = 0; i < w.P.length - 1 && pts.length < 260; i++) {
    const a = w.P[i], b = w.P[i + 1];
    if (Math.sin(a[0] * 3.7 + a[1] * 1.3) < .2) continue;
    const t = (Math.sin(a[0] + b[1]) + 1) / 2, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
    if (inBound(x, z) && !blockedPt(x, z)) pts.push([x + Math.sin(i) * 1.5, z + Math.cos(i) * 1.5]);
  }
  const g = new THREE.CircleGeometry(1, 20); g.rotateX(-Math.PI / 2);
  const pm = new THREE.InstancedMesh(g, toon(0x9aa3ad, { emissive: 0x29303a, emissiveIntensity: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), pts.length);
  pm.receiveShadow = true;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3();
  pts.forEach(([x, z], i) => { const r = .6 + (i % 5) * .25; q.setFromAxisAngle(v.set(0, 1, 0), i); m.compose(v.set(x, .045, z), q, s.set(r * 1.6, 1, r)); pm.setMatrixAt(i, m); });
  scene.add(pm);
}
// seagulls
const gulls = [];
// a bird's body: a smooth teardrop turned on the lathe, head forward (+z)
function birdBody(prof) { const g = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 14); g.rotateX(Math.PI / 2); return g; }
const BIRD = {};
function gullWingTex() { return BIRD.gw || (BIRD.gw = canvasTex(256, 64, (x, w, h) => {
  // a herring gull's wing from above: pale grey, the outer third black with white mirrors, a white trailing edge
  x.clearRect(0, 0, w, h); x.beginPath(); x.moveTo(0, 8); x.quadraticCurveTo(150, 0, 252, 30); x.quadraticCurveTo(170, 40, 120, 58); x.lineTo(0, 60); x.closePath(); x.clip();
  x.fillStyle = '#a9afb8'; x.fillRect(0, 0, w, h); x.fillStyle = '#16171a'; x.fillRect(178, 0, 80, h);
  x.fillStyle = '#f2f2f0'; for (const [cx, cy] of [[226, 26], [204, 34]]) { x.beginPath(); x.arc(cx, cy, 5, 0, 7); x.fill(); }
  x.fillStyle = 'rgba(245,245,243,.9)'; x.fillRect(0, 50, 178, 12); x.strokeStyle = 'rgba(60,64,72,.35)'; x.lineWidth = 1; for (let k = 20; k < 178; k += 9) { x.beginPath(); x.moveTo(k, 30); x.lineTo(k + 6, 60); x.stroke(); } })); }
function makeGull() {
  const g = new THREE.Group(), w = toon(0xf4f4f2), y = toon(0xe9b949);
  g.add(new THREE.Mesh(birdBody([[0, -.34], [.05, -.3], [.1, -.18], [.125, -.04], [.12, .08], [.09, .18], [.05, .24], [0, .26]]), w));
  const head = new THREE.Mesh(new THREE.SphereGeometry(.085, 14, 10), w); head.scale.set(.9, .95, 1.15); head.position.set(0, .07, -.3); g.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(.022, .12, 8), y); beak.rotation.x = -Math.PI / 2; beak.scale.x = .7; beak.position.set(0, .055, -.43); g.add(beak);
  const spot = new THREE.Mesh(new THREE.SphereGeometry(.009, 6, 5), toon(0xc0392b)); spot.position.set(0, .043, -.45); g.add(spot);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.013, 6, 6), toon(0x111111)); e.position.set(s * .055, .095, -.35); g.add(e); }
  const tail = new THREE.Mesh(new THREE.CircleGeometry(.14, 10, -Math.PI * .3, Math.PI * .6), toon(0xf4f4f2, { side: THREE.DoubleSide })); tail.rotation.x = -Math.PI / 2; tail.position.z = .2; g.add(tail);
  const wm = toon(0xffffff, { map: gullWingTex(), alphaTest: .5, side: THREE.DoubleSide });
  const wings = [-1, 1].map(s => { const p = new THREE.Group(); p.position.set(s * .09, .03, -.04); g.add(p);
    const wg = new THREE.Mesh(new THREE.PlaneGeometry(.82, .22), wm); wg.rotation.x = -Math.PI / 2; if (s < 0) wg.scale.x = -1; wg.position.set(s * .41, 0, .02); p.add(wg); return { p, s }; });
  g.traverse(o => o.isMesh && (o.castShadow = true));
  return { g, wings };
}
function spawnGulls() {
  for (let i = 0; i < 9; i++) { const k = makeGull(); scene.add(k.g); gulls.push({ ...k, cx: player.x + (Math.random() - .5) * 80, cz: player.z + (Math.random() - .5) * 80, r: 12 + Math.random() * 22, h: 16 + Math.random() * 14, a: Math.random() * 6, sp: (.25 + Math.random() * .25) * (Math.random() < .5 ? 1 : -1), ph: Math.random() * 6 }); }
}
let squawkT = 6;
function updateCharm(dt, t) {
  SWAY.value = t;
  for (const s of swings) s.g.rotation.x = Math.sin(t * 1.6 + s.ph) * .06;
  for (const gl of gulls) {
    gl.a += gl.sp * dt;
    gl.cx += (player.x - gl.cx) * dt * .02; gl.cz += (player.z - gl.cz) * dt * .02;
    const x = gl.cx + Math.cos(gl.a) * gl.r, z = gl.cz + Math.sin(gl.a) * gl.r;
    gl.g.position.set(x, gl.h + Math.sin(t * .7 + gl.ph) * 1.2, z);
    const tx = -Math.sin(gl.a) * Math.sign(gl.sp), tz = Math.cos(gl.a) * Math.sign(gl.sp);
    gl.g.rotation.set(0, Math.atan2(-tx, -tz), -Math.sign(gl.sp) * .35);
    const flap = Math.sin(t * .5 + gl.ph) > .3 ? Math.sin(t * 10 + gl.ph) * .7 : .12;
    gl.wings.forEach(w => w.p.rotation.z = w.s * flap);
  }
  squawkT -= dt;
  if (squawkT < 0) { squawkT = 7 + Math.random() * 12; squawk(); }
}
function squawk() {
  if (!AC) return; if (SFX.gull1 && gulls.length) { const gl = gulls[Math.random() * gulls.length | 0]; sfxAt('gull' + (1 + (Math.random() * 3 | 0)), gl.g.position.x, gl.g.position.z, .55, .95 + Math.random() * .1); return; }
  if (!musicOn) return;
  const t = AC.currentTime;
  for (let i = 0; i < 2 + (Math.random() * 2 | 0); i++) {
    const o = AC.createOscillator(), g = AC.createGain(), f = AC.createBiquadFilter(), st = t + i * .32;
    o.type = 'sawtooth'; o.frequency.setValueAtTime(1500, st); o.frequency.exponentialRampToValueAtTime(700, st + .25);
    f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 3;
    g.gain.setValueAtTime(0, st); g.gain.linearRampToValueAtTime(.05, st + .03); g.gain.exponentialRampToValueAtTime(.001, st + .28);
    o.connect(f).connect(g).connect(voiceBus); o.start(st); o.stop(st + .3);
  }
}

/* ---------- the detective's bicycle ---------- */
function tubeBetween(a, b, r, mat) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 8), mat);
  m.position.copy(A).add(B).multiplyScalar(.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return m;
}
function wheel(mat, chrome) {
  const w = new THREE.Group();
  const tyre = new THREE.Mesh(new THREE.TorusGeometry(.34, .03, 8, 32), mat); tyre.rotation.y = Math.PI / 2; w.add(tyre);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(.31, .01, 6, 32), chrome); rim.rotation.y = Math.PI / 2; w.add(rim);
  for (let i = 0; i < 12; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(.006, .6, .006), chrome); s.rotation.x = i * Math.PI / 12; w.add(s); }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, .1, 10), chrome); hub.rotation.z = Math.PI / 2; w.add(hub);
  return w;
}
function makeBike() {
  const g = new THREE.Group(), frame = toon(0x1d1d1d), chrome = toon(0xd2d2d2), leather = toon(0x4a3a2e), wick = toon(0xb69a6b);
  const add = o => { o.castShadow = true; g.add(o); return o; };
  const rearW = wheel(frame, chrome); rearW.position.set(0, .34, .55); g.add(rearW);
  const frontW = wheel(frame, chrome); frontW.position.set(0, .34, -.58); g.add(frontW);
  const BB = [0, .3, .08], ST = [0, .92, .22], HT = [0, .9, -.4], HB = [0, .68, -.46];
  [[BB, ST], [ST, HT], [BB, HB], [BB, [0, .34, .55]], [ST, [0, .34, .55]], [HB, [0, .34, -.58]], [HT, HB], [HT, [0, 1.06, -.43]]].forEach(([a, b]) => add(tubeBetween(a, b, .018, frame)));
  const bar = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-.28, 1.03, -.26), new THREE.Vector3(-.12, 1.07, -.43), new THREE.Vector3(.12, 1.07, -.43), new THREE.Vector3(.28, 1.03, -.26)]), 12, .014, 6), chrome); add(bar);
  for (const s of [-1, 1]) { const gr = new THREE.Mesh(new THREE.CylinderGeometry(.022, .022, .11, 8), toon(0x2a2a2a)); gr.position.set(s * .27, 1.03, -.25); gr.rotation.x = Math.PI / 2 - .4; add(gr); }
  const saddle = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), leather); saddle.scale.set(.11, .045, .17); saddle.position.set(0, 1.02, .24); add(saddle);
  for (const s of [-1, 1]) { const sp = new THREE.Mesh(new THREE.TorusGeometry(.025, .008, 6, 12), chrome); sp.position.set(s * .06, .97, .34); sp.rotation.y = Math.PI / 2; add(sp); }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.09, .012, 6, 20), chrome); ring.rotation.y = Math.PI / 2; ring.position.set(.03, .3, .08); add(ring);
  for (const [z, s] of [[.55, 1], [-.58, -1]]) { const gd = new THREE.Mesh(new THREE.TorusGeometry(.38, .04, 4, 20, Math.PI * .8), frame); gd.rotation.y = Math.PI / 2; gd.rotation.x = s > 0 ? .2 : 0; gd.position.set(0, .34, z); add(gd); }
  const basket = new THREE.Mesh(new THREE.CylinderGeometry(.2, .16, .22, 12, 1, true), toon(0xb69a6b, { side: THREE.DoubleSide })); basket.position.set(0, .92, -.66); add(basket);
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(.05, .045, .09, 12), chrome); lamp.rotation.x = Math.PI / 2; lamp.position.set(0, .78, -.56); add(lamp);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(.042, 12), new THREE.MeshBasicMaterial({ color: 0xffe6b0 })); lens.position.set(0, .78, -.606); lens.rotation.y = Math.PI; g.add(lens);
  const bell = new THREE.Mesh(new THREE.SphereGeometry(.03, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), chrome); bell.position.set(-.18, 1.09, -.36); add(bell);
  return { g, frontW, rearW };
}
const bike = makeBike2(); scene.add(bike.g);
let riding = false, bikeSpeed = 0, crank = 0;
// first-person bars: handlebar, basket and lamp, both hands on the grips
const fpBike = new THREE.Group(); camera.add(fpBike); fpBike.visible = false; let fpLens = null;
{
  const chrome = toon(0xd2d2d2), frame = toon(0x1d1d1d), wick = toon(0xb69a6b, { side: THREE.DoubleSide });
  const bar = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-.36, -.47, -.32), new THREE.Vector3(-.2, -.45, -.5), new THREE.Vector3(.2, -.45, -.5), new THREE.Vector3(.36, -.47, -.32)]), 18, .017, 8), chrome); fpBike.add(bar);
  for (const s of [-1, 1]) { const gr = new THREE.Mesh(new THREE.CylinderGeometry(.026, .026, .13, 10), frame); gr.position.set(s * .35, -.47, -.31); gr.rotation.x = Math.PI / 2 - .3; gr.rotation.z = s * -.6; fpBike.add(gr); }
  const clamp = new THREE.Mesh(new THREE.BoxGeometry(.08, .05, .06), chrome); clamp.position.set(0, -.45, -.52); fpBike.add(clamp);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(.022, .022, .4), chrome); stem.position.set(0, -.67, -.56); fpBike.add(stem);
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(.075, .06, .12, 16), chrome); lamp.rotation.x = Math.PI / 2; lamp.position.set(0, -.6, -.66); fpBike.add(lamp);
  fpLens = new THREE.Mesh(new THREE.CircleGeometry(.068, 16), new THREE.MeshBasicMaterial({ color: 0xffeec2 })); fpLens.position.set(0, -.6, -.721); fpLens.rotation.y = Math.PI; fpBike.add(fpLens);
  const bell = new THREE.Mesh(new THREE.SphereGeometry(.04, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), chrome); bell.position.set(-.2, -.44, -.47); fpBike.add(bell);
  const lever = new THREE.Mesh(new THREE.BoxGeometry(.012, .01, .05), chrome); lever.position.set(-.2, -.42, -.44); fpBike.add(lever);
  for (const s of [-1, 1]) { const cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(s * .25, -.46, -.42), new THREE.Vector3(s * .12, -.38, -.6), new THREE.Vector3(s * .04, -.6, -.62)]), 10, .006, 5), frame); fpBike.add(cable); }
  for (const s of [-1, 1]) {
    const h = humanHand(s, [1.4, 1.35, 1.05], [.6, .6, .3]); h.position.set(s * .34, -.44, -.28); h.rotation.set(.35, -s * .55, s * -.1); fpBike.add(h);
  }
  const fw = new THREE.Mesh(new THREE.TorusGeometry(.34, .03, 8, 32, Math.PI), frame); fw.rotation.y = Math.PI / 2; fw.position.set(0, -1.38, -.95); fpBike.add(fw);
  fpBike.traverse(o => { if (o.isMesh) o.castShadow = false; });
}
function parkBike(x, z, ry) { bike.g.visible = true; bike.g.position.set(x, 0, z); bike.g.rotation.set(0, ry, .12); }
interact.push({
  get x() { return riding || !bike.g.visible ? 1e6 : bike.g.position.x; }, get z() { return riding || !bike.g.visible ? 1e6 : bike.g.position.z; },
  r: 2.6, label: 'Ride your bicycle', use() { mountBike(); }
});
function mountBike() {
  riding = true; bike.g.visible = false; fpBike.visible = true; hands.visible = false; bikeSpeed = 0;
  yaw = bike.g.rotation.y;
  toast('On your bike. W to pedal, A / D to steer, Q for the bell, B to hop off.');
}
function dismount() {
  riding = false; fpBike.visible = false; hands.visible = true;
  const sx = Math.cos(yaw) * .9, sz = -Math.sin(yaw) * .9;
  parkBike(player.x + sx, player.z + sz, yaw);
}
function ringBell() {
  if (!AC) return; if (SFX.bell) { sfx('bell', .8); for (const w of walkers) if (Math.hypot(w.p.g.position.x - player.x, w.p.g.position.z - player.z) < 14) w.off += Math.sign(w.off || 1) * .8; return; } const t = AC.currentTime;
  for (const [f, v] of [[2350, .07], [3120, .04], [4700, .02]]) for (const d of [0, .16]) { const o = AC.createOscillator(), g = AC.createGain(); o.frequency.value = f; g.gain.setValueAtTime(v, t + d); g.gain.exponentialRampToValueAtTime(.0005, t + d + .9); o.connect(g).connect(voiceBus); o.start(t + d); o.stop(t + d + 1); }
  for (const w of walkers) if (Math.hypot(w.p.g.position.x - player.x, w.p.g.position.z - player.z) < 14) w.off += Math.sign(w.off || 1) * .8;
}


/* ---------- cartoon character kit (matches the reference sheets) ---------- */
const INK = 0x151515;
function faceTex(o = {}) {
  const W = 1024, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const skin = o.skin || '#f3e6d6', hair = o.hair || '#2d2a28', cx = W * .25, cy = H * .5;
  g.fillStyle = skin; g.fillRect(0, 0, W, H);
  if (o.hairStyle !== 'none') {
    g.fillStyle = hair;
    g.fillRect(0, 0, W, H * (o.hairStyle === 'short' ? .2 : .27));
    g.fillRect(W * .43, 0, W * .65, H * (o.hairStyle === 'short' ? .5 : .66));
    g.fillRect(0, 0, W * .07, H * (o.hairStyle === 'short' ? .5 : .66));
    // fringe curls
    for (let i = -3; i <= 3; i++) { g.beginPath(); g.ellipse(cx + i * 30, H * (o.hairStyle === 'short' ? .2 : .27), 26, 22, 0, 0, Math.PI); g.fill(); }
  }
  g.lineWidth = 6; g.strokeStyle = '#111'; g.lineCap = 'round';
  if (o.blank) { const t0 = new THREE.CanvasTexture(c); t0.colorSpace = THREE.SRGBColorSpace; return t0; }
  const eyeY = cy - 6, gap = o.eyeGap || 52;
  for (const s of [-1, 1]) {
    const ex = cx + s * gap;
    g.fillStyle = '#fbfaf6'; g.beginPath(); g.ellipse(ex, eyeY, 32, 54, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#111'; g.beginPath(); g.ellipse(ex + s * -4, eyeY + 8, 22, 38, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fbfaf6'; g.beginPath(); g.ellipse(ex + s * -4 - 7, eyeY - 8, 7, 11, 0, 0, Math.PI * 2); g.fill();
    // brows
    g.lineWidth = 7; g.beginPath();
    const by = eyeY - 66, tilt = (o.brows === 'sly' ? 14 : o.brows === 'up' ? -10 : 4) * s;
    g.moveTo(ex - 28, by + (s > 0 ? -tilt : tilt)); g.quadraticCurveTo(ex, by - 12, ex + 28, by + (s > 0 ? tilt : -tilt)); g.stroke();
    if (o.lashes) { g.lineWidth = 5; for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(ex + s * (14 + k * 8), eyeY - 46 + k * 6); g.lineTo(ex + s * (26 + k * 10), eyeY - 58 + k * 8); g.stroke(); } }
  }
  // grin
  const my = cy + 70, mw = o.mouthW || 74;
  g.lineWidth = 6;
  if (o.mouth === 'smile') {
    g.beginPath(); g.moveTo(cx - mw * .7, my); g.quadraticCurveTo(cx, my + 46, cx + mw * .7, my); g.stroke();
  } else if (o.mouth === 'open') {
    g.fillStyle = '#2a1414'; g.beginPath(); g.moveTo(cx - mw * .6, my - 6); g.quadraticCurveTo(cx, my + 80, cx + mw * .6, my - 6); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#c98f8f'; g.beginPath(); g.ellipse(cx, my + 34, 26, 12, 0, 0, Math.PI * 2); g.fill();
  } else {
    g.fillStyle = '#fbfaf6'; g.beginPath(); g.moveTo(cx - mw, my - 8); g.quadraticCurveTo(cx, my + 8, cx + mw, my - 8); g.quadraticCurveTo(cx + mw * .8, my + 58, cx, my + 64); g.quadraticCurveTo(cx - mw * .8, my + 58, cx - mw, my - 8); g.closePath(); g.fill(); g.stroke();
    g.lineWidth = 4; g.beginPath(); g.moveTo(cx - mw * .9, my + 16); g.quadraticCurveTo(cx, my + 30, cx + mw * .9, my + 16); g.stroke();
    g.lineWidth = 5; for (const s of [-1, 1]) { g.beginPath(); g.arc(cx + s * (mw + 8), my - 14, 14, s > 0 ? Math.PI * .6 : -Math.PI * .4, s > 0 ? Math.PI * 1.3 : Math.PI * .3); g.stroke(); }
  }
  if (o.cheeks) { g.fillStyle = 'rgba(200,150,140,.35)'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 100, cy + 40, 30, 20, 0, 0, Math.PI * 2); g.fill(); } }
  if (o.freckles) { g.fillStyle = '#6a5a50'; for (let i = 0; i < 14; i++) { const s = i % 2 ? 1 : -1; g.beginPath(); g.arc(cx + s * (70 + (i * 13) % 40), cy + 30 + (i * 7) % 26, 3, 0, 7); g.fill(); } }
  if (o.moustache) { g.fillStyle = '#2d2a28'; g.beginPath(); g.ellipse(cx - 34, my - 26, 36, 14, .2, 0, Math.PI * 2); g.ellipse(cx + 34, my - 26, 36, 14, -.2, 0, Math.PI * 2); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function glove(side, curl = .5) {
  const g = new THREE.Group(), w = toon(0xf6f5f0), ink = toon(INK);
  const palm = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), w); palm.scale.set(.075, .085, .055); g.add(palm);
  for (let i = 0; i < 3; i++) {
    const f = new THREE.Group(); f.position.set((i - 1) * .045, -.07, 0); f.rotation.x = -curl; g.add(f);
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(.024, .055, 4, 8), w); m.position.y = -.045; f.add(m);
  }
  const th = new THREE.Mesh(new THREE.CapsuleGeometry(.022, .05, 4, 8), w); th.position.set(side * .07, -.01, .02); th.rotation.z = side * .8; g.add(th);
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(.07, .055, .06, 14), w); cuff.position.y = .095; g.add(cuff);
  for (let i = -1; i <= 1; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(.006, .06, .006), ink); l.position.set(i * .025, .01, -.054); g.add(l); }
  return g;
}
function bigShoe(col = INK) {
  const g = new THREE.Group(), m = toon(col);
  const s = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), m); s.scale.set(.11, .08, .17); s.position.set(0, .07, .06); g.add(s);
  const heel = new THREE.Mesh(new THREE.CylinderGeometry(.07, .08, .06, 12), m); heel.position.set(0, .03, -.06); g.add(heel);
  const sole = new THREE.Mesh(new THREE.BoxGeometry(.2, .025, .32), toon(0x0b0b0b)); sole.position.set(0, .012, .04); g.add(sole);
  const ank = new THREE.Mesh(new THREE.CylinderGeometry(.045, .055, .06, 10), m); ank.position.y = .14; g.add(ank);
  return g;
}
const lathe = (pts, seg = 24) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
function fittedHat(type, R, col = 0x8a8a8a) {
  const g = new THREE.Group(), m = toon(col), ink = toon(INK);
  const cap = (rad, tmax, sy = 1, zoff = 0) => { const c = new THREE.Mesh(new THREE.SphereGeometry(rad, 30, 16, 0, Math.PI * 2, 0, tmax), m); c.scale.y = sy; c.position.z = zoff; g.add(c); return c; };
  const ring = (r0, r1, y, droop = 0, mat = m) => { const r = new THREE.Mesh(new THREE.LatheGeometry([[r0, y + .004], [r1 * .85, y + droop * .3], [r1, y - droop], [r1 + .006, y - droop - .012], [r0, y - .01]].map(([a, b]) => new THREE.Vector2(a, b)), 32), mat); g.add(r); return r; };
  const at = (rad, ct) => [rad * Math.sin(Math.acos(ct)), rad * ct];
  if (type === 'cloche') {
    const k = R * 1.06; cap(k, Math.acos(.4), 1.04); const [rb, yb] = at(k, .4);
    ring(rb * .98, rb + R * .3, yb * 1.04, R * .05); const band = new THREE.Mesh(new THREE.TorusGeometry(rb * 1.01, R * .07, 8, 32), ink); band.rotation.x = Math.PI / 2; band.position.y = yb * 1.04 + R * .08; g.add(band);
  } else if (type === 'fedora') {
    // a proper pinched crown: straight sides tapering in, a dent along the top, then a wide brim with a snap at the front
    const rb = R * 1.04, ch = R * 1.28;
    const crown = new THREE.Mesh(new THREE.LatheGeometry([[0, ch - R * .12], [rb * .45, ch - R * .02], [rb * .78, ch], [rb * .9, ch * .9], [rb * .97, ch * .45], [rb, 0], [rb * .9, -.004]].map(([a, b]) => new THREE.Vector2(a, b)), 32), m); g.add(crown);
    for (const sd of [-1, 1]) { const pinch = new THREE.Mesh(new THREE.SphereGeometry(R * .2, 8, 6), ink); pinch.scale.set(.25, 1, .8); pinch.position.set(sd * rb * .78, ch * .78, rb * .45); pinch.rotation.z = sd * .2; g.add(pinch); }
    ring(rb * .98, rb + R * .62, 0, -R * .04); const band = new THREE.Mesh(new THREE.TorusGeometry(rb * 1.005, R * .09, 8, 32), ink); band.rotation.x = Math.PI / 2; band.position.y = R * .1; band.scale.z = 1.4; g.add(band);
    const dent = new THREE.Mesh(new THREE.BoxGeometry(R * .07, R * .05, rb * 1.1), ink); dent.position.y = ch - R * .1; g.add(dent);
  } else if (type === 'bowler') {
    const k = R * 1.06; cap(k, Math.acos(.2), 1.4); const [rb, yb] = at(k, .2);
    ring(rb * .98, rb + R * .3, yb * 1.4, R * .1); const band = new THREE.Mesh(new THREE.TorusGeometry(rb * 1.01, R * .05, 8, 32), toon(0x3a3a3a)); band.rotation.x = Math.PI / 2; band.position.y = yb * 1.4 + R * .07; g.add(band);
  } else if (type === 'flatcap') {
    const k = R * 1.08; const c = cap(k, Math.acos(.3), .72, R * .06); c.scale.x = 1.04; const [rb, yb] = at(k, .3);
    const peak = new THREE.Mesh(new THREE.CylinderGeometry(rb * .95, rb, R * .06, 24, 1, false, -Math.PI / 2, Math.PI), m); peak.position.set(0, yb * .72 + R * .02, R * .16); peak.scale.z = .75; peak.rotation.x = .12; g.add(peak);
    const btn = new THREE.Mesh(new THREE.SphereGeometry(R * .1, 8, 6), m); btn.position.set(0, k * .73, R * .06); g.add(btn);
  } else if (type === 'bobby') {
    const k = R * 1.06; cap(k, Math.acos(.3), 1.0); const [rb, yb] = at(k, .3);
    const dome = new THREE.Mesh(new THREE.LatheGeometry([[0, R * 1.95], [R * .25, R * 1.9], [R * .62, R * 1.55], [R * .85, R * 1.05], [k * .95, yb + R * .2], [0, yb]].map(([a, b]) => new THREE.Vector2(a, b)), 30), m); g.add(dome);
    ring(rb * .98, rb + R * .12, yb, 0, toon(0x111111));
    const knob = new THREE.Mesh(new THREE.SphereGeometry(R * .12, 10, 8), toon(0xbdbdbd)); knob.position.y = R * 1.98; g.add(knob);
    const badge = new THREE.Mesh(new THREE.CircleGeometry(R * .2, 8), toon(0xd8d8d8)); badge.position.set(0, R * 1.0, R * .87); badge.rotation.x = -.35; g.add(badge);
  } else if (type === 'scarf') {
    const tx = canvasTex(128, 64, (x, w, h) => { x.fillStyle = '#8f8f8f'; x.fillRect(0, 0, w, h); x.fillStyle = '#e8e8e8'; for (let i = 0; i < 40; i++) { x.beginPath(); x.arc((i * 29) % 128, (i * 17) % 64, 3, 0, 7); x.fill(); } }); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(3, 2);
    const sm = toon(0xffffff, { map: tx, side: THREE.DoubleSide });
    const sh = new THREE.Mesh(new THREE.SphereGeometry(R * 1.09, 30, 18, Math.PI * .5 + .95, Math.PI * 2 - 1.9, 0, Math.PI * .66), sm); g.add(sh);
    const knot = new THREE.Mesh(new THREE.SphereGeometry(R * .2, 10, 8), sm); knot.position.set(0, -R * .95, R * .45); g.add(knot);
  }
  g.traverse(o => o.isMesh && (o.castShadow = true));
  return g;
}
function hat(type, col = 0x8a8a8a) { return fittedHat(type, .2, col); }
const PEOPLE = {
  vera: { scale: 1, legLen: .42, hipW: .1, coat: [[0, -.02], [.21, -.02], [.21, .1], [.2, .22], [.22, .33], [.22, .42], [.2, .5], [.13, .55], [.07, .57], [0, .57]], coatCol: 0x7d7d7d, fur: true, belt: .2, buttons: true, headR: .27, hat: 'cloche', hatCol: 0x8a8a8a, flower: true, face: { mouth: 'grin', brows: 'sly', cheeks: true, lashes: true }, bun: true, shoes: INK, legCol: 0x2b2b2b, gloves: true, prop: 'bouquet' },
  trench: { scale: 1.06, legLen: .58, hipW: .09, coat: [[0, -.02], [.19, -.02], [.19, .1], [.185, .2], [.2, .33], [.215, .45], [.2, .53], [.14, .585], [.075, .6], [0, .6]], coatCol: 0x9a9a9a, lapels: true, belt: .12, buttons: true, headR: .26, hat: 'fedora', hatCol: 0x3a3a3a, face: { mouth: 'grin', hairStyle: 'short' }, shoes: INK, legCol: 0x2a2a2a, gloves: true, prop: 'umbrella' },
  lady: { scale: .98, legLen: .52, hipW: .08, coat: [[0, -.02], [.175, -.02], [.165, .1], [.135, .2], [.16, .32], [.17, .4], [.16, .48], [.11, .54], [.06, .56], [0, .56]], coatCol: 0x8c8c8c, fur: true, furCuffs: true, buttons: true, headR: .26, hat: 'cloche', hatCol: 0x8f8f8f, face: { mouth: 'smile', lashes: true, cheeks: true }, shoes: 0x3a3a3a, legCol: 0xbdb6ac, gloves: true, prop: 'handbag' },
  newsboy: { scale: .82, legLen: .55, hipW: .1, coat: [[0, -.02], [.17, -.02], [.17, .1], [.165, .22], [.18, .35], [.19, .45], [.18, .52], [.12, .56], [.065, .58], [0, .58]], coatCol: 0x6f6f6f, vest: true, shorts: true, headR: .27, hat: 'flatcap', hatCol: 0x5a5a5a, face: { mouth: 'grin', freckles: true, hairStyle: 'short' }, smallNose: true, shoes: 0x4a4a4a, legCol: 0xd9d4cc, gloves: true, prop: 'papers' },
  gent: { scale: 1.02, legLen: .52, hipW: .12, coat: [[0, -.02], [.18, -.02], [.18, .08], [.17, .18], [.19, .32], [.21, .44], [.2, .53], [.14, .58], [.07, .6], [0, .6]], coatCol: 0x2f2f2f, waistcoat: true, buttons: true, headR: .27, hat: 'bowler', hatCol: 0x1d1d1d, face: { mouth: 'grin', moustache: false, cheeks: true, hairStyle: 'short', hair: '#bdbdbd' }, shoes: INK, legCol: 0x252525, gloves: true, prop: 'cane' },
  scarfgirl: { scale: .92, legLen: .5, hipW: .08, coat: [[0, -.02], [.165, -.02], [.155, .1], [.128, .2], [.152, .32], [.162, .4], [.152, .48], [.105, .53], [.058, .55], [0, .55]], coatCol: 0xb5b5b5, dots: true, headR: .26, hat: 'scarf', face: { mouth: 'open', lashes: true, cheeks: true }, shoes: 0x4a4a4a, legCol: 0xd9d4cc, gloves: true, prop: 'basket' },
  heavy: { scale: 1.3, legLen: .5, legR: .07, hipW: .13, coat: [[0, -.02], [.22, -.02], [.24, .12], [.25, .25], [.25, .38], [.25, .47], [.23, .55], [.16, .6], [.08, .62], [0, .62]], coatCol: 0x1c1c22, buttons: true, belt: .13, headR: .28, hat: 'bowler', hatCol: 0x111111, face: { mouth: 'grin', brows: 'sly', hairStyle: 'short' }, shoes: INK, legCol: 0x18181c, gloves: true },
  bobby: { scale: 1.1, legLen: .5, legR: .062, hipW: .1, coat: [[0, -.02], [.19, -.02], [.19, .1], [.185, .2], [.2, .33], [.215, .45], [.2, .53], [.14, .585], [.075, .6], [0, .6]], coatCol: 0x191c24, belt: .14, buttons: 'light', headR: .27, hat: 'bobby', hatCol: 0x15171d, face: { mouth: 'grin', brows: 'sly', hairStyle: 'short' }, shoes: INK, legCol: 0x191c24, gloves: true, prop: 'truncheon' }
};
// people: drawn as people. Natural skin and hair, small almond eyes, a nose and a mouth in proportion, hands not gloves
const SKINS = ['#e8c8ad', '#dcb394', '#efd4bd', '#c99c78', '#a97a58', '#e3bea0'], HAIRS = ['#2d2420', '#4a3426', '#6b5038', '#1c1a19', '#8a7a6a', '#3b2e26'];
function npcHand(side, col) {
  const g = new THREE.Group(), m = toon(col);
  const palm = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), m); palm.scale.set(.042, .055, .022); g.add(palm);
  for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.CapsuleGeometry(.009, .035, 3, 6), m); f.position.set((i - 1.5) * .02, -.065, .006); f.rotation.x = -.35; g.add(f); }
  const th = new THREE.Mesh(new THREE.CapsuleGeometry(.01, .03, 3, 6), m); th.position.set(side * .038, -.02, .012); th.rotation.z = side * .7; g.add(th);
  return g;
}
function npcShoe(col = INK) {
  const g = new THREE.Group(), m = toon(col);
  const s = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), m); s.scale.set(.05, .04, .11); s.position.set(0, .04, .045); g.add(s);
  const heel = new THREE.Mesh(new THREE.BoxGeometry(.08, .03, .07), m); heel.position.set(0, .015, -.03); g.add(heel);
  return g;
}
// every townsperson a bit different: coat, hat, build, colouring, and the odd moustache, beard or pair of spectacles
const COATS = [0x9a9a9a, 0x5a4a3c, 0x2f3a4a, 0x3d4a3a, 0x7a6a55, 0x4a3a3a, 0x8a7f6e, 0x2b2b2b, 0x6b5a6e, 0x6e6e72, 0x47403a];
// the designer: Harry himself. A plain charcoal overcoat, no hat, a curly dark-blonde mullet, blue eyes, and a slim green scarf
function makeGreener() {
  const g = toonPerson('trench', { seed: 1.7, noProp: true, noHat: true, coatCol: 0x3a3e44, hairCol: 0x8a7552, eyeCol: 0x4f86c6, hair: 'Hair_SimpleParted', clean: true });
  const hairM = toon(0x8a7552, { detail: 'grain' }), hairD = toon(0x6e5c40), H = g.head;
  const curl = (x, y, z, r, m = hairM) => { const c = new THREE.Mesh(new THREE.SphereGeometry(r, 9, 7), m); c.position.set(x, y, z); c.castShadow = true; H.add(c); return c; };
  // the mullet: a mass of hair at the back falling over the collar, worked over with small curls; a few loose curls on top
  { const back = new THREE.Mesh(new THREE.SphereGeometry(.085, 14, 10), hairM); back.scale.set(1.02, 1.25, .55); back.position.set(0, -.035, -.06); back.castShadow = true; H.add(back);
    for (let i = 0; i < 26; i++) { const a = (i * 2.399) % (Math.PI * 2), r = Math.sqrt((i + .5) / 26); const x = Math.cos(a) * r * .08, y = -.035 + Math.sin(a) * r * .1; curl(x, y, -.06 - .047 * Math.sqrt(Math.max(0, 1 - r * r)) - .006, .017 + (i % 3) * .003, i % 2 ? hairD : hairM); } }
  for (let i = 0; i < 14; i++) { const a = i * 2.399, r = Math.sqrt((i + .5) / 14) * .065; curl(Math.cos(a) * r, .128 + (1 - r / .065) * .02, .01 + Math.sin(a) * r, .018 + (i % 2) * .004, i % 3 ? hairM : hairD); }
  // the scarf: one slim knitted loop close round the collar, the ends tucked into the coat front
  const sc = toon(0x2f6a46, { detail: 'grain' }); const loop = new THREE.Mesh(new THREE.TorusGeometry(.082, .022, 6, 20), sc); loop.rotation.x = Math.PI / 2; loop.scale.set(1, 1.15, .7); loop.position.set(0, -.2, .005); H.add(loop);
  for (const [x, ln, tw] of [[.025, .2, .06], [-.02, .15, -.05]]) { const t = new THREE.Mesh(new THREE.BoxGeometry(.055, ln, .016), sc); t.position.set(x, -.22 - ln / 2, .085); t.rotation.z = tw; H.add(t); }
  return g; }
function personVariant(key, seed) {
  const r = n => Math.abs(Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453) % 1, base = PEOPLE[key];
  const male = ['trench', 'gent', 'heavy'].includes(key), female = ['lady', 'scarfgirl'].includes(key);
  const P = { ...base, face: { ...base.face } };
  P.coatCol = COATS[r(1) * COATS.length | 0]; P.scale = base.scale * (.93 + r(2) * .13); P.girth = .9 + r(11) * .3;
  P.skin = SKINS[r(8) * SKINS.length | 0]; P.hairCol = HAIRS[r(9) * HAIRS.length | 0];
  if (male) { P.hat = ['fedora', 'bowler', 'flatcap', 'fedora', 'trilby', null][r(3) * 6 | 0]; if (P.hat === 'trilby') P.hat = 'fedora'; P.hatCol = [0x3a3a3a, 0x1d1d1d, 0x5a5040, 0x4a4a52, 0x2e2a26][r(4) * 5 | 0];
    P.face.moustache = r(5) < .5; P.tache = r(12); P.beard = r(6) < .16; P.glasses = r(7) < .2; if (r(10) < .22) P.hairCol = '#9c978e'; P.face.hairStyle = 'short'; }
  if (female) { P.hat = r(3) < .7 ? 'cloche' : null; P.hatCol = [0x8f8f8f, 0x6b4a4a, 0x3d4a5a, 0x7a6a55][r(4) * 4 | 0]; P.glasses = r(7) < .1; }
  return P;
}
// merge the plain meshes that hang directly off each joint of a figure (by material), joint by joint, so a townsperson
// is a dozen draw calls instead of eighty and still swings its arms and turns its head
function bakeJoints(node) {
  const kids = node.children.slice(), byMat = new Map();
  for (const c of kids) { if (c.children.length) bakeJoints(c); if (!c.isMesh || c.isInstancedMesh || c.children.length || c.userData.keep || Array.isArray(c.material)) continue;
    c.updateMatrix(); const g = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone(); g.applyMatrix4(c.matrix); if (!g.attributes.normal) g.computeVertexNormals();
    const k = c.material.uuid; if (!byMat.has(k)) byMat.set(k, { m: c.material, list: [], objs: [] }); const b = byMat.get(k); b.list.push(g); b.objs.push(c); }
  for (const { m, list, objs } of byMat.values()) { if (objs.length < 2) continue; for (const o of objs) node.remove(o); const mesh = new THREE.Mesh(mergeFlat(list), m); mesh.castShadow = true; node.add(mesh); }
}

/* bake a figure: everything that doesn't move on its own is merged into its joint, one mesh per joint and kind of
   material, coloured per vertex. A townsperson becomes a dozen draws instead of fifty, and all of them share materials */
const FEM = new Set(['lady', 'scarfgirl']);
const VCMAT = new Map();
function vcMat(side, em, ei = 1, soft = false) { const k = side + '|' + em + '|' + ei + '|' + soft; if (!VCMAT.has(k)) { const vm = new THREE.MeshToonMaterial({ color: 0xffffff, vertexColors: true, gradientMap: soft ? gradSoft : grad, side, emissive: em, emissiveIntensity: ei }); if (!soft) addDetail(vm, 0, true); VCMAT.set(k, vm); } return VCMAT.get(k); }
function mergeVC(list) {
  let n = 0; for (const { g } of list) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), dk = new Float32Array(n); let o = 0;
  for (const { g, c, k: kind } of list) { const k = g.attributes.position.count; pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); for (let i = 0; i < k; i++) { col[(o + i) * 3] = c.r; col[(o + i) * 3 + 1] = c.g; col[(o + i) * 3 + 2] = c.b; dk[o + i] = kind || 0; } o += k; }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('color', new THREE.BufferAttribute(col, 3)); out.setAttribute('dKind', new THREE.BufferAttribute(dk, 1)); out.computeBoundingSphere(); return out;
}
function bakeVC(root) { bakePerson(root, new Set([root]), false); return root; }   // a static group: one mesh per material kind, coloured per vertex
function bakePerson(root, joints, soft = true) {
  root.updateMatrixWorld(true);
  const bakeable = m => m.isMesh && !m.isInstancedMesh && !m.userData.keep && !Array.isArray(m.material) && m.material.isMeshToonMaterial && !m.material.map && !m.material.transparent && !m.material.vertexColors && !m.material.wireframe;
  for (const J of joints) {
    const inv = new THREE.Matrix4().copy(J.matrixWorld).invert(), buckets = new Map(), dead = [];
    const walk = node => { for (const c of node.children) { if (joints.has(c) || c.userData.dyn) continue; if (bakeable(c)) { const g = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone(); g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, c.matrixWorld)); if (!g.attributes.normal) g.computeVertexNormals();
        const m = c.material, em = m.emissive ? m.emissive.getHex() : 0, ei = m.emissiveIntensity ?? 1, key = m.side + '|' + em + '|' + ei; if (!buckets.has(key)) buckets.set(key, { side: m.side, em, ei, list: [] }); buckets.get(key).list.push({ g, c: m.color, k: m.userData.dk || 0 }); dead.push(c); } walk(c); } };
    walk(J); const deadSet = new Set(dead);
    for (const d of dead) { for (const ch of [...d.children]) if (!deadSet.has(ch)) J.attach(ch); d.parent.remove(d); }
    // drop the groups that are now empty (hands, shoes, hats) so they cost nothing
    const prune = node => { for (const c of [...node.children]) { if (joints.has(c) || c.userData.dyn) continue; prune(c); if (!c.isMesh && !c.children.length && c.type === 'Group') node.remove(c); } }; prune(J);
    for (const { side, em, ei, list } of buckets.values()) { const mesh = new THREE.Mesh(mergeVC(list), vcMat(side, em, ei, soft)); mesh.castShadow = true; mesh.receiveShadow = true; J.add(mesh); }
  }
}

// smooth outlines for the figures: a profile run through a spline, limbs that taper and round off at both ends,
// and a head with a jaw and a chin rather than a ball
function smoothProf(pts, n = 40) { const c = new THREE.SplineCurve(pts.map(([r, y]) => new THREE.Vector2(r, y))); return c.getPoints(n).map(v => [Math.max(0, v.x), v.y]); }
function limbGeo(r0, r1, len, seg = 14) { const p = [], h = len / 2;
  for (let i = 0; i <= 5; i++) { const a = -Math.PI / 2 + i / 5 * Math.PI / 2; p.push(new THREE.Vector2(Math.cos(a) * r1, -h + Math.sin(a) * r1)); }
  for (let i = 0; i <= 5; i++) { const a = i / 5 * Math.PI / 2; p.push(new THREE.Vector2(Math.cos(a) * r0, h + Math.sin(a) * r0)); }
  p[0].x = 0; p[p.length - 1].x = 0; return new THREE.LatheGeometry(p, seg); }
function headGeo(R) { const p = [], N = 26;
  for (let i = 0; i <= N; i++) { const th = Math.PI - i / N * Math.PI, c = Math.cos(th); let r = Math.sin(th), y = c;
    if (c < 0) { r *= 1 - .3 * Math.pow(-c, 1.7); y *= 1.12; } else { y *= 1.02; r *= 1 - .04 * c; }   // a narrower jaw and a longer lower face; the crown a touch flatter
    p.push(new THREE.Vector2(r * R * .92, y * R * 1.08)); }
  p[0].x = 0; p[N].x = 0; return new THREE.LatheGeometry(p, 40, -Math.PI / 2, Math.PI * 2); }
// ---------- people: rigged, skinned human bodies (Quaternius, CC0) with motion-captured walks and idles ----------
// Each figure keeps a light "proxy" skeleton of plain groups (hip, torso, head, legs, arms) that the rest of the game
// poses by hand: sitting, fighting, playing the trumpet. Every frame the proxy and the real bones are kept in step:
// a walking or idling figure plays its captured clip and the proxy follows the bones; a hand-posed figure drives
// the bones from the proxy. Anything hung on the proxy (hats, props, the coat skirt) moves with the body either way.
async function loadHumans() {
  const dec = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
  const L = new GLTFLoader();
  // the bodies are glTF with their binary inside as base64: rebuilt here into a GLB in memory and parsed with no URL at all
  // (the host allows no data: or blob: loads), the eye texture decoded straight from its bytes
  const body = async name => { const j = await fetch('people/' + name + '.json').then(r => r.json());
    const bin = new Uint8Array(dec(j.buffers[0].uri.split(',')[1])); delete j.buffers[0].uri;
    let eyeBytes = null; if (j.images && j.images.length) { const bv = j.bufferViews[j.images[0].bufferView]; eyeBytes = bin.slice(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength); }
    delete j.images; delete j.textures; delete j.samplers; for (const m of j.materials || []) { if (m.pbrMetallicRoughness) delete m.pbrMetallicRoughness.baseColorTexture; delete m.normalTexture; delete m.occlusionTexture; delete m.emissiveTexture; }
    const js = new TextEncoder().encode(JSON.stringify(j)), jl = (js.length + 3) & ~3, bl = (bin.length + 3) & ~3, glb = new Uint8Array(12 + 8 + jl + 8 + bl), dv = new DataView(glb.buffer);
    dv.setUint32(0, 0x46546C67, true); dv.setUint32(4, 2, true); dv.setUint32(8, glb.length, true);
    dv.setUint32(12, jl, true); dv.setUint32(16, 0x4E4F534A, true); glb.fill(32, 20, 20 + jl); glb.set(js, 20);
    dv.setUint32(20 + jl, bl, true); dv.setUint32(24 + jl, 0x004E4942, true); glb.set(bin, 28 + jl);
    const gltf = await new Promise((res, rej) => L.parse(glb.buffer, '', res, rej));
    if (eyeBytes) { try { const bmp = await createImageBitmap(new Blob([eyeBytes], { type: 'image/png' })); const tx = new THREE.Texture(bmp); tx.flipY = false; tx.colorSpace = THREE.SRGBColorSpace; tx.needsUpdate = true; gltf.scene.traverse(o => { if (o.isMesh && /Eye/i.test(o.material.name || '')) o.material.map = tx; }); } catch (e) { } }
    return gltf; };
  const [m, f, A, H, SH] = await Promise.all([body('male'), body('female'), fetch('people/anims.json').then(r => r.json()), fetch('people/hair.json').then(r => r.json()), fetch('people/shoes.json').then(r => r.ok ? r.json() : null).catch(() => null)]);
  const hair = {};
  for (const k in H) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(dec(H[k].p)), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(dec(H[k].n)), 3)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(dec(H[k].i)), 1)); hair[k] = g; }
  // shoes: Quaternius' modelled footwear (CC0), cut down to the shoe and refitted to these feet, one piece per foot bone
  const shoes = { male: {}, female: {} };
  if (SH) for (const who of ['male', 'female']) for (const bone in SH[who]) { const d = SH[who][bone], g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(dec(d.p)), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(dec(d.n)), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(dec(d.u)), 2));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(dec(d.i)), 1)); shoes[who][bone] = g; }
  return { male: prepBody(m.scene, A, dec), female: prepBody(f.scene, A, dec), hair, shoes };
}
function prepBody(scene, A, dec) {
  scene.updateMatrixWorld(true);
  const bones = {}; scene.traverse(o => { if (o.isBone) bones[o.name] = o; });
  let body, eyes, brows; scene.traverse(o => { if (!o.isSkinnedMesh) return; const n = o.material.name || ''; if (/Superhero/i.test(n)) body = o; else if (/Eye/i.test(n)) eyes = o; else brows = o; });
  const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
  const wp = n => bones[n].getWorldPosition(V()), wq = n => bones[n].getWorldQuaternion(Q());
  const order = [], parent = {}; bones.root.traverse(o => { if (o.isBone) { order.push(o.name); parent[o.name] = o.parent && o.parent.isBone ? o.parent.name : null; } });
  const restQ = {}, restQinv = {}, restLocal = {}; for (const n of order) { restQ[n] = wq(n); restQinv[n] = restQ[n].clone().invert(); restLocal[n] = bones[n].quaternion.clone(); }
  const armS = bones.root.parent.getWorldScale(V()).x,
    armQ = bones.root.parent.getWorldQuaternion(Q()), rootM = bones.root.matrixWorld.clone(), rootInv = rootM.clone().invert();
  const suf = wp('thigh_l').x < 0 ? ['l', 'r'] : ['r', 'l'];          // suffix for the figure's left-of-screen side (s = -1) first
  // the arms hang down instead of the bind pose's T
  const armOff = suf.map(s => { const d = wp('lowerarm_' + s).sub(wp('upperarm_' + s)).normalize(); return Q().setFromUnitVectors(d, new THREE.Vector3(0, -1, 0)); });
  const upLen = wp('lowerarm_l').distanceTo(wp('upperarm_l')), loLen = wp('hand_l').distanceTo(wp('lowerarm_l'));
  // every vertex of the body: where it is, which part of the body it belongs to
  const G = body.geometry, n = G.attributes.position.count, P = new Float32Array(n * 3), cat = new Uint8Array(n), v = V(), si = G.attributes.skinIndex, sw = G.attributes.skinWeight;
  const CATS = ['head', 'hand', 'torso', 'arm', 'pelvis', 'thigh', 'calf', 'foot'];
  const catOf = b => /^(Head|neck)/.test(b) ? 0 : /^(hand|thumb|index|middle|ring|pinky)/.test(b) ? 1 : /^(spine|clavicle)/.test(b) ? 2 : /arm/.test(b) ? 3 : b === 'pelvis' || b === 'root' ? 4 : /^thigh/.test(b) ? 5 : /^calf/.test(b) ? 6 : 7;
  const bn = body.skeleton.bones.map(b => catOf(b.name));
  for (let i = 0; i < n; i++) { body.getVertexPosition(i, v).applyMatrix4(body.matrixWorld); P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z;
    const ws = [sw.getX(i), sw.getY(i), sw.getZ(i), sw.getW(i)], is = [si.getX(i), si.getY(i), si.getZ(i), si.getW(i)]; let best = 0, bw = -1; for (let k = 0; k < 4; k++) if (ws[k] > bw) { bw = ws[k]; best = is[k]; } cat[i] = bn[best]; }
  const dom = Array.from({ length: n }, (_, i) => { const ws = [sw.getX(i), sw.getY(i), sw.getZ(i), sw.getW(i)], is = [si.getX(i), si.getY(i), si.getZ(i), si.getW(i)]; let best = 0; for (let k = 1; k < 4; k++) if (ws[k] > ws[best]) best = k; return body.skeleton.bones[is[best]].name; });
  const bp = {}; for (const nm of order) bp[nm] = wp(nm);
  const top = Math.max(...Array.from({ length: n }, (_, i) => P[i * 3 + 1]));
  const neckY = wp('neck_01').y, headB = wp('Head');
  let cx = 0, cy = 0, cz = 0, c = 0, hw = 0, nose = new THREE.Vector3(0, 0, -9);
  for (let i = 0; i < n; i++) if (cat[i] === 0 && P[i * 3 + 1] > headB.y + .02) { cx += P[i * 3]; cy += P[i * 3 + 1]; cz += P[i * 3 + 2]; c++; }
  const headC = new THREE.Vector3(cx / c, cy / c, cz / c);
  for (let i = 0; i < n; i++) if (cat[i] === 0 && P[i * 3 + 1] > headB.y + .02) { hw = Math.max(hw, Math.abs(P[i * 3] - headC.x)); if (Math.abs(P[i * 3]) < .01 && P[i * 3 + 2] > nose.z && P[i * 3 + 1] < headC.y) nose.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); }
  // the body's cross-section at a height: half width, half depth, centre in z
  const section = (y, cats, band = .03) => { let mx = 0, z0 = 9, z1 = -9; for (let i = 0; i < n; i++) if (cats.includes(cat[i]) && Math.abs(P[i * 3 + 1] - y) < band) { mx = Math.max(mx, Math.abs(P[i * 3])); z0 = Math.min(z0, P[i * 3 + 2]); z1 = Math.max(z1, P[i * 3 + 2]); } return { hw: mx, hd: (z1 - z0) / 2, zc: (z1 + z0) / 2 }; };
  const pos = {}; for (const k of ['pelvis', 'spine_01', 'neck_01', 'Head', 'thigh_' + suf[0], 'thigh_' + suf[1], 'calf_' + suf[0], 'calf_' + suf[1], 'foot_' + suf[0], 'upperarm_' + suf[0], 'upperarm_' + suf[1], 'hand_' + suf[0], 'hand_' + suf[1]]) pos[k] = wp(k);
  // the clips, their hip height moved onto this body's own
  const pelRest = bones.pelvis.position.clone(), clips = {};
  for (const name in A) { const C = A[name];
    clips[name] = new THREE.AnimationClip(name, C.d, C.tracks.map(t => { const T = new Float32Array(dec(t.t)), Vv = new Float32Array(dec(t.v)), times = t.one ? new Float32Array([0]) : T;
      if (t.path === 'rotation') return new THREE.QuaternionKeyframeTrack(t.node + '.quaternion', times, Vv);
      const o = Vv.slice(); for (let i = 0; i < o.length; i += 3) { o[i] = pelRest.x + Vv[i] - C.pelvisRest[0]; o[i + 1] = pelRest.y + Vv[i + 1] - C.pelvisRest[1]; o[i + 2] = pelRest.z + Vv[i + 2] - C.pelvisRest[2]; }
      return new THREE.VectorKeyframeTrack(t.node + '.position', times, o); })); }
  // the skull above the nose (and any hair on it), for fitting hats: half width, front, back, top, all in model space
  const skull = { hw: 0, zf: -9, zb: 9, top: -9 }; for (let i = 0; i < n; i++) if (cat[i] === 0 && P[i * 3 + 1] > nose.y + .025) { skull.hw = Math.max(skull.hw, Math.abs(P[i * 3] - headC.x)); skull.zf = Math.max(skull.zf, P[i * 3 + 2]); skull.zb = Math.min(skull.zb, P[i * 3 + 2]); skull.top = Math.max(skull.top, P[i * 3 + 1]); }
  const hairExt = {}, headExt = (hair, H) => { if (hairExt[hair]) return hairExt[hair]; const e = { ...skull }, g = H[hair], M = bones.Head.matrixWorld, v = new THREE.Vector3();
    if (g) for (let i = 0; i < g.attributes.position.count; i++) { v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(M); if (v.y < nose.y + .025) continue; e.hw = Math.max(e.hw, Math.abs(v.x - headC.x)); e.zf = Math.max(e.zf, v.z); e.zb = Math.min(e.zb, v.z); e.top = Math.max(e.top, v.y); }
    return (hairExt[hair] = e); };
  const neck = section(neckY + .035, [0], .015);
  return { skull, headExt, neck, armS, dom, bp, scene, body, eyes, brows, bones, order, parent, restQ, restQinv, restLocal, armQ, rootM, rootInv, suf, armOff, upLen, loLen, P, cat, n, top, neckY, headC, hw, nose, section, pos, clips, variants: new Map() };
}
function skirtMat() { if (!SKINMAT.has('skirt')) SKINMAT.set('skirt', new THREE.MeshToonMaterial({ color: 0xffffff, vertexColors: true, gradientMap: grad, side: THREE.DoubleSide, emissive: 0x16130f })); return SKINMAT.get('skirt'); }
function skinMat(soft) { if (!SKINMAT.has(soft)) SKINMAT.set(soft, new THREE.MeshToonMaterial({ color: 0xffffff, vertexColors: true, gradientMap: soft ? gradSoft : grad, emissive: 0x16130f })); return SKINMAT.get(soft); }
// the clothes: cut from the body's own shape but loose like cloth. A jacket hangs straight down from the chest, sleeves
// widen towards the cuff, trousers fall straight from the knee; the muscle underneath is smoothed away first. Coat tails
// and skirts are separate cloth skinned to the hips and thighs, so they swing with each stride instead of being cut by it.
function dressedBody(B, d) {
  const key = JSON.stringify(d); if (B.variants.has(key)) return B.variants.get(key);
  const sk = JSON.stringify({ c: d.coatT, g: d.girth, l: d.long, s: d.skirt, sh: d.shorts, sl: d.skirtLen }); let shape = B.shapes && B.shapes.get(sk);
  if (!shape) { (B.shapes || (B.shapes = new Map())).set(sk, shape = dressShape(B, d)); }
  const n = B.n, P = B.P, cat = B.cat, src = B.body.geometry;
  const C = h => new THREE.Color(h), skin = C(d.skin), coat = C(d.coat), legs = C(d.legs), shoes = C(d.shoes), gloves = C(d.gloves ?? d.skin), shirt = C(0xe9e6df), tie = C(d.tie ?? 0x2b2b33), lips = C(d.skin).multiplyScalar(.82), cuffC = C(d.coat).multiplyScalar(.62);
  const kneeY = B.pos['calf_' + B.suf[0]].y, neckY = B.neckY;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], k = cat[i]; let c = coat;
    if (k === 0) { c = skin; if (y < neckY + .035 && d.collar) c = shirt; if (Math.abs(y - (B.nose.y - .045)) < .009 && z > B.nose.z - .035 && Math.abs(x) < .022) c = lips; }
    else if (k === 1) c = gloves;
    else if (k === 2 || k === 3) { c = coat;
      // a proper cuff at the wrist: a band of darker coat, then a line of white shirt, so the sleeve ends cleanly instead of fading into the hand
      if (k === 3 && !d.noCuff) { let w = 9; for (const sf of B.suf) { const h = B.pos['hand_' + sf]; if (h) w = Math.min(w, Math.hypot(x - h.x, y - h.y, z - h.z)); }
        if (w < .03) c = shirt; else if (w < .06) c = cuffC; } }
    else if (k === 4) c = d.skirt || d.long || d.shorts ? coat : legs;
    else if (k === 5) c = d.skirt || (d.shorts && y > kneeY + .16) ? coat : legs;
    else if (k === 6) c = legs;
    else c = shoes;
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  const g = new THREE.BufferGeometry(); for (const nm in src.attributes) g.setAttribute(nm, nm === 'position' || nm === 'normal' ? shape.geo.attributes[nm] : src.attributes[nm]); g.setIndex(src.index);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.boundingSphere = shape.geo.boundingSphere;
  let skirt = null; if (shape.skirt) { skirt = new THREE.BufferGeometry(); for (const nm in shape.skirt.attributes) skirt.setAttribute(nm, shape.skirt.attributes[nm]); skirt.setIndex(shape.skirt.index); skirt.boundingSphere = shape.skirt.boundingSphere;
    const sc = new Float32Array(shape.skirt.attributes.position.count * 3); for (let i = 0; i < sc.length; i += 3) { sc[i] = coat.r; sc[i + 1] = coat.g; sc[i + 2] = coat.b; } skirt.setAttribute('color', new THREE.BufferAttribute(sc, 3)); }
  const res = { geo: g, section: shape.section, skirt }; B.variants.set(key, res); return res;
}
function dressShape(B, d) {
  const src = B.body.geometry, g = src.clone(), n = B.n, P = B.P, cat = B.cat;
  const M = B.body.matrixWorld, Minv = M.clone().invert(), NM = new THREE.Matrix3().getNormalMatrix(M);
  const kneeY = B.pos['calf_' + B.suf[0]].y, neckY = B.neckY, chestY = (neckY + B.pos.spine_01.y) / 2 + .02;
  const coated = i => cat[i] === 2 || cat[i] === 3 || ((d.long || d.skirt) && cat[i] === 4);
  const trousered = i => !d.skirt && (cat[i] === 4 || cat[i] === 5 || cat[i] === 6) && !(d.long && cat[i] === 4);
  const W = Float32Array.from(P), Nn = new Float32Array(n * 3), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(src.attributes.normal, i).applyMatrix3(NM).normalize(); Nn[i * 3] = v.x; Nn[i * 3 + 1] = v.y; Nn[i * 3 + 2] = v.z; }
  // welded neighbours, for smoothing without splitting the seams
  if (!B.adj) { const id = new Int32Array(n), keyOf = new Map(); for (let i = 0; i < n; i++) { const k = Math.round(P[i * 3] * 2e3) + ',' + Math.round(P[i * 3 + 1] * 2e3) + ',' + Math.round(P[i * 3 + 2] * 2e3); if (!keyOf.has(k)) keyOf.set(k, i); id[i] = keyOf.get(k); }
    const nb = Array.from({ length: n }, () => new Set()), I = src.index.array; for (let t = 0; t < I.length; t += 3) for (let a = 0; a < 3; a++) { const u = id[I[t + a]], w = id[I[t + (a + 1) % 3]]; if (u !== w) { nb[u].add(w); nb[w].add(u); } }
    B.adj = { id, nb: nb.map(s => Int32Array.from(s)) }; }
  const { id, nb } = B.adj, tmp = new Float32Array(n * 3);
  const smooth = (iters, sel, k = .5) => { for (let it = 0; it < iters; it++) { tmp.set(W); for (let i = 0; i < n; i++) { if (id[i] !== i || !sel(i)) continue; const L = nb[i]; if (!L.length) continue; let x = 0, y = 0, z = 0; for (const j of L) { x += tmp[j * 3]; y += tmp[j * 3 + 1]; z += tmp[j * 3 + 2]; }
      W[i * 3] = tmp[i * 3] * (1 - k) + x / L.length * k; W[i * 3 + 1] = tmp[i * 3 + 1] * (1 - k) + y / L.length * k; W[i * 3 + 2] = tmp[i * 3 + 2] * (1 - k) + z / L.length * k; }
    for (let i = 0; i < n; i++) if (id[i] !== i) { const j = id[i]; W[i * 3] = W[j * 3]; W[i * 3 + 1] = W[j * 3 + 1]; W[i * 3 + 2] = W[j * 3 + 2]; } } };
  // 1. smooth the muscle out of everything that will be covered
  smooth(10, i => coated(i) || trousered(i) || (d.shorts && cat[i] === 5));
  // 2. the jacket: pushed out from the spine, and below the chest filled out to the chest's own width so it hangs
  const ell = []; for (let y = 0; y < 2.1; y += .01) ell.push(null);
  const yb = y => Math.max(0, Math.min(ell.length - 1, Math.round(y * 100)));
  for (let i = 0; i < n; i++) if (cat[i] === 2 || cat[i] === 4) { const b = yb(W[i * 3 + 1]); const e = ell[b] || (ell[b] = { hw: 0, z0: 9, z1: -9 }); e.hw = Math.max(e.hw, Math.abs(W[i * 3])); e.z0 = Math.min(e.z0, W[i * 3 + 2]); e.z1 = Math.max(e.z1, W[i * 3 + 2]); }
  const at = y => { for (let k = 0; k < 4; k++) { const e = ell[yb(y) + k] || ell[yb(y) - k]; if (e) return e; } return { hw: .15, z0: -.1, z1: .1 }; };
  const ch = at(chestY), chZ = (ch.z0 + ch.z1) / 2, chA = ch.hw * .93 + d.girth, chB = (ch.z1 - ch.z0) / 2 * .97 + d.girth;
  const jT = d.coatT + .012;
  for (let i = 0; i < n; i++) {
    if (!(cat[i] === 2 || (cat[i] === 4 && (d.long || d.skirt)))) continue;
    const x = W[i * 3], y = W[i * 3 + 1], z = W[i * 3 + 2]; if (y > neckY + .01) continue;
    const e = at(y), fall = y < chestY ? Math.min(1, (chestY - y) / .12) : 0, cz = (e.z0 + e.z1) / 2 + (chZ - (e.z0 + e.z1) / 2) * fall;
    const dx = x, dz = z - cz, r = Math.hypot(dx, dz) || 1e-4;
    let nr = r + jT + d.girth * (y < chestY ? 1 : .7);
    // below the chest the cloth falls straight: never narrower than the chest's own outline
    if (fall > 0) { const a = Math.atan2(dz, dx), er = 1 / Math.hypot(Math.cos(a) / chA, Math.sin(a) / chB) + jT * .4; nr = Math.max(nr, r + (er - r) * fall); }
    // at the neck the collar sits close
    const neckT = Math.max(0, Math.min(1, (neckY - y) / .1)); nr = r + (nr - r) * (.35 + .65 * neckT);
    W[i * 3] = dx / r * nr; W[i * 3 + 2] = cz + dz / r * nr;
  }
  // 3. sleeves and trouser legs: tubes round the bone, wider towards the cuff, straight below the knee
  const segR = (i, a, b) => { const A = B.bp[a], Bb = B.bp[b], ax = Bb.x - A.x, ay = Bb.y - A.y, az = Bb.z - A.z, L2 = ax * ax + ay * ay + az * az; const px = W[i * 3] - A.x, py = W[i * 3 + 1] - A.y, pz = W[i * 3 + 2] - A.z; const u = Math.max(0, Math.min(1, (px * ax + py * ay + pz * az) / L2));
    const cx = A.x + ax * u, cy = A.y + ay * u, cz = A.z + az * u; return { u, cx, cy, cz, dx: W[i * 3] - cx, dy: W[i * 3 + 1] - cy, dz: W[i * 3 + 2] - cz }; };
  const domBone = i => B.dom[i];
  // the radius of the trouser leg at the knee, so the leg below can fall straight from it
  const kneeR = {}; for (const s of B.suf) { let m = 0; for (let i = 0; i < n; i++) if (cat[i] === 5 && domBone(i).endsWith(s)) { const q = segR(i, 'thigh_' + s, 'calf_' + s); if (q.u > .85) m = Math.max(m, Math.hypot(q.dx, q.dy, q.dz)); } kneeR[s] = m; }
  for (let i = 0; i < n; i++) {
    const k = cat[i], bn = domBone(i), s = bn.slice(-1); let q = null, add = 0, minR = 0;
    if (k === 3) { const fore = bn.startsWith('lower'); q = fore ? segR(i, 'lowerarm_' + s, 'hand_' + s) : segR(i, 'upperarm_' + s, 'lowerarm_' + s); add = jT * .8 + (fore ? .008 + q.u * .014 : .004) + d.girth * .4; }
    else if (k === 5 && (trousered(i) || (d.shorts))) { q = segR(i, 'thigh_' + s, 'calf_' + s); add = .016 + d.girth * .5; }
    else if (k === 6 && trousered(i) && !d.shorts) { q = segR(i, 'calf_' + s, 'foot_' + s); add = .012; minR = kneeR[s] + .012; if (q.u > .9) minR *= 1 - (q.u - .9) * 1.2; }
    else if (k === 6 || k === 1 || k === 7) { const t = k === 7 ? .009 : k === 1 && d.gloves != null ? .003 : k === 6 ? .001 : 0; W[i * 3] += Nn[i * 3] * t; W[i * 3 + 1] += Nn[i * 3 + 1] * t; W[i * 3 + 2] += Nn[i * 3 + 2] * t; continue; }
    if (!q) continue;
    const r = Math.hypot(q.dx, q.dy, q.dz) || 1e-4, nr = Math.max(r + add, minR);
    W[i * 3] = q.cx + q.dx / r * nr; W[i * 3 + 1] = q.cy + q.dy / r * nr; W[i * 3 + 2] = q.cz + q.dz / r * nr;
  }
  // 4. let the cloth settle
  smooth(3, i => coated(i) || trousered(i), .35);
  const out = new Float32Array(n * 3); for (let i = 0; i < n; i++) { v.set(W[i * 3], W[i * 3 + 1], W[i * 3 + 2]).applyMatrix4(Minv); out[i * 3] = v.x; out[i * 3 + 1] = v.y; out[i * 3 + 2] = v.z; }
  g.setAttribute('position', new THREE.BufferAttribute(out, 3)); g.computeVertexNormals();
  { const nr = g.attributes.normal, acc = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const j = id[i]; acc[j * 3] += nr.getX(i); acc[j * 3 + 1] += nr.getY(i); acc[j * 3 + 2] += nr.getZ(i); }
    for (let i = 0; i < n; i++) { const j = id[i]; v.set(acc[j * 3], acc[j * 3 + 1], acc[j * 3 + 2]).normalize(); nr.setXYZ(i, v.x, v.y, v.z); } }
  g.computeBoundingSphere(); g.boundingSphere.radius *= 1.35;
  // the cross-section of the dressed body, for belts, buttons and the skirt
  const section = (y, cats, band = .025) => { let mx = 0, z0 = 9, z1 = -9; for (let i = 0; i < n; i++) if (cats.includes(cat[i]) && Math.abs(W[i * 3 + 1] - y) < band) { mx = Math.max(mx, Math.abs(W[i * 3])); z0 = Math.min(z0, W[i * 3 + 2]); z1 = Math.max(z1, W[i * 3 + 2]); } return { hw: mx, hd: (z1 - z0) / 2, zc: (z1 + z0) / 2 }; };
  return { geo: g, section, skirt: d.skirtLen > 0 ? skirtGeo(B, d, section, Minv) : null };
}
// a coat tail or a skirt: rings of cloth from the waist to the hem, held by the hips at the top and more and more
// by each thigh (and below the knee, each shin) further down, the front and back shared between both legs
function skirtGeo(B, d, section, Minv) {
  const bi = name => B.body.skeleton.bones.findIndex(b => b.name === name);
  const [sA, sB] = B.suf, iP = bi('pelvis'), iTA = bi('thigh_' + sA), iTB = bi('thigh_' + sB), iCA = bi('calf_' + sA), iCB = bi('calf_' + sB);
  const xA = Math.sign(B.pos['thigh_' + sA].x);
  const y0 = B.pos.spine_01.y - .03, crotch = B.pos.pelvis.y - .08, legLen = B.pos.pelvis.y - B.pos['foot_' + sA].y, kneeY = B.pos['calf_' + sA].y;
  const yH = B.pos.pelvis.y - d.skirtLen * legLen, len = y0 - yH, ROWS = 14, ANG = 40, fl = d.skirt ? 1.16 : 1.1;
  const pos = [], ski = [], skw = [], idx = [], v = new THREE.Vector3();
  let ax = 0, az = 0, zc = 0;
  for (let j = 0; j <= ROWS; j++) {
    const t = j / ROWS, y = y0 - len * t, s = section(Math.max(y, crotch - .05), [2, 4, 5], .03);
    const gap = .012 + t * .02;
    ax = Math.max(ax, s.hw + gap); az = Math.max(az, s.hd + gap); if (j === 0 || y > crotch) zc = s.zc;
    const f = 1 + (fl - 1) * Math.pow(t, 1.4);
    const legT = Math.max(0, Math.min(1, (crotch - y) / Math.max(.05, crotch - yH))), a = Math.min(1, .25 + legT * .95) * (y < crotch + .06 ? 1 : 0);
    const shinT = d.skirt ? Math.max(0, Math.min(1, (kneeY - y) / .25)) * .55 : 0;
    for (let k = 0; k <= ANG; k++) {
      const th = k / ANG * Math.PI * 2, sx = Math.sin(th), cz = Math.cos(th);
      v.set(sx * ax * f, y, zc + cz * az * f).applyMatrix4(Minv); pos.push(v.x, v.y, v.z);
      const side = .5 + .5 * Math.max(-1, Math.min(1, sx * 1.6)) * xA, wA = a * side, wB = a * (1 - side), wP = 1 - wA - wB;
      const onA = wA >= wB, sh = shinT * Math.max(wA, wB); ski.push(iP, iTA, iTB, onA ? iCA : iCB);
      skw.push(wP, wA - (onA ? sh : 0), wB - (onA ? 0 : sh), sh);
    }
  }
  for (let j = 0; j < ROWS; j++) for (let k = 0; k < ANG; k++) { const a = j * (ANG + 1) + k, b = a + ANG + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(ski, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skw, 4)); g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere(); g.boundingSphere.radius *= 1.5;
  return g;
}
function rigSync(p, clip) {
  const R = p.rig, B = R.B, bones = R.bones, W = R.W;
  if (clip) p.hip.position.copy(bones.pelvis.position).applyMatrix4(B.rootM);
  else bones.pelvis.position.copy(p.hip.position).applyMatrix4(B.rootInv);
  for (const name of B.order) {
    const bone = bones[name], par = B.parent[name], pW = par ? W[name === 'root' ? null : par] : B.armQ, m = R.map[name], w = W[name];
    const pq = m ? R.PQ[m.i] : null, ppq = m ? (m.pp < 0 ? R.ID : R.PQ[m.pp]) : null;
    if (m && (!clip || m.always || (R.holdArms && m.arm))) {
      pq.copy(ppq).multiply(m.proxy.quaternion);
      w.copy(pq).multiply(m.off).multiply(B.restQ[name]);
      bone.quaternion.copy(_q1.copy(pW).invert().multiply(w));
    } else {
      w.copy(pW).multiply(bone.quaternion);
      if (m) { pq.copy(w).multiply(B.restQinv[name]).multiply(m.offInv); m.proxy.quaternion.copy(_q2.copy(ppq).invert().multiply(pq)); }
    }
  }
}
const _ax = new THREE.Vector3(1, 0, 0), _qt = new THREE.Quaternion();
function gripHands(R) {
  R.B.suf.forEach((s, i) => { const g = R.grip[i]; if (!g) return; const bo = R.bones;
    for (const f of ['index', 'middle', 'ring', 'pinky']) for (const [k, a] of [['01', 1.15], ['02', 1.35], ['03', .9]]) { const b = bo[f + '_' + k + '_' + s]; if (!b) continue; b.quaternion.copy(R.B.restLocal[b.name]); b.rotateOnAxis(_ax, a * g); }
    for (const [k, a] of [['02', .35], ['03', .45]]) { const b = bo['thumb_' + k + '_' + s]; if (b) { b.quaternion.copy(R.B.restLocal[b.name]); b.rotateOnAxis(_ax, a * g); } } });
}
function updateRigs(t, cam) {
  const cp = cam.getWorldPosition(_v2);
  for (const p of RIGS) {
    const R = p.rig; let o = p.g, vis = true; while (o) { if (!o.visible) { vis = false; break; } if (!o.parent && o !== scene) { vis = false; break; } o = o.parent; }
    if (!vis) continue;
    const d2 = p.g.getWorldPosition(_v1).distanceToSquared(cp);
    if (d2 > 8100 || (d2 > 1225 && (RIGF + R.k) % 3)) { R.req = 0; continue; }
    // a set piece from the animation library (leaning on the rail, a drink, a punch, taking a hit) overrides walk and idle
    const act = R.act; if (act) R.req = RIGF;
    const clip = R.req === RIGF;
    if (R.lastAct && R.lastAct !== act) { R.lastAct.a && R.lastAct.a.setEffectiveWeight(0); R.lastAct = null; }
    if (clip && act) {
      if (!act.a) { const c = R.B.clips[act.name]; if (!c) { R.act = null; continue; } act.a = (R.acts || (R.acts = {}))[act.name] || (R.acts[act.name] = R.mixer.clipAction(c)); act.a.play(); act.t0 = act.t0 ?? t; }
      R.walk.setEffectiveWeight(0); R.idle.setEffectiveWeight(0); act.a.setEffectiveWeight(1); R.lastAct = act;
      const dur = act.a.getClip().duration, e = (t - act.t0) * (act.speed || 1) + (act.off || 0) * dur;
      act.a.time = act.loop ? ((e % dur) + dur) % dur : Math.min(dur - 1e-3, Math.max(0, e)); R.mixer.update(0); if (act.auto && !act.loop && e > dur) R.act = null;
    } else if (clip) {
      const a = R.moving ? R.walk : R.idle, b = R.moving ? R.idle : R.walk; b.setEffectiveWeight(0); a.setEffectiveWeight(1);
      a.time = R.moving ? (((R.ph / (Math.PI * 2)) % 1 + 1) % 1) * a.getClip().duration : (t * .9 + R.k * 1.7) % a.getClip().duration;
      R.mixer.update(0);
    } else if (R.wasClip) for (const n of R.B.order) if (!R.map[n]) R.bones[n].quaternion.copy(R.B.restLocal[n]);
    rigSync(p, clip); R.wasClip = clip;
    const near = d2 < QS.rigNear * QS.rigNear; if (R.body.castShadow !== near) R.body.castShadow = near;
    if (R.grip && (R.grip[0] || R.grip[1])) gripHands(R);
    if (R.upright) for (const o of R.upright) { o.parent.getWorldQuaternion(_q1).invert(); p.g.getWorldQuaternion(_q2); _q2.multiply(_qt.setFromAxisAngle(_ax, o.userData.upright)); o.quaternion.copy(_q1).multiply(_q2); }
  }
  RIGF++;
}
// play a clip from the animation library on someone: loop it, or once from now (t0 left to the next frame)
function playAct(p, name, o = {}) { if (!p || !p.rig || !p.rig.B.clips[name]) return false; if (p.rig.act && p.rig.act.name === name && o.loop && p.rig.act.loop) return true; p.rig.act = { name, loop: !!o.loop, speed: o.speed || 1, off: o.off || 0, t0: o.t0, auto: !!o.auto }; return true; }
function stopAct(p) { if (p && p.rig) p.rig.act = null; }
let PAPER_TEX = null;
const SHOE_PARTS = false;   // hand-built shoes are off: real modelled footwear goes in their place
function toonPerson(key, o = {}) { DKOFF++; try { return toonPerson0(key, o); } finally { DKOFF--; } }
function toonPerson0(key, o = {}) {
  let P = o.seed != null ? personVariant(key, o.seed) : PEOPLE[key]; if (o.noProp) P = { ...P, prop: null }; if (o.noHat) P = { ...P, hat: null }; if (o.coatCol != null) P = { ...P, coatCol: o.coatCol }; if (o.hairCol != null) P = { ...P, hairCol: o.hairCol }; if (o.clean) P = { ...P, beard: false, glasses: false, face: { ...P.face, moustache: false } };
  const fem = FEM.has(key) || key === 'vera', B = fem ? HUMAN.female : HUMAN.male;
  const hk = [...key].reduce((a, c) => a + c.charCodeAt(0), 0), SK = P.skin || SKINS[hk % SKINS.length], HR = P.hairCol || HAIRS[(hk * 7) % HAIRS.length];
  const rnd = n => Math.abs(Math.sin((o.seed ?? hk) * 12.9898 + n * 78.233) * 43758.5453) % 1;
  const H = (HEIGHT[key] || 1.75) * (P.scale / PEOPLE[key].scale), S = H / B.top;
  const root = new THREE.Group(), inner = new THREE.Group(); root.add(inner); root.userData.dyn = true; inner.scale.setScalar(S);
  const add = (geo, m, par, x = 0, y = 0, z = 0) => { const ob = new THREE.Mesh(geo, m); ob.position.set(x, y, z); par.add(ob); return ob; };
  const ink = toon(INK), girth = Math.max(0, ((P.girth || 1) - 1)) * .09 + (key === 'heavy' ? .03 : 0);
  // ---- the body
  const skirtLen = { trench: .7, lady: .86, vera: .86, scarfgirl: .8, gent: .3, heavy: .42, bobby: .36 }[key] || 0;
  const dress = { skin: SK, coat: P.coatCol, legs: P.legCol, shoes: P.shoes ?? INK, gloves: P.gloves && !o.noGloves ? 0x3a3330 : null, coatT: key === 'newsboy' ? .006 : .014, girth: Math.round(girth / .02) * .02,
    collar: ['trench', 'gent', 'heavy'].includes(key), skirtLen, tie: [0x2b2b33, 0x5a1e1e, 0x1e2b45, 0x3a3a2a][rnd(22) * 4 | 0], skirt: fem, long: !fem && skirtLen > .5, shorts: !!P.shorts };
  const model = skClone(B.scene); inner.add(model); model.userData.dyn = true;
  const bones = {}; let body, eyes, brows; model.traverse(c => { if (c.isBone) bones[c.name] = c; if (c.isSkinnedMesh) { const nm = c.material.name || ''; if (/Superhero/i.test(nm)) body = c; else if (/Eye/i.test(nm)) eyes = c; else brows = c; } });
  for (const s of B.suf) bones['upperarm_' + s].position.multiplyScalar(.82);
  if (key === 'newsboy') bones.Head.scale.setScalar(1.18);   // a child, not a shrunk man: a bigger head for the body
  const DV = dressedBody(B, dress); body.geometry = DV.geo;
  if (DV.skirt) { const sk = new THREE.SkinnedMesh(DV.skirt, skirtMat()); sk.position.copy(body.position); sk.quaternion.copy(body.quaternion); sk.scale.copy(body.scale); body.parent.add(sk); sk.bind(body.skeleton, body.bindMatrix); sk.castShadow = true; sk.userData.keep = true; } body.material = skinMat(false); body.castShadow = true; body.receiveShadow = true;
  if (!B.eyeMat) B.eyeMat = toon(0xffffff, { map: B.eyes.material.map }); eyes.material = B.eyeMat; eyes.castShadow = false;
  if (o.eyeCol != null) { const img = B.eyes.material.map && B.eyes.material.map.image; if (img && img.width) { const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height; const cx = cv.getContext('2d'); cx.drawImage(img, 0, 0);
      const id = cx.getImageData(0, 0, cv.width, cv.height), d = id.data, tc = new THREE.Color(o.eyeCol); for (let k = 0; k < d.length; k += 4) { const r = d[k], g2 = d[k + 1], b = d[k + 2], mx = Math.max(r, g2, b), mn = Math.min(r, g2, b), L = (r + g2 + b) / 3;
        if (L > 25 && L < 215 && mx - mn > 18) { const f = L / 128; d[k] = Math.min(255, tc.r * 255 * f); d[k + 1] = Math.min(255, tc.g * 255 * f); d[k + 2] = Math.min(255, tc.b * 255 * f); } }
      cx.putImageData(id, 0, 0); const tx = new THREE.CanvasTexture(cv); tx.colorSpace = B.eyes.material.map.colorSpace; tx.flipY = B.eyes.material.map.flipY; eyes.material = toon(0xffffff, { map: tx }); } }
  brows.material = toon(new THREE.Color(HR).getHex());
  for (const m of [body, eyes, brows]) m.userData.keep = true;
  const hairName = o.hair ? o.hair : fem ? (key === 'scarfgirl' ? 'Hair_Long' : 'Hair_Buns') : (['heavy', 'bobby', 'newsboy'].includes(key) || rnd(30) < .3) ? 'Hair_Buzzed' : 'Hair_SimpleParted';
  const hairM = toon(new THREE.Color(HR).getHex());
  { const h = new THREE.Mesh(HUMAN.hair[hairName], hairM); h.userData.keep = true; h.castShadow = true; bones.Head.add(h); }
  // shoes, in polished leather: black or brown for the men, a coloured court shoe for some of the women, boots for the police
  { const SG = HUMAN.shoes[fem ? 'female' : 'male']; let sr = ((o.seed ?? 1) * 7.3 + 1) % 1;
    const col = key === 'bobby' ? 0x0c0c0c : fem ? [0x1a1614, 0x4a1c1a, 0x1c1c24, 0x3a281c][(sr * 4) | 0] : [0x141110, 0x2a1810, 0x3a2414, 0x101010][(sr * 4) | 0];
    const shoeM = new THREE.MeshPhongMaterial({ color: col, shininess: 60, specular: 0x333333 });
    for (const bone in SG) if (bones[bone]) { const sh = new THREE.Mesh(SG[bone], shoeM); sh.userData.keep = true; sh.castShadow = true; bones[bone].add(sh); } }
  if (P.beard) { const h = new THREE.Mesh(HUMAN.hair.Hair_Beard, hairM); h.userData.keep = true; bones.Head.add(h); }
  // ---- the proxy skeleton, laid over the real bones (arms hanging)
  const G = () => new THREE.Group(), Bp = B.pos;
  const hip = G(); hip.position.copy(Bp.pelvis); inner.add(hip);
  const torso = G(); torso.position.copy(Bp.spine_01).sub(Bp.pelvis); hip.add(torso);
  const head = G(); head.position.copy(B.headC).sub(Bp.spine_01); torso.add(head);
  const legs = [0, 1].map(i => { const h = G(); h.position.copy(Bp['thigh_' + B.suf[i]]).sub(Bp.pelvis); hip.add(h);
    const k = G(); k.position.copy(Bp['calf_' + B.suf[i]]).sub(Bp['thigh_' + B.suf[i]]); h.add(k); k.rotation.x = .04; return { h, k }; });
  const arms = [0, 1].map(i => { const s = i ? 1 : -1; const sh = G(); sh.position.copy(Bp['upperarm_' + B.suf[i]]).sub(Bp.spine_01); torso.add(sh);
    const e = G(); e.position.y = -B.upLen; sh.add(e); const gl = G(); gl.position.y = -B.loLen; e.add(gl); sh.rotation.z = s * .1; return { sh, e, gl }; });
  const ID = new THREE.Quaternion(), map = {}, list = [];
  const link = (bone, proxy, pp, off = ID, extra = {}) => { const m = { i: list.length, proxy, pp, off, offInv: off.clone().invert(), ...extra }; map[bone] = m; list.push(m); return m.i; };
  const iHip = link('pelvis', hip, -1), iT = link('spine_01', torso, iHip); link('Head', head, iT, ID, { always: true });
  // bones are walked parent-first, so links must be made in that order too: legs, then arms
  legs.forEach((l, i) => { const ih = link('thigh_' + B.suf[i], l.h, iHip); link('calf_' + B.suf[i], l.k, ih); });
  arms.forEach((a, i) => { const off = B.armOff[i]; const is = link('upperarm_' + B.suf[i], a.sh, iT, off, { arm: true }); const ie = link('lowerarm_' + B.suf[i], a.e, is, off, { arm: true }); link('hand_' + B.suf[i], a.gl, ie, off, { arm: true }); });
  // the proxy rotations must be resolved in bone order; map by name is enough since rigSync walks B.order
  const W = {}; for (const n of B.order) W[n] = new THREE.Quaternion();
  const mixer = new THREE.AnimationMixer(model);
  const walkName = fem || key === 'gent' ? 'walk_formal_loop' : 'walk_loop';
  const idles = ['idle_loop', 'idle_talking_loop', 'idle_foldarms_loop'], holdArms = ['bouquet', 'basket'].includes(P.prop);
  const idleName = holdArms || P.prop ? 'idle_loop' : idles[rnd(31) * 3 | 0];
  const walk = mixer.clipAction(B.clips[walkName]), idle = mixer.clipAction(B.clips[idleName]); walk.play(); idle.play();
  const rig = { body, B, bones, map, PQ: list.map(() => new THREE.Quaternion()), ID, W, mixer, walk, idle, holdArms, k: RIGS.length % 7, req: 0, wasClip: false };
  const p0 = { g: root, head, torso, hip, legs, arms, key, baseHip: hip.position.y, rig };
  RIGS.push(p0);
  // ---- what they wear over the body
  const tY = Bp.spine_01.y, sec = y => DV.section(y, [2, 4], .025);
  const tZ = Bp.spine_01.z;
  if (P.belt) { const s0 = sec(tY + .02); const b = add(new THREE.TorusGeometry(1, .02, 6, 32), ink, torso, 0, .02, s0.zc - tZ); b.rotation.x = Math.PI / 2; b.scale.set(s0.hw + .006, s0.hd + .006, 1);
    const bk = add(new THREE.TorusGeometry(.03, .009, 6, 4), toon(0xbdbdbd), torso, 0, .02, s0.zc + s0.hd + .014 - tZ); bk.rotation.z = Math.PI / 4; }
  if (P.buttons) for (let i = 0; i < 3; i++) { const y = B.neckY - .2 - i * .11, s0 = DV.section(y, [2], .02); add(new THREE.SphereGeometry(.012, 8, 6), toon(P.buttons === 'light' ? 0xcfcfcf : INK), torso, .03, y - tY, s0.zc + s0.hd - tZ + .002); }
  // collars: a white shirt collar round the neck, and on suits and coats a turned collar with lapels; all ride on the upper spine
  { const an = new THREE.Group(); an.quaternion.copy(B.restQinv.spine_03); an.scale.setScalar(1 / B.armS); bones.spine_03.add(an);
    const o = B.bp.spine_03, nk = B.neck, nY = B.neckY, rel = (x, y, z) => new THREE.Vector3(x - o.x, y - o.y, z - o.z);
    const ring = (prof, mat, gap = 0, zs = 1) => { const g = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 28, gap, Math.PI * 2 - gap * 2); const m = new THREE.Mesh(g, mat); m.position.copy(rel(0, 0, nk.zc)); m.scale.z = zs; an.add(m); return m; };
    const rn = nk.hw + .006, zs = Math.max(.8, Math.min(1.25, nk.hd / Math.max(.03, nk.hw))), shirtM = toon(0xe9e6df, { side: THREE.DoubleSide }), coatM2 = toon(new THREE.Color(P.coatCol).multiplyScalar(.82).getHex(), { side: THREE.DoubleSide });
    const suit = ['trench', 'gent', 'heavy'].includes(key);
    if (suit || key === 'newsboy') ring([[rn + .001, nY - .015], [rn + .004, nY + .02], [rn + .012, nY + .045]], shirtM, suit ? .28 : .2, zs);
    if (key === 'bobby') ring([[rn + .012, nY - .03], [rn + .01, nY + .01], [rn + .014, nY + .045]], toon(P.coatCol, { side: THREE.DoubleSide }), 0, zs);
    if (suit) {
      const sh = DV.section(nY - .05, [2], .02), rb = Math.max(sh.hw * .55, rn + .03);
      ring([[rb, nY - .06], [rn + .03, nY], [rn + .045, nY + .045], [rn + .06, nY + .06]], coatM2, .55, zs * .95);
      // lapels: from the collar's open ends down to a V on the chest
      const ch = DV.section(nY - .2, [2], .02), fz = ch.zc + ch.hd + .004, top = DV.section(nY - .06, [2], .02), tz = top.zc + top.hd + .004;
      for (const side of [-1, 1]) { const g = new THREE.BufferGeometry();
        const pts = [[side * .028, nY - .045, tz], [side * .095, nY - .07, tz - .012], [side * .012, nY - .23, fz + .002]].map(([x, y, z]) => rel(x, y, z));
        g.setFromPoints(pts); g.setIndex(side > 0 ? [0, 1, 2] : [0, 2, 1]); g.computeVertexNormals(); an.add(new THREE.Mesh(g, coatM2)); }
    }
    bakeVC(an); }
  if (key === 'bobby') { const an = new THREE.Group(); an.quaternion.copy(B.restQinv.spine_03); an.scale.setScalar(1 / B.armS); bones.spine_03.add(an);
    const o = B.bp.spine_03, rel = (x, y, z) => new THREE.Vector3(x - o.x, y - o.y, z - o.z), silver = toon(0xc9ccd2), dk = toon(0x0f1116), nY = B.neckY;
    const ch = DV.section(nY - .14, [2], .02), fz = ch.zc + ch.hd;
    for (const sd of [-1, 1]) {   // collar numbers, epaulettes, breast-pocket flaps
      const nk = B.neck; add(new THREE.BoxGeometry(.018, .022, .004), silver, an, ...rel(sd * (nk.hw + .02), nY + .015, nk.zc + nk.hd * .55).toArray()).rotation.y = sd * .7;
      const sh = B.bp['upperarm_' + (sd < 0 ? B.suf[0] : B.suf[1])]; const ep = add(new THREE.BoxGeometry(.12, .012, .055), dk, an, ...rel(sh.x * .82 * .86, sh.y + .07, sh.z).toArray()); ep.rotation.z = -sd * .25;
      add(new THREE.BoxGeometry(.085, .035, .008), dk, an, ...rel(sd * .075, nY - .15, fz + .006).toArray()); add(new THREE.SphereGeometry(.007, 6, 5), silver, an, ...rel(sd * .075, nY - .155, fz + .012).toArray()); }
    // the whistle chain from the top button to the left breast pocket
    { const pts = [rel(0, nY - .1, fz + .01), rel(-.03, nY - .15, fz + .016), rel(-.07, nY - .145, fz + .012)]; add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, .003, 4), silver, an); }
    bakeVC(an);
    // the blue-and-white striped duty armlet, worn on the left cuff while on duty
    const fa = bones['lowerarm_' + B.suf[1]], fan = new THREE.Group(); fan.quaternion.copy(B.restQinv['lowerarm_' + B.suf[1]]).multiply(map['lowerarm_' + B.suf[1]].offInv); fan.scale.setScalar(1 / B.armS); fa.add(fan);
    const sl = DV.section(0, [3], 1).hw; for (let k = 0; k < 4; k++) { const r = add(new THREE.CylinderGeometry(.052, .052, .016, 12, 1, true), toon(k % 2 ? 0xe9e9ea : 0x2c4f8a, { side: THREE.DoubleSide }), fan, 0, -B.loLen * .62 - k * .016, 0); r.userData.keep = true; } }
  if (P.fur) { const s0 = DV.section(B.neckY - .03, [2], .03); for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; add(new THREE.IcosahedronGeometry(.045, 1), toon(0xe9e7e2), torso, Math.cos(a) * (s0.hw * .8 + .01), B.neckY - .04 - tY + Math.sin(i * 3) * .008, s0.zc - tZ + Math.sin(a) * (s0.hd * .95 + .01)); } }
  // ---- shoes: the bare rigged foot gets proper footwear. The back of the shoe rides the foot bone, the toe cap the ball
  //      bone so it bends with a step. Men in leather lace-ups or brogues, women in a heeled court shoe, police and
  //      newsboys in boots; a dark sole and heel under each
  if (SHOE_PARTS) { const fem = key === 'lady' || key === 'scarfgirl' || key === 'vera', boot = key === 'bobby' || key === 'newsboy';
    let sr = (o.seed ?? 1) * 9.7 + 3; const rr = () => (sr = (sr * 16807 + 11) % 2147483647) / 2147483647;
    const upper = toon(boot ? (key === 'bobby' ? 0x121212 : 0x3a2618) : fem ? [0x1a1614, 0x5a2422, 0x2a2a34, 0x3c2a20][rr() * 4 | 0] : [0x161210, 0x2a1a12, 0x3d2616, 0x1a1a1c][rr() * 4 | 0]),
      sole = toon(0x0e0c0b), welt = toon(0x241c16), cat = B.cat, PP = B.P;
    for (const sd of ['l', 'r']) { const fN = 'foot_' + sd, bN = 'ball_' + sd; if (!bones[fN] || !bones[bN] || !B.restQinv[fN] || !B.restQinv[bN]) continue;
      const fP = B.bp[fN], bP = B.bp[bN], sx = Math.sign(fP.x) || 1; const mn = [9, 9, 9], mx = [-9, -9, -9];
      for (let i = 0; i < B.n; i++) { if (cat[i] !== 7 || Math.sign(PP[i * 3]) !== sx) continue; for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], PP[i * 3 + k]); mx[k] = Math.max(mx[k], PP[i * 3 + k]); } }
      if (mn[0] > 8) continue;
      const anchor = name => { const a = new THREE.Group(); a.quaternion.copy(B.restQinv[name]); a.scale.setScalar(1 / B.armS); bones[name].add(a); return a; };
      const aF = anchor(fN), aB = anchor(bN), put = (geo, m, a, base, x, y, z) => { const o2 = new THREE.Mesh(geo, m); o2.position.set(x - base.x, y - base.y, z - base.z); a.add(o2); return o2; };
      const W = mx[0] - mn[0] + .018, cx = (mx[0] + mn[0]) / 2, y0 = mn[1], zH = mn[2] - .008, zT = mx[2] + .012, zB = bP.z, topY = Math.min(mx[1], y0 + (boot ? .15 : .075)) + .006;
      // one shoe, drawn as a side profile (heel, the rise over the instep, a rounded toe) and given width with soft edges
      const L = zT - zH, inst = Math.min(topY, y0 + (fem ? .06 : .07)), toeH = fem ? .03 : .04, sh = new THREE.Shape();
      sh.moveTo(zH, y0 + .008); sh.lineTo(zT - .03, y0 + .008); sh.quadraticCurveTo(zT + .004, y0 + .01, zT, y0 + toeH * .6);
      sh.quadraticCurveTo(zT - .004, y0 + toeH, zT - .045, y0 + toeH + .006);
      sh.quadraticCurveTo(zB - .01, y0 + toeH + .012, zB - .05, inst);
      if (boot) { sh.lineTo(zH + L * .42, topY); sh.lineTo(zH - .004, topY); } else { sh.quadraticCurveTo(zH + L * .3, inst + .012, zH + .02, inst + .004); sh.lineTo(zH - .002, inst - .006); }
      sh.quadraticCurveTo(zH - .012, y0 + .03, zH, y0 + .008);
      const bev = .006, sg = new THREE.ExtrudeGeometry(sh, { depth: W - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * .8, bevelSegments: 3, curveSegments: 10 });
      sg.rotateY(-Math.PI / 2); sg.translate(cx + W / 2 - bev, 0, 0); sg.computeVertexNormals();
      put(sg, upper, aF, fP, 0, 0, 0);
      if (!fem && !boot) put(new THREE.BoxGeometry(W * .42, .006, L * .22), welt, aF, fP, cx, y0 + toeH + .016, zB - .045);   // the laces over the instep
      // sole all round, a heel block under the back
      const so = new THREE.Shape(); so.moveTo(zH - .003, 0); so.lineTo(zT - .02, 0); so.quadraticCurveTo(zT + .008, 0, zT + .004, .012); so.lineTo(zH - .003, .012); so.lineTo(zH - .003, 0);
      const sgg = new THREE.ExtrudeGeometry(so, { depth: W + .002, bevelEnabled: false, curveSegments: 6 }); sgg.rotateY(-Math.PI / 2); sgg.translate(cx + W / 2 + .001, y0 - .002, 0); put(sgg, sole, aF, fP, 0, 0, 0);
      put(new THREE.BoxGeometry(W * (fem ? .45 : .92), fem ? .03 : .022, fem ? .035 : .065), sole, aF, fP, cx, y0 + (fem ? .012 : .008), zH + (fem ? .022 : .034)); } }
  // ---- the head: a hat, and what a face might wear, all carried by the real head bone (the proxy head is only for posing)
  const hc = new THREE.Group(); { const ha = new THREE.Group(); ha.quaternion.copy(B.restQinv.Head); ha.scale.setScalar(1 / B.armS); bones.Head.add(ha); hc.position.copy(B.headC).sub(B.bp.Head); ha.add(hc); }
  const HX = B.headExt(hairName, HUMAN.hair), hatW = HX.hw + .026, R = hatW / 1.07;   // clear of the widest point of skull and hair, so nothing pokes through
  if (P.hat) { const h = fittedHat(P.hat, R, P.hatCol);
    // the crown sits just over the top of the head and hair, the cap stretched front to back to the skull's real length
    const bb = new THREE.Box3().setFromObject(h), lift = { fedora: .036, bowler: .03, cloche: .02, flatcap: .016, bobby: .0, scarf: 0 }[P.hat] ?? 0;
    h.scale.z = Math.max(1, ((HX.zf - HX.zb) / 2 + .022) / hatW);
    h.position.set(0, P.hat === 'bobby' ? HX.top - B.headC.y - bb.max.y + R * .95 : P.hat === 'scarf' ? 0 : HX.top + lift - B.headC.y - bb.max.y, (HX.zf + HX.zb) / 2 - B.headC.z);
    h.rotation.x = P.hat === 'cloche' ? -.06 : P.hat === 'fedora' ? -.04 : P.hat === 'flatcap' ? .05 : 0; hc.add(h);
    if (P.flower) { const st = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(R * .7, R * 1.0, 0), new THREE.Vector3(R * .95, R * 1.4, -.02), new THREE.Vector3(R * .85, R * 1.75, -.04)]), 8, .008, 5), ink); h.add(st);
      const fl = new THREE.Group(); fl.position.set(R * .85, R * 1.78, -.04); h.add(fl); for (let i = 0; i < 6; i++) { const pp = new THREE.Mesh(new THREE.SphereGeometry(.03, 8, 6), toon(0xf3f3f3)); const a = i / 6 * Math.PI * 2; pp.position.set(Math.cos(a) * .035, Math.sin(a) * .035, 0); pp.scale.z = .4; fl.add(pp); } fl.add(new THREE.Mesh(new THREE.SphereGeometry(.018, 8, 6), toon(GREEN))); } }
  const face = B.nose.clone().sub(B.headC);   // the tip of the nose, from the middle of the head
  if (P.face && P.face.moustache) { const t = P.tache ?? .5; for (const s of [-1, 1]) { const mu = add(new THREE.SphereGeometry(.014, 10, 8), hairM, hc, s * (.011 + t * .005), face.y - .024 - t * .004, face.z - .012); mu.scale.set(1.3 + t, .45 + t * .4, .6); mu.rotation.z = s * t * .35; } }
  if (P.glasses) { const gm = toon(0x1a1a1a); for (const s of [-1, 1]) { const r = add(new THREE.TorusGeometry(.02, .0028, 6, 16), gm, hc, s * .032, face.y + .036, face.z - .012); } add(new THREE.BoxGeometry(.022, .003, .003), gm, hc, 0, face.y + .04, face.z - .008); }
  // ---- props, as before, now held by real hands
  const KY = y => y * .64 - torso.position.y;
  if (P.prop === 'bouquet') {
    const b = new THREE.Group(); torso.add(b);
    const wrap = add(new THREE.ConeGeometry(.12, .36, 10, 1, true), toon(0xe6e1d4, { side: THREE.DoubleSide }), b); wrap.rotation.x = Math.PI + .25;
    for (let i = 0; i < 9; i++) { const fl = new THREE.Group(); fl.position.set(Math.cos(i * 2.4) * .08, .2 + (i % 3) * .03, Math.sin(i * 2.4) * .07 + .02); b.add(fl); for (let k = 0; k < 5; k++) { const pp = add(new THREE.SphereGeometry(.024, 6, 5), toon(i % 4 ? 0xf3f3f3 : 0xbdbdbd), fl, Math.cos(k * 1.26) * .028, Math.sin(k * 1.26) * .028, 0); pp.scale.z = .5; } add(new THREE.SphereGeometry(.016, 6, 5), toon(0xd8c26a), fl, 0, 0, .01); }
    arms.forEach(a => { const r = a.sh.position.x > 0; a.sh.rotation.set(-.35, 0, r ? .12 : -.12); a.e.rotation.set(-1.35, 0, r ? -.75 : .75); });
    b.position.set(0, KY(.5) + .02, .3);
  } else if (P.prop === 'umbrella') {
    const u = new THREE.Group(); arms[0].gl.add(u); u.position.set(0, -.06, .0); u.userData.upright = -.12;
    add(new THREE.CylinderGeometry(.012, .012, .8), ink, u, 0, -.38, 0);
    add(new THREE.ConeGeometry(.06, .55, 8), ink, u, 0, -.45, 0).rotation.x = Math.PI;
    add(new THREE.TorusGeometry(.05, .012, 6, 12, Math.PI), ink, u, -.05, .02, 0);
  } else if (P.prop === 'handbag') {
    const bg = new THREE.Group(); arms[1].gl.add(bg); bg.position.y = -.14;
    add(new THREE.BoxGeometry(.2, .14, .07), toon(0x2a2a2a), bg); add(new THREE.TorusGeometry(.06, .01, 6, 12, Math.PI), toon(0x2a2a2a), bg, 0, .07, 0);
  } else if (P.prop === 'papers') {
    const s0 = DV.section(B.neckY - .15, [2], .03);
    const strap = add(new THREE.TorusGeometry(1, .014, 6, 30), toon(0x6a5a4a), torso, 0, B.neckY - .2 - tY, s0.zc - tZ); strap.rotation.set(Math.PI / 2, .75, 0); strap.scale.set(s0.hw + .03, (s0.hd + .03) * 1.6, 1);
    // a canvas satchel on the hip, soft and sagging, the evening editions poking out of it
    const NEWS = PAPER_TEX || (PAPER_TEX = canvasTex(128, 160, (c, w, h) => { c.fillStyle = '#ece7da'; c.fillRect(0, 0, w, h); c.fillStyle = '#1c1c1c'; c.font = 'bold 15px Georgia, serif'; c.textAlign = 'center'; c.fillText('EVENING ARGUS', w / 2, 18); c.fillRect(6, 23, w - 12, 2);
      c.font = 'bold 17px Georgia, serif'; c.fillText('BRIEF FOUND', w / 2, 46); c.fillText('DEAD AT TOWER', w / 2, 66); c.fillStyle = '#6a6660'; for (let y = 78; y < h - 8; y += 6) { c.fillRect(8, y, 52, 2); c.fillRect(68, y, 52, 2); } }));
    const bagM = toon(0x8a7a5e), bag = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), bagM); bag.scale.set(.05, .13, .15); bag.position.set(-(s0.hw + .05), Bp.pelvis.y - tY + .02, s0.zc - tZ); torso.add(bag);
    const flap = new THREE.Mesh(new THREE.BoxGeometry(.012, .07, .26), bagM); flap.position.set(-(s0.hw + .1), Bp.pelvis.y - tY + .08, s0.zc - tZ); flap.rotation.z = .25; torso.add(flap);
    for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.BoxGeometry(.006, .12, .17), toon(0xffffff, { map: NEWS })); f.position.set(-(s0.hw + .05) + i * .008, Bp.pelvis.y - tY + .14, s0.zc - tZ + (i - 1.5) * .01); f.rotation.x = (i - 1.5) * .06; torso.add(f); }
    // one copy held up in the hand, folded, headline out
    const pp = new THREE.Group(); arms[1].gl.add(pp); pp.position.set(0, -.05, .04); pp.rotation.y = Math.PI / 2;
    const fold = new THREE.Mesh(new THREE.PlaneGeometry(.17, .22), new THREE.MeshToonMaterial({ color: 0xffffff, map: NEWS, gradientMap: grad, side: THREE.DoubleSide })); fold.position.y = .06; pp.add(fold);
  } else if (P.prop === 'cane') {
    const c = new THREE.Group(); arms[0].gl.add(c); c.position.y = -.06; c.userData.upright = -.2;
    add(new THREE.CylinderGeometry(.014, .014, .85), ink, c, 0, -.42, 0); add(new THREE.SphereGeometry(.03, 8, 6), toon(0xcfcfcf), c, 0, .02, 0);
  } else if (P.prop === 'basket') {
    const b = new THREE.Group(); b.position.set(0, KY(.38), .3); torso.add(b);
    add(new THREE.CylinderGeometry(.16, .12, .14, 14, 1, true), toon(0xb69a6b, { side: THREE.DoubleSide }), b); add(new THREE.TorusGeometry(.13, .012, 6, 16, Math.PI), toon(0x8a724c), b, 0, .07, 0);
    add(new THREE.BoxGeometry(.2, .03, .16), toon(0xeaeaea), b, 0, .06, 0);
    arms.forEach(a => { const r = a.sh.position.x > 0; a.sh.rotation.set(-.35, 0, r ? .1 : -.1); a.e.rotation.set(-1.3, 0, r ? -.7 : .7); });
  } else if (P.prop === 'truncheon') {
    const s0 = sec(Bp.pelvis.y); add(new THREE.CylinderGeometry(.022, .026, .42), toon(0x111111), torso, s0.hw + .05, Bp.pelvis.y - tY - .05, s0.zc - tZ).rotation.z = .15;
  }
  // anything held moves from the proxy hand onto the real hand bone, and that hand closes round it
  rig.grip = [0, 0];
  arms.forEach((a, i) => { if (!a.gl.children.length) return; const hb = bones['hand_' + B.suf[i]], an = new THREE.Group();
    an.quaternion.copy(B.restQinv['hand_' + B.suf[i]]).multiply(map['hand_' + B.suf[i]].offInv); an.scale.setScalar(1 / B.armS); hb.add(an);
    const inward = i ? -1 : 1; for (const c of [...a.gl.children]) { an.add(c); c.position.add(new THREE.Vector3(inward * .018, -.03, .012)); }
    a.held = an; rig.grip[i] = 1; for (const c of an.children) if (c.userData.upright != null) { (rig.upright || (rig.upright = [])).push(c); bakeVC(c); } if (!rig.upright) bakeVC(an); });
  if (holdArms) rig.grip = [.55, .55];
  root.traverse(c => { if (c.isMesh && !c.isSkinnedMesh) c.castShadow = true; });
  const hurt = () => { const bl = toon(0x7a1410);
    add(new THREE.SphereGeometry(.014, 10, 8), toon(0xa8352c), hc, face.x, face.y, face.z + .002);
    for (const [x, h] of [[-.008, .035], [.007, .028]]) add(new THREE.BoxGeometry(.005, h, .004), bl, hc, x, face.y - .018 - h / 2, face.z - .006);
    add(new THREE.SphereGeometry(.018, 10, 8), toon(0x6d4a5a), hc, .034, face.y + .03, face.z - .026).scale.set(1.2, .6, .4); };   // and a shiner coming up
  bakeVC(hc);
  const joints = new Set([hip, torso, head, ...legs.flatMap(l => [l.h, l.k]), ...arms.flatMap(a => [a.sh, a.e, a.gl])]); bakePerson(root, joints, false);
  p0.hurt = hurt; rigSync(p0, false);
  return p0;
}

function rubberWalk(p, ph, moving) {
  if (p.rig) { p.rig.req = RIGF; p.rig.moving = moving; p.rig.ph = ph; return; }
  const sw = moving ? Math.sin(ph) : 0, cw = moving ? Math.cos(ph) : 0;
  p.legs[0].h.rotation.x = sw * .5; p.legs[1].h.rotation.x = -sw * .5;
  // the knee folds as the leg swings through, and stays soft as it takes the weight
  if (p.legs[0].k) { p.legs[0].k.rotation.x = .06 + Math.max(0, -cw) * .85 * (moving ? 1 : 0); p.legs[1].k.rotation.x = .06 + Math.max(0, cw) * .85 * (moving ? 1 : 0); }
  p.hip.rotation.y = sw * .09; p.torso.rotation.y = -sw * .13;
  if (!['vera', 'scarfgirl'].includes(p.key) && PEOPLE[p.key].prop !== 'bouquet') p.arms.forEach((a, k) => { if (p.key === 'trench' && k === 0) { a.sh.rotation.x = sw * .2; return; } a.sh.rotation.x = (k ? sw : -sw) * .45; a.e.rotation.x = -.3 - Math.abs(sw) * .2; });
  p.hip.position.y = p.baseHip + (moving ? Math.abs(Math.cos(ph)) * .05 : 0);
  p.torso.rotation.z = moving ? Math.sin(ph) * .05 : 0;
  p.torso.scale.y = 1 + (moving ? Math.cos(ph * 2) * .02 : 0);
}

/* ---------- vehicles (side-profile extrusions with real window openings) ---------- */
function extrudeSide(shape, width, mat, bevel = .06) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 14 });
  g.translate(0, 0, -width / 2); g.rotateY(Math.PI / 2);
  return new THREE.Mesh(g, mat);
}
function roundRectPath(path, x0, y0, x1, y1, r) { path.moveTo(x0 + r, y0); path.lineTo(x1 - r, y0); path.quadraticCurveTo(x1, y0, x1, y0 + r); path.lineTo(x1, y1 - r); path.quadraticCurveTo(x1, y1, x1 - r, y1); path.lineTo(x0 + r, y1); path.quadraticCurveTo(x0, y1, x0, y1 - r); path.lineTo(x0, y0 + r); path.quadraticCurveTo(x0, y0, x0 + r, y0); return path; }
const PLATES = [];
function plateTex() { if (PLATES.length < 6) { const t = canvasTex(128, 30, (x, w, h) => { x.fillStyle = '#0d0d0d'; x.fillRect(0, 0, w, h); x.fillStyle = '#e9e6dc'; x.font = 'bold 20px monospace'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const L = 'ABCDEFGHJKLMNPRSTUVWXY'; x.fillText(L[Math.random() * 22 | 0] + L[Math.random() * 22 | 0] + ' ' + (100 + Math.random() * 8900 | 0), w / 2, h / 2 + 1); }); PLATES.push(t); return t; } return PLATES[Math.random() * PLATES.length | 0]; }
function carWheel(r, white) {
  const w = new THREE.Group();
  if (!CARMAT.tread) { CARMAT.tread = canvasTex(64, 16, (x, cw, ch) => { x.fillStyle = '#1a1a1a'; x.fillRect(0, 0, cw, ch); x.fillStyle = '#0a0a0a'; for (let i = 0; i < cw; i += 4) x.fillRect(i, 2, 2, ch - 4); }); CARMAT.tread.wrapS = THREE.RepeatWrapping; CARMAT.tread.repeat.set(6, 1); CARMAT.tyre = new THREE.MeshPhongMaterial({ color: 0xffffff, map: CARMAT.tread, shininess: 8, specular: 0x111111 }); }
  const t = new THREE.Mesh(new THREE.TorusGeometry(r * .8, r * .2, 10, 26), CARMAT.tyre); t.rotation.y = Math.PI / 2; t.scale.set(1, 1, 1.25); w.add(t);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * .66, r * .66, .2, 22), toon(0x2a2a2a)); rim.rotation.z = Math.PI / 2; w.add(rim);
  if (white) { const ww = new THREE.Mesh(new THREE.CylinderGeometry(r * .78, r * .78, .27, 22), toon(0xf0efea)); ww.rotation.z = Math.PI / 2; w.add(ww); }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * .5, r * .5, .28, 18), toon(0x9a9a9a)); hub.rotation.z = Math.PI / 2; w.add(hub);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(r * .22, 10, 8), toon(0xdedede)); cap.scale.x = .5; w.add(cap); cap.position.x = .14;
  return w;
}
function driverHead(cap) {
  const h = new THREE.Group();
  const s = new THREE.Mesh(new THREE.SphereGeometry(.17, 28, 20), toon(0xffffff, { map: faceTex({ mouth: 'grin', hairStyle: 'short' }) })); h.add(s);
  const n = new THREE.Mesh(new THREE.SphereGeometry(.04, 10, 8), toon(INK)); n.position.z = .17; h.add(n);
  if (cap) { const c = hat('flatcap', 0x2a2a2a); c.position.y = .1; c.scale.setScalar(.8); h.add(c); }
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(.17, .2, 4, 10), toon(0x3a3a3a)); body.position.y = -.33; h.add(body);
  return h;
}
const CARMAT = {};
function makeVehicle(type) {
  const G = new THREE.Group(), body = new THREE.Group(); G.add(body);
  const shade = { taxi: 0x1a1a1a, saloon: [0x23262b, 0x3b2a24, 0x2c3a33, 0x5a5a58, 0x1e2a3c][Math.random() * 5 | 0], van: [0x4a4f48, 0x5a4636, 0x2f3a4a][Math.random() * 3 | 0], bus: 0xa8231c }[type];   // London-red double-deckers
  // coachwork with a polish: lamps and the moon slide across the paint, chrome gleams, glass catches the light
  const paint = new THREE.MeshPhongMaterial({ color: shade, shininess: 70, specular: 0x5a5a5a }), chrome = CARMAT.chrome || (CARMAT.chrome = new THREE.MeshPhongMaterial({ color: 0xb8bcc2, shininess: 160, specular: 0xffffff })), ink = toon(INK), dark = toon(0x262626);
  const add = (o, x, y, z) => { o.position.set(x, y, z); o.castShadow = true; body.add(o); return o; };
  let L, W, wheelX, wheelR = .42, frontX, lampY, grilleH;
  const S = new THREE.Shape();
  if (type === 'taxi') {
    L = 4.1; W = 1.6; wheelX = [1.4, -1.35]; frontX = 2.05; lampY = 1.15; grilleH = .78;
    S.moveTo(-2.0, .48); S.lineTo(-2.0, 1.6); S.quadraticCurveTo(-2.0, 2.0, -1.6, 2.0); S.lineTo(.5, 2.0); S.quadraticCurveTo(.72, 2.0, .78, 1.8); S.lineTo(.92, 1.38); S.lineTo(1.85, 1.32); S.quadraticCurveTo(2.05, 1.3, 2.05, 1.1); S.lineTo(2.05, .55); S.lineTo(-2.0, .48);
    S.holes.push(roundRectPath(new THREE.Path(), -1.78, 1.28, -.92, 1.82, .12), roundRectPath(new THREE.Path(), -.78, 1.28, .05, 1.82, .1), roundRectPath(new THREE.Path(), .18, 1.4, .62, 1.82, .08));
  } else if (type === 'saloon') {
    L = 3.9; W = 1.55; wheelX = [1.28, -1.25]; frontX = 1.95; lampY = 1.0; grilleH = .62; wheelR = .4;
    S.moveTo(-1.95, .5); S.lineTo(-1.95, .9); S.quadraticCurveTo(-1.9, 1.6, -1.15, 1.66); S.lineTo(-.25, 1.68); S.quadraticCurveTo(.3, 1.68, .55, 1.22); S.lineTo(1.75, 1.12); S.quadraticCurveTo(1.95, 1.08, 1.95, .86); S.lineTo(1.95, .55); S.lineTo(-1.95, .5);
    const r = new THREE.Path(); r.moveTo(-1.55, 1.2); r.quadraticCurveTo(-1.45, 1.52, -1.05, 1.54); r.lineTo(-.65, 1.54); r.lineTo(-.65, 1.2); r.lineTo(-1.55, 1.2);
    const f = new THREE.Path(); f.moveTo(-.5, 1.2); f.lineTo(-.5, 1.55); f.lineTo(-.25, 1.56); f.quadraticCurveTo(.12, 1.55, .32, 1.22); f.lineTo(-.5, 1.2);
    S.holes.push(r, f);
  } else if (type === 'van') {
    L = 4.4; W = 1.7; wheelX = [1.45, -1.4]; frontX = 2.15; lampY = 1.15; grilleH = .78;
    S.moveTo(-2.2, .48); S.lineTo(-2.2, 2.05); S.quadraticCurveTo(-2.2, 2.2, -2.05, 2.2); S.lineTo(.55, 2.2); S.quadraticCurveTo(.72, 2.2, .76, 2.0); S.lineTo(.95, 1.38); S.lineTo(1.95, 1.32); S.quadraticCurveTo(2.15, 1.3, 2.15, 1.1); S.lineTo(2.15, .55); S.lineTo(-2.2, .48);
    S.holes.push(roundRectPath(new THREE.Path(), .12, 1.4, .68, 1.95, .1));
  } else {
    L = 8.4; W = 2.35; wheelX = [2.9, -2.6]; frontX = 4.25; lampY = 1.1; grilleH = .85; wheelR = .52;
    S.moveTo(-4.2, .55); S.lineTo(-4.2, 4.0); S.quadraticCurveTo(-4.2, 4.35, -3.85, 4.35); S.lineTo(3.7, 4.35); S.quadraticCurveTo(4.05, 4.35, 4.05, 4.0); S.lineTo(4.05, 1.3); S.lineTo(4.25, 1.2); S.lineTo(4.25, .6); S.lineTo(-4.2, .55);
    for (let i = 0; i < 6; i++) S.holes.push(roundRectPath(new THREE.Path(), -3.7 + i * 1.25, 2.85, -2.8 + i * 1.25, 3.85, .12));
    for (let i = 0; i < 5; i++) S.holes.push(roundRectPath(new THREE.Path(), -3.1 + i * 1.25, 1.4, -2.2 + i * 1.25, 2.3, .1));
    S.holes.push(roundRectPath(new THREE.Path(), 3.25, 1.45, 3.9, 2.3, .08));
  }
  add(extrudeSide(S, W, paint, type === 'bus' ? .08 : .07), 0, 0, 0);
  // floor/interior so you can't see daylight through the car
  add(new THREE.Mesh(new THREE.BoxGeometry(W - .1, .08, L * .55), dark), 0, type === 'bus' ? 2.6 : .95, 0).visible = type === 'bus';
  if (type === 'bus') { const band = new THREE.Mesh(new THREE.BoxGeometry(W + .2, .32, L - .2), toon(0xe9e4d6)); add(band, 0, 2.55, 0); const ad = new THREE.Mesh(new THREE.BoxGeometry(W + .24, .26, 3.4), new THREE.MeshBasicMaterial({ map: adTex() })); add(ad, 0, 2.55, -.6); const pole = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 1.9), chrome); add(pole, .9, 1.55, 4.05); }
  // a warm glow from inside: every bus and some of the cars have their interior lights on, seen through the side windows (no one visible)
  if (type === 'bus' || Math.random() < .45) { const glowM = CARMAT.glow || (CARMAT.glow = new THREE.MeshBasicMaterial({ map: canvasTex(16, 64, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#f6d898'); g.addColorStop(1, '#8a5a28'); c.fillStyle = g; c.fillRect(0, 0, w, h); }), side: THREE.DoubleSide }));
    const spans = { bus: [[-3.75, 3.95, 1.4, 2.3], [-3.75, 3.95, 2.85, 3.85]], taxi: [[-1.8, .65, 1.28, 1.82]], saloon: [[-1.55, .3, 1.2, 1.56]], van: [[.12, .68, 1.4, 1.95]] }[type] || [];
    for (const [x0, x1, y0, y1] of spans) for (const sx of [-1, 1]) { const pl = add(new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), glowM), sx * (W / 2 - .14), (y0 + y1) / 2, -(x0 + x1) / 2); pl.rotation.y = Math.PI / 2; pl.castShadow = false; } }
  if (type === 'bus') {   // the front: a split windscreen for the driver's cab and the top deck's front windows, dark tinted glass in black frames, wipers on the cab glass
    const glassF = new THREE.MeshPhongMaterial({ color: 0x141a20, shininess: 140, specular: 0x8a9aa8 }), frame = toon(0x141414), zf = -4.145;   // just proud of the bevelled front panel
    for (const [y0, y1] of [[1.45, 2.3], [2.85, 3.85]]) { const h = y1 - y0, hw = (W - .5) / 2;
      for (const sx of [-1, 1]) { const gl = add(new THREE.Mesh(new THREE.PlaneGeometry(hw, h), glassF), sx * (hw / 2 + .06), (y0 + y1) / 2, zf); gl.rotation.y = Math.PI; gl.castShadow = false; }
      add(new THREE.Mesh(new THREE.BoxGeometry(.1, h + .1, .04), frame), 0, (y0 + y1) / 2, zf - .01); add(new THREE.Mesh(new THREE.BoxGeometry(W - .3, .07, .04), frame), 0, y0, zf - .01); add(new THREE.Mesh(new THREE.BoxGeometry(W - .3, .07, .04), frame), 0, y1, zf - .01);
      for (const sx of [-1, 1]) add(new THREE.Mesh(new THREE.BoxGeometry(.06, h + .1, .04), frame), sx * (W / 2 - .17), (y0 + y1) / 2, zf - .01); }
    for (const sx of [-1, 1]) { const wp = add(new THREE.Mesh(new THREE.BoxGeometry(.025, .5, .02), frame), sx * .5, 1.7, zf - .03); wp.rotation.z = sx * .55; } }
  if (type === 'van') { const side = new THREE.Mesh(new THREE.BoxGeometry(W + .16, .7, 2.2), [new THREE.MeshBasicMaterial({ map: vanTex() }), new THREE.MeshBasicMaterial({ map: vanTex() }), paint, paint, paint, paint]); add(side, 0, 1.45, .95); }
  // wings (fenders) and running boards
  const wing = new THREE.Shape(); wing.absarc(0, 0, wheelR + .14, 0, Math.PI, false); wing.absarc(0, 0, wheelR + .03, Math.PI, 0, true);
  for (const wx of wheelX) for (const s of [-1, 1]) { const m = extrudeSide(wing, .34, paint, .04); m.position.set(s * (W / 2 + .06), wheelR, -wx); m.castShadow = true; body.add(m); }
  if (type !== 'bus') for (const s of [-1, 1]) { add(new THREE.Mesh(new THREE.BoxGeometry(.3, .06, Math.abs(wheelX[0] - wheelX[1]) - (wheelR + .1) * 2), dark), s * (W / 2 + .08), .42, -(wheelX[0] + wheelX[1]) / 2); }
  const wheels = [];
  for (const wx of wheelX) for (const s of [-1, 1]) { const w = carWheel(wheelR, type === 'saloon'); w.position.set(s * (W / 2 - .02), wheelR, -wx); if (s < 0) w.rotation.y = Math.PI; body.add(w); wheels.push(w); }
  // grille, lamps, bumpers
  const gr = new THREE.Mesh(new THREE.BoxGeometry(type === 'bus' ? 1.1 : .62, grilleH, .1), chrome); add(gr, 0, .55 + grilleH / 2 + (type === 'bus' ? .1 : 0), -frontX - .02);
  for (let i = -3; i <= 3; i++) add(new THREE.Mesh(new THREE.BoxGeometry(.025, grilleH - .12, .04), ink), i * .07, .55 + grilleH / 2, -frontX - .08);
  const lampM = new THREE.MeshBasicMaterial({ color: 0xffeec2 }), lz0 = type === 'bus' ? -frontX - .2 : -frontX;
  for (const s of [-1, 1]) {
    const lz = type === 'bus' ? -frontX - .02 : -frontX + .1;
    const shell = new THREE.Mesh(new THREE.SphereGeometry(.17, 16, 12), chrome); add(shell, s * (type === 'bus' ? .95 : .58), lampY + (type === 'bus' ? .1 : 0), lz);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(.13, 16), lampM); lens.rotation.y = Math.PI; add(lens, s * (type === 'bus' ? .95 : .58), lampY + (type === 'bus' ? .1 : 0), lz - .175);
    add(new THREE.Mesh(new THREE.SphereGeometry(.06, 8, 6), toon(0x777777)), s * (W / 2 - .15), .9, L / 2 - .05);
  }
  add(new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, W + .3, 10), chrome), 0, .45, -frontX - .18).rotation.z = Math.PI / 2;
  add(new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, W + .3, 10), chrome), 0, .45, L / 2 + .12).rotation.z = Math.PI / 2;
  if (type === 'taxi') { const sp = carWheel(.38, false); sp.rotation.y = Math.PI / 2; sp.position.set(0, 1.0, L / 2 + .12); body.add(sp); const sign = taxiSign(); sign.position.set(0, 2.12, -.15); body.add(sign); }
  // opaque, dark glass in every window: nobody to see, nothing clipping
  { const glassM = CARMAT.glass || (CARMAT.glass = new THREE.MeshPhongMaterial({ color: 0x1d2229, shininess: 140, specular: 0xaab4c4 })), gl = (xa, xb, ya, yb) => add(new THREE.Mesh(new THREE.BoxGeometry(W - .06, yb - ya, xb - xa), glassM), 0, (ya + yb) / 2, -(xa + xb) / 2);
    if (type === 'taxi') gl(-1.85, .7, 1.24, 1.86); else if (type === 'saloon') { gl(-1.6, -.6, 1.18, 1.58); gl(-.55, .38, 1.18, 1.58); } else if (type === 'van') gl(.08, .74, 1.36, 1.98); else { gl(-3.75, 3.6, 2.8, 3.9); gl(-3.15, 3.0, 1.35, 2.35); gl(3.2, 3.95, 1.4, 2.35); } }
  if (type !== 'bus') { const seam = toon(0x0c0c0c), dz = type === 'van' ? [.0] : type === 'taxi' ? [-.85, .12] : [-.62, .42];
    for (const s of [-1, 1]) for (const z of dz) { add(new THREE.Mesh(new THREE.BoxGeometry(.012, .62, .015), seam), s * (W / 2 + .041), 1.0, z);
      const h = add(new THREE.Mesh(new THREE.BoxGeometry(.03, .025, .12), chrome), s * (W / 2 + .055), 1.18, z - .2); }
    add(new THREE.Mesh(new THREE.BoxGeometry(W * .9, .012, .015), seam), 0, 1.1, -frontX + .9).visible = type !== 'van';   // bonnet line
    for (const [z, ry] of [[-frontX - .2, 0], [L / 2 + .2, Math.PI]]) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(.52, .12), new THREE.MeshBasicMaterial({ map: plateTex() })); pl.rotation.y = ry + Math.PI; add(pl, 0, .62, z); } }
  // no cones of light: the lamps just glow, and throw a soft pool on the road ahead
  const beams = [], lit = type === 'bus' || type === 'taxi' || Math.random() < .4;
  if (!CARMAT.pool) { CARMAT.pool = canvasTex(64, 128, (c, w, h) => { const g = c.createRadialGradient(w / 2, h * .85, 2, w / 2, h * .6, h * .55); g.addColorStop(0, 'rgba(255,226,160,.55)'); g.addColorStop(.5, 'rgba(255,214,140,.18)'); g.addColorStop(1, 'rgba(255,214,140,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
    CARMAT.poolM = new THREE.MeshBasicMaterial({ map: CARMAT.pool, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }); }
  { const pw = type === 'bus' ? 3.4 : 2.8, pl = new THREE.Mesh(new THREE.PlaneGeometry(pw, 6), CARMAT.poolM); pl.rotation.x = -Math.PI / 2; pl.position.set(0, .05, lz0 - 3.1); pl.layers.set(1); pl.visible = lit; body.add(pl); beams.push(pl); }
  if (!lit) lampM.color.setHex(0x8a8a86);
  // the coachwork doesn't move against itself: merge it into a handful of draws; wheels and lamp beams stay live
  for (const w of wheels) w.userData.dyn = true; for (const b of beams) b.userData.dyn = true; bakeStatic(body);
  G.userData = { half: L / 2, wheels, body, type, wheelR, beams, lampM };
  return G;
}
function adTex() { const c = document.createElement('canvas'); c.width = 512; c.height = 48; const g = c.getContext('2d'); g.fillStyle = '#1c1c1c'; g.fillRect(0, 0, 512, 48); g.fillStyle = '#f3ead2'; g.font = '28px Limelight, Georgia, serif'; g.textAlign = 'center'; g.fillText('THE GOLDEN RATIO · FINE ALES', 256, 34); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function vanTex() { const c = document.createElement('canvas'); c.width = 320; c.height = 100; const g = c.getContext('2d'); g.fillStyle = '#ece7da'; g.fillRect(0, 0, 320, 100); g.strokeStyle = '#1c1c1c'; g.lineWidth = 6; g.strokeRect(6, 6, 308, 88); g.fillStyle = '#1c1c1c'; g.font = '34px Limelight, Georgia, serif'; g.textAlign = 'center'; g.fillText('Baseline Bakery', 160, 52); g.font = '18px "Special Elite", monospace'; g.fillText('Fresh every morning', 160, 80); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

/* ---------- step-through bicycle (matches the reference) ---------- */
function makeBike2() {
  const g = new THREE.Group(), frame = toon(0x1f1f1f), chrome = toon(0xd2d2d2), leather = toon(0x3a3026), wick = toon(0xb69a6b, { side: THREE.DoubleSide });
  const add = o => { o.castShadow = true; g.add(o); return o; };
  const rearW = wheel(frame, chrome); rearW.position.set(0, .34, .56); g.add(rearW);
  const frontW = wheel(frame, chrome); frontW.position.set(0, .34, -.6); g.add(frontW);
  const tube = (pts, r = .02) => add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 20, r, 7), frame));
  tube([[0, .86, -.42], [0, .7, -.3], [0, .55, -.05], [0, .55, .1], [0, .62, .16]]);           // curved step-through
  tube([[0, .7, -.45], [0, .45, -.15], [0, .3, .06]]);                                        // down tube
  tube([[0, .3, .06], [0, .7, .18], [0, .95, .22]]);                                          // seat tube
  tube([[0, .3, .06], [0, .34, .56]], .016); tube([[0, .9, .22], [0, .34, .56]], .014);
  tube([[0, .86, -.42], [0, .34, -.6]], .018);                                                // fork
  tube([[0, .86, -.42], [0, 1.05, -.44]], .018);
  add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-.3, 1.08, -.3), new THREE.Vector3(-.15, 1.08, -.48), new THREE.Vector3(.15, 1.08, -.48), new THREE.Vector3(.3, 1.08, -.3)]), 14, .014, 6), chrome));
  for (const s of [-1, 1]) { const gr = new THREE.Mesh(new THREE.CylinderGeometry(.024, .024, .12, 8), frame); gr.position.set(s * .3, 1.08, -.27); gr.rotation.x = Math.PI / 2 - .5; add(gr); }
  const saddle = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), leather); saddle.scale.set(.12, .05, .17); saddle.position.set(0, 1.0, .24); add(saddle);
  for (const s of [-1, 1]) { const sp = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, .08, 8, 4, true), chrome); sp.position.set(s * .06, .94, .33); add(sp); }
  const rack = new THREE.Mesh(new THREE.BoxGeometry(.18, .02, .42), chrome); rack.position.set(0, .78, .55); add(rack);
  for (const s of [-1, 1]) tube([[s * .08, .78, .72], [s * .06, .34, .56]], .008);
  for (const [z, a] of [[.56, .3], [-.6, -.1]]) { const gd = new THREE.Mesh(new THREE.TorusGeometry(.39, .045, 4, 20, Math.PI * .85), frame); gd.rotation.set(0, Math.PI / 2, 0); gd.rotation.z = a; gd.position.set(0, .34, z); add(gd); }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.1, .014, 6, 20), chrome); ring.rotation.y = Math.PI / 2; ring.position.set(.04, .3, .06); add(ring);
  const chain = new THREE.Mesh(new THREE.TorusGeometry(.27, .008, 4, 30), toon(0x555555)); chain.rotation.y = Math.PI / 2; chain.scale.set(1, .22, 1); chain.position.set(.05, .32, .31); add(chain);
  for (const s of [-1, 1]) { const pd = new THREE.Mesh(new THREE.BoxGeometry(.1, .02, .05), frame); pd.position.set(s * .1, .3 + s * .1, .06 - s * .04); add(pd); }
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(.01, .01, .36), chrome); stand.position.set(-.06, .17, .3); stand.rotation.z = .35; add(stand);
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(.07, .05, .1, 14), chrome); lamp.rotation.x = Math.PI / 2; lamp.position.set(-.1, .72, -.66); add(lamp);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(.06, 14), new THREE.MeshBasicMaterial({ color: 0xffe6b0 })); lens.position.set(-.1, .72, -.715); lens.rotation.y = Math.PI; g.add(lens);
  const bell = new THREE.Mesh(new THREE.SphereGeometry(.035, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), chrome); bell.position.set(-.2, 1.1, -.42); add(bell);
  return { g, frontW, rearW };
}

function flowerCart() {
  // a coster's flower barrow: slatted wooden tray on two axles with four spoked wheels, push handles,
  // a stepped back shelf, and every bunch standing in its own zinc bucket
  const cart = new THREE.Group(), dark = toon(INK), wood = toon(0x8a8178), woodD = toon(0x5e5852), zinc = toon(0xa9adb1), stem = toon(0x3b5a3e);
  const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); cart.add(o); return o; };
  box(1.4, .06, .86, wood, 0, .74, 0);                                   // tray floor
  for (const z of [-.43, .43]) for (let k = 0; k < 3; k++) box(1.4, .07, .03, k % 2 ? woodD : wood, 0, .8 + k * .085, z);   // slatted sides
  for (const x of [-.7, .7]) box(.03, .26, .86, wood, x, .87, 0);
  for (const [x, z] of [[-.68, -.41], [.68, -.41], [-.68, .41], [.68, .41]]) box(.05, .3, .05, woodD, x, .87, z);   // corner posts
  box(.06, .6, .86, wood, -.66, 1.3, 0);                                 // back board
  box(.34, .05, .86, wood, -.5, 1.18, 0);                                 // stepped shelf
  for (const x of [-.45, .45]) { box(.07, .07, 1.1, woodD, x, x < 0 ? .36 : .28, 0);    // axles at the hubs
    for (const s of [-1, 1]) { const z = s * .52, r = x < 0 ? .36 : .28;
      const wh = new THREE.Mesh(new THREE.TorusGeometry(r, .035, 6, 24), dark); wh.position.set(x, r, z); cart.add(wh);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, .08, 10), dark); hub.rotation.x = Math.PI / 2; hub.position.set(x, r, z); cart.add(hub);
      for (let k = 0; k < 6; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(.018, r * 2 - .04, .018), dark); sp.position.set(x, r, z); sp.rotation.z = k * Math.PI / 6; cart.add(sp); } } }
  // the tray sits on the axles: short hangers
  for (const x of [-.45, .45]) for (const z of [-.38, .38]) { const r = x < 0 ? .36 : .28; box(.04, .74 - r, .04, woodD, x, (.74 + r) / 2, z); }
  for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.CylinderGeometry(.022, .022, .7, 8), woodD); h.rotation.z = Math.PI / 2 + .22; h.position.set(1.0, .9, s * .34); cart.add(h);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .14, 8), dark); grip.rotation.z = Math.PI / 2 + .22; grip.position.set(1.4, .99, s * .34); cart.add(grip); }
    // buckets of flowers: on the tray and the shelf, bunches seated in the water
  const spots = []; for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) spots.push([-.15 + i * .25, .77, -.27 + j * .27, .1]);
  for (let j = 0; j < 3; j++) spots.push([-.5, 1.205, -.27 + j * .27, .085]);
  spots.forEach(([x, y, z, r], n) => {
    const bk = new THREE.Mesh(new THREE.CylinderGeometry(r, r * .8, r * 1.9, 14, 1, true), toon(0xa9adb1, { side: THREE.DoubleSide })); bk.position.set(x, y + r * .95, z); cart.add(bk);
    const water = new THREE.Mesh(new THREE.CircleGeometry(r * .95, 14), toon(0x3a3f44)); water.rotation.x = -Math.PI / 2; water.position.set(x, y + r * 1.6, z); cart.add(water);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(r, .008, 5, 16), dark); rim.rotation.x = Math.PI / 2; rim.position.set(x, y + r * 1.9, z); cart.add(rim);
    const top = y + r * 1.9, accent = n % 5 === 2;
    for (let k = 0; k < 6; k++) { const a = k * 1.05 + n, ox = Math.cos(a) * r * .5, oz = Math.sin(a) * r * .5, hgt = .14 + (k % 3) * .04;
      const st = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, hgt + r, 4), stem); st.position.set(x + ox * .6, top - r * .5 + hgt / 2, z + oz * .6); st.rotation.set(oz * 2, 0, -ox * 2); cart.add(st);
      const fl = new THREE.Group(); fl.position.set(x + ox * 1.1, top + hgt - .01, z + oz * 1.1); cart.add(fl);
      const col = accent && k % 2 ? GREEN : (n + k) % 4 === 0 ? 0xbdbdbd : 0xf3f3f3;
      for (let p = 0; p < 5; p++) { const pe = new THREE.Mesh(new THREE.SphereGeometry(.026, 6, 5), toon(col)); pe.position.set(Math.cos(p * 1.26) * .028, 0, Math.sin(p * 1.26) * .028); pe.scale.y = .55; fl.add(pe); }
      const c = new THREE.Mesh(new THREE.SphereGeometry(.016, 6, 5), toon(INK)); c.position.y = .008; fl.add(c); } });
  const c = document.createElement('canvas'); c.width = 256; c.height = 96; const x = c.getContext('2d'); x.fillStyle = '#ece7da'; x.fillRect(0, 0, 256, 96); x.strokeStyle = '#111'; x.lineWidth = 6; x.strokeRect(5, 5, 246, 86); x.fillStyle = '#111'; x.font = '30px Limelight, serif'; x.textAlign = 'center'; x.fillText("Vera's Flowers", 128, 44); x.font = '18px "Special Elite", monospace'; x.fillText('posies 2d', 128, 74);
  const sign = new THREE.Mesh(new THREE.BoxGeometry(.6, .24, .02), [toon(0xece7da), toon(0xece7da), toon(0xece7da), toon(0xece7da), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c) }), toon(0xece7da)]); sign.position.set(0, .89, .455); cart.add(sign);
  cart.traverse(o => o.isMesh && (o.castShadow = true));
  return cart;
}
const vera = toonPerson('vera');
vera.g.position.set(-8, 0, -6); scene.add(vera.g); circles.push([-8, -6, .6], [-9.4, -6.9, 1]);
{ const fc = flowerCart(); fc.position.set(-9.4, 0, -6.9); fc.rotation.y = .5; scene.add(fc); bakeVC(fc); }
const PED_KEYS = ['trench', 'lady', 'newsboy', 'gent', 'scarfgirl', 'bobby'];


/* ---------- Palace Pier entrance ---------- */
function pierEntrance() {
  const A = SF.pa; if (!A) return;
  const white = toon(0xeae6dc, { emissive: 0xffe9c0, emissiveIntensity: .12 }), iron = toon(0x1f1f1f), roofM = toon(0x6d7377), slate = toon(0x4c5257), warm = new THREE.MeshBasicMaterial({ color: 0xffe3a0 });
  const root = new THREE.Group(); root.userData.noDrop = true; scene.add(root);
  const grp = (s, h, ry = A.ry) => { const g = new THREE.Group(); const [x, z] = A.P(s, h); g.position.set(x, 0, z); g.rotation.y = ry; root.add(g); return g; };
  const add = (geo, m, x, y, z, par) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; par.add(o); return o; };
  const bulbs = []; const bulbW = (g, x, y, z) => { const v = new THREE.Vector3(x, y, z); g.updateMatrixWorld(true); v.applyMatrix4(g.matrixWorld); bulbs.push(v); };
  // octagonal kiosks with domed roofs at the ends of the crescent (the old Aquarium kiosks)
  const octKiosk = (s, h) => { const g = grp(s, h); add(new THREE.CylinderGeometry(2.1, 2.2, 3.4, 8), white, 0, 1.7, 0, g); add(new THREE.CylinderGeometry(2.35, 2.35, .3, 8), iron, 0, 3.5, 0, g);
    add(new THREE.LatheGeometry([[0, 3.2], [.35, 3], [1.1, 2.3], [1.8, 1.3], [2.3, .4], [2.4, .05], [0, .05]].map(([r, y]) => new THREE.Vector2(r, y)), 24), toon(0xd8d3c8), 0, 3.6, 0, g); add(new THREE.ConeGeometry(.12, 1.4, 6), iron, 0, 7.4, 0, g);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + Math.PI / 8, w = add(new THREE.PlaneGeometry(1.1, 1.4), new THREE.MeshBasicMaterial({ color: 0xf2cf86, side: THREE.DoubleSide }), Math.sin(a) * 2.1, 2.0, Math.cos(a) * 2.1, g); w.rotation.y = a; }
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; bulbW(g, Math.cos(a) * 2.4, 3.75, Math.sin(a) * 2.4); }
    const [x, z] = A.P(s, h); circles.push([x, z, 2.4]); };
  // stalls round the crescent, facing into the forecourt
  const awn = canvasTex(64, 32, (c, w, h) => { for (let k = 0; k < 8; k++) { c.fillStyle = k % 2 ? '#efe9dc' : '#3f4a46'; c.fillRect(k * 8, 0, 8, h); } }), am = toon(0xffffff, { map: awn, side: THREE.DoubleSide });
  const SN = ['ROCK', 'WHELKS', 'POSTCARDS', 'TEAS', 'CIGARS', 'ICES', 'PHOTOS', 'CANDY'];
  let sn = 0; for (const [s, h] of [[A.sMax + 7, -1], [A.sMax + 11, -1], [A.sMax + 15, -1], [A.sMax + 7, 1], [A.sMax + 11, 1], [A.sMax + 15, 1]].map(([s, sg]) => [s, sg * (A.R - 1.2)])) { const g = grp(s, h, 0); const [x, z] = A.P(s, h), [cx, cz] = A.P(s, 0); g.rotation.y = Math.atan2(cx - x, cz - z);
    g.add(regencyStall(SN[sn++ % SN.length], sn % 2 ? '#3f6e68' : '#b3261e')); circles.push([x, z, 1.9]); }
  // festoons strung across the forecourt between the stalls
  for (const sv of [A.sMax + 9, A.sMax + 13, A.sMax + 17]) { const [ax, az] = A.P(sv, -(A.R - .9)), [bx, bz] = A.P(sv, A.R - .9); for (let k = 0; k <= 18; k++) { const t = k / 18; bulbs.push(new THREE.Vector3(ax + (bx - ax) * t, 4.6 - Math.sin(t * Math.PI) * 1.1, az + (bz - az) * t)); } }
  const bm = new THREE.InstancedMesh(new THREE.SphereGeometry(.09, 8, 6), warm, bulbs.length), m4 = new THREE.Matrix4(); bulbs.forEach((v, i) => { m4.makeTranslation(v.x, v.y, v.z); bm.setMatrixAt(i, m4); }); root.add(bm);
  PIER_ENTR.x = A.P(A.sC, 0)[0]; PIER_ENTR.z = A.P(A.sC, 0)[1];
}



/* ---------- the Palace Pier: deck, railings, lamps and festoons, kiosks, the Palace of Fun, helter-skelter ---------- */
// ---- the entrance, as in the concept: the pier starts straight off the pavement under a white cast-iron arch with the name in bulbs, a clock on top and a flag either side;
    //      an octagonal kiosk with a copper dome each side (rock and sweets, tickets), turquoise lamp standards at the corners, and empty turnstiles under the arch
// tall arched windows built onto both long sides of a hall: moulded surrounds, lit glass with glazing bars, a keystone,
// pilasters between, a cornice at the top and a plinth. Skips the bays nearer the ends than endGap (towers stand there)
function builtWindows(par, add, wd, ln, top, endGap, pitch) {
  const R = .85, SILL = 1.1, SPR = Math.min(3.7, top - 2.6), n = Math.max(1, Math.floor((ln - 6) / pitch)), step = (ln - 6) / n;
  const ring = new THREE.Shape(); ring.moveTo(-R - .22, SILL - .12); ring.lineTo(R + .22, SILL - .12); ring.lineTo(R + .22, SPR); ring.absarc(0, SPR, R + .22, 0, Math.PI, false); ring.lineTo(-R - .22, SILL - .12);
  const rh = new THREE.Path(); rh.moveTo(-R, SILL); rh.lineTo(-R, SPR); rh.absarc(0, SPR, R, Math.PI, 0, true); rh.lineTo(R, SILL); rh.lineTo(-R, SILL); ring.holes.push(rh);
  const ringG = new THREE.ExtrudeGeometry(ring, { depth: .18, bevelEnabled: false, curveSegments: 12 });
  const gl = new THREE.Shape(); gl.moveTo(-R, SILL); gl.lineTo(R, SILL); gl.lineTo(R, SPR); gl.absarc(0, SPR, R, 0, Math.PI, false); gl.lineTo(-R, SILL); const glG = new THREE.ShapeGeometry(gl, 12); glG.translate(0, 0, .02);
  const glassM = new THREE.MeshBasicMaterial({ color: 0xf2d59a }), barM = toon(0x2a2a2a), surM = toon(0xf4f1ea, { detail: 'paint' });
  for (const sd of [-1, 1]) { const face = new THREE.Group(); face.position.set(sd * wd / 2, 0, 0); face.rotation.y = sd * Math.PI / 2; par.add(face);
    for (let k = 0; k <= n; k++) { const zz = -ln / 2 + 3 + k * step, x = sd > 0 ? -zz : zz;
      if (Math.abs(zz) > ln / 2 - endGap) continue;
      add(ringG, surM, x, 0, 0, face); add(glG, glassM, x, 0, 0, face);
      add(new THREE.BoxGeometry(.07, SPR + R - SILL, .05), barM, x, (SILL + SPR + R) / 2, .06, face); for (const yy of [SILL + 1.0, SILL + 2.0, SPR]) if (yy <= SPR) add(new THREE.BoxGeometry(2 * R, .06, .05), barM, x, yy, .06, face);
      add(new THREE.BoxGeometry(.38, .2, .35), surM, x, SPR + R + .2, .12, face);
      if (k < n && Math.abs(zz + step / 2) < ln / 2 - endGap + 1) add(new THREE.BoxGeometry(.5, top - .6, .3), surM, x + (sd > 0 ? -step / 2 : step / 2), (top - .6) / 2 + .3, .15, face); }
    add(new THREE.BoxGeometry(ln - .4, .35, .5), surM, 0, top, .25, face); add(new THREE.BoxGeometry(ln - .4, .5, .25), toon(0xc9c4b8, { detail: 'stone' }), 0, .25, .12, face); } }
// a built end wall in place of a painted one: a lit arched double doorway in a deep moulded reveal, steps, and arched windows either side
function builtEnd(par, add, wd, zFace, dir, top) {
  const surM = toon(0xf4f1ea, { detail: 'paint' }), barM = toon(0x2a2a2a), glassM = new THREE.MeshBasicMaterial({ color: 0xf2d59a }), woodM = toon(0x5a3a22, { detail: 'wood' }), stoneM = toon(0xd6d0c2, { detail: 'stone' });
  const g = new THREE.Group(); g.position.set(0, 0, zFace); g.rotation.y = dir > 0 ? 0 : Math.PI; par.add(g);
  const arch = (R, H, t, d) => { const sh = new THREE.Shape(); sh.moveTo(-R - t, 0); sh.lineTo(R + t, 0); sh.lineTo(R + t, H - R); sh.absarc(0, H - R, R + t, 0, Math.PI, false); sh.lineTo(-R - t, 0);
    const h = new THREE.Path(); h.moveTo(-R, 0); h.lineTo(-R, H - R); h.absarc(0, H - R, R, Math.PI, 0, true); h.lineTo(R, 0); h.lineTo(-R, 0); sh.holes.push(h); return new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false, curveSegments: 12 }); };
  const pane = (R, H) => { const sh = new THREE.Shape(); sh.moveTo(-R, 0); sh.lineTo(R, 0); sh.lineTo(R, H - R); sh.absarc(0, H - R, R, 0, Math.PI, false); sh.lineTo(-R, 0); return new THREE.ShapeGeometry(sh, 12); };
  // the doorway
  const R = 1.3, H = Math.min(4.4, top - 1.4); add(arch(R, H, .35, .5), surM, 0, .32, 0, g);
  for (const sx of [-1, 1]) { add(new THREE.BoxGeometry(R - .05, H - R - .1, .08), woodM, sx * R / 2, .32 + (H - R - .1) / 2, .05, g); add(new THREE.PlaneGeometry(R - .45, H - R - 1.1), glassM, sx * R / 2, .32 + (H - R) / 2 + .2, .1, g); }
  add(new THREE.CircleGeometry(R - .05, 16, 0, Math.PI), glassM, 0, .32 + H - R, .04, g);
  for (let st = 0; st < 2; st++) add(new THREE.BoxGeometry(2 * R + 1.6 - st * .5, .16, 1.0 - st * .4), stoneM, 0, .08 + st * .16, (1.0 - st * .4) / 2, g);
  // windows either side of it
  const wR = .75, wH = Math.min(4.2, top - 2.2); for (let x = R + 2.2; x < wd / 2 - 1.6; x += 2.6) for (const sx of [-1, 1]) { const X = sx * x; add(arch(wR, wH, .2, .18), surM, X, 1.1, 0, g); add(pane(wR, wH), glassM, X, 1.1, .02, g);
    add(new THREE.BoxGeometry(.06, wH, .05), barM, X, 1.1 + wH / 2, .06, g); for (const yy of [1.1 + wH * .35, 1.1 + wH * .7]) add(new THREE.BoxGeometry(2 * wR, .06, .05), barM, X, yy, .06, g); }
  add(new THREE.BoxGeometry(wd - .4, .35, .45), surM, 0, top, .22, g); add(new THREE.BoxGeometry(wd - .4, .45, .2), stoneM, 0, .22, .1, g); }
// a kentia palm in a brass pot: a rolled rim, dark soil, slim stems and long arching fronds of narrow leaflets that droop at the tips
const PALM = {};
function pottedPalm(seed = 1) {
  if (!PALM.leaf) { const t = canvasTex(64, 256, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = '#2f5a2a'; c.lineWidth = 3; c.beginPath(); c.moveTo(w / 2, h); c.lineTo(w / 2, 0); c.stroke();
      for (let y = 8; y < h - 6; y += 9) { const L = (w / 2 - 3) * Math.sin(Math.PI * (1 - y / h) * .9 + .15), sh = 34 + (y % 18) * .6; for (const sd of [-1, 1]) { c.fillStyle = `hsl(115, 38%, ${sh}%)`; c.beginPath(); c.moveTo(w / 2, y); c.quadraticCurveTo(w / 2 + sd * L * .6, y - 2, w / 2 + sd * L, y + 9); c.quadraticCurveTo(w / 2 + sd * L * .55, y + 3, w / 2, y + 3); c.fill(); } } });
    PALM.leaf = toon(0xffffff, { map: t, alphaTest: .45, side: THREE.DoubleSide }); PALM.stem = toon(0x4d5f2c); PALM.brass = toon(0xc9a24a); PALM.soil = toon(0x2a1c12); }
  const g = new THREE.Group(), r = n => Math.abs(Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453) % 1;
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  add(new THREE.CylinderGeometry(.3, .22, .5, 20), PALM.brass, 0, .25, 0); add(new THREE.TorusGeometry(.3, .03, 8, 24), PALM.brass, 0, .5, 0).rotation.x = Math.PI / 2; add(new THREE.CylinderGeometry(.24, .26, .06, 16), PALM.brass, 0, .03, 0);
  add(new THREE.CylinderGeometry(.27, .27, .02, 16), PALM.soil, 0, .47, 0);
  for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2 + r(k) * .5, lean = .25 + r(k + 20) * .35, len = .9 + r(k + 40) * .5, h0 = .5;
    // the stem
    const sl = .35 + r(k + 60) * .35, st = add(new THREE.CylinderGeometry(.012, .016, sl, 5), PALM.stem, Math.sin(a) * Math.sin(lean) * sl / 2, h0 + Math.cos(lean) * sl / 2, Math.cos(a) * Math.sin(lean) * sl / 2); st.rotation.set(Math.cos(a) * lean, 0, -Math.sin(a) * lean);
    // the frond: a strip of leaflets that rises and then droops, bent along its length
    const geo = new THREE.PlaneGeometry(.34, len, 1, 10), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const u = (p.getY(i) + len / 2) / len, out = u * len * .85, up = Math.sin(u * Math.PI * .75) * len * .45 - u * u * len * .35; p.setXYZ(i, p.getX(i) * (1 - u * .35), up, out); }
    geo.computeVertexNormals(); const fr = new THREE.Mesh(geo, PALM.leaf); const bx = Math.sin(a) * Math.sin(lean) * sl, bz = Math.cos(a) * Math.sin(lean) * sl; fr.position.set(bx, h0 + Math.cos(lean) * sl, bz); fr.rotation.y = a; fr.rotation.z = (r(k + 80) - .5) * .5; g.add(fr); }
  return g; }
// a Regency seaside kiosk for the pier: cream panelling between white pilasters, a frieze with the trade painted on it, a moulded
// cornice and a bowed verdigris roof with finials, a striped awning over a lit serving hatch. Panelled all round, so no side is a blank box
const RSTALL = {};
function regencyStall(name, stripe = '#b3261e') {
  if (!RSTALL.m) { RSTALL.m = { cream: toon(0xefe6cf, { detail: 'paint' }), white: toon(0xf6f3ec, { detail: 'paint' }), turq: toon(0x81c0bb, { detail: 'paint' }), roof: toon(0x5f9a8e, { detail: 'paint' }), wood: toon(0x6a4a30, { detail: 'wood' }), gold: toon(0xd9b45a), lit: new THREE.MeshBasicMaterial({ color: 0xf2cf86 }), dark: toon(0x2a2a2a) }; }
  const M = RSTALL.m, g = new THREE.Group(), W = 3.2, D = 1.8, H = 2.75;
  const A = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  A(new THREE.BoxGeometry(W + .2, .18, D + .2), M.turq, 0, .09, 0);
  // walls: back and sides full height, the front only to counter height
  A(new THREE.BoxGeometry(W, H, .1), M.cream, 0, .18 + H / 2, -D / 2 + .05);
  for (const sx of [-1, 1]) A(new THREE.BoxGeometry(.1, H, D), M.cream, sx * (W / 2 - .05), .18 + H / 2, 0);
  A(new THREE.BoxGeometry(W, 1.0, .1), M.cream, 0, .68, D / 2 - .05);
  A(new THREE.BoxGeometry(W + .3, .08, .45), M.wood, 0, 1.22, D / 2 + .05);
  // raised panel mouldings, outside every face
  const panel = (w, h, x, y, z, ry) => { const p = new THREE.Group(); p.position.set(x, y, z); p.rotation.y = ry; g.add(p); for (const [a, b, px, py] of [[w, .05, 0, h / 2], [w, .05, 0, -h / 2], [.05, h, w / 2, 0], [.05, h, -w / 2, 0]]) { const o = new THREE.Mesh(new THREE.BoxGeometry(a, b, .04), M.white); o.position.set(px, py, 0); p.add(o); } };
  for (const x of [-.75, .75]) { panel(1.2, .6, x, .68, D / 2 + .02, 0); panel(1.2, 1.9, x, 1.45, -D / 2 - .02, Math.PI); }
  for (const sx of [-1, 1]) panel(1.3, 1.9, sx * (W / 2 + .02), 1.45, 0, sx * Math.PI / 2);
  // the lit hatch: warm light inside, a shelf of jars
  A(new THREE.PlaneGeometry(W - .3, H - 1.1), M.lit, 0, 1.95, -D / 2 + .11);
  for (let k = 0; k < 6; k++) A(new THREE.CylinderGeometry(.07, .07, .2, 8), M.gold, -1.1 + k * .44, 1.62, -D / 2 + .3);
  // pilasters with caps at the four corners
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { A(new THREE.BoxGeometry(.24, H + .05, .24), M.white, sx * (W / 2), .18 + H / 2, sz * (D / 2)); A(new THREE.BoxGeometry(.34, .12, .34), M.white, sx * (W / 2), .18 + H + .06, sz * (D / 2)); A(new THREE.BoxGeometry(.32, .1, .32), M.white, sx * (W / 2), .23, sz * (D / 2)); }
  // frieze with the trade on it, cornice above
  const FY = .18 + H + .33; A(new THREE.BoxGeometry(W + .3, .5, D + .3), M.cream, 0, FY, 0); A(new THREE.BoxGeometry(W + .6, .12, D + .6), M.white, 0, FY + .31, 0); A(new THREE.BoxGeometry(W + .4, .06, D + .4), M.white, 0, FY - .27, 0);
  const tx = canvasTex(320, 48, (c, w, h) => { c.fillStyle = '#16120e'; c.fillRect(0, 0, w, h); c.strokeStyle = '#d9b45a'; c.lineWidth = 3; c.strokeRect(4, 4, w - 8, h - 8); c.fillStyle = '#ffd98a'; c.font = 'bold 28px Georgia, serif'; c.textAlign = 'center'; c.fillText(name, w / 2, 34); });
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(W - .2, .38), new THREE.MeshBasicMaterial({ map: tx })); sg.position.set(0, FY, D / 2 + .16); g.add(sg);
  // a bowed roof the long way, finials at the ends and the middle
  { const hd = (D + .6) / 2, pr = new THREE.Shape(); pr.moveTo(-hd, 0); pr.quadraticCurveTo(-hd * .35, .55, 0, .6); pr.quadraticCurveTo(hd * .35, .55, hd, 0); pr.lineTo(-hd, 0);
    const rg = new THREE.ExtrudeGeometry(pr, { depth: W + .6, bevelEnabled: false, curveSegments: 10 }); rg.translate(0, 0, -(W + .6) / 2); const rf = A(rg, M.roof, 0, FY + .37, 0); rf.rotation.y = Math.PI / 2; }
  for (const x of [-(W / 2 + .1), 0, W / 2 + .1]) { A(new THREE.ConeGeometry(.08, .32, 8), M.white, x, FY + (x ? .55 : 1.12), 0); A(new THREE.SphereGeometry(.08, 8, 6), M.gold, x, FY + (x ? .74 : 1.31), 0); }
  // striped awning over the hatch with a scalloped valance
  const awT = canvasTex(64, 40, (c, w, h) => { c.clearRect(0, 0, w, h); for (let k = 0; k < 8; k++) { c.fillStyle = k % 2 ? '#efe9dc' : stripe; c.fillRect(k * 8, 0, 8, 30); c.beginPath(); c.arc(k * 8 + 4, 30, 4, 0, Math.PI); c.fill(); } });
  const awM = toon(0xffffff, { map: awT, side: THREE.DoubleSide, alphaTest: .5 }); const aw = new THREE.Mesh(new THREE.PlaneGeometry(W + .1, .9), awM); aw.position.set(0, 2.62, D / 2 + .38); aw.rotation.x = -Math.PI / 2 + .9; g.add(aw);
  // the awning wraps round the front corners: a sloping cheek on each side, so it reads as one canopy from the side too
  for (const sx of [-1, 1]) { const ch = new THREE.Shape(); ch.moveTo(0, 0); ch.lineTo(.73, -.56); ch.lineTo(.73, -.68); ch.lineTo(0, -.12); ch.lineTo(0, 0); const cg = new THREE.ShapeGeometry(ch); const c = new THREE.Mesh(cg, toon(0xefe9dc, { side: THREE.DoubleSide })); c.position.set(sx * (W / 2 + .05), 2.9, D / 2 + .02); c.rotation.y = -Math.PI / 2; g.add(c); }
  return g; }
function pierMouth() { const PA = SF.pa; if (!PA) return; const archS = PA.sMax + 2.2, half = PA.R - 1.6, [ox, oz] = PA.P(archS, 0), E = new THREE.Group(); E.position.set(ox, 0, oz); E.rotation.y = PA.ry; E.userData.noDrop = true; scene.add(E); E.updateMatrixWorld(true);
      // the arch spans the whole width of the pier, carried on the two copper-domed kiosks at its ends
      const Wp = (x, z) => { const v = E.localToWorld(new THREE.Vector3(x, 0, z)); return [v.x, v.z]; };
      const white = toon(0xf2efe6, { detail: 'paint' }), turq = toon(0x81c0bb, { detail: 'paint' }), copper = toon(0xa8643a, { detail: 'paint' }), cream = toon(0xe8dfc8, { detail: 'paint' }), gold = toon(0xd9b45a), bulbM = new THREE.MeshBasicMaterial({ color: 0xffe2a0 }), litW = new THREE.MeshBasicMaterial({ color: 0xf6cf86 }), ink = toon(0x1c1c1c);
      const A = (geo, m, x, y, z, p = E) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; };
      const H = 6.4, ew = half * 2;
      const fl = canvasTex(96, 48, (c, w, h) => { c.fillStyle = '#1d3a6e'; c.fillRect(0, 0, w, h); c.strokeStyle = '#fff'; c.lineWidth = 10; c.beginPath(); c.moveTo(0, 0); c.lineTo(w, h); c.moveTo(w, 0); c.lineTo(0, h); c.stroke(); c.strokeStyle = '#c8102e'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, 0); c.lineTo(w, h); c.moveTo(w, 0); c.lineTo(0, h); c.stroke(); c.fillStyle = '#fff'; c.fillRect(w / 2 - 9, 0, 18, h); c.fillRect(0, h / 2 - 9, w, 18); c.fillStyle = '#c8102e'; c.fillRect(w / 2 - 5, 0, 10, h); c.fillRect(0, h / 2 - 5, w, 10); });
      for (const sx of [-1, 1]) { const px = sx * half;
        // the kiosk
        const K = new THREE.Group(); K.position.set(px, 0, 0); E.add(K);
        A(new THREE.CylinderGeometry(1.35, 1.4, 2.6, 8), cream, 0, 1.3, 0, K); A(new THREE.CylinderGeometry(1.45, 1.45, .2, 8), turq, 0, .1, 0, K); A(new THREE.CylinderGeometry(1.6, 1.6, .25, 8), turq, 0, 2.7, 0, K);
        const dome = A(new THREE.SphereGeometry(1.4, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), copper, 0, 2.8, 0, K); dome.scale.y = .75;
        for (let q = 0; q < 8; q++) { const a = q / 8 * Math.PI * 2 + Math.PI / 8, w = A(new THREE.PlaneGeometry(.75, 1.15), litW, Math.sin(a) * 1.33, 1.55, Math.cos(a) * 1.33, K); w.rotation.y = a; }
        const sg = canvasTex(256, 48, (c, w, h) => { c.fillStyle = '#f2ead4'; c.fillRect(0, 0, w, h); c.strokeStyle = '#2c6a66'; c.lineWidth = 3; c.strokeRect(3, 3, w - 6, h - 6); c.fillStyle = '#1c1c1c'; c.font = 'bold 22px Georgia'; c.textAlign = 'center'; c.fillText(sx < 0 ? 'BRIGHTON ROCK & SWEETS' : 'TICKETS · ADMISSION 2d', w / 2, 32); });
        for (const sz of [-1, 1]) { const s1 = A(new THREE.PlaneGeometry(1.6, .3), new THREE.MeshBasicMaterial({ map: sg }), 0, 2.45, sz * 1.37, K); if (sz < 0) s1.rotation.y = Math.PI; }
        circles.push([...Wp(px, 0), 1.5, 'hi']);
        // the arch post rises out of the kiosk's dome, a finial and the flag on top
        A(new THREE.CylinderGeometry(.22, .3, .5, 8), turq, px, 3.85, 0); A(new THREE.BoxGeometry(.36, H - 3.6, .36), white, px, 3.6 + (H - 3.6) / 2, 0);
        for (let y = 4.4; y < H - .3; y += .55) A(new THREE.BoxGeometry(.44, .06, .44), white, px, y, 0);
        A(new THREE.CylinderGeometry(.08, .22, .9, 8), white, px, H + .45, 0); A(new THREE.SphereGeometry(.14, 10, 8), gold, px, H + .95, 0);
        A(new THREE.CylinderGeometry(.03, .03, 2.4, 6), toon(0x2a2a2a), px, H + 2.1, 0);
        const flag = A(new THREE.PlaneGeometry(1.1, .55), new THREE.MeshBasicMaterial({ map: fl, side: THREE.DoubleSide }), px + sx * .56, H + 3.0, 0); flag.userData.dyn = true;
        // a turquoise lamp standard at the outer corner, beside the kiosk
        const LP = new THREE.Group(); LP.position.set(sx * (PA.R - .4), 0, -2.3); E.add(LP); A(new THREE.CylinderGeometry(.09, .16, 4.2, 8), turq, 0, 2.1, 0, LP); A(new THREE.BoxGeometry(.32, .45, .32), ink, 0, 4.45, 0, LP); A(new THREE.BoxGeometry(.24, .34, .24), bulbM, 0, 4.45, 0, LP); A(new THREE.ConeGeometry(.26, .22, 4), ink, 0, 4.8, 0, LP).rotation.y = Math.PI / 4;
        circles.push([...Wp(sx * (PA.R - .4), -2.3), .3, 'hi']); }
      // the lattice band from kiosk to kiosk, the name board in bulbs in the middle
      A(new THREE.BoxGeometry(ew, .24, .3), white, 0, H - .1, 0); A(new THREE.BoxGeometry(ew, .18, .3), white, 0, H - 2.4, 0);
      const BW = 13.5; for (let x = -half + .5; x < half - .3; x += .45) if (Math.abs(x) > BW / 2 + .1) { const sl = A(new THREE.BoxGeometry(.06, 2.2, .06), white, x, H - 1.25, 0); sl.rotation.z = (Math.round(x / .45) % 2 ? .45 : -.45); }
      const nameT = canvasTex(2048, 220, (c, w, h) => { c.fillStyle = '#16120e'; c.fillRect(0, 0, w, h); c.textAlign = 'center'; c.fillStyle = '#ffd98a'; c.font = 'bold 150px Georgia, serif'; c.fillText('BRIGHTON PALACE PIER', w / 2, 162);
        c.fillStyle = 'rgba(255,240,200,.95)'; for (let x = 18; x < w; x += 36) for (const y of [14, h - 14]) { c.beginPath(); c.arc(x, y, 7, 0, 7); c.fill(); } });
      for (const sz of [-1, 1]) { const nm = A(new THREE.PlaneGeometry(BW, 1.95), new THREE.MeshBasicMaterial({ map: nameT }), 0, H - 1.25, sz * .17); if (sz < 0) nm.rotation.y = Math.PI; }
      A(new THREE.BoxGeometry(BW + .3, 2.15, .3), ink, 0, H - 1.25, 0);
      // a scrolled crown over the middle with the clock in it
      { const sh = new THREE.Shape(); sh.moveTo(-4.2, 0); sh.quadraticCurveTo(-2.2, .2, -1.5, 1.3); sh.lineTo(1.5, 1.3); sh.quadraticCurveTo(2.2, .2, 4.2, 0); sh.lineTo(-4.2, 0);
        const cr = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: .24, bevelEnabled: false }), white); cr.position.set(0, H, -.12); cr.castShadow = true; E.add(cr);
        const CY = H + 1.75; A(new THREE.CylinderGeometry(1.12, 1.12, .34, 36), white, 0, CY, 0).rotation.x = Math.PI / 2;
        A(new THREE.SphereGeometry(.2, 10, 8), gold, 0, CY + 1.25, 0);
        const cl = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#16120e'; c.beginPath(); c.arc(256, 256, 256, 0, 7); c.fill(); c.fillStyle = '#f6efdc'; c.beginPath(); c.arc(256, 256, 228, 0, 7); c.fill();
          c.strokeStyle = '#1c1c1c'; c.lineWidth = 4; c.beginPath(); c.arc(256, 256, 214, 0, 7); c.stroke(); c.fillStyle = '#1c1c1c'; c.font = 'bold 50px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
          ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((t, k) => { const a = k / 12 * Math.PI * 2 - Math.PI / 2; c.fillText(t, 256 + Math.cos(a) * 172, 256 + Math.sin(a) * 172); });
          for (let k = 0; k < 60; k++) { const a = k / 60 * Math.PI * 2; c.lineWidth = k % 5 ? 2 : 5; c.beginPath(); c.moveTo(256 + Math.cos(a) * 200, 256 + Math.sin(a) * 200); c.lineTo(256 + Math.cos(a) * 212, 256 + Math.sin(a) * 212); c.stroke(); }
          c.lineCap = 'round'; c.lineWidth = 16; c.beginPath(); c.moveTo(256, 256); c.lineTo(256 + 88, 256 - 52); c.stroke(); c.lineWidth = 10; c.beginPath(); c.moveTo(256, 256); c.lineTo(256 - 14, 256 - 150); c.stroke(); c.beginPath(); c.arc(256, 256, 14, 0, 7); c.fill(); });
        for (const sz of [-1, 1]) { const f = A(new THREE.CircleGeometry(1.05, 40), new THREE.MeshBasicMaterial({ map: cl, color: 0xfff4dc }), 0, CY, sz * .18); if (sz < 0) f.rotation.y = Math.PI; } }
      // empty turnstiles under the arch, a gap left down the middle to walk through
      for (const tx of [-6.3, -3.3, 3.3, 6.3]) { A(new THREE.BoxGeometry(.5, 1.0, .5), toon(0x5a3a22, { detail: 'wood' }), tx, .5, 0); for (let k = 0; k < 3; k++) { const arm = A(new THREE.BoxGeometry(.7, .04, .04), white, tx + .1, .85, 0); arm.rotation.y = k * 2.09; }
        circles.push([...Wp(tx, 0), .45, 'hi']); }
      const EL = new THREE.PointLight(0xffd59a, 10, 18, 1.5); const [lx, lz] = Wp(0, -1.5); EL.position.set(lx, 4.5, lz); EL.userData.noDrop = true; scene.add(EL); bakeStatic(E);
      }
function pierFull() {
  const P = piers.find(p => p.length > 40) || piers[0]; if (!P) return;
  const G = new THREE.Group(); scene.add(G);
  const white = toon(0xece8de), iron = toon(0x1f1f1f), roofM = toon(0xd8d3c8), warm = new THREE.MeshBasicMaterial({ color: 0xffe3a0 });
  const add = (geo, m, x, y, z, par = G) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; par.add(o); return o; };
  let minz = 1e9, maxz = -1e9; for (const [, z] of P) { minz = Math.min(minz, z); maxz = Math.max(maxz, z); }
  // slices across the deck
  const rows = []; for (let z = minz + 1; z < maxz - 1; z += 2) { let xl = null, xr = null; for (let x = 380; x < 560; x += .5) if (pip(x, z, P)) { if (xl === null) xl = x; xr = x; } if (xl !== null) rows.push([z, xl, xr]); }
  const A = SF.pa, rowAt = sv => { const zt = A ? A.P(sv, 0)[1] : minz; let best = rows[0]; for (const r of rows) if (Math.abs(r[0] - zt) < Math.abs(best[0] - zt)) best = r; return best; };
  const inland = (x, z) => { let b = null, bd = 1e18; for (const e of SF.wall) { const dd = (e[0] - x) ** 2 + (e[1] - z) ** 2; if (dd < bd) { bd = dd; b = e; } } return !!b && bd < 900 && (x - b[0]) * b[5] + (z - b[1]) * b[6] > .2; };
  const overBeach = (x, z) => { for (const [dx, dz] of [[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2], [.85, .85], [-.85, .85], [.85, -.85], [-.85, -.85]]) { const px = x + dx, pz = z + dz; if (!pip(px, pz, P) && !inland(px, pz)) return true; } return false; };
  const stairGap = () => false;
  // planked deck
  // weathered deck boards: each one its own tone of salt-greyed oak, grain running along it, butt joints staggered, a dark gap and a pair of nail heads at every joist
  const plank = canvasTex(512, 512, (c, w, h) => { let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    c.fillStyle = '#2a241e'; c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) { let x = -((y * 13) % 140);
      while (x < w) { const L = 130 + rnd() * 120, t = rnd(), r = 128 + t * 40, g = 112 + t * 32, b = 92 + t * 22;
        c.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`; c.fillRect(x + 1, y + 1, L - 2, 28);
        for (let k = 0; k < 14; k++) { const gy = y + 3 + rnd() * 24, a = .05 + rnd() * .12; c.strokeStyle = rnd() < .5 ? `rgba(40,30,20,${a})` : `rgba(230,220,200,${a * .7})`; c.lineWidth = .6 + rnd() * 1.2; c.beginPath(); c.moveTo(x + 2, gy); c.bezierCurveTo(x + L * .3, gy + (rnd() - .5) * 4, x + L * .7, gy + (rnd() - .5) * 4, x + L - 2, gy + (rnd() - .5) * 3); c.stroke(); }
        if (rnd() < .35) { c.fillStyle = 'rgba(50,38,26,.35)'; c.beginPath(); c.ellipse(x + 20 + rnd() * (L - 40), y + 8 + rnd() * 14, 4 + rnd() * 5, 2 + rnd() * 2, 0, 0, 6.3); c.fill(); }
        c.fillStyle = 'rgba(30,26,22,.8)'; for (const ny of [y + 8, y + 22]) for (const nx of [x + 6, x + L - 8]) c.fillRect(nx, ny, 2.4, 2.4);
        x += L; } } });
  plank.wrapS = plank.wrapT = THREE.RepeatWrapping; plank.repeat.set(1, 1); plank.anisotropy = 8;
  const deck = flatShape(P, .07, 0xffffff, { map: plank, detail: 'wood' }); deck.userData.noDrop = true; scene.add(deck);
  { const soff = flatShape(P, -.28, 0x8a7560, { map: plank, detail: 'wood' }); soff.userData.noDrop = true; scene.add(soff);
    const A2 = SF.pa; if (A2) { const jm = toon(0x4a3626, { detail: 'wood' }), J = [], Sg = [];
      for (let sv = A2.s0; sv < A2.sEnd - .5; sv += 1.6) { const w = A2.hw(sv) - .2; const [x, z] = A2.P(sv, 0); if (pip(x, z, P)) J.push([x, z, w]); }
      const jg = new THREE.BoxGeometry(1, .22, .18), ji = new THREE.InstancedMesh(jg, jm, J.length), Mj = new THREE.Matrix4(), Qj = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), A2.ry), Sj = new THREE.Vector3(), Pj = new THREE.Vector3();
      J.forEach(([x, z, w], i) => { Pj.set(x, -.4, z); Sj.set(w * 2, 1, 1); ji.setMatrixAt(i, Mj.compose(Pj, Qj, Sj)); }); ji.userData.noDrop = true; scene.add(ji); } }
  // fascia round the edge, and railings with posts
  const edges = [], keepE = P.map((a, k) => { const b = P[(k + 1) % P.length], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; return overBeach(mx, mz) && !stairGap(mx, mz) && !(SF.pa && ((mx - SF.pa.T[0]) * SF.pa.d[0] + (mz - SF.pa.T[1]) * SF.pa.d[1]) < SF.pa.sEdge(Math.max(-SF.pa.R, Math.min(SF.pa.R, (mx - SF.pa.T[0]) * SF.pa.p[0] + (mz - SF.pa.T[1]) * SF.pa.p[1]))) + .8 && Math.abs((mx - SF.pa.T[0]) * SF.pa.p[0] + (mz - SF.pa.T[1]) * SF.pa.p[1]) < SF.pa.R - .3); });
  P.forEach((a, k) => { if (keepE[k]) edges.push([a, P[(k + 1) % P.length]]); });
  // where a run of railing stops at the land, carry it on to meet the promenade railing on the sea wall
  for (let k = 0; k < P.length; k++) { const nk = (k + 1) % P.length; if (keepE[k] === keepE[nk]) continue; const v = P[nk];
    let bw = null, bd = 1e9; for (const e of SF.wall) { const d = Math.hypot(e[0] - v[0], e[1] - v[1]); if (d < bd) { bd = d; bw = e; } }
    if (bw && bd > .3 && bd < 7) edges.push([v, [bw[0], bw[1]]]); }
  const posts = [];
  // cast-iron lattice: scrolls and roundels between uprights, painted white, cut out so the sea shows through
  const latT = canvasTex(128, 104, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = '#f2efe6'; c.lineWidth = 5; c.lineCap = 'round';
    c.strokeRect(0, 3, w, h - 6); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, h); c.stroke();
    c.lineWidth = 4; c.beginPath(); c.arc(w / 2, h / 2, 22, 0, 7); c.stroke(); c.beginPath(); c.arc(w / 2, h / 2, 9, 0, 7); c.stroke();
    for (const [x, y, a0] of [[18, 22, 0], [w - 18, 22, Math.PI / 2], [w - 18, h - 22, Math.PI], [18, h - 22, -Math.PI / 2]]) { c.beginPath(); c.arc(x, y, 12, a0, a0 + Math.PI * 1.5); c.stroke(); }
    c.lineWidth = 3; c.beginPath(); c.moveTo(0, h / 2); c.lineTo(w / 2 - 22, h / 2); c.moveTo(w / 2 + 22, h / 2); c.lineTo(w, h / 2); c.moveTo(w / 2, 3); c.lineTo(w / 2, h / 2 - 22); c.moveTo(w / 2, h / 2 + 22); c.lineTo(w / 2, h - 3); c.stroke(); });
  latT.wrapS = THREE.RepeatWrapping; const latM = toon(0xffffff, { map: latT, alphaTest: .5, side: THREE.DoubleSide });
  for (const [a, b] of edges) { const len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < .2) continue; const ang = Math.atan2(b[0] - a[0], b[1] - a[1]), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    const f = add(new THREE.BoxGeometry(.25, .8, len + .1), white, mx, -.33, mz); f.rotation.y = ang;
    const r = add(new THREE.BoxGeometry(.1, .08, len + .05), white, mx, 1.08, mz); r.rotation.y = ang; const r2 = add(new THREE.BoxGeometry(.06, .06, len + .05), white, mx, .1, mz); r2.rotation.y = ang;
    const lg = new THREE.PlaneGeometry(len, .98), luv = lg.attributes.uv; for (let q = 0; q < luv.count; q++) luv.setX(q, luv.getX(q) * len / 1.2); const lp = add(lg, latM, mx, .6, mz); lp.rotation.y = ang + Math.PI / 2;
    for (let t = 0; t < len; t += 1.6) posts.push([a[0] + (b[0] - a[0]) * t / len, a[1] + (b[1] - a[1]) * t / len]); }
  { const pg = new THREE.CylinderGeometry(.045, .05, 1.1, 6); pg.translate(0, .55, 0); const pm = new THREE.InstancedMesh(pg, white, posts.length), m = new THREE.Matrix4(); posts.forEach(([x, z], i) => { m.makeTranslation(x, 0, z); pm.setMatrixAt(i, m); }); G.add(pm); }
  // lamp posts down both sides with festoons of bulbs between them
  const bulbs = [], lamps = [];
  const pastMouth = (x, z) => !A || (x - A.T[0]) * A.d[0] + (z - A.T[1]) * A.d[1] > A.sMax + 4;   // nothing stands in the way in under the arch
  for (let i = 0; i < rows.length; i += 7) { const [z, xl, xr] = rows[i]; for (const x of [xl + .7, xr - .7]) if (pastMouth(x, z)) lamps.push([x, z]); }
  for (const [x, z] of lamps) { add(new THREE.CylinderGeometry(.07, .12, 4.2, 8), iron, x, 2.1, z); add(new THREE.BoxGeometry(1.3, .06, .06), iron, x, 4.0, z); for (const s of [-.6, .6]) { add(new THREE.SphereGeometry(.2, 12, 10), warm, x + s, 4.25, z); } add(new THREE.ConeGeometry(.1, .5, 6), iron, x, 4.5, z); }
  const side = s => lamps.filter((_, i) => i % 2 === s);
  for (const L of [side(0), side(1)]) for (let i = 0; i < L.length - 1; i++) { const [ax, az] = L[i], [bx, bz] = L[i + 1]; for (let k = 0; k <= 10; k++) { const t = k / 10; bulbs.push([ax + (bx - ax) * t, 3.9 - Math.sin(t * Math.PI) * .9, az + (bz - az) * t]); } }
  // kiosks along the first stretch
  const kiosk = (x, z) => { const k = new THREE.Group(); k.position.set(x, 0, z); G.add(k); add(new THREE.CylinderGeometry(1.5, 1.6, 3, 8), white, 0, 1.5, 0, k); add(new THREE.CylinderGeometry(1.75, 1.75, .25, 8), iron, 0, 3.1, 0, k);
    add(new THREE.LatheGeometry([[0, 2.4], [.18, 2.2], [.35, 1.7], [.6, 1.05], [1.05, .55], [1.7, .22], [2.25, .14], [2.3, .04], [0, .04]].map(([r, y]) => new THREE.Vector2(r, y)), 8), toon(0x5d6267), 0, 3.2, 0, k); add(new THREE.ConeGeometry(.1, 1, 6), iron, 0, 5.8, 0, k);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .4, w = add(new THREE.PlaneGeometry(.8, 1.1), new THREE.MeshBasicMaterial({ color: 0xf2cf86, side: THREE.DoubleSide }), Math.sin(a) * 1.56, 1.9, Math.cos(a) * 1.56, k); w.rotation.y = a; }
    for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; bulbs.push([x + Math.cos(a) * 2.05, 3.3, z + Math.sin(a) * 2.05]); } circles.push([x, z, 1.8]); };
  // the Palace of Fun: a long hall with domed corner towers, halfway along
  // local-to-world helper for things built square to the pier
  const atS = (sv, h = 0) => { const g = new THREE.Group(); if (A) { const [x, z] = A.P(sv, h); g.position.set(x, 0, z); g.rotation.y = A.ry; } G.add(g); g.updateMatrixWorld(true); return g; };
  const lb = (g, x, y, z) => { const v = new THREE.Vector3(x, y, z).applyMatrix4(g.matrixWorld); bulbs.push([v.x, v.y, v.z]); };
  const solidL = (g, hw, hl) => { const pts = [[-hw, -hl], [hw, -hl], [hw, hl], [-hw, hl]].map(([x, z]) => { const v = new THREE.Vector3(x, 0, z).applyMatrix4(g.matrixWorld); return [v.x, v.z]; }); addSolid(area(pts) < 0 ? pts.reverse() : pts); };
  // a lit end elevation: a tall arched entrance flanked by arched windows under a pediment band
  const endFace = (doors) => canvasTex(512, 256, (c, w, h) => { c.fillStyle = '#ece8de'; c.fillRect(0, 0, w, h); c.fillStyle = '#d6d1c4'; c.fillRect(0, 0, w, 26); c.fillRect(0, h - 14, w, 14);
    const arch = (x0, wd, top, lit) => { c.fillStyle = lit; c.beginPath(); c.moveTo(x0, h - 14); c.lineTo(x0, top + wd / 2); c.arc(x0 + wd / 2, top + wd / 2, wd / 2, Math.PI, 0); c.lineTo(x0 + wd, h - 14); c.fill(); c.strokeStyle = '#1d1d1d'; c.lineWidth = 5; c.stroke();
      c.lineWidth = 3; c.beginPath(); c.moveTo(x0 + wd / 2, top + wd / 2); c.lineTo(x0 + wd / 2, h - 14); for (let y = top + wd / 2 + 26; y < h - 20; y += 30) { c.moveTo(x0, y); c.lineTo(x0 + wd, y); } c.stroke(); };
    if (doors) arch(w / 2 - 60, 120, 60, '#ffdf98'); for (const x0 of doors ? [40, 140, 312, 412] : [40, 150, 260, 370]) arch(x0, 60, 80, '#f4d48e');
    c.fillStyle = '#1d1d1d'; for (let x = 6; x < w; x += 24) c.fillRect(x, 30, 12, 6); });
  // the Palace of Fun (the old Winter Garden): a long arcaded hall on the wide middle section, domed turrets at the corners
  if (A) { const sv = (A.sWG0 + A.sWG1) / 2, ln = A.sWG1 - A.sWG0 - 6, wd = A.WGW * 2 - 14, hall = atS(sv); SF.arcadeAt = A.P(sv, 0);
    const win = canvasTex(256, 128, (c, w, h) => { c.fillStyle = '#e9e5db'; c.fillRect(0, 0, w, h); for (let k = 0; k < 4; k++) { const x0 = 12 + k * 62; c.fillStyle = '#f6dc9c'; c.beginPath(); c.moveTo(x0, 110); c.lineTo(x0, 50); c.arc(x0 + 19, 50, 19, Math.PI, 0); c.lineTo(x0 + 38, 110); c.fill(); c.strokeStyle = '#1d1d1d'; c.lineWidth = 4; c.stroke(); } c.fillStyle = '#c9c4b8'; c.fillRect(0, 0, w, 14); });
    win.wrapS = THREE.RepeatWrapping; win.repeat.set(ln / 12, 1); const wm = toon(0xffffff, { map: win, emissive: 0xffe0a0, emissiveIntensity: .35 }), em = toon(0xffffff, { map: endFace(true), emissive: 0xffe0a0, emissiveIntensity: .3 });
    const stucco = toon(0xe9e5db, { detail: 'plaster' }); add(new THREE.BoxGeometry(wd, 8, ln), [stucco, stucco, white, white, stucco, stucco], 0, 4, 0, hall); builtEnd(hall, add, wd, ln / 2, 1, 7.75);

    builtWindows(hall, add, wd, ln, 7.75, 4.6, 3);
    const vg = new THREE.CylinderGeometry(wd / 2, wd / 2, ln, 24, 1, true, -Math.PI / 2, Math.PI); vg.rotateX(-Math.PI / 2); const vault = add(vg, roofM, 0, 8, 0, hall); vault.scale.y = .3; vault.material = toon(0xd8d3c8, { side: THREE.DoubleSide });
    for (const ez of [-1, 1]) { const gab = add(new THREE.CircleGeometry(wd / 2 - .1, 24, 0, Math.PI), toon(0xece8de, { side: THREE.DoubleSide }), 0, 8, ez * (ln / 2 + .05), hall); gab.scale.y = .3;
      const sign = canvasTex(512, 96, (c, w, h) => { c.fillStyle = '#151515'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffe3a0'; c.font = 'bold 64px Georgia, serif'; c.textAlign = 'center'; c.fillText('PALACE OF FUN', w / 2, 70); });
      if (ez > 0) { add(new THREE.BoxGeometry(14, 2.2, .2), iron, 0, 9.4, ez * (ln / 2 + .35), hall); add(new THREE.PlaneGeometry(13.6, 1.9), new THREE.MeshBasicMaterial({ map: sign }), 0, 9.4, ez * (ln / 2 + .47), hall); }
      // a glazed canopy over the doors
      add(new THREE.BoxGeometry(10, .25, 2.4), roofM, 0, 4.6, ez * (ln / 2 + 1.2), hall); for (const sx of [-4.8, 4.8]) add(new THREE.BoxGeometry(.14, 4.6, .14), iron, sx, 2.3, ez * (ln / 2 + 2.3), hall);
      for (let k = 0; k <= 40; k++) lb(hall, -wd / 2 + wd * k / 40, 8.2, ez * (ln / 2 + .2));
      for (let k = 0; k <= 20; k++) { const a = Math.PI * k / 20; lb(hall, Math.cos(a) * (wd / 2 - .6), 8.3 + Math.sin(a) * (wd / 2 - .6) * .3, ez * (ln / 2 + .25)); } }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { if (sz < 0) continue; const t = new THREE.Group(); t.position.set(sx * (wd / 2 - 1.6), 0, sz * (ln / 2 - 1.6)); hall.add(t); add(new THREE.CylinderGeometry(2.2, 2.4, 11, 8), white, 0, 5.5, 0, t); add(new THREE.SphereGeometry(2.5, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), roofM, 0, 11, 0, t); add(new THREE.ConeGeometry(.12, 2.4, 6), iron, 0, 14.4, 0, t);
      for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; lb(hall, sx * (wd / 2 - 1.6) + Math.cos(a) * 2.55, 11, sz * (ln / 2 - 1.6) + Math.sin(a) * 2.55); } }

    // ---- the landward front, the one on every postcard: a white screen of trellis and round porthole windows between
    //      two square towers with pyramid caps and Union flags, the great gilt lettering arched over it all, and the
    //      ribbed grey dome rising behind
    { const fz = -ln / 2 - .35, FH = 10.5;
      const scr = canvasTex(1024, 512, (c, w, h) => { c.fillStyle = '#efebe1'; c.fillRect(0, 0, w, h);
        c.strokeStyle = '#d2ccbd'; c.lineWidth = 3; for (let x = -h; x < w; x += 26) { c.beginPath(); c.moveTo(x, h); c.lineTo(x + h, 0); c.moveTo(x, 0); c.lineTo(x + h, h); c.stroke(); }   // trellis
        c.fillStyle = '#e6e1d4'; c.fillRect(0, 0, w, 40); c.fillRect(0, h - 120, w, 120); c.fillStyle = '#1c1c1c'; for (let x = 8; x < w; x += 22) c.fillRect(x, 44, 10, 8);
        for (let k = 0; k < 5; k++) { const x = 130 + k * 191, y = 205; c.fillStyle = '#d8d2c4'; c.beginPath(); c.arc(x, y, 62, 0, 7); c.fill(); c.fillStyle = '#ffe4a6'; c.beginPath(); c.arc(x, y, 44, 0, 7); c.fill();
          c.strokeStyle = '#1c1c1c'; c.lineWidth = 6; c.beginPath(); c.arc(x, y, 44, 0, 7); c.stroke(); c.lineWidth = 3; c.beginPath(); c.moveTo(x - 44, y); c.lineTo(x + 44, y); c.moveTo(x, y - 44); c.lineTo(x, y + 44); c.stroke(); }
        // the arcade doors along the bottom, lit
        for (let k = 0; k < 7; k++) { const x0 = 40 + k * 138, top = h - 108; c.fillStyle = k === 3 ? '#ffd98c' : '#f4d08a'; c.beginPath(); c.moveTo(x0, h - 6); c.lineTo(x0, top + 30); c.arc(x0 + 30, top + 30, 30, Math.PI, 0); c.lineTo(x0 + 60, h - 6); c.fill(); c.strokeStyle = '#1c1c1c'; c.lineWidth = 4; c.stroke(); } });
      add(new THREE.BoxGeometry(wd - 6, FH, .5), toon(0xefebe1, { detail: 'plaster' }), 0, FH / 2, fz, hall);
      // built, not painted: a white trellis standing off the wall, five round porthole windows, a row of arched arcade doors,
      // and in the middle a grand entrance: columns, an entablature, a balcony over it, steps up to tall lit double doors
      { const W = wd - 6, F = fz - .25, ux = W / 1024, uy = FH / 512, out = (geo, m, x, y, dz, ry = Math.PI) => { const o = add(geo, m, x, y, F - dz, hall); o.rotation.y = ry; return o; };
        const surM = toon(0xf4f1ea, { detail: 'paint' }), barM = toon(0x2a2a2a), glassM = new THREE.MeshBasicMaterial({ color: 0xf6d896 }), doorGl = new THREE.MeshBasicMaterial({ color: 0xffd98c }), stoneM = toon(0xd6d0c2, { detail: 'stone' }), woodM = toon(0x5a3a22, { detail: 'wood' });
        // the trellis: a diamond lattice of thin white laths, 12 cm proud of the wall, between the cornice band and the doors
        { const tT = canvasTex(256, 256, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = '#f6f3ec'; c.lineWidth = 10; for (let x = -h; x < w + h; x += 64) { c.beginPath(); c.moveTo(x, h); c.lineTo(x + h, 0); c.moveTo(x, 0); c.lineTo(x + h, h); c.stroke(); } }); tT.wrapS = tT.wrapT = THREE.RepeatWrapping; tT.repeat.set(W / 3, (FH - 3.6) / 3);
          out(new THREE.PlaneGeometry(W - .4, FH - 3.6), toon(0xffffff, { map: tT, alphaTest: .5, side: THREE.DoubleSide }), 0, 2.6 + (FH - 3.6) / 2 - .05, .12); }
        // portholes
        for (let k = 0; k < 5; k++) { const x = (130 + k * 191 - 512) * ux, y = FH - 205 * uy, r = .82;
          out(new THREE.TorusGeometry(r + .1, .16, 10, 28), surM, -x, y, .16); out(new THREE.CircleGeometry(r, 28), glassM, -x, y, .06);
          out(new THREE.BoxGeometry(2 * r, .07, .06), barM, -x, y, .1); out(new THREE.BoxGeometry(.07, 2 * r, .06), barM, -x, y, .1); }
        // arched arcade doors along the bottom, either side of the entrance
        const dW = .62, dH = 2.0, ring = new THREE.Shape(); ring.moveTo(-dW - .16, 0); ring.lineTo(dW + .16, 0); ring.lineTo(dW + .16, dH); ring.absarc(0, dH, dW + .16, 0, Math.PI, false); ring.lineTo(-dW - .16, 0);
        const rh = new THREE.Path(); rh.moveTo(-dW, 0); rh.lineTo(-dW, dH); rh.absarc(0, dH, dW, Math.PI, 0, true); rh.lineTo(dW, 0); rh.lineTo(-dW, 0); ring.holes.push(rh); const ringG = new THREE.ExtrudeGeometry(ring, { depth: .18, bevelEnabled: false, curveSegments: 10 });
        const gl = new THREE.Shape(); gl.moveTo(-dW, 0); gl.lineTo(dW, 0); gl.lineTo(dW, dH); gl.absarc(0, dH, dW, 0, Math.PI, false); gl.lineTo(-dW, 0); const glG = new THREE.ShapeGeometry(gl, 10);
        for (let k = 0; k < 7; k++) { if (k === 3) continue; const x = (40 + k * 138 + 30 - 512) * ux; out(ringG, surM, -x, .05, 0); out(glG, doorGl, -x, .05, -.02); out(new THREE.BoxGeometry(.06, dH + dW, .05), barM, -x, (dH + dW) / 2 + .05, .04); out(new THREE.BoxGeometry(2 * dW, .06, .05), barM, -x, dH * .55, .04); }
        // the grand entrance
        { const EW = 3.2, EH = 4.2;
          for (let st = 0; st < 3; st++) out(new THREE.BoxGeometry(EW + 3.2 - st * .4, .16, .55 + (2 - st) * .45), stoneM, 0, .08 + st * .16, (.55 + (2 - st) * .45) / 2);
          for (const sx of [-1, 1]) { for (const cx of [EW / 2 + .45, EW / 2 + 1.15]) { out(new THREE.CylinderGeometry(.2, .23, EH, 14), surM, sx * cx, .48 + EH / 2, .9); out(new THREE.BoxGeometry(.55, .22, .55), surM, sx * cx, .48 + EH + .11, .9); out(new THREE.BoxGeometry(.55, .2, .55), stoneM, sx * cx, .58, .9); } }
          out(new THREE.BoxGeometry(EW + 3.4, .7, 1.3), surM, 0, .48 + EH + .57, .55);   // the entablature
          out(new THREE.BoxGeometry(EW + 3.8, .14, 1.5), surM, 0, .48 + EH + .99, .55);
          // a balcony on top of the porch, with a balustrade of little turned posts
          for (let b = -EW / 2 - 1.5; b <= EW / 2 + 1.5; b += .26) out(new THREE.CylinderGeometry(.045, .06, .6, 6), surM, b, .48 + EH + 1.36, 1.15);
          out(new THREE.BoxGeometry(EW + 3.4, .1, .14), surM, 0, .48 + EH + 1.7, 1.15);
          // the doorway: a deep arched reveal, tall double doors with lit glass, a fanlight
          const R = EW / 2, door = new THREE.Shape(); door.moveTo(-R - .3, 0); door.lineTo(R + .3, 0); door.lineTo(R + .3, EH - R); door.absarc(0, EH - R, R + .3, 0, Math.PI, false); door.lineTo(-R - .3, 0);
          const dh2 = new THREE.Path(); dh2.moveTo(-R, 0); dh2.lineTo(-R, EH - R); dh2.absarc(0, EH - R, R, Math.PI, 0, true); dh2.lineTo(R, 0); dh2.lineTo(-R, 0); door.holes.push(dh2);
          out(new THREE.ExtrudeGeometry(door, { depth: .45, bevelEnabled: false, curveSegments: 14 }), surM, 0, .48, 0);
          for (const sx of [-1, 1]) { out(new THREE.BoxGeometry(R - .06, EH - R - .1, .08), woodM, sx * R / 2, .48 + (EH - R - .1) / 2, .04); out(new THREE.PlaneGeometry(R - .5, EH - R - 1.2), doorGl, sx * R / 2, .48 + (EH - R) / 2 + .2, .09); }
          const fan = new THREE.CircleGeometry(R - .05, 18, 0, Math.PI); out(fan, glassM, 0, .48 + EH - R, .03);
          for (let k = 1; k < 6; k++) { const a = Math.PI * k / 6, bar = out(new THREE.BoxGeometry(.05, R, .05), barM, Math.cos(a) * R / 2, .48 + EH - R + Math.sin(a) * R / 2, .06); bar.rotation.z = a - Math.PI / 2; }
          // a lamp either side of the doors
          for (const sx of [-1, 1]) { out(new THREE.BoxGeometry(.3, .45, .3), barM, sx * (R + .75), 3.0, .3); out(new THREE.BoxGeometry(.22, .34, .22), glassM, sx * (R + .75), 3.0, .3); } } }
      add(new THREE.BoxGeometry(wd - 5.6, .5, .9), white, 0, FH + .25, fz, hall);
      // the towers: square, white, a tall arched opening near the top, cornice, pyramid cap, a little open lantern, flagpole
      const flagT = canvasTex(120, 60, (c, w, h) => { c.fillStyle = '#1d2f6b'; c.fillRect(0, 0, w, h); c.strokeStyle = '#f2efe6'; c.lineWidth = 12; c.beginPath(); c.moveTo(0, 0); c.lineTo(w, h); c.moveTo(w, 0); c.lineTo(0, h); c.stroke();
        c.strokeStyle = '#c8202e'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, 0); c.lineTo(w, h); c.moveTo(w, 0); c.lineTo(0, h); c.stroke(); c.fillStyle = '#f2efe6'; c.fillRect(w / 2 - 10, 0, 20, h); c.fillRect(0, h / 2 - 10, w, 20); c.fillStyle = '#c8202e'; c.fillRect(w / 2 - 6, 0, 12, h); c.fillRect(0, h / 2 - 6, w, 12); });
      const flagM = new THREE.MeshBasicMaterial({ map: flagT, side: THREE.DoubleSide }), lit = new THREE.MeshBasicMaterial({ color: 0xffe0a0 }), capM = toon(0xcfcac0);
      for (const sx of [-1, 1]) { const tx = sx * (wd / 2 - 2.2), tz = fz + 1.1, TH = 15;
        add(new THREE.BoxGeometry(3.6, TH, 3.6), white, tx, TH / 2, tz, hall);
        for (const [ox, oz, ry] of [[0, -1.82, Math.PI], [sx * 1.82, 0, sx * Math.PI / 2]]) { const o = add(new THREE.PlaneGeometry(1.2, 2.4), lit, tx + ox, TH - 2.4, tz + oz, hall); o.rotation.y = ry; const o2 = add(new THREE.PlaneGeometry(.8, 1.4), lit, tx + ox, TH - 7, tz + oz, hall); o2.rotation.y = ry; }
        add(new THREE.BoxGeometry(4.2, .4, 4.2), white, tx, TH + .2, tz, hall);
        for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(new THREE.BoxGeometry(.3, 1.6, .3), white, tx + a * 1.4, TH + 1.2, tz + b * 1.4, hall);
        const cap = add(new THREE.ConeGeometry(2.6, 2.2, 4), capM, tx, TH + 3.1, tz, hall); cap.rotation.y = Math.PI / 4;
        add(new THREE.CylinderGeometry(.06, .08, 6, 6), white, tx, TH + 6.6, tz, hall);
        const fl = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2), flagM); fl.position.set(tx + 1.25, TH + 8.8, tz); fl.userData.dyn = true; hall.add(fl); const ph = sx; FX.push(tt => { fl.rotation.y = Math.sin(tt * 1.7 + ph) * .25; });
        for (let k = 0; k < 12; k++) lb(hall, tx - 1.9 + (k % 6) * .76, TH + .45, tz - 2.15); }
      // the gilt lettering: BRIGHTON arched over PALACE PIER, outlined, with bulbs following the arch
      const let_ = canvasTex(1024, 420, (c, w, h) => { c.clearRect(0, 0, w, h); c.textAlign = 'center'; c.textBaseline = 'middle';
        const word = (txt, cy, R, size) => { c.font = `bold ${size}px Georgia, serif`; const span = .85; [...txt].forEach((ch, i) => { const a = -span / 2 + span * (i + .5) / txt.length; c.save(); c.translate(w / 2 + Math.sin(a) * R, cy + R - Math.cos(a) * R); c.rotate(a);
          c.lineWidth = 14; c.strokeStyle = '#6b1d12'; c.strokeText(ch, 0, 0); c.fillStyle = '#f0b43a'; c.fillText(ch, 0, 0); c.lineWidth = 2; c.strokeStyle = '#ffe9a8'; c.strokeText(ch, 0, -2); c.restore(); }); };
        word('BRIGHTON', 120, 900, 120);
        c.font = 'bold 128px Georgia, serif'; c.lineWidth = 14; c.strokeStyle = '#6b1d12'; c.strokeText('PALACE PIER', w / 2, 310); c.fillStyle = '#f0b43a'; c.fillText('PALACE PIER', w / 2, 310); });
      const LW = wd - 9, LH = LW * 420 / 1024, lp = add(new THREE.PlaneGeometry(LW, LH), new THREE.MeshBasicMaterial({ map: let_, transparent: true, alphaTest: .3, side: THREE.DoubleSide }), 0, FH + LH / 2 - .4, fz - .25, hall); lp.rotation.y = Math.PI;
      add(new THREE.BoxGeometry(LW * .9, .12, .12), iron, 0, FH + .7, fz - .1, hall);
      for (let k = 0; k <= 34; k++) { const a = -.45 + .9 * k / 34; lb(hall, Math.sin(a) * LW * .9, FH + LH - .2 - (1 - Math.cos(a)) * LW * .9 * .55, fz - .3); }
      // the dome behind, ribbed in lead-grey, with a lantern on top
      const ribs = canvasTex(256, 64, (c, w, h) => { c.fillStyle = '#7c8186'; c.fillRect(0, 0, w, h); c.fillStyle = '#5d6267'; for (let x = 0; x < w; x += 16) c.fillRect(x, 0, 4, h); });
      ribs.wrapS = THREE.RepeatWrapping; ribs.repeat.set(2, 1);
      const dR = Math.min(wd / 2 - 5, 6.5), dome = add(new THREE.SphereGeometry(dR, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), toon(0xffffff, { map: ribs }), 0, 8 + wd / 2 * .22, fz + dR + 2, hall); dome.scale.y = .6;
      add(new THREE.CylinderGeometry(.8, .95, 1.2, 12), white, 0, 8 + wd / 2 * .22 + dR * .6 + .5, fz + dR + 2, hall); add(new THREE.ConeGeometry(1, .9, 12), capM, 0, 8 + wd / 2 * .22 + dR * .6 + 1.5, fz + dR + 2, hall); }
    solidL(hall, wd / 2 + .8, ln / 2 + .2); }
  // the funfair at the end: helter-skelter and a carousel
  { const [z, xl, xr] = A ? rowAt(A.sH0 + 62) : rows[Math.max(0, rows.length - 16)], x = xl + (xr - xl) * .3;
    const h = new THREE.Group(); h.position.set(x, 0, z); G.add(h);
    add(new THREE.CylinderGeometry(1.6, 2.6, 15, 12), white, 0, 7.5, 0, h); add(new THREE.ConeGeometry(2.4, 4, 12), toon(0xb3261e), 0, 17, 0, h); add(new THREE.ConeGeometry(.12, 1.6, 6), iron, 0, 19.6, 0, h);
    const pts = []; for (let k = 0; k <= 120; k++) { const t = k / 120, a = t * Math.PI * 2 * 3.5, r = 2.7 + t * 1.2; pts.push(new THREE.Vector3(Math.cos(a) * r, 14.5 - t * 14, Math.sin(a) * r)); }
    const strip = canvasTex(256, 16, (c, w, hh) => { for (let k = 0; k < 16; k++) { c.fillStyle = k % 2 ? '#b3261e' : '#efe9dc'; c.fillRect(k * 16, 0, 16, hh); } }); strip.wrapS = THREE.RepeatWrapping; strip.repeat.set(30, 1);
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 400, .55, 8), toon(0xffffff, { map: strip }), 0, 0, 0, h); circles.push([x, z, 4.2]);
    for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2; bulbs.push([x + Math.cos(a) * 2.45, 15.1, z + Math.sin(a) * 2.45]); }
    const cx = xl + (xr - xl) * .72, c2 = new THREE.Group(); c2.position.set(cx, 0, z + 4); G.add(c2);
    add(new THREE.CylinderGeometry(5, 5, .5, 24), white, 0, .25, 0, c2); add(new THREE.CylinderGeometry(.35, .35, 5, 10), iron, 0, 2.7, 0, c2); add(new THREE.ConeGeometry(5.6, 2.6, 24), toon(0xb3261e), 0, 6.3, 0, c2);
    for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; add(new THREE.CylinderGeometry(.05, .05, 4.6, 6), toon(0xd9c27a), Math.cos(a) * 3.8, 2.8, Math.sin(a) * 3.8, c2); const hs = add(new THREE.BoxGeometry(.4, .8, 1.3), white, Math.cos(a) * 3.8, 1.6, Math.sin(a) * 3.8, c2); hs.rotation.y = -a; }
    for (let k = 0; k < 32; k++) { const a = k / 32 * Math.PI * 2; bulbs.push([cx + Math.cos(a) * 5.5, 5.1, z + 4 + Math.sin(a) * 5.5]); } circles.push([cx, z + 4, 5.2]); }
  for (let k = 0; k < P.length; k++) { const a = P[k], b = P[(k + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(L / .5);
    for (let t = 0; t <= n; t++) { const x = a[0] + (b[0] - a[0]) * t / n, z = a[1] + (b[1] - a[1]) * t / n; if (!overBeach(x, z) || stairGap(x, z)) continue; circles.push([x, z, .4, 'hi']); } }
  const free = (x, z, r) => !circles.some(([cx, cz, cr, lv]) => lv !== 'lo' && Math.hypot(x - cx, z - cz) < cr + r) && !solids.some(s => s.lvl !== 'lo' && x > s.minx - r && x < s.maxx + r && z > s.minz - r && z < s.maxz + r && pip(x, z, s.P));
  // the windscreen: a glazed spine down the middle of the neck in 4 m bays, roofed, with seats both sides, bowing out
  // every few bays into lozenge-shaped kiosks, and broken where the buildings stand
  const glassW = new THREE.MeshBasicMaterial({ color: 0xc9d6da, transparent: true, opacity: .22, side: THREE.DoubleSide, depthWrite: false }), canM = toon(0xd8d3c8, { side: THREE.DoubleSide });
  if (A) { const spans = [[A.sC + 20, A.sWG0 - 8], [A.sWG1 + 8, A.sH0 - 10]];
    for (const [s0, s1] of spans) { let bay = 0; for (let sv = s0; sv + 4 <= s1; sv += 4, bay++) { const [x, z] = A.P(sv + 2, 0); if (!free(x, z, 1.6)) continue;
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = A.ry; G.add(g);
      if (bay % 4 === 2) { const k = add(new THREE.BoxGeometry(2.6, 2.7, 2.6), white, 0, 1.35, 0, g); k.rotation.y = Math.PI / 4; const r = add(new THREE.ConeGeometry(2.2, 1.2, 4), roofM, 0, 3.3, 0, g);
        for (let q = 0; q < 4; q++) { const a = q * Math.PI / 2 + Math.PI / 4, w = add(new THREE.PlaneGeometry(1.2, 1.2), new THREE.MeshBasicMaterial({ color: 0xf2cf86, side: THREE.DoubleSide }), Math.sin(a) * 1.33, 1.7, Math.cos(a) * 1.33, g); w.rotation.y = a; }
        circles.push([x, z, 2.0]); continue; }
      add(new THREE.PlaneGeometry(.01, .01), white, 0, 0, 0, g);
      const gl = add(new THREE.PlaneGeometry(4, 2.0), glassW, 0, 1.5, 0, g); gl.rotation.y = Math.PI / 2;
      for (const dz of [-2, 2]) add(new THREE.BoxGeometry(.12, 2.9, .12), white, 0, 1.45, dz, g);
      add(new THREE.BoxGeometry(.16, .45, 4), white, 0, .22, 0, g); add(new THREE.BoxGeometry(.1, .1, 4), white, 0, 2.55, 0, g);
      const can = add(new THREE.CylinderGeometry(2.1, 2.1, 4.05, 16, 1, true, -Math.PI / 2, Math.PI), canM, 0, 2.6, 0, g); can.rotation.x = -Math.PI / 2; can.scale.z = .28;
      for (const sx of [-1, 1]) { const b = bench(); b.position.set(sx * .75, 0, 0); b.rotation.y = -sx * Math.PI / 2; g.add(b); }
      for (let q = 0; q <= 4; q++) { const [bx, bz] = A.P(sv + q, 2.05), [cx2, cz2] = A.P(sv + q, -2.05); bulbs.push([bx, 2.75, bz], [cx2, 2.75, cz2]); }
      const c0 = A.P(sv, -.25), c1 = A.P(sv + 4, -.25), c2 = A.P(sv + 4, .25), c3 = A.P(sv, .25); const sp = [c0, c1, c2, c3]; addSolid(area(sp) < 0 ? sp.reverse() : sp);
      for (const sx of [-1, 1]) { const [bx, bz] = A.P(sv + 2, sx * .9); circles.push([bx, bz, .55]); } } } }
  // tables and stools outside the tea kiosks on the pier head and by the Winter Garden
  if (A) { const tableM = toon(0x2a2a2a), seatM = toon(0x7a6450);
    const onDeck = (x, z) => [[1, 0], [-1, 0], [0, 1], [0, -1], [.7, .7], [-.7, -.7], [.7, -.7], [-.7, .7]].every(([a, b]) => pip(x + a * 1.3, z + b * 1.3, P));
    const spot = (sv, h) => { const [x, z] = A.P(sv, h); if (!free(x, z, 1.6) || !onDeck(x, z)) return; const t = new THREE.Group(); t.position.set(x, .07, z); G.add(t);
      add(new THREE.CylinderGeometry(.42, .42, .05, 14), white, 0, .74, 0, t); add(new THREE.CylinderGeometry(.04, .05, .72, 6), tableM, 0, .36, 0, t); add(new THREE.CylinderGeometry(.25, .3, .04, 10), tableM, 0, .02, 0, t);
      for (let q = 0; q < 3; q++) { const a = q * 2.09 + sv; add(new THREE.CylinderGeometry(.18, .18, .06, 10), seatM, Math.cos(a) * .8, .46, Math.sin(a) * .8, t); add(new THREE.CylinderGeometry(.03, .03, .44, 5), tableM, Math.cos(a) * .8, .22, Math.sin(a) * .8, t); }
      circles.push([x, z, 1.2]); };
    for (const sv of [A.sWG0 - 3, A.sWG1 + 3]) for (const h of [-6, 6]) spot(sv, h);
    for (let k = 0; k < 10; k++) spot(A.sH0 + 26 + (k % 5) * 4.5, (k < 5 ? -1 : 1) * (A.HW - 9)); }
  // benches along the rails, facing the deck
  for (let i = 6; i < rows.length - 30; i += 9) { const [z, xl, xr] = rows[i]; for (const [x, ry] of [[xl + 1.1, -Math.PI / 2], [xr - 1.1, Math.PI / 2]]) if (free(x, z, 1.4) && pastMouth(x, z)) { const b = bench(); b.position.set(x, .07, z); b.rotation.y = ry; G.add(b); circles.push([x, z, .9]); } }
  // the theatre at the seaward end: white, arched, an onion dome and four little minarets
  if (A) { const ln = 26, wd = Math.min(34, A.HW * 2 - 16), T = atS(A.sEnd - 19), cx = 0, z = 0; const bulbs0 = bulbs.length;
    { 
      const tw = canvasTex(256, 128, (c, w, h) => { c.fillStyle = '#ece8de'; c.fillRect(0, 0, w, h); for (let k = 0; k < 3; k++) { const x0 = 22 + k * 80; c.fillStyle = '#f2d391'; c.beginPath(); c.moveTo(x0, 118); c.lineTo(x0, 52); c.arc(x0 + 20, 52, 20, Math.PI, 0); c.lineTo(x0 + 40, 118); c.fill(); c.strokeStyle = '#1d1d1d'; c.lineWidth = 3; c.stroke(); } });
      tw.wrapS = THREE.RepeatWrapping; tw.repeat.set(ln / 10, 1); const twm = toon(0xffffff, { map: tw, emissive: 0xffe0a0, emissiveIntensity: .3 });
      const tem = toon(0xffffff, { map: endFace(true), emissive: 0xffe0a0, emissiveIntensity: .3 }); { const stucco = toon(0xece8de, { detail: 'plaster' }); add(new THREE.BoxGeometry(wd, 9, ln), [stucco, stucco, white, white, stucco, stucco], 0, 4.5, 0, T); builtEnd(T, add, wd, ln / 2, 1, 8.7); builtEnd(T, add, wd, -ln / 2, -1, 8.7); builtWindows(T, add, wd, ln, 8.7, 2.2, 3.3); } add(new THREE.BoxGeometry(wd + .8, .5, ln + .8), white, 0, 9.2, 0, T);
      // a low drum and a squat onion: the real one sits well down on the roof, not towering over it
      add(new THREE.CylinderGeometry(4.2, 4.2, 1.1, 20), white, 0, 9.95, 0, T);
      add(new THREE.LatheGeometry([[0, 0], [4.4, 0], [5.0, 1.6], [4.6, 3.4], [3.0, 5.2], [1.0, 6.6], [.2, 7.6], [0, 8.2]].map(([r, y]) => new THREE.Vector2(r, y)), 28), roofM, 0, 10.5, 0, T).scale.y = .48;
      add(new THREE.ConeGeometry(.12, 1.2, 6), iron, 0, 15.0, 0, T);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) { add(new THREE.CylinderGeometry(1, 1.1, 10.6, 10), white, sx * wd / 2, 5.3, sz * ln / 2, T); add(new THREE.LatheGeometry([[0, 0], [1.2, 0], [1.35, .8], [.8, 1.8], [.2, 2.6], [0, 3]].map(([r, y]) => new THREE.Vector2(r, y)), 14), roofM, sx * wd / 2, 10.6, sz * ln / 2, T);
        for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; bulbs.push([cx + sx * wd / 2 + Math.cos(a) * 1.25, 10.6, z + sz * ln / 2 + Math.sin(a) * 1.25]); } }
      const ts = canvasTex(512, 96, (c, w, h) => { c.fillStyle = '#151515'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffe3a0'; c.font = 'bold 60px Georgia, serif'; c.textAlign = 'center'; c.fillText('THEATRE', w / 2, 68); });
      add(new THREE.BoxGeometry(12, 2.2, .2), iron, 0, 10, -ln / 2 - .3, T); add(new THREE.PlaneGeometry(11.6, 1.9), new THREE.MeshBasicMaterial({ map: ts }), 0, 10, -ln / 2 - .42, T).rotation.y = Math.PI;
      for (let k = 0; k <= 50; k++) { const a = k / 50 * Math.PI * 2; bulbs.push([cx + Math.cos(a) * 4.5, 11.8, z + Math.sin(a) * 4.5]); }
      solidL(T, wd / 2 + 1, ln / 2 + 1); for (let k = bulbs0; k < bulbs.length; k++) { const v = new THREE.Vector3(...bulbs[k]).applyMatrix4(T.matrixWorld); bulbs[k] = [v.x, v.y, v.z]; } } }
  // a big wheel on the pier head, turning slowly
  { const [z, xl, xr] = A ? rowAt(A.sH0 + 14) : rows[Math.max(0, rows.length - 38)], x = xl + (xr - xl) * .5, R = 9;
    if (free(x, z, 4)) { const W = new THREE.Group(); W.position.set(x, R + 1.6, z); G.add(W); W.rotation.y = A ? A.ry : 0;
      const wheel = new THREE.Group(); wheel.userData.dyn = true; W.add(wheel);
      for (const dz of [-.8, .8]) { const rim = new THREE.Mesh(new THREE.TorusGeometry(R, .12, 6, 48), white); rim.position.z = dz; wheel.add(rim); const hub = new THREE.Mesh(new THREE.TorusGeometry(R * .35, .08, 6, 24), white); hub.position.z = dz; wheel.add(hub);
        for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, sp = new THREE.Mesh(new THREE.BoxGeometry(.07, R, .07), white); sp.position.set(Math.cos(a) * R / 2, Math.sin(a) * R / 2, dz); sp.rotation.z = a - Math.PI / 2; wheel.add(sp); } }
      const axle = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, 2.2, 10), iron); axle.rotation.x = Math.PI / 2; W.add(axle);
      const cars = []; for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2, car = new THREE.Group(); car.userData.dyn = true; const body = new THREE.Mesh(new THREE.CylinderGeometry(.7, .6, .9, 8), toon(k % 2 ? 0xb3261e : 0xece8de)); body.position.y = -.9; car.add(body); const rod = new THREE.Mesh(new THREE.BoxGeometry(.05, .9, .05), iron); rod.position.y = -.45; car.add(rod); car.userData.a = a; W.add(car); cars.push(car); }
      // two A-frames: legs from wide feet on the deck up to the axle, braced across
      { const Hh = R + 1.6, F = 4.2, L = Math.hypot(F, Hh), th = Math.asin(F / L);
        for (const sx of [-1, 1]) for (const dz of [-1.6, 1.6]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(.3, L, .3), white); leg.position.set(sx * F / 2, -Hh / 2, dz); leg.rotation.z = sx * th; W.add(leg); }
        for (const dz of [-1.6, 1.6]) for (const f of [.35, .7]) { const w = F * 2 * (1 - f) * .5 * 2, br = new THREE.Mesh(new THREE.BoxGeometry(w, .16, .16), white); br.position.set(0, -Hh * f, dz); W.add(br); }
        for (const sx of [-1, 1]) { const tie = new THREE.Mesh(new THREE.BoxGeometry(.14, .14, 3.2), white); tie.position.set(sx * F * .5, -Hh * .5, 0); W.add(tie); } }
      const lightsW = []; for (let k = 0; k < 32; k++) { const a = k / 32 * Math.PI * 2, b = new THREE.Mesh(new THREE.SphereGeometry(.12, 6, 5), warm); b.position.set(Math.cos(a) * R, Math.sin(a) * R, .85); wheel.add(b); }
      FX.push((t) => { wheel.rotation.z = t * .08; for (const c of cars) { const a = c.userData.a + t * .08; c.position.set(Math.cos(a) * R, Math.sin(a) * R, 0); } });
      circles.push([x, z, 2]); for (const sx of [-1, 1]) { const c = Math.cos(W.rotation.y), sn = Math.sin(W.rotation.y); circles.push([x + sx * 4.6 * c, z - sx * 4.6 * sn, 1.4]); } } }
  // stalls round the funfair: striped booths with a lamp
  { const awn = canvasTex(64, 32, (c, w, h) => { for (let k = 0; k < 8; k++) { c.fillStyle = k % 2 ? '#efe9dc' : '#b3261e'; c.fillRect(k * 8, 0, 8, h); } }), am = toon(0xffffff, { map: awn, side: THREE.DoubleSide });
    const names = ['HOOP-LA', 'COCONUT SHY', 'ROCK & CANDY', 'TEAS', 'WHELKS', 'FORTUNES'];
    for (let n = 0; n < 6; n++) { const [z, xl, xr] = A ? rowAt(A.sH0 + 30 + (n >> 1) * 7) : rows[Math.max(0, rows.length - 58 + n * 7)], x = n % 2 ? xr - 4 : xl + 4; if (!free(x, z, 2.4)) continue;
      const st = new THREE.Group(); st.position.set(x, .07, z); st.rotation.y = n % 2 ? -Math.PI / 2 : Math.PI / 2; G.add(st);
      st.add(regencyStall(names[n], n % 2 ? '#3f6e68' : '#b3261e')); circles.push([x, z, 1.9]); } }
  // the pier head fills up: a dodgem track under a striped valance, a lane of booths, tea tables with parasols by the theatre,
  // and a table with stools at each windscreen kiosk on the neck
  if (A) { const tableM = toon(0x2a2a2a), seatM = toon(0x7a6450);
    const table = (x, z, para, ph) => { if (!free(x, z, 1.3) || ![[1, 0], [-1, 0], [0, 1], [0, -1], [.7, .7], [-.7, -.7], [.7, -.7], [-.7, .7]].every(([a, b]) => pip(x + a * (para ? 1.6 : 1.3), z + b * (para ? 1.6 : 1.3), P))) return false; const t = new THREE.Group(); t.position.set(x, .07, z); G.add(t);
      add(new THREE.CylinderGeometry(.42, .42, .05, 14), white, 0, .74, 0, t); add(new THREE.CylinderGeometry(.04, .05, .72, 6), tableM, 0, .36, 0, t); add(new THREE.CylinderGeometry(.25, .3, .04, 10), tableM, 0, .02, 0, t);
      for (let q = 0; q < 3; q++) { const a = q * 2.09 + ph; add(new THREE.CylinderGeometry(.18, .18, .06, 10), seatM, Math.cos(a) * .8, .46, Math.sin(a) * .8, t); add(new THREE.CylinderGeometry(.03, .03, .44, 5), tableM, Math.cos(a) * .8, .22, Math.sin(a) * .8, t); }
      if (para) { add(new THREE.CylinderGeometry(.025, .025, 2.4, 5), tableM, 0, 1.2, 0, t); add(new THREE.ConeGeometry(1.3, .5, 10, 1, true), toon(para, { side: THREE.DoubleSide }), 0, 2.45, 0, t); }
      circles.push([x, z, 1.2]); return true; };
    // a table either side of every lozenge kiosk on the windscreen
    for (const c of circles.slice()) if (c[2] === 2.0) { const dx = c[0] - A.T[0], dz = c[1] - A.T[1], sv = dx * A.d[0] + dz * A.d[1]; if (sv > A.sC + 15 && sv < A.sH0) for (const h of [-3.3, 3.3]) { const [x, z] = A.P(sv, h); table(x, z, 0, sv); } }
    // dodgems
    { const g = atS(A.sH0 + 42), W = 20, L = 13; add(new THREE.BoxGeometry(W, .2, L), toon(0x3b3b3b), 0, .1, 0, g);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(new THREE.BoxGeometry(.25, 4.2, .25), white, sx * W / 2, 2.1, sz * L / 2, g);
      add(new THREE.BoxGeometry(W + .6, .5, L + .6), white, 0, 4.4, 0, g); const roof = add(new THREE.ConeGeometry(Math.hypot(W, L) / 2 + .4, 2.2, 4), toon(0xb3261e), 0, 5.7, 0, g); roof.rotation.y = Math.PI / 4; roof.scale.set(W / Math.hypot(W, L) * 1.42, 1, L / Math.hypot(W, L) * 1.42);
      const val = canvasTex(256, 32, (c, w, h) => { for (let k = 0; k < 16; k++) { c.fillStyle = k % 2 ? '#efe9dc' : '#b3261e'; c.fillRect(k * 16, 0, 16, h * .7); c.beginPath(); c.arc(k * 16 + 8, h * .7, 8, 0, Math.PI); c.fill(); } }); val.wrapS = THREE.RepeatWrapping;
      for (const [len, px, pz, ry] of [[W, 0, -L / 2 - .32, 0], [W, 0, L / 2 + .32, 0], [L, -W / 2 - .32, 0, Math.PI / 2], [L, W / 2 + .32, 0, Math.PI / 2]]) { const t = val.clone(); t.repeat.set(len / 3, 1); t.needsUpdate = true; const v = add(new THREE.PlaneGeometry(len, .9), toon(0xffffff, { map: t, side: THREE.DoubleSide, transparent: true }), px, 3.75, pz, g); v.rotation.y = ry; }
      const sgn = canvasTex(512, 96, (c, w, h) => { c.fillStyle = '#151515'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffe3a0'; c.font = 'bold 62px Georgia'; c.textAlign = 'center'; c.fillText('DODGEMS', w / 2, 70); });
      add(new THREE.PlaneGeometry(7, 1.3), new THREE.MeshBasicMaterial({ map: sgn, side: THREE.DoubleSide }), 0, 5.3, -L / 2 - .4, g);
      const cars = []; for (let k = 0; k < 7; k++) { const car = new THREE.Group(); car.userData.dyn = true; const col = [0xb3261e, 0x2f5d7c, 0xd9a23a, 0x3d6b45][k % 4]; add(new THREE.BoxGeometry(1.5, .5, 1.1), toon(col), 0, .45, 0, car); add(new THREE.BoxGeometry(1.7, .2, 1.3), toon(0x1a1a1a), 0, .25, 0, car); add(new THREE.CylinderGeometry(.02, .02, 3.4, 4), iron, -.5, 2.1, 0, car); g.add(car); cars.push(car); }
      FX.push(t => cars.forEach((c, k) => { const a = t * (.35 + k * .04) + k * .9; c.position.set(Math.cos(a) * (W / 2 - 2.2) * Math.cos(k), 0, Math.sin(a * 1.3) * (L / 2 - 1.8)); c.rotation.y = -a * 1.1 + k; }));
      for (let k = 0; k <= 30; k++) { lb(g, -W / 2 + W * k / 30, 4.15, -L / 2 - .4); lb(g, -W / 2 + W * k / 30, 4.15, L / 2 + .4); }
      solidL(g, W / 2 + .3, L / 2 + .3); }
    // a lane of booths either side of the middle of the head
    { const awn = canvasTex(64, 32, (c, w, h) => { for (let k = 0; k < 8; k++) { c.fillStyle = k % 2 ? '#efe9dc' : '#2f5d7c'; c.fillRect(k * 8, 0, 8, h); } }), am = toon(0xffffff, { map: awn, side: THREE.DoubleSide });
      const NM = ['SHOOTING', 'ROLL-A-PENNY', 'SWEETS', 'PHOTOGRAPHS', 'CHIPS', 'ICES', 'DARTS', 'SOUVENIRS'];
      let n = 0; for (const sv of [A.sH0 + 20, A.sH0 + 27, A.sH0 + 54]) for (const sg of [-1, 1]) { const g = atS(sv, sg * 13); g.rotation.y = A.ry + (sg < 0 ? Math.PI / 2 : -Math.PI / 2); g.updateMatrixWorld(true);
        { const rs = regencyStall(NM[n++ % NM.length], n % 2 ? '#2f5d7c' : '#b3261e'); rs.scale.setScalar(1.25); g.add(rs); }
        solidL(g, 2.2, 3.0); } }
    // the fish and chip stand at the landward end of the pier head: a mission stop, with the fryer going and a man behind the counter
    { const sv = A.sH0 + 8, h = -22, g = atS(sv, h); g.rotation.y = A.ry + Math.PI / 2; g.updateMatrixWorld(true);
      const navy = toon(0x22384f), tile = canvasTex(128, 64, (c, w, hh) => { for (let y = 0; y < hh; y += 16) for (let x = 0; x < w; x += 16) { c.fillStyle = ((x + y) / 16) % 2 ? '#2b4a66' : '#e9e6dc'; c.fillRect(x, y, 16, 16); } });
      tile.wrapS = tile.wrapT = THREE.RepeatWrapping; tile.repeat.set(5, 1); const tileM = toon(0xffffff, { map: tile }), steel = toon(0x9aa1a6), dark = toon(0x2a2a2a);
      const W = 5.2, D = 3.2, H = 3;
      add(new THREE.BoxGeometry(W, H, .15), white, 0, H / 2, -D / 2, g);                                     // back
      for (const sx of [-1, 1]) add(new THREE.BoxGeometry(.15, H, D), white, sx * W / 2, H / 2, 0, g);       // sides
      add(new THREE.BoxGeometry(W, 1.05, .2), tileM, 0, .53, D / 2, g); add(new THREE.BoxGeometry(W + .2, .08, .6), toon(0xb8b2a4), 0, 1.09, D / 2 + .1, g); // tiled counter
      add(new THREE.BoxGeometry(W, .55, .2), white, 0, H - .27, D / 2, g); for (const sx of [-1, 1]) add(new THREE.BoxGeometry(.35, H, .22), white, sx * (W / 2 - .17), H / 2, D / 2, g);
      const roof = add(new THREE.BoxGeometry(W + .8, .25, D + 1.2), navy, 0, H + .12, .3, g); roof.rotation.x = .06;
      const awn = canvasTex(64, 32, (c, w, hh) => { for (let k = 0; k < 8; k++) { c.fillStyle = k % 2 ? '#efe9dc' : '#2b4a66'; c.fillRect(k * 8, 0, 8, hh); } });
      const aw = add(new THREE.PlaneGeometry(W, 1.3), toon(0xffffff, { map: awn, side: THREE.DoubleSide }), 0, H - .8, D / 2 + .65, g); aw.rotation.x = -Math.PI / 2 + .5;
      // inside: the range of fryers, the shelf of paper, a menu board, a warm light
      add(new THREE.BoxGeometry(3.4, .95, .75), steel, 0, .48, -D / 2 + .5, g); for (const fx of [-1.1, 0, 1.1]) add(new THREE.BoxGeometry(.9, .04, .6), dark, fx, .97, -D / 2 + .5, g);
      add(new THREE.BoxGeometry(3.4, 1.2, .12), steel, 0, 1.6, -D / 2 + .2, g); for (const fx of [-1.1, 1.1]) add(new THREE.CylinderGeometry(.05, .05, 1.4, 6), steel, fx, 2.4, -D / 2 + .4, g);
      const menu = canvasTex(256, 128, (c, w, hh) => { c.fillStyle = '#1d1d1d'; c.fillRect(0, 0, w, hh); c.fillStyle = '#efe9dc'; c.font = 'bold 20px Georgia'; c.textAlign = 'left';
        [['COD & CHIPS', '6d'], ['HADDOCK', '7d'], ['CHIPS', '2d'], ['MUSHY PEAS', '1d'], ['TEA', '1d']].forEach(([a, b], k) => { c.fillText(a, 14, 26 + k * 22); c.textAlign = 'right'; c.fillText(b, w - 14, 26 + k * 22); c.textAlign = 'left'; }); });
      add(new THREE.PlaneGeometry(1.6, .8), new THREE.MeshBasicMaterial({ map: menu }), 1.5, 2.45, -D / 2 + .09, g);
      add(new THREE.BoxGeometry(.9, .35, .5), toon(0xe6dfcc), -1.7, 1.25, D / 2 - .15, g);                  // a stack of paper on the counter
      const pl = new THREE.PointLight(0xffd28a, 6, 9, 1.6); pl.position.set(0, 2.5, .4); g.add(pl); add(new THREE.SphereGeometry(.14, 8, 6), warm, 0, H - .25, 0, g);
      // the sign on the roof, with a painted fish, and bulbs round it
      const sgn = canvasTex(768, 192, (c, w, hh) => { c.fillStyle = '#efe9dc'; c.fillRect(0, 0, w, hh); c.strokeStyle = '#22384f'; c.lineWidth = 12; c.strokeRect(6, 6, w - 12, hh - 12);
        c.fillStyle = '#22384f'; c.font = 'bold 76px Georgia'; c.textAlign = 'center'; c.fillText('FISH & CHIPS', w / 2 + 95, 122);
        c.fillStyle = '#b3261e'; c.beginPath(); c.ellipse(105, 96, 58, 30, 0, 0, Math.PI * 2); c.fill(); c.beginPath(); c.moveTo(150, 96); c.lineTo(190, 62); c.lineTo(190, 130); c.closePath(); c.fill(); c.fillStyle = '#efe9dc'; c.beginPath(); c.arc(76, 88, 7, 0, 7); c.fill(); });
      add(new THREE.BoxGeometry(W + .4, 1.35, .14), navy, 0, H + .95, D / 2 - .1, g); add(new THREE.PlaneGeometry(W + .2, 1.2), new THREE.MeshBasicMaterial({ map: sgn }), 0, H + .95, D / 2 - .02, g);
      for (let k = 0; k <= 22; k++) { lb(g, -(W + .4) / 2 + (W + .4) * k / 22, H + 1.66, D / 2 - .05); lb(g, -(W + .4) / 2 + (W + .4) * k / 22, H + .24, D / 2 + .5); }
      // a chalk A-board out front, and the man behind the counter in his whites
      { const ab = new THREE.Group(); ab.position.set(2.9, 0, D / 2 + 1.4); ab.rotation.y = -.4; g.add(ab); const bt = canvasTex(128, 192, (c, w, hh) => { c.fillStyle = '#1d1d1d'; c.fillRect(0, 0, w, hh); c.fillStyle = '#efe9dc'; c.font = 'bold 22px Georgia'; c.textAlign = 'center'; ['FRESH', 'TODAY', 'COD', '6d', 'OPEN', 'LATE'].forEach((t, k) => c.fillText(t, w / 2, 30 + k * 28)); });
        for (const sz of [-1, 1]) { const p = add(new THREE.BoxGeometry(.7, 1.05, .04), toon(0x6b5440), 0, .5, sz * .16, ab); p.rotation.x = -sz * .16; const f = add(new THREE.PlaneGeometry(.6, .9), new THREE.MeshBasicMaterial({ map: bt }), 0, .52, sz * .19, ab); f.rotation.x = -sz * .16; if (sz < 0) f.rotation.y = Math.PI; } }
      const vendor = toonPerson('gent', { seed: 42, noProp: true }); vendor.g.position.set(.2, .07, .35); g.add(vendor.g); add(new THREE.BoxGeometry(.55, .7, .06), toon(0xf4f1ea), .2, .85, .6, g);
      FX.push(t => { vendor.head.rotation.y = Math.sin(t * .6) * .35; });
      const front = new THREE.Vector3(0, 0, D / 2 + 1.6).applyMatrix4(g.matrixWorld), here = new THREE.Vector3().applyMatrix4(g.matrixWorld);
      PIER_CHIPS = { x: here.x, z: here.z, fx: front.x, fz: front.z, npc: vendor, group: g };
      solidL(g, W / 2 + .45, D / 2 + .7); const [ax, az] = [new THREE.Vector3(2.9, 0, D / 2 + 1.4).applyMatrix4(g.matrixWorld)].map(v => [v.x, v.z])[0]; circles.push([ax, az, .5]); }
    // tea tables with parasols on the forecourt of the theatre and around the Palace of Fun
    { const cols = [0xb3261e, 0xefe9dc, 0x2f5d7c]; let k = 0;
      for (let r = 0; r < 2; r++) for (let q = -4; q <= 4; q++) { if (Math.abs(q) < 1) continue; const [x, z] = A.P(A.sEnd - 40 + r * 4.2, q * 3.6 + (r ? 1.8 : 0)); table(x, z, cols[k++ % 3], k); }
      for (const sv of [A.sWG0 - 6, A.sWG1 + 6]) for (const h of [-15, -11, 11, 15]) { const [x, z] = A.P(sv, h); table(x, z, cols[k++ % 3], k); } }
    // deckchairs in pairs along the rails of the head, looking out to sea
    { const cloth = [0x3d6b45, 0xb3261e, 0x2f5d7c, 0xd9a23a]; let k = 0;
      for (let sv = A.sH0 + 8; sv < A.sEnd - 10; sv += 7) for (const sg of [-1, 1]) for (const o of [0, 1.1]) { const [x, z] = A.P(sv + o, sg * (A.HW - 2.6)); if (!free(x, z, .7)) continue;
        const ch = new THREE.Group(); ch.position.set(x, .07, z); ch.rotation.y = A.ry + (sg > 0 ? Math.PI / 2 : -Math.PI / 2); G.add(ch);
        const fr = toon(0x9a7b55); for (const sx of [-.28, .28]) { const l1 = add(new THREE.BoxGeometry(.04, .04, 1.2), fr, sx, .45, 0, ch); l1.rotation.x = -.5; const l2 = add(new THREE.BoxGeometry(.04, .04, .9), fr, sx, .3, .25, ch); l2.rotation.x = .6; }
        const sl = add(new THREE.PlaneGeometry(.56, 1.15), toon(cloth[k++ % 4], { side: THREE.DoubleSide }), 0, .42, -.05, ch); sl.rotation.x = -Math.PI / 2 + .75; circles.push([x, z, .55]); } }
  }
  // people out on the pier
  { const keys = PED_KEYS.filter(k => k !== 'bobby'); let n = 0;
    for (let i = 10; i < rows.length - 4 && n < 34; i += 7) { const [z, xl, xr] = rows[i], x = [xl + 1.6, xr - 1.6, xl + (xr - xl) * .3, xl + (xr - xl) * .7][n % 4]; if (!free(x, z, .6)) continue;
      const p = toonPerson(keys[(i * 3) % keys.length], { seed: i * 7.3 + 11 }); p.g.position.set(x, .07, z); p.g.rotation.y = n % 2 ? -Math.PI / 2 : Math.PI / 2; G.add(p.g); circles.push([x, z, .45]); n++;
      const ph = i; FX.push(t => { p.head.rotation.y = Math.sin(t * .5 + ph) * .5; }); } }
  for (let i = circles.length - 1; i >= 0; i--) if (circles[i][2] === 0) circles.splice(i, 1);
  const bm = new THREE.InstancedMesh(new THREE.SphereGeometry(.1, 8, 6), warm, bulbs.length), m4 = new THREE.Matrix4();
  bulbs.forEach(([x, y, z], i) => { m4.makeTranslation(x, y, z); bm.setMatrixAt(i, m4); }); G.add(bm);
  // a few warm pools of light so the deck reads at night
  for (const f of [.15, .45, .8]) { const [z, xl, xr] = rows[Math.floor(rows.length * f)]; const pl = new THREE.PointLight(0xffd690, 30, 40, 1.3); pl.position.set((xl + xr) / 2, 6, z); G.add(pl); }
  bakeStatic(G);   // the whole pier's static ironwork, kiosks and boards in a handful of draw calls; the wheel, dodgems and people stay live
}

/* ---------- Regency street dressing: bay windows and striped awnings ---------- */
function bayTexture() {
  const c = document.createElement('canvas'), e = document.createElement('canvas'); c.width = e.width = 128; c.height = e.height = 256; const g = c.getContext('2d'), x = e.getContext('2d');
  g.fillStyle = '#e6e0d3'; g.fillRect(0, 0, 128, 256); x.fillStyle = '#000'; x.fillRect(0, 0, 128, 256);
  for (let f = 0; f < 2; f++) { const y0 = 256 - (f + 1) * 128, lit = f === 0 ? .6 : .3;
    g.fillStyle = '#c9c2b4'; g.fillRect(0, y0 + 118, 128, 10);
    const on = (f * 7 + 3) % 10 / 10 < lit; g.fillStyle = on ? '#f2cf86' : '#2e2e2e'; g.fillRect(30, y0 + 22, 68, 86); g.strokeStyle = '#111'; g.lineWidth = 5; g.strokeRect(30, y0 + 22, 68, 86);
    g.lineWidth = 3; g.beginPath(); g.moveTo(30, y0 + 62); g.lineTo(98, y0 + 62); g.moveTo(64, y0 + 22); g.lineTo(64, y0 + 108); g.stroke();
    g.fillStyle = '#111'; g.fillRect(24, y0 + 108, 80, 6); g.beginPath(); g.moveTo(24, y0 + 22); g.lineTo(64, y0 + 8); g.lineTo(104, y0 + 22); g.closePath(); g.fill();
    if (on) { x.fillStyle = '#fff'; x.fillRect(32, y0 + 24, 64, 82); } }
  const t = new THREE.CanvasTexture(c), te = new THREE.CanvasTexture(e); for (const k of [t, te]) { k.wrapS = THREE.RepeatWrapping; k.repeat.set(.8, 1); k.colorSpace = THREE.SRGBColorSpace; } return [t, te];
}
function stripeTexture(a, b) { const c = document.createElement('canvas'); c.width = 128; c.height = 32; const g = c.getContext('2d'); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? b : a; g.fillRect(i * 16, 0, 16, 32); } g.fillStyle = '#111'; g.fillRect(0, 28, 128, 4); const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; }
const occupied = [];
function decorateFacades() {
  const bays = [], awn = [[], []];
  for (const [a, c, ux, uz, nx, nz, len, h] of facadeEdges) {
    const mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2;
    if (!inBound(mx, mz) || Math.hypot(mx, mz) < 9) continue;
    if (!onRoad(mx + nx * 5, mz + nz * 5, 1.5) && !onRoad(mx + nx * 3, mz + nz * 3, 1.5)) continue;
    const hsh = Math.abs(Math.sin(mx * 12.99 + mz * 78.23)) % 1;
    if (h > 9.5 && hsh < .45) { const n = len > 14 ? 2 : 1; for (let k = 0; k < n; k++) { const t = n === 1 ? .5 : (k ? .72 : .28); const bxp = a[0] + (c[0] - a[0]) * t, bzp = a[1] + (c[1] - a[1]) * t; bays.push([bxp, bzp, Math.atan2(nx, nz)]); occupied.push([bxp, bzp, 2.2]); } }
    else if (hsh > .55) { const w = Math.min(len - 1.5, 7); awn[hsh > .8 ? 1 : 0].push([mx, mz, Math.atan2(nx, nz), w]); occupied.push([mx, mz, w / 2 + 1.5]); }
  }
  if (bays.length) {
    const sh = new THREE.Shape(); sh.moveTo(-1.35, 0); sh.lineTo(1.35, 0); sh.lineTo(.85, -.9); sh.lineTo(-.85, -.9); sh.lineTo(-1.35, 0);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 6.2, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.translate(0, 3.2, 0);
    const [bt, be] = bayTexture(); const mat = toon(0xffffff, { map: bt, emissiveMap: be, emissive: 0xffd99a, emissiveIntensity: .9 });
    const im = new THREE.InstancedMesh(g, mat, bays.length); im.castShadow = im.receiveShadow = true;
    const cap = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.0, 1.45, .45, 6, 1, false, -Math.PI / 2, Math.PI), toon(0x50565f), bays.length);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), O = new THREE.Vector3(1, 1, 1), Y = new THREE.Vector3(0, 1, 0);
    bays.forEach(([x, z, r], k) => { Q.setFromAxisAngle(Y, r); M.compose(V.set(x, 0, z), Q, O); im.setMatrixAt(k, M); M.compose(V.set(x, 9.6, z), Q, new THREE.Vector3(1, 1, .65)); cap.setMatrixAt(k, M); });
    scene.add(im, cap);
  }
  [['#ece7da', '#6a6a6a'], ['#ece7da', '#4f9d62']].forEach(([c1, c2], v) => {
    const L = awn[v]; if (!L.length) return;
    const t = stripeTexture(c1, c2), g = new THREE.BoxGeometry(1, .06, 1.4); g.translate(0, 0, .7);
    const im = new THREE.InstancedMesh(g, [toon(0x333333), toon(0x333333), toon(0xffffff, { map: t }), toon(0xffffff, { map: t }), toon(0xffffff, { map: t }), toon(0xffffff, { map: t })], L.length);
    im.castShadow = true;
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S2 = new THREE.Vector3();
    L.forEach(([x, z, r, w], k) => { Q.setFromEuler(E.set(.38, r, 0, 'YXZ')); M.compose(V.set(x, 3.25, z), Q, S2.set(w, 1, 1)); im.setMatrixAt(k, M); t.repeat.set(1, 1); });
    scene.add(im);
  });
}


/* ---------- street furniture: placed by rule, so every corner reads like someone planned it ---------- */
function phoneBox() {
  const g = new THREE.Group(), red = toon(0xb3261e, { detail: 'paint' }), glass = new THREE.MeshBasicMaterial({ color: 0xf2cf86 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(.95, 2.3, .95), red); body.position.y = 1.25; g.add(body);
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.05, .12, 1.05), red); base.position.y = .06; g.add(base);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(.08, .62, .35, 4, 1), red); roof.rotation.y = Math.PI / 4; roof.position.y = 2.6; g.add(roof);
  const sign = canvasTex(256, 48, (c, w, h) => { c.fillStyle = '#111'; c.fillRect(0, 0, w, h); c.fillStyle = '#f3efe4'; c.font = 'bold 30px Georgia, serif'; c.textAlign = 'center'; c.fillText('TELEPHONE', 128, 35); });
  for (let k = 0; k < 4; k++) { const f = new THREE.Group(); f.rotation.y = k * Math.PI / 2; g.add(f);
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(.7, .14), new THREE.MeshBasicMaterial({ map: sign })); sg.position.set(0, 2.2, .48); f.add(sg);
    for (let r = 0; r < 6; r++) for (let q = 0; q < 3; q++) { const w = new THREE.Mesh(new THREE.PlaneGeometry(.17, .2), glass); w.position.set(-.2 + q * .2, .7 + r * .23, .478); f.add(w); } }
  g.traverse(o => o.isMesh && (o.castShadow = true)); bakeStatic(g); return g;
}
function pillarBox() {
  const g = new THREE.Group(), red = toon(0xb3261e, { detail: 'paint' });
  const b = new THREE.Mesh(new THREE.CylinderGeometry(.27, .3, 1.25, 18), red); b.position.y = .72; g.add(b);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(.3, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), red); cap.position.y = 1.35; cap.scale.y = .55; g.add(cap);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(.3, .03, 6, 18), red); lip.rotation.x = Math.PI / 2; lip.position.y = 1.35; g.add(lip);
  const slot = new THREE.Mesh(new THREE.BoxGeometry(.22, .03, .05), toon(0x111111)); slot.position.set(0, 1.12, .27); g.add(slot);
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(.32, .34, .12, 18), toon(0x111111)); plinth.position.y = .06; g.add(plinth);
  g.traverse(o => o.isMesh && (o.castShadow = true)); bakeStatic(g); return g;
}
function bench() {
  const g = new THREE.Group(), wood = toon(0x8a6a4c), iron = toon(0x1b1b1b);
  for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(1.8, .05, .12), wood); s.position.set(0, .46, -.12 + i * .14); g.add(s); }
  for (let i = 0; i < 2; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(1.8, .12, .04), wood); s.position.set(0, .7 + i * .16, .22); s.rotation.x = -.15; g.add(s); }
  for (const x of [-.8, .8]) { const side = new THREE.Mesh(new THREE.TorusGeometry(.25, .03, 6, 14, Math.PI), iron); side.rotation.y = Math.PI / 2; side.position.set(x, .25, .05); g.add(side); const back = new THREE.Mesh(new THREE.BoxGeometry(.04, .55, .04), iron); back.position.set(x, .7, .25); back.rotation.x = -.15; g.add(back); }
  g.traverse(o => o.isMesh && (o.castShadow = true)); return g;
}
function cobbleTexture() {
  return canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#6b6b6b'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 22) for (let x = (y / 22 % 2) * 15; x < w; x += 30) { const v = 120 + ((x * 7 + y * 13) % 40); c.fillStyle = `rgb(${v},${v},${v - 4})`; c.beginPath(); c.ellipse(x + 14, y + 11, 13, 9, 0, 0, 7); c.fill(); c.strokeStyle = '#3a3a3a'; c.lineWidth = 2; c.stroke(); } });
}
function streetFurniture() {
  const place = (obj, x, z, ry, r = .6) => { obj.position.set(x, 0, z); obj.rotation.y = ry; scene.add(obj); circles.push([x, z, r]); };
  // the Clock Tower square: cobbles, a ring of bollards, benches facing the tower
  const ct = cobbleTexture(); ct.wrapS = ct.wrapT = THREE.RepeatWrapping; ct.repeat.set(6, 6);
  const sqO = SCAN.cobblestone_square ? scanMat('cobblestone_square', cobbleTexture, 6.5) : { map: ct }, sq = new THREE.Mesh(new THREE.CircleGeometry(7.2, 48), toon(SCAN.cobblestone_square ? 0xa09c96 : 0xffffff, { ...sqO, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 })); sq.rotation.x = -Math.PI / 2; sq.position.y = .05; sq.receiveShadow = true; scene.add(sq);
  const kerb = new THREE.Mesh(new THREE.TorusGeometry(7.2, .12, 6, 64), toon(0xa8a49c, { detail: 'stone' })); kerb.rotation.x = Math.PI / 2; kerb.position.y = .06; kerb.scale.z = .6; scene.add(kerb);
  const bolG = new THREE.CylinderGeometry(.09, .12, .9, 10); bolG.translate(0, .45, 0); const capG = new THREE.SphereGeometry(.11, 10, 8); capG.translate(0, .92, 0);
  const pts = []; for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, x = Math.cos(a) * 7.6, z = Math.sin(a) * 7.6; if (!blockedPt(x, z) && !(x > 5.5 && z > -1 && z < 12)) pts.push([x, z]); }
  const bi = new THREE.InstancedMesh(bolG, toon(0x1b1b1b), pts.length), bc = new THREE.InstancedMesh(capG, toon(0x1b1b1b), pts.length), M = new THREE.Matrix4();
  pts.forEach(([x, z], i) => { M.makeTranslation(x, 0, z); bi.setMatrixAt(i, M); bc.setMatrixAt(i, M); }); bi.castShadow = true; scene.add(bi, bc);
  for (const [x, z] of [[-6.2, -2.5], [-2.5, 6.4]]) if (!blockedPt(x, z)) place(bench(), x, z, Math.atan2(-x, -z) + Math.PI, .9);

  // red pillar boxes and phone boxes at street corners, benches in the gardens
  const corners = new Map();
  for (const w of vehWays) for (const p of [w.P[0], w.P[w.P.length - 1]]) { const k = p[0] + ',' + p[1]; corners.set(k, (corners.get(k) || 0) + 1); }
  let pil = 0, ph = 0;
  for (const [k, n] of corners) {
    if (n < 3 || pil + ph > 70) continue;
    const [x, z] = k.split(',').map(Number); if (!inBound(x, z) || Math.hypot(x, z) < 25) continue;
    const h = Math.abs(Math.sin(x * 3.7 + z * 9.1)) * .55; if (Math.abs(Math.sin(x * 5.3 + z * 2.9)) > .9) continue;
    for (let a = 0; a < 6.28; a += .35) for (const rr of [6, 8, 10]) { const px = x + Math.cos(a) * rr, pz = z + Math.sin(a) * rr; const nearWall = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([u, v]) => blockedPt(px + u * 2.2, pz + v * 2.2)); if (!blockedPt(px, pz) && !onRoad(px, pz, 1.4) && nearWall && !blockedPt(px + .6, pz) && !blockedPt(px - .6, pz) && !blockedPt(px, pz + .6) && !blockedPt(px, pz - .6)) { if (h < .3) { place(pillarBox(), px, pz, a, .4); pil++; } else { place(phoneBox(), px, pz, a + Math.PI / 2, .7); ph++; } a = 99; break; } }
  }
  let bn = 0;
  for (const w of footWays) { if (bn > 30) break; const [x, z] = w.P[w.P.length >> 1]; if (!inBound(x, z) || !parks.some(([p]) => pip(x, z, p))) continue; const a = w.P[0], b = w.P[w.P.length - 1], ux = b[0] - a[0], uz = b[1] - a[1], L = Math.hypot(ux, uz) || 1; const px = x - uz / L * 2.4, pz = z + ux / L * 2.4; if (!blockedPt(px, pz) && !pathNear(px, pz, 1.9) && !onRoad(px, pz, 1)) { place(bench(), px, pz, Math.atan2(-uz, ux), .9); bn++; } }
}


/* ---------- a lived-in town: fly-posters pasted on blank walls, painted advertisement hoardings on gable ends, litter bins on the kerb ---------- */
function livedIn() {
  const hsh = (x, z, k = 1) => Math.abs(Math.sin(x * 12.9898 * k + z * 78.233) * 43758.5453) % 1;
  // posters: eight bills on one sheet, cut up in the UVs
  const PW = 256, PH = 384, POS = [
    ['THEATRE ROYAL', 'TONIGHT AT 7.30', 'THE MOUSE\nIN THE MANOR', 'a thriller in three acts', '#e9dfc6', '#8a1f1a'],
    ['DANCING', 'NIGHTLY', 'THE REGENT\nBALLROOM', 'the Savoy Swingtette', '#1d1d22', '#d9b45a'],
    ['MISSING', 'ONE CREATIVE BRIEF', 'ANSWERS TO\n“FINAL_V3”', 'reward for information', '#efe9d8', '#111111'],
    ['BOXING', 'THE DOME · FRIDAY', 'KID KERNING\nv. BIG BOLD', '12 rounds · ringside 2/6', '#d8cfb6', '#1a1a1a'],
    ['BY ELECTRIC', 'TRAIN', 'LONDON\nIN 60 MINUTES', 'every hour from Brighton', '#2c4a5e', '#f1ead6'],
    ['GLOSSOP’S', 'COCOA', 'FOR A\nSOUND NIGHT', 'the nation’s nightcap', '#5b3a2a', '#f0e2c2'],
    ['CIRCUS', 'ON THE LEVEL', 'LIONS · CLOWNS\nACROBATS', 'two weeks only', '#b3261e', '#f6ecd0'],
    ['SEA BATHING', 'IS GOOD FOR YOU', 'BRIGHTON\n& HOVE', 'mind the shingle', '#3d6b78', '#f4efdf']];
  const pTex = canvasTex(PW * 8, PH, (c, w, h) => POS.forEach(([a, b, big, small, bg, fg], i) => { const x0 = i * PW;
    c.fillStyle = bg; c.fillRect(x0, 0, PW, PH); c.strokeStyle = fg; c.lineWidth = 6; c.strokeRect(x0 + 12, 12, PW - 24, PH - 24);
    c.fillStyle = fg; c.textAlign = 'center'; c.font = 'bold 34px Georgia, serif'; c.fillText(a, x0 + PW / 2, 62); c.font = 'italic 22px Georgia, serif'; c.fillText(b, x0 + PW / 2, 94);
    c.fillRect(x0 + 40, 112, PW - 80, 3);
    if (i === 2) { c.strokeRect(x0 + 70, 128, PW - 140, 92); c.font = '14px Courier New, monospace'; ['• brand values', '• tone of voice', '• deliverables'].forEach((t, k) => c.fillText(t, x0 + PW / 2, 156 + k * 22)); }
    else { c.beginPath(); c.arc(x0 + PW / 2, 172, 46, 0, 7); c.fill(); c.fillStyle = bg; c.beginPath(); c.arc(x0 + PW / 2 + 14, 160, 40, 0, 7); c.fill(); c.fillStyle = fg; }
    c.font = 'bold 30px Georgia, serif'; big.split('\n').forEach((t, k) => c.fillText(t, x0 + PW / 2, 266 + k * 34)); c.font = 'italic 18px Georgia, serif'; c.fillText(small, x0 + PW / 2, 348);
    // weathering: torn corners and grime
    c.fillStyle = 'rgba(90,80,60,.18)'; for (let k = 0; k < 40; k++) c.fillRect(x0 + (k * 53) % PW, (k * 97) % PH, 6 + k % 9, 3 + k % 5);
    c.fillStyle = '#2b2b2b'; c.beginPath(); c.moveTo(x0 + PW, 0); c.lineTo(x0 + PW - 34, 0); c.lineTo(x0 + PW, 28); c.fill(); }), PW);
  // hoardings: four big painted adverts on one sheet
  const HW = 1024, HH = 512, ADS = [['SANS SERIF', 'STOUT', 'good for your health · strong in any weight', '#1c2a22', '#e8d9a8'], ['ZEPHYR', 'SOAP', 'washes whiter than white space', '#e9e2cf', '#22303a'],
    ['PANTONE', 'TEA', 'always the perfect shade', '#7a2a20', '#f3e6c8'], ['FLAT FEE', 'TYRES', 'they never deflate · from all good garages', '#d8b44a', '#1a1a1a']];
  const hTex = canvasTex(HW * 2, HH * 2, (c, w, h) => ADS.forEach(([a, b, small, bg, fg], i) => { const x0 = (i % 2) * HW, y0 = (i >> 1) * HH;
    c.fillStyle = bg; c.fillRect(x0, y0, HW, HH); c.fillStyle = fg; c.textAlign = 'left'; c.font = 'bold 120px Georgia, serif'; c.fillText(a, x0 + 60, y0 + 190); c.font = 'italic bold 150px Georgia, serif'; c.fillText(b, x0 + 70, y0 + 340);
    c.font = 'italic 40px Georgia, serif'; c.fillText(small, x0 + 64, y0 + 430); c.beginPath(); c.arc(x0 + HW - 190, y0 + 250, 120, 0, 7); c.lineWidth = 14; c.strokeStyle = fg; c.stroke(); c.font = 'bold 54px Georgia, serif'; c.textAlign = 'center'; c.fillText('Est.', x0 + HW - 190, y0 + 236); c.fillText('1888', x0 + HW - 190, y0 + 292);
    c.fillStyle = 'rgba(0,0,0,.16)'; for (let k = 0; k < 120; k++) c.fillRect(x0 + (k * 131) % HW, y0 + (k * 71) % HH, 3 + k % 7, 20 + k % 40); }), HW);
  const pMat = toon(0xffffff, { map: pTex, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), hMat = toon(0xffffff, { map: hTex }), frameM = toon(0x24231f);
  const pGeo = [], hGeo = [], fGeo = [], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  const quad = (list, w, h, u0, v0, uw, vh, x, y, z, ry, rz = 0) => { const g = new THREE.PlaneGeometry(w, h).toNonIndexed(), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * uw, v0 + uv.getY(i) * vh);
    E.set(0, ry, rz, 'YXZ'); Q.setFromEuler(E); M.compose(new THREE.Vector3(x, y, z), Q, new THREE.Vector3(1, 1, 1)); g.applyMatrix4(M); list.push(g); };
  let nP = 0, nH = 0; const sample = [], HOARD = []; window.__hoard = HOARD;
  for (const s of solids) {
    if (s.lvl || !s.bld) continue; const P = s.P; if (!P || P.length < 4) continue; const A = Math.abs(area(P)); if (A < 40) continue; const ccw = area(P) > 0;
    for (let k = 0; k < P.length; k++) {
      const a = P[k], b = P[(k + 1) % P.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 4) continue;
      const ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len; let nx = uz, nz = -ux; if (!ccw) { nx = -nx; nz = -nz; }
      const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; if (!inBound(mx, mz) || inSite(mx, mz, 3)) continue;
      if (!(roadAt(mx + nx * 5, mz + nz * 5) > .5 || roadAt(mx + nx * 8, mz + nz * 8) > .5)) continue;
      if (blockedPt(mx + nx * 1.2, mz + nz * 1.2)) continue;
      const ry = Math.atan2(nx, nz);
      // a hoarding on a short gable end, up at first-floor height
      const hW = Math.min(len - 1.2, 7.0), hClear = [-.5, -.25, 0, .25, .5].every(f => [.5, 1.4].every(o => !blockedPt(mx + ux * f * hW + nx * o, mz + uz * f * hW + nz * o)));   // nothing (a neighbour's round corner, a bay) standing in front of the board
      if (len >= 6.5 && len < 15 && nH < 34 && s.bld >= 11 && hsh(mx, mz, 3) < .4 && hClear && !lamps.some(L => Math.abs((L.x - mx) * ux + (L.z - mz) * uz) < hW / 2 + .8 && Math.abs(-(L.x - mx) * uz + (L.z - mz) * ux) < 3.2) && Math.hypot(mx, mz) > 24) {   // not behind the Clock Tower either
        const W = Math.min(len - 1.2, 7.0), H = W / 2, i = nH % 4, x = mx + nx * .14, z = mz + nz * .14, y = 5.0 + H / 2;   // up at first-floor level, clear of any shop fascia
        HOARD.push([mx, mz, ux, uz, W, y + H / 2 + .2]);
        quad(hGeo, W, H, (i % 2) / 2, 1 - ((i >> 1) + 1) / 2, .5, .5, x, y, z, ry);
        const fb = new THREE.BoxGeometry(W + .3, H + .3, .1).toNonIndexed(); E.set(0, ry, 0); Q.setFromEuler(E); M.compose(new THREE.Vector3(mx + nx * .07, y, mz + nz * .07), Q, new THREE.Vector3(1, 1, 1)); fb.applyMatrix4(M); fGeo.push(fb); nH++; if (sample.length < 6) sample.push(['H', +(mx + nx * 14).toFixed(1), +(mz + nz * 14).toFixed(1), +(ry + Math.PI).toFixed(2)]); continue; }
      // fly-posters on the bits of wall the shops have left alone
      for (let t = 2; t < len - 2 && nP < 420; t += 7) { const x = a[0] + ux * t, z = a[1] + uz * t;
        if (hsh(x, z) > .3 || occupied.some(([ox, oz, r]) => Math.hypot(x - ox, z - oz) < r + 1)) continue;
        const n = 1 + (hsh(x, z, 2) * 4 | 0);
        for (let j = 0; j < n; j++) { const i = (hsh(x + j, z, 5) * 8) | 0, off = (j - (n - 1) / 2) * .66, wob = (hsh(x, z + j, 7) - .5) * .12;
          quad(pGeo, .6, .9, i / 8, 0, 1 / 8, 1, x + ux * off + nx * (.03 + j * .004), 1.55 + (hsh(z, x + j) - .5) * .25, z + uz * off + nz * (.03 + j * .004), ry, wob); nP++; if (j === 0 && sample.length < 12 && hsh(x, z, 11) < .3) sample.push(['P', +(x + nx * 4).toFixed(1), +(z + nz * 4).toFixed(1), +(ry + Math.PI).toFixed(2)]); } }
    }
  }
  const merge = (list, m) => { if (!list.length) return; const pos = [], uv = [], nor = []; for (const g of list) { pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); uv.push(...g.attributes.uv.array); }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); const o = new THREE.Mesh(G, m); o.receiveShadow = true; scene.add(o); };
  merge(pGeo, pMat); merge(hGeo, hMat); merge(fGeo, frameM);
  // pilasters that would run across a hoarding's face start above it instead
  if (PILASTERS.mesh && HOARD.length) { const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Yv = new THREE.Vector3(0, 1, 0);
    PILASTERS.list.forEach(([x, z, hh, r], k) => { for (const [hx, hz, ux, uz, W, top] of HOARD) { const dx = x - hx, dz = z - hz, along = dx * ux + dz * uz, out = Math.abs(-dx * uz + dz * ux);
      if (Math.abs(along) < W / 2 + .45 && out < 1.2 && hh > top) { Q.setFromAxisAngle(Yv, r); M.compose(new THREE.Vector3(x, top, z), Q, new THREE.Vector3(1, hh - top, 1)); PILASTERS.mesh.setMatrixAt(k, M); break; } } });
    PILASTERS.mesh.instanceMatrix.needsUpdate = true;
    // downpipes don't run down across a painted sign either: the pipe is taken off that stretch of wall
    if (PILASTERS.pipes) { PILASTERS.pipeList.forEach(([x, z], k) => { for (const [hx, hz, ux, uz, W] of HOARD) { const dx = x - hx, dz = z - hz; if (Math.abs(dx * ux + dz * uz) < W / 2 + .5 && Math.abs(-dx * uz + dz * ux) < 1.2) { M.makeScale(0, 0, 0); PILASTERS.pipes.setMatrixAt(k, M); } } }); PILASTERS.pipes.instanceMatrix.needsUpdate = true; } }
  // litter bins: cast-iron baskets on a post, every so often along the pavements
  const binM = toon(0x2a3a30), rimM = toon(0x1a1a1a), binPts = [];
  for (const w of vehWays) { const P = w.P; let acc = 0;
    for (let i = 1; i < P.length; i++) { const [x0, z0] = P[i - 1], [x1, z1] = P[i], L = Math.hypot(x1 - x0, z1 - z0); if (L < .1) continue; const ux = (x1 - x0) / L, uz = (z1 - z0) / L;
      for (let t = 0; t < L; t += 2) { acc += 2; if (acc < 38) continue; const x = x0 + ux * t, z = z0 + uz * t; if (!inBound(x, z) || binPts.length > 140) continue;
        const sd = hsh(x, z) < .5 ? 1 : -1, nx = -uz * sd, nz = ux * sd; let d = 1; while (d < 14 && onRoad(x + nx * d, z + nz * d, .2)) d += .5; if (d >= 14) continue;
        const bx = x + nx * (d + .7), bz = z + nz * (d + .7);
        if (blockedPt(bx, bz) || onRoad(bx, bz, .3) || circles.some(c => !c[3] && Math.hypot(c[0] - bx, c[1] - bz) < c[2] + 1.2) || binPts.some(([px, pz]) => Math.hypot(px - bx, pz - bz) < 25)) continue;
        binPts.push([bx, bz, Math.atan2(nx, nz)]); acc = 0; } } }
  const binG = new THREE.CylinderGeometry(.24, .2, .6, 14, 1, true); binG.translate(0, .72, 0); const rimG = new THREE.TorusGeometry(.245, .025, 6, 16); rimG.rotateX(Math.PI / 2); rimG.translate(0, 1.02, 0);
  const postG = new THREE.CylinderGeometry(.04, .05, .45, 8); postG.translate(0, .22, 0); const botG = new THREE.CircleGeometry(.2, 14); botG.rotateX(Math.PI / 2); botG.translate(0, .43, 0);
  const bandG = new THREE.TorusGeometry(.225, .015, 5, 16); bandG.rotateX(Math.PI / 2); bandG.translate(0, .72, 0);
  const plate = canvasTex(128, 40, (c, w, h) => { c.fillStyle = '#2a3a30'; c.fillRect(0, 0, w, h); c.fillStyle = '#e8e0c8'; c.font = 'bold 26px Georgia, serif'; c.textAlign = 'center'; c.fillText('LITTER', 64, 29); });
  const plG = new THREE.PlaneGeometry(.3, .1); plG.translate(0, .86, .245);
  const parts = [[binG, toon(0x2a3a30, { side: THREE.DoubleSide })], [rimG, rimM], [postG, rimM], [botG, rimM], [bandG, rimM], [plG, new THREE.MeshBasicMaterial({ map: plate, color: 0xbbbbbb })]];
  for (const [g, m] of parts) { const im = new THREE.InstancedMesh(g, m, binPts.length); binPts.forEach(([x, z, r], i) => { E.set(0, r, 0); Q.setFromEuler(E); M.compose(new THREE.Vector3(x, 0, z), Q, new THREE.Vector3(1, 1, 1)); im.setMatrixAt(i, M); }); im.castShadow = true; scene.add(im); }
  binPts.forEach(([x, z]) => circles.push([x, z, .32]));
  // and the odd bit of litter blowing about the kerbs: newspaper sheets and fag packets
  const papM = toon(0xd8d2c2, { side: THREE.DoubleSide }), pg = new THREE.PlaneGeometry(.34, .26); pg.rotateX(-Math.PI / 2); pg.translate(0, .025, 0);
  const papIM = new THREE.InstancedMesh(pg, papM, binPts.length * 2); binPts.forEach(([x, z], i) => { for (let k = 0; k < 2; k++) { E.set((hsh(x, z, k + 2) - .5) * .3, hsh(z, x, k) * 6, 0); Q.setFromEuler(E); M.compose(new THREE.Vector3(x + (hsh(x, z, 9 + k) - .5) * 4, 0, z + (hsh(z, x, 4 + k) - .5) * 4), Q, new THREE.Vector3(1, 1, 1)); papIM.setMatrixAt(i * 2 + k, M); } }); scene.add(papIM);
  window.__lived = { posters: nP, hoardings: nH, bins: binPts.length, sample, binS: binPts.slice(0, 3) };
}

/* ---------- Victorian seafront shelters on the promenade either side of the pier: cream ironwork, a glazed screen down the middle,
   benches facing both ways (the sea, and the town), a verdigris pagoda roof ---------- */
function promShelters() {
  const cream = toon(0xe9e3d2), greenB = toon(0x2f4a3c), verd = toon(0x6f9488), wood = toon(0x7a5c42), glass = new THREE.MeshToonMaterial({ color: 0xbfd0d6, transparent: true, opacity: .25, depthWrite: false });
  const make = (x, z, ry) => { if (SF.pier && [[0, 0], [4, 0], [-4, 0], [0, 2.5], [0, -2.5]].some(([dx, dz]) => pip(x + dx, z + dz, SF.pier))) return; const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
    const box = (w, h, d, m, px, py, pz) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(px, py, pz); o.castShadow = m !== glass; g.add(o); return o; };
    const L = 7, D = 3.4, H = 2.7;
    for (const px of [-L / 2, 0, L / 2]) for (const pz of [-D / 2, D / 2]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.07, .08, H, 10), cream); c.position.set(px, H / 2, pz); g.add(c); const cp = new THREE.Mesh(new THREE.CylinderGeometry(.14, .07, .18, 10), cream); cp.position.set(px, H, pz); g.add(cp);
      for (const d of [-1, 1]) { const br = new THREE.Mesh(new THREE.TorusGeometry(.32, .025, 5, 10, Math.PI / 2), cream); br.position.set(px + d * .32, H - .34, pz); br.rotation.z = d > 0 ? Math.PI / 2 : 0; g.add(br); } }
    box(L, .9, .06, greenB, 0, .55, 0); box(L, H - 1.15, .02, glass, 0, 1.0 + (H - 1.15) / 2, 0); for (let k = 1; k < 10; k++) box(.03, H - 1.15, .04, cream, -L / 2 + k * L / 10, 1.0 + (H - 1.15) / 2, 0); box(L, .04, .05, cream, 0, 1.0, 0);
    for (const sx of [-1, 1]) { box(.06, .9, D, greenB, sx * L / 2, .55, 0); box(.02, H - 1.15, D, glass, sx * L / 2, 1.0 + (H - 1.15) / 2, 0); }
    for (const sz of [-1, 1]) { for (let k = 0; k < 3; k++) box(L * .9, .04, .1, wood, 0, .48, sz * (.2 + k * .12)); for (let k = 0; k < 2; k++) box(L * .9, .1, .03, wood, 0, .72 + k * .15, sz * .08); }
    box(L + .6, .16, D + .6, cream, 0, H + .1, 0); box(L + .75, .06, D + .75, verd, 0, H + .2, 0);
    const roof = new THREE.Mesh(hipRoof(L + .7, D + .7, 1.2), toon(0x6f9488, { side: THREE.DoubleSide })); roof.position.set(0, H + .22, 0); g.add(roof);
    for (const sx of [-1, 1]) { const fin = new THREE.Mesh(new THREE.SphereGeometry(.11, 10, 8), cream); fin.position.set(sx * (L - D) / 2 * .9, H + 1.45, 0); g.add(fin); const sp = new THREE.Mesh(new THREE.ConeGeometry(.035, .35, 6), cream); sp.position.set(fin.position.x, H + 1.68, 0); g.add(sp); }
    bakeStatic(g); g.updateMatrixWorld(); const c = [[-L / 2, -.15], [L / 2, -.15], [L / 2, .15], [-L / 2, .15]].map(([lx, lz]) => { const v = new THREE.Vector3(lx, 0, lz).applyMatrix4(g.matrixWorld); return [v.x, v.z]; }); addSolid(area(c) < 0 ? c.reverse() : c);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const v = new THREE.Vector3(sx * L / 2, 0, sz * D / 2).applyMatrix4(g.matrixWorld); circles.push([v.x, v.z, .2]); } };
  const pe = PLACES.find(p => p.id === 'pier'); if (!pe) return;
  let made = 0;
  for (const side of [-1, 1]) for (const dd of [38, 50, 62, 75, 90, 110, 130, 150]) { if (made >= (side < 0 ? 1 : 2)) break; const dx = side * dd;
    for (let dz = -6; dz <= 12; dz += 1.5) { const x = pe.x + dx, z = pe.z + dz + (side < 0 ? dd * .25 : 0);
      const ok = [[0, 0], [4, 0], [-4, 0], [0, 2.4], [0, -2.4], [4, 2.4], [-4, -2.4], [4, -2.4], [-4, 2.4]].every(([a, b]) => !blocked(x + a, z + b)) && !onRoad(x, z, 4);
      if (ok) { let ry = 0, bd = 1e9; if (SF.edge) for (let i = 1; i < SF.edge.length; i++) { const [ax, az] = SF.edge[i - 1], [bx, bz] = SF.edge[i], d = Math.hypot((ax + bx) / 2 - x, (az + bz) / 2 - z); if (d < bd) { bd = d; ry = -Math.atan2(bz - az, bx - ax); } }
        make(x, z, ry); made++; (window.__ps = window.__ps || []).push([+x.toFixed(1), +z.toFixed(1)]); break; } } }
}

/* ---------- two landmarks built by hand from their real footprints:
   the Town Hall (Thomas Cooper, 1830-32): stucco Greek Revival, a giant Doric portico with an Ionic one stacked above it and a pediment on top;
   the Theatre Royal, New Road: the 1894 red-brick front with octagonal corner turrets under copper ogee domes, and the colonnade of
   coupled columns carrying a balcony along the pavement ---------- */
const LANDMARK = {};
function landmarks() {
  const edges = P => { const ccw = area(P) > 0, out = []; for (let k = 0; k < P.length; k++) { const a = P[k], b = P[(k + 1) % P.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < .5) continue; const ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len; let nx = uz, nz = -ux; if (!ccw) { nx = -nx; nz = -nz; } out.push({ a, b, len, ux, uz, nx, nz, mx: (a[0] + b[0]) / 2, mz: (a[1] + b[1]) / 2, ry: Math.atan2(nx, nz) }); } return out; };
  const walls = (P, H, m) => { const pos = []; for (let k = 0; k < P.length; k++) { const [ax, az] = P[k], [bx, bz] = P[(k + 1) % P.length]; pos.push(ax, 0, az, bx, 0, bz, bx, H, bz, ax, 0, az, bx, H, bz, ax, H, az); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); const o = new THREE.Mesh(g, m); m.side = THREE.DoubleSide; o.castShadow = o.receiveShadow = true; scene.add(o); const top = flatShape(P, H, 0x4a4744); scene.add(top); };
  const LMG = [], grp = (e, out = 0) => { const g = new THREE.Group(); g.position.set(e.mx + e.nx * out, 0, e.mz + e.nz * out); g.rotation.y = e.ry; scene.add(g); LMG.push(g); return g; };
  const add = (geo, m, x, y, z, par) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; par.add(o); return o; };
  const toW = (g, x, z) => { g.updateMatrixWorld(true); const v = new THREE.Vector3(x, 0, z).applyMatrix4(g.matrixWorld); return [v.x, v.z]; };
  const lit = new THREE.MeshBasicMaterial({ color: 0xf2cf86 }), darkW = toon(0x23262a);
  const windows = (e, floors, m, skip = () => false, arched = false) => { const n = Math.floor((e.len - 2) / 3.3); if (n < 1) return; const g = grp(e, .02);
    for (let i = 0; i < n; i++) { const x = -e.len / 2 + 1 + (i + .5) * (e.len - 2) / n; if (skip(x)) continue;
      for (const y of floors) { const on = Math.abs(Math.sin(e.mx * 3 + x * 7 + y * 13)) < .3; add(new THREE.PlaneGeometry(1.1, 1.9), on ? lit : darkW, x, y, .02, g);
        add(new THREE.BoxGeometry(1.4, .14, .22), m, x, y - 1.02, .08, g); add(new THREE.BoxGeometry(1.4, .18, .12), m, x, y + 1.05, .05, g);
        if (arched) add(new THREE.CylinderGeometry(.62, .62, .1, 14, 1, false, -Math.PI / 2, Math.PI), m, x, y + .95, .06, g).rotation.x = Math.PI / 2;
        add(new THREE.BoxGeometry(.04, 1.9, .04), toon(0xd9d3c4), x, y, .04, g); add(new THREE.BoxGeometry(1.1, .04, .04), toon(0xd9d3c4), x, y + .15, .04, g); } } };
  // ---------------- Town Hall
  { const P0 = namedPoly.get('Brighton Town Hall'); if (P0) { const P = area(P0) < 0 ? P0.slice().reverse() : P0, H = 15.5, stucco = toon(0xe6dfcf), shade = toon(0xd2cab8), ink = toon(0x2a2a2a);
    walls(P, H, toon(0xe6dfcf)); const E = edges(P);
    for (const e of E) { const g = grp(e, 0); add(new THREE.BoxGeometry(e.len + .6, .55, .7), stucco, 0, H - .3, .3, g); add(new THREE.BoxGeometry(e.len + .2, .9, .3), stucco, 0, H + .45, .12, g);   // cornice and parapet
      if (e.len > 3) { add(new THREE.BoxGeometry(e.len, 4, .12), shade, 0, 2, .06, g); for (const y of [1, 2, 3]) add(new THREE.BoxGeometry(e.len, .05, .14), toon(0xb3ab9a), 0, y, .07, g); add(new THREE.BoxGeometry(e.len + .3, .3, .35), stucco, 0, 4.1, .15, g); } }
    // porticos go on the sides with the most open ground in front of them (the square, the street), not on a back lane
    const room = e => { let d = 1.5; while (d < 40) { let hit = false; for (const o of [-6, 0, 6]) { const x = e.mx + e.nx * d + e.uz * o * 0 + e.ux * o, z = e.mz + e.nz * d + e.uz * o; if (blockedPt(x, z)) { hit = true; break; } } if (hit) break; d += 1; } return d; };
    const faces = E.filter(e => e.len > 12).map(e => ({ e, road: room(e) })).sort((a, b) => b.road - a.road || b.e.len - a.e.len);
    const porticos = faces.slice(0, 2).map(f => f.e);
    for (const e of E) windows(e, [6.2, 9.8, 13.1], stucco, x => porticos.includes(e) && Math.abs(x) < 7.5);
    if (porticos[0]) { const e = porticos[0]; LANDMARK.townhall = [e.mx + e.nx * 20, e.mz + e.nz * 20, e.mx, e.mz]; }
    for (const e of porticos) { const g = grp(e, 0), W = 12.4, D = 3.4, cols = [-4.35, -1.45, 1.45, 4.35];
      for (let k = 0; k < 3; k++) add(new THREE.BoxGeometry(W + 1.6 - k * .5, .15, D + 1.4 - k * .45), toon(0xcfc8b8), 0, .075 + k * .15, D / 2 + .7 - k * .22, g);
      for (const x of cols) { const c = add(new THREE.CylinderGeometry(.48, .55, 7.2, 16), stucco, x, .45 + 3.6, D, g); add(new THREE.BoxGeometry(1.25, .3, 1.25), stucco, x, 7.8, D, g);
        add(new THREE.CylinderGeometry(.4, .46, 5.6, 16), stucco, x, 9.1 + 2.8, D, g); add(new THREE.BoxGeometry(1.1, .22, .5), stucco, x, 14.8, D, g);
        for (const sx of [-1, 1]) add(new THREE.CylinderGeometry(.17, .17, .55, 10), stucco, x + sx * .45, 14.68, D, g).rotation.x = Math.PI / 2;
        const [wx, wz] = toW(g, x, D); circles.push([wx, wz, .62]); }
      add(new THREE.BoxGeometry(W, 1.15, D + .6), stucco, 0, 8.55, D / 2, g);
      const tri = canvasTex(512, 48, (c, w, h) => { c.fillStyle = '#e6dfcf'; c.fillRect(0, 0, w, h); c.fillStyle = '#bdb5a4'; for (let x = 6; x < w; x += 32) { c.fillRect(x, 6, 4, h - 12); c.fillRect(x + 8, 6, 4, h - 12); c.fillRect(x + 16, 6, 4, h - 12); } });
      add(new THREE.PlaneGeometry(W - .2, .7), toon(0xffffff, { map: tri }), 0, 8.6, D + .31, g);
      add(new THREE.BoxGeometry(W + .3, .9, D + .7), stucco, 0, 15.35, D / 2, g);
      const nm = canvasTex(512, 64, (c, w, h) => { c.fillStyle = '#e6dfcf'; c.fillRect(0, 0, w, h); c.fillStyle = '#3a3630'; c.font = 'bold 40px Georgia, serif'; c.textAlign = 'center'; c.fillText('T O W N   H A L L', w / 2, 46); });
      add(new THREE.PlaneGeometry(8, 1), new THREE.MeshBasicMaterial({ map: nm, color: 0xd8d8d8 }), 0, 15.35, D + .36, g);
      const ped = new THREE.Shape([new THREE.Vector2(-W / 2 - .3, 0), new THREE.Vector2(W / 2 + .3, 0), new THREE.Vector2(0, 2.6)]); const pg = new THREE.ExtrudeGeometry(ped, { depth: D + .8, bevelEnabled: false }); pg.translate(0, 0, -.1);
      add(pg, stucco, 0, 15.8, 0, g);
      // the doors, a fanlight, lamps either side
      add(new THREE.BoxGeometry(2.4, 3.6, .2), toon(0x3a2e24), 0, 2.25, .12, g); add(new THREE.CylinderGeometry(1.2, 1.2, .12, 16, 1, false, -Math.PI / 2, Math.PI), lit, 0, 4.05, .1, g).rotation.x = Math.PI / 2;
      for (const sx of [-1, 1]) { add(new THREE.BoxGeometry(.06, .06, .6), ink, sx * 2.2, 3.6, .4, g); add(new THREE.SphereGeometry(.22, 10, 8), lit, sx * 2.2, 3.35, .7, g); }
      const [lx, lz] = toW(g, 0, 2.5); const L = new THREE.PointLight(0xffd8a0, 6, 14, 1.6); L.position.set(lx, 3.4, lz); scene.add(L); } } }
  // ---------------- Theatre Royal
  { const P0 = namedPoly.get('Theatre Royal'); if (P0) { const P = area(P0) < 0 ? P0.slice().reverse() : P0, H = 14, brick = toon(0x7e3a2c), terra = toon(0xd2b48c), verd = toon(0x6f9488), iron = toon(0x1f2a24);
    walls(P, H, toon(0x7e3a2c)); const E = edges(P);
    for (const e of E) { const g = grp(e, 0); add(new THREE.BoxGeometry(e.len + .4, .45, .45), terra, 0, H - .2, .2, g); add(new THREE.BoxGeometry(e.len, .25, .2), terra, 0, 4.6, .1, g); add(new THREE.BoxGeometry(e.len, .25, .2), terra, 0, 9.2, .1, g); }
    // the theatre stands on the west side of New Road, facing east across it to the Pavilion grounds
    let front = E.filter(e => e.len > 10 && e.nx > .6).sort((a, b) => b.len * (b.nx + .2) - a.len * (a.nx + .2))[0];
    if (!front) front = E.filter(e => e.len > 10).sort((a, b) => roadAt(b.mx + b.nx * 8, b.mz + b.nz * 8) - roadAt(a.mx + a.nx * 8, a.mz + a.nz * 8) || b.len - a.len)[0];
    for (const e of E) windows(e, [6.8, 11.3], terra, () => false, true);
    if (front) { LANDMARK.theatre = [front.mx + front.nx * 11, front.mz + front.nz * 11, front.mx, front.mz]; LANDMARK.theatreFront = front; }
    if (front) { const e = front, g = grp(e, 0), FL = Math.min(e.len, 44), TW = FL / 2 - 1.8;
      // octagonal turrets under ogee domes at each end of the front
      for (const sx of [-1, 1]) { const tx = sx * TW; add(new THREE.CylinderGeometry(2.2, 2.2, 17.5, 8), brick, tx, 8.75, .9, g); for (const y of [4.6, 9.2, 13.8, 17.4]) add(new THREE.CylinderGeometry(2.35, 2.35, .3, 8), terra, tx, y, .9, g);
        add(new THREE.LatheGeometry([[0, 0], [2.3, 0], [2.5, .9], [2.0, 2.2], [1.0, 3.3], [.35, 4.2], [.15, 4.8], [0, 5.1]].map(([r, y]) => new THREE.Vector2(r, y)), 16), verd, tx, 17.55, .9, g);
        add(new THREE.SphereGeometry(.22, 10, 8), toon(0xc9a24a), tx, 22.8, .9, g);
        for (const y of [7, 11.5, 15.6]) add(new THREE.PlaneGeometry(.9, 1.6), Math.abs(Math.sin(y * sx)) < .4 ? lit : darkW, tx, y, 3.11, g);
        const [wx, wz] = toW(g, tx, .9); circles.push([wx, wz, 2.4]); }
      // the colonnade: coupled columns with bulbous bases carrying a balcony over the pavement
      const CD = 3.2, cl = TW - 2.6;
      for (let x = -cl; x <= cl + .01; x += (2 * cl) / Math.max(1, Math.round(2 * cl / 3.6))) for (const dx of [-.22, .22]) { add(new THREE.CylinderGeometry(.12, .14, 3.6, 10), terra, x + dx, 2.1, CD, g); add(new THREE.SphereGeometry(.24, 10, 8), terra, x + dx, .4, CD, g); add(new THREE.BoxGeometry(.36, .2, .36), terra, x + dx, 3.95, CD, g);
        if (dx > 0) { const [wx, wz] = toW(g, x, CD); circles.push([wx, wz, .45]); } }
      add(new THREE.BoxGeometry(2 * cl + 1.2, .35, CD + .6), terra, 0, 4.2, CD / 2, g);
      for (let x = -cl; x <= cl; x += .45) add(new THREE.BoxGeometry(.05, .7, .05), iron, x, 4.75, CD + .2, g);
      add(new THREE.BoxGeometry(2 * cl + .4, .07, .1), iron, 0, 5.12, CD + .2, g);
      // the name, lit, over the balcony; playbills between the columns; globe lamps
      const nm = canvasTex(1024, 128, (c, w, h) => { c.fillStyle = '#1a1412'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffe3a0'; c.font = 'bold 88px Georgia, serif'; c.textAlign = 'center'; c.fillText('THEATRE  ROYAL', w / 2, 98); });
      { const sw = Math.min(13, 2 * TW - 5); add(new THREE.PlaneGeometry(sw, sw * 1.6 / 13 * 1.25), new THREE.MeshBasicMaterial({ map: nm }), 0, 7.2, .14, g); }
      const bills = [['TONIGHT', 'THE MOUSE IN THE MANOR', 'a thriller in three acts'], ['ALL NEXT WEEK', 'NOËL & THE NIGHTINGALES', 'songs & sketches'], ['MATINÉE SAT 2.30', 'CHARLEY’S AUNT', 'the laughter hit'], ['BOX OFFICE', 'OPEN 10 TILL 9', 'stalls 2/6 · gallery 6d']];
      bills.forEach(([a, b2, c2], i) => { const t = canvasTex(256, 360, (c, w, h) => { c.fillStyle = '#ece2c8'; c.fillRect(0, 0, w, h); c.strokeStyle = '#7e3a2c'; c.lineWidth = 8; c.strokeRect(8, 8, w - 16, h - 16); c.fillStyle = '#7e3a2c'; c.textAlign = 'center'; c.font = 'bold 26px Georgia'; c.fillText(a, w / 2, 60); c.fillStyle = '#1a1a1a'; c.font = 'bold 30px Georgia'; const words = b2.split(' '); let line = '', y = 140; for (const wd of words) { if ((line + wd).length > 12) { c.fillText(line, w / 2, y); line = ''; y += 38; } line += wd + ' '; } c.fillText(line, w / 2, y); c.font = 'italic 20px Georgia'; c.fillText(c2, w / 2, 320); });
        const x = -cl + (i + .5) * (2 * cl) / 4; add(new THREE.BoxGeometry(1.2, 1.7, .08), toon(0x2a201a), x, 1.9, .1, g); add(new THREE.PlaneGeometry(1.05, 1.5), toon(0xffffff, { map: t, emissive: 0x3a2a10 }), x, 1.9, .15, g); });
      add(new THREE.BoxGeometry(3.2, 3.2, .2), toon(0x3a1e18), 0, 1.7, .12, g); add(new THREE.PlaneGeometry(2.6, 2.6), lit, 0, 1.7, .23, g);
      for (const sx of [-1, 1]) add(new THREE.SphereGeometry(.26, 12, 10), lit, sx * cl * .5, 4.75, CD, g);
      const [lx, lz] = toW(g, 0, 2); const L = new THREE.PointLight(0xffc98a, 9, 18, 1.5); L.position.set(lx, 3.2, lz); scene.add(L); } } }
  LMG.forEach(bakeStatic);
}

/* ---------- enamel street-name plates on the corner buildings, so you can find your way like a local ---------- */
function streetPlates(data) {
  const texCache = new Map(), placed = [];
  const tex = name => { if (texCache.has(name)) return texCache.get(name); const up = name.toUpperCase(), fs = up.length > 16 ? 30 : 38;
    const t = canvasTex(512, 96, (c, w, h) => { c.fillStyle = '#f1eee6'; c.fillRect(0, 0, w, h); c.strokeStyle = '#111'; c.lineWidth = 8; c.strokeRect(10, 10, w - 20, h - 20); c.lineWidth = 2; c.strokeRect(20, 20, w - 40, h - 40); c.fillStyle = '#111'; c.font = `bold ${fs}px Georgia, serif`; c.textAlign = 'center'; c.fillText(up, w / 2, h / 2 + fs * .36); });
    const m = new THREE.MeshBasicMaterial({ map: t, color: 0xcfcfcf }); texCache.set(name, m); return m; };
  const geo = new THREE.PlaneGeometry(1.5, .28), back = new THREE.BoxGeometry(1.56, .32, .03), backM = toon(0x1a1a1a), PR = new THREE.Group(); scene.add(PR);
  for (const [P, t, name] of data.r) { if (!name || P.length < 2 || /footway|path|steps|service/.test(t)) continue;
    for (const [x, z] of [P[0], P[P.length - 1], P[P.length >> 1]]) { if (!inBound(x, z) || placed.some(([px, pz, pn]) => pn === name && Math.hypot(px - x, pz - z) < 45) || placed.some(([px, pz]) => Math.hypot(px - x, pz - z) < 4)) continue;
      let best = null;
      for (const sd of solids) { if (sd.lvl || !sd.bld || sd.bld < 5 || sd.maxx < x - 9 || sd.minx > x + 9 || sd.maxz < z - 9 || sd.minz > z + 9) continue; const Q = sd.P; if (!Q || Q.length < 4) continue; const ccw = area(Q) > 0;
        for (let k = 0; k < Q.length; k++) { const a = Q[k], b = Q[(k + 1) % Q.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 3) continue;
          const ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len; let nx = uz, nz = -ux; if (!ccw) { nx = -nx; nz = -nz; }
          const tt = Math.max(1.2, Math.min(len - 1.2, (x - a[0]) * ux + (z - a[1]) * uz)), wx = a[0] + ux * tt, wz = a[1] + uz * tt, d = Math.hypot(wx - x, wz - z);
          if (d > 9 || (x - wx) * nx + (z - wz) * nz < 1) continue;
          if (streetName(wx + nx * 4, wz + nz * 4) !== name) continue;
          if (!best || d < best.d) best = { d, wx, wz, nx, nz }; } }
      if (!best) continue;
      const ry = Math.atan2(best.nx, best.nz), px = best.wx + best.nx * .06, pz = best.wz + best.nz * .06;
      const bk = new THREE.Mesh(back, backM); bk.position.set(best.wx + best.nx * .03, 4.3, best.wz + best.nz * .03); bk.rotation.y = ry; PR.add(bk);
      const pl = new THREE.Mesh(geo, tex(name)); pl.position.set(px, 4.3, pz); pl.rotation.y = ry; PR.add(pl);
      placed.push([x, z, name, +(best.wx + best.nx * 5).toFixed(1), +(best.wz + best.nz * 5).toFixed(1), +ry.toFixed(2)]); } }
  bakeStatic(PR); window.__plates = placed;
}

/* ---------- street life, 1930s: news stands with the evening placards, costermongers' barrows, a few motors parked at the kerb,
   and the foghorn out in the Channel ---------- */
function streetLife() {
  const spotNear = (x0, z0, need = 1.4) => { for (let r = 0; r < 30; r += 1.5) for (let a = 0; a < 6.28; a += .35) { const x = x0 + Math.cos(a) * r, z = z0 + Math.sin(a) * r;
      if (blockedPt(x, z) || onRoad(x, z, need) || circles.some(c => !c[3] && Math.hypot(c[0] - x, c[1] - z) < c[2] + need)) continue;
      let rd = -1, bd = 1e9; for (let b = 0; b < 6.28; b += .2) { let d = 0; while (d < 7 && !onRoad(x + Math.cos(b) * d, z + Math.sin(b) * d, 0)) d += .4; if (d < bd) { bd = d; rd = b; } }
      if (bd > 4.5) continue; if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([u, v]) => blockedPt(x + u * need, z + v * need))) continue;
      return [x, z, Math.atan2(Math.cos(rd), Math.sin(rd))]; } return null; };
  const add = (geo, m, x, y, z, par) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; par.add(o); return o; };
  const placards = ['BRIEF FOUND DEAD\nAT CLOCK TOWER', 'POLICE BAFFLED:\n“EVERY BOX TICKED”', 'LATEST: GALE\nWARNING FOR\nCHANNEL', 'PIER SEASON\nENDS: OFFICIAL', 'ALBION WIN\nAT THE GOLDSTONE', 'MAN IN GREEN\nSCARF SOUGHT'];
  const placardTex = i => canvasTex(256, 360, (c, w, h) => { c.fillStyle = '#f3efe2'; c.fillRect(0, 0, w, h); c.fillStyle = '#1a1a1a'; c.fillRect(0, 0, w, 64); c.fillStyle = '#f3efe2'; c.font = 'bold 30px Georgia'; c.textAlign = 'center'; c.fillText('EVENING ARGUS', w / 2, 44);
    c.fillStyle = '#111'; c.font = 'bold 34px Arial Black, Arial'; placards[i % placards.length].split('\n').forEach((l, k) => c.fillText(l, w / 2, 130 + k * 48)); c.fillStyle = 'rgba(80,70,50,.15)'; for (let k = 0; k < 30; k++) c.fillRect((k * 53) % w, (k * 97) % h, 8, 3); });
  // news stands at the busiest corners
  const NEWS = [[8, -14], roadPt.get('North Street'), roadPt.get('East Street'), roadPt.get('Queen\'s Road'), roadPt.get('Western Road'), roadPt.get('West Street')].filter(Boolean);
  let ni = 0;
  for (const [x0, z0] of NEWS) { const sp = spotNear(x0, z0, 1.3); if (!sp) continue; const [x, z, ry] = sp, G = new THREE.Group(); G.position.set(x, 0, z); G.rotation.y = ry; scene.add(G);
    const wood = toon(0x4b3a2c), paper = toon(0xe8e4d8);
    add(new THREE.BoxGeometry(1.4, .9, .7), wood, 0, .45, 0, G); add(new THREE.BoxGeometry(1.5, .06, .8), wood, 0, .93, 0, G);
    for (let k = 0; k < 4; k++) add(new THREE.BoxGeometry(.36, .1 + k * .02, .45), paper, -.5 + k * .33, 1.0 + k * .01, 0, G);
    for (const sx of [-1, 1]) { const ab = new THREE.Group(); ab.position.set(sx * 1.25, 0, .3); ab.rotation.y = sx * .3; G.add(ab);
      for (const sz of [-1, 1]) { const p = add(new THREE.BoxGeometry(.62, 1.0, .03), wood, 0, .5, sz * .13, ab); p.rotation.x = -sz * .15; }
      const f = add(new THREE.PlaneGeometry(.52, .74), toon(0xffffff, { map: placardTex(ni++) }), 0, .52, .16, ab); f.rotation.x = -.15; }
    const v = toonPerson('trench', { seed: 50 + ni, noProp: true }); v.g.position.set(0, 0, -.75); v.g.userData.dyn = true; G.add(v.g); bakeStatic(G); FX.push(t => { v.head.rotation.y = Math.sin(t * .4 + x) * .5; });
    circles.push([x, z, 1.1]); (window.__lifeP = window.__lifeP || []).push(['n', +x.toFixed(1), +z.toFixed(1), +ry.toFixed(2)]); }
  // costermongers' barrows: fruit, and roast chestnuts with a glowing brazier
  const BAR = [roadPt.get('Gardner Street'), roadPt.get('Kensington Gardens'), roadPt.get('Ship Street'), roadPt.get('Duke Street'), roadPt.get('Bond Street'), [40, 30]].filter(Boolean);
  let bi = 0;
  for (const [x0, z0] of BAR) { const sp = spotNear(x0, z0, 1.2); if (!sp) continue; const [x, z, ry] = sp, G = new THREE.Group(); G.position.set(x, 0, z); G.rotation.y = ry + Math.PI / 2; scene.add(G);
    const wood = toon(0x6b5440), chest = bi % 3 === 2;
    add(new THREE.BoxGeometry(2, .12, 1), wood, 0, .85, 0, G); for (const sz of [-1, 1]) add(new THREE.BoxGeometry(2, .25, .05), wood, 0, 1.0, sz * .5, G);
    for (const sz of [-1, 1]) { const wh = add(new THREE.TorusGeometry(.42, .05, 6, 16), toon(0x2a2a2a), .2, .42, sz * .55, G); }
    for (const sx of [-1, 1]) { add(new THREE.BoxGeometry(.8, .055, .055), wood, -1.37, .93, sx * .32, G).rotation.z = -.25; add(new THREE.CylinderGeometry(.035, .035, .16, 8), toon(0x1a1a1a), -1.78, 1.03, sx * .32, G).rotation.x = Math.PI / 2; }
    if (chest) { add(new THREE.CylinderGeometry(.3, .25, .5, 12), toon(0x2a2a2a), .3, 1.15, 0, G); const glow = add(new THREE.CylinderGeometry(.26, .26, .05, 12), new THREE.MeshBasicMaterial({ color: 0xff8a2a }), .3, 1.41, 0, G); const L = new THREE.PointLight(0xff8a3a, 4, 7, 1.6); L.position.set(0, 1.8, 0); G.add(L); FX.push(t => { L.intensity = 3.5 + Math.sin(t * 9 + x) * .8; }); }
    else { const cols = [0xc2452a, 0xe08a2a, 0x9ab84a, 0xd9c04a]; for (let k = 0; k < 4; k++) { const cx = -.7 + k * .47; add(new THREE.BoxGeometry(.42, .15, .8), wood, cx, .98, 0, G); for (let j = 0; j < 8; j++) add(new THREE.SphereGeometry(.07, 8, 6), toon(cols[(k + bi) % 4]), cx + ((j % 2) - .5) * .18, 1.1 + Math.floor(j / 4) * .06, -.3 + (j % 4) * .2, G); } }
    const sign = canvasTex(256, 64, (c, w, h) => { c.fillStyle = '#efe9da'; c.fillRect(0, 0, w, h); c.fillStyle = '#1a1a1a'; c.font = 'bold 30px Georgia'; c.textAlign = 'center'; c.fillText(chest ? 'HOT CHESTNUTS' : 'FRESH FRUIT', w / 2, 30); c.font = 'italic 20px Georgia'; c.fillText(chest ? '1d a bag' : 'oranges 2 a penny', w / 2, 56); });
    const sg = add(new THREE.PlaneGeometry(1, .25), new THREE.MeshBasicMaterial({ map: sign, color: 0xcccccc }), 0, 1.3, .53, G);
    const v = toonPerson(bi % 2 ? 'lady' : 'gent', { seed: 80 + bi, noProp: true }); v.g.position.set(.2, 0, -1.0); v.g.userData.dyn = true; G.add(v.g); bakeStatic(G); FX.push(t => { v.head.rotation.y = Math.sin(t * .5 + bi) * .5; });
    circles.push([x, z, 1.4]); bi++; (window.__lifeP = window.__lifeP || []).push(['b', +x.toFixed(1), +z.toFixed(1), +ry.toFixed(2)]); }
  // motors parked at the kerb on the wide streets
  let pk = 0;
  for (const w of vehWays) { if (pk >= 9 || w.w < 12 || w.P.length < 2) continue; const P = w.P, k = P.length >> 1, a = P[Math.max(0, k - 1)], b = P[k], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 14) continue;
    const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, off = w.w / 2 - 1.2, x = (a[0] + b[0]) / 2 - uz * off, z = (a[1] + b[1]) / 2 + ux * off;
    if (!inBound(x, z) || blockedPt(x, z) || circles.some(c => !c[3] && Math.hypot(c[0] - x, c[1] - z) < c[2] + 2.5) || Math.hypot(x, z) < 30) continue;
    const v = makeVehicle(pk % 3 === 1 ? 'van' : 'saloon'); v.userData.beams.forEach(bm => bm.visible = false); v.position.set(x, 0, z); v.rotation.y = Math.atan2(ux, uz); scene.add(v);
    circles.push([x, z, 1.1], [x - ux * 1.5, z - uz * 1.5, 1.1], [x + ux * 1.5, z + uz * 1.5, 1.1]); pk++; }
  window.__life = { news: ni, barrows: bi, parked: pk };
}
// the foghorn: a long low note out in the Channel every so often, louder the nearer you are to the sea
let fogT = 20;
function foghorn(dt) { if (!AC) return; fogT -= dt; if (fogT > 0) return; fogT = 38 + Math.random() * 25;
  const near = Math.max(0, Math.min(1, (player.z - 250) / 250)) * .7 + .15, t = AC.currentTime;
  for (const [f, v] of [[98, .5], [147, .25], [196, .12]]) { const o = AC.createOscillator(), g = AC.createGain(), lp = AC.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = f; lp.type = 'lowpass'; lp.frequency.value = 420;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * near * .5, t + .8); g.gain.setValueAtTime(v * near * .5, t + 3.2); g.gain.linearRampToValueAtTime(0, t + 4.6);
    o.connect(lp).connect(g).connect(sfxBus || AC.destination); o.start(t); o.stop(t + 4.8); } }

/* ---------- steam curling up out of the manholes: the city breathing in the cold ---------- */
function steamVents() {
  // a lumpy puff: a cluster of soft blobs, so the column breaks up into billows instead of one smooth glow
  const tex = canvasTex(128, 128, (c, w, h) => { let sd = 3; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
    for (let k = 0; k < 14; k++) { const x = 30 + r() * 68, y = 30 + r() * 68, rad = 14 + r() * 22, g = c.createRadialGradient(x, y, 1, x, y, rad); g.addColorStop(0, 'rgba(236,236,232,.42)'); g.addColorStop(1, 'rgba(236,236,232,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); } });
  const cover = canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#2a2a2a'; c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill(); c.strokeStyle = '#444'; c.lineWidth = 4; for (let r = 14; r < 60; r += 12) { c.beginPath(); c.arc(64, 64, r, 0, 7); c.stroke(); } c.fillStyle = '#555'; c.font = 'bold 14px Arial'; c.textAlign = 'center'; c.fillText('B.C.', 64, 69); });
  const names = ['North Street', 'West Street', 'East Street', "Queen's Road", 'Western Road', 'Ship Street', 'Old Steine', 'Church Street'];
  const spots = [[9, 16]]; for (const n of names) { const p = roadPt.get(n); if (p) spots.push(p); }
  const parts = [];
  for (const [x0, z0] of spots) { let pos = null; for (let r = 0; r < 12 && !pos; r += 1) for (let a = 0; a < 6.28 && !pos; a += .5) { const x = x0 + Math.cos(a) * r, z = z0 + Math.sin(a) * r; if (onRoad(x, z, 0) && !blockedPt(x, z) && Math.hypot(x, z) > 10) pos = [x, z]; }
    if (!pos) continue; const [x, z] = pos; (window.__ventP = window.__ventP || []).push([+x.toFixed(1), +z.toFixed(1)]);
    const mc = new THREE.Mesh(new THREE.CircleGeometry(.45, 20), new THREE.MeshBasicMaterial({ map: cover, transparent: true, polygonOffset: true, polygonOffsetFactor: -4 })); mc.rotation.x = -Math.PI / 2; mc.position.set(x, .06, z); scene.add(mc);
    for (let k = 0; k < 30; k++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0, rotation: k * 2.1 })); sp.position.set(x, 0, z); scene.add(sp); parts.push({ sp, x, z, ph: k / 30, r: .6 + (k * 37 % 10) / 25, spin: ((k * 13) % 7 - 3) * .08 }); } }
  // dense where it leaves the grate, widening into billows as it climbs and leans away on the wind
  FX.push((t, dt) => { for (const p of parts) { const u = (t * .14 + p.ph) % 1, sw = Math.sin(t * .9 + p.ph * 11) * .3 * u;
    p.sp.position.set(p.x + sw + u * u * 2.2, .1 + u * 5, p.z + Math.cos(t * .6 + p.ph * 7) * .3 * u); p.sp.scale.setScalar((.35 + u * 2.3) * p.r);
    p.sp.material.rotation += p.spin * dt; p.sp.material.opacity = Math.min(1, u * 10) * Math.pow(1 - u, 1.2) * .75; } });
  window.__steam = parts.length / 30;
}

/* ---------- a Brighton Corporation tram: open-top double-decker in red and cream, lit lower saloon, decency boards
   carrying the adverts round the top deck, a trolley pole up to the wire. Double-ended, so it shuttles back and forth ---------- */
const TRAMS = [];
function makeTram(i) {
  const g = new THREE.Group(), dark = toon(0x1c1c1c, { detail: 'paint' }), lit = new THREE.MeshBasicMaterial({ color: 0xf2cf86 });
  // coachwork like the cars': varnished paint that catches the lamps, the waist panels lined out in gold with the fleet number and the Corporation's name
  const lining = canvasTex(512, 128, (c, w, h) => { c.fillStyle = '#8e231b'; c.fillRect(0, 0, w, h); const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,.12)'); gr.addColorStop(.5, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.25)'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#d9b45a'; c.lineWidth = 3; c.strokeRect(10, 10, w - 20, h - 20); c.lineWidth = 1.2; c.strokeRect(17, 17, w - 34, h - 34);
    c.fillStyle = '#e8c46a'; c.font = 'bold 26px Georgia, serif'; c.textAlign = 'center'; c.fillText('BRIGHTON CORPORATION TRAMWAYS', w / 2, h / 2 + 9);
    c.font = 'bold 30px Georgia, serif'; c.fillText(String(31 + i * 7), 44, h / 2 + 10); c.fillText(String(31 + i * 7), w - 44, h / 2 + 10); });
  const red = new THREE.MeshPhongMaterial({ color: 0xffffff, map: lining, shininess: 60, specular: 0x4a3a38 }), cream = new THREE.MeshPhongMaterial({ color: 0xe8dfc8, shininess: 45, specular: 0x3a3a36 }), brass = CARMAT.chrome || (CARMAT.chrome = new THREE.MeshPhongMaterial({ color: 0xb8bcc2, shininess: 160, specular: 0xffffff }));
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  const L = 8.6, W = 2.1;
  for (const z of [-2.4, 2.4]) { add(new THREE.BoxGeometry(1.6, .5, 1.9), dark, 0, .45, z); for (const sx of [-.72, .72]) for (const dz of [-.5, .5]) add(new THREE.CylinderGeometry(.38, .38, .12, 12), dark, sx, .4, z + dz).rotation.z = Math.PI / 2; }
  add(new THREE.BoxGeometry(W, .9, L - 2), red, 0, 1.15, 0);                 // waist panels
  add(new THREE.BoxGeometry(W, 1.2, L - 2), cream, 0, 2.2, 0);               // saloon
  for (let k = -2; k <= 2; k++) for (const sx of [-1, 1]) add(new THREE.PlaneGeometry(1.05, .85), lit, sx * (W / 2 + .01), 2.2, k * 1.25).rotation.y = sx * Math.PI / 2;
  for (let k = -2; k <= 2; k++) for (const sx of [-1, 1]) { add(new THREE.BoxGeometry(.03, .05, 1.07), dark, sx * (W / 2 + .02), 2.62, k * 1.25); add(new THREE.BoxGeometry(.03, .04, 1.07), dark, sx * (W / 2 + .02), 1.78, k * 1.25); add(new THREE.BoxGeometry(.03, .85, .04), dark, sx * (W / 2 + .02), 2.2, k * 1.25); }   // sashes and glazing bars
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(.04, .04, L - 2.2), brass, sx * (W / 2 + .03), 1.62, 0);   // brass rubbing strip
  add(new THREE.BoxGeometry(W + .1, .14, L - 1.8), dark, 0, 2.86, 0);
  for (const sz of [-1, 1]) { add(new THREE.BoxGeometry(W - .2, 1.0, 1), red, 0, 1.25, sz * (L / 2 - .5)); add(new THREE.BoxGeometry(W - .3, .06, 1.1), dark, 0, 1.8, sz * (L / 2 - .5));   // open platforms
    add(new THREE.CylinderGeometry(.18, .18, .1, 12), lit, 0, 1.15, sz * (L / 2 + .01)).rotation.x = Math.PI / 2;                      // headlamp
    const st = add(new THREE.BoxGeometry(.7, .08, 1.3), dark, -.4, 2.4, sz * (L / 2 - .7)); st.rotation.x = sz * .6; }                // stair up to the top deck
  // top deck: open, with decency boards carrying adverts
  const ad = canvasTex(512, 64, (c, w, h) => { c.fillStyle = '#e8dfc8'; c.fillRect(0, 0, w, h); c.fillStyle = '#7a1c16'; c.font = 'bold 40px Georgia'; c.textAlign = 'center'; c.fillText(['GLOSSOP’S COCOA · THE NATION’S NIGHTCAP', 'SANS SERIF STOUT · GOOD FOR YOU', 'ZEPHYR SOAP · WASHES WHITER'][i % 3], w / 2, 46); });
  for (const sx of [-1, 1]) { add(new THREE.BoxGeometry(.06, .7, L - 1.4), cream, sx * W / 2, 3.25, 0); add(new THREE.PlaneGeometry(L - 1.6, .55), toon(0xffffff, { map: ad }), sx * (W / 2 + .04), 3.25, 0).rotation.y = sx * Math.PI / 2; }
  for (const sz of [-1, 1]) add(new THREE.BoxGeometry(W, .7, .06), cream, 0, 3.25, sz * (L / 2 - .7));
  // the top deck closed in, as on the later Brighton cars: a lit saloon with passengers in the windows, under a red roof
  const pax = canvasTex(256, 64, (c, w, h) => { c.fillStyle = '#f2cf86'; c.fillRect(0, 0, w, h); const g2 = c.createLinearGradient(0, 0, 0, h); g2.addColorStop(0, 'rgba(255,240,200,.6)'); g2.addColorStop(1, 'rgba(160,100,40,.35)'); c.fillStyle = g2; c.fillRect(0, 0, w, h); });
  const paxM = new THREE.MeshBasicMaterial({ map: pax });
  for (let k = -2; k <= 2; k++) for (const sx of [-1, 1]) add(new THREE.PlaneGeometry(1.05, .55), paxM, sx * (W / 2 + .01), 3.92, k * 1.25).rotation.y = sx * Math.PI / 2;
  for (const sx of [-1, 1]) for (let k = -2; k <= 3; k++) add(new THREE.BoxGeometry(.05, .62, .14), cream, sx * W / 2, 3.92, k * 1.25 - .625);
  add(new THREE.BoxGeometry(W + .08, .14, L - 1.3), red, 0, 4.3, 0); for (const sz of [-1, 1]) add(new THREE.BoxGeometry(W, .62, .06), cream, 0, 3.92, sz * (L / 2 - .7));
  // route board and fleet number
  const rb = canvasTex(256, 48, (c, w, h) => { c.fillStyle = '#111'; c.fillRect(0, 0, w, h); c.fillStyle = '#f2ead4'; c.font = 'bold 30px Arial'; c.textAlign = 'center'; c.fillText(['AQUARIUM · HOVE', 'PALACE PIER · KEMP TOWN', 'OLD STEINE'][i % 3], w / 2, 34); });
  for (const sz of [-1, 1]) { const b = add(new THREE.PlaneGeometry(1.6, .3), new THREE.MeshBasicMaterial({ map: rb }), 0, 3.92, sz * (L / 2 - .74)); if (sz < 0) b.rotation.y = Math.PI; }
  // trolley pole up to the wire
  const pole = new THREE.Group(); pole.position.set(0, 4.37, 0); g.add(pole); const pl = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 3.2, 6), dark); pl.position.set(0, 1.6, 0); pole.add(pl); pole.rotation.x = .82;
  add(new THREE.BoxGeometry(.6, .2, .6), dark, 0, 4.42, 0);
  pole.userData.dyn = true; bakeStatic(g);
  g.userData.pole = pole; g.userData.half = L / 2;
  return g;
}
function updateTrams(dt) {
  for (const T of TRAMS) { const P = T.P, at = s => { s = Math.max(0, Math.min(T.L, s)); let k = 1; while (k < T.cum.length - 1 && T.cum[k] < s) k++; const a = P[k - 1], b = P[k], f = (s - T.cum[k - 1]) / ((T.cum[k] - T.cum[k - 1]) || 1); return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; };
    T.bell -= dt;
    if (T.wait > 0) T.wait -= dt;
    else { const [ax, az] = at(T.s + T.dir * 6), clear = Math.hypot(player.x - ax, player.z - az) > 3.2 && !traffic.some(c => Math.hypot(c.obj.position.x - ax, c.obj.position.z - az) < 2.6);
      if (clear) T.s += T.dir * T.v * dt; else if (T.bell <= 0) { T.bell = 5; const p = T.g.position; if (Math.hypot(p.x - player.x, p.z - player.z) < 40) sfx('bell', .5, 1.25); }
      if (T.s >= T.L || T.s <= 0) { T.s = Math.max(0, Math.min(T.L, T.s)); T.dir *= -1; T.wait = 8; } }
    const [x, z] = at(T.s), [x2, z2] = at(T.s + 1.5); T.g.position.set(x, 0, z); if (Math.hypot(x2 - x, z2 - z) > .01) T.g.rotation.y = Math.atan2(x2 - x, z2 - z);
    T.g.userData.pole.rotation.x = T.dir > 0 ? -.82 : .82; }
}

/* ---------- Brighton Corporation Tramways (1901-1939): rails set in the setts down the middle of the tram streets,
   iron traction poles at the kerb carrying span wires and the trolley wire overhead ---------- */
function tramLines(data) {
  // the trams ran along the front and round the Old Steine, not up the hills
  const ROUTES = new Set(['Old Steine', 'Grand Junction Road', "King's Road", 'Marine Parade']);
  const railPos = [], wirePos = [], poles = [], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
  const strip = (list, ax, az, bx, bz, y, w) => { const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1, px = -dz / L * w / 2, pz = dx / L * w / 2;
    list.push(ax + px, y, az + pz, bx + px, y, bz + pz, bx - px, y, bz - pz, ax + px, y, az + pz, bx - px, y, bz - pz, ax - px, y, az - pz); };
  // only real carriageways, and only runs that join up into a proper route: no stubs down footpaths or cycle tracks
  let ways = data.r.filter(([P, t, name]) => ROUTES.has(name) && P.length > 1 && /^(trunk|primary|secondary|tertiary)$/.test(t));
  { const key = ([x, z]) => Math.round(x / 3) + ',' + Math.round(z / 3), par = ways.map((_, i) => i), f = i => par[i] === i ? i : (par[i] = f(par[i])), ends = new Map();
    ways.forEach(([P], i) => { for (const e of [P[0], P[P.length - 1]]) { const k = key(e); if (ends.has(k)) par[f(i)] = f(ends.get(k)); else ends.set(k, i); } });
    const len = new Map(); ways.forEach(([P], i) => { let L = 0; for (let k = 1; k < P.length; k++) L += Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]); len.set(f(i), (len.get(f(i)) || 0) + L); });
    ways = ways.filter((_, i) => len.get(f(i)) > 200); }
  let acc = 0;
  for (const [P, t, name] of ways) {
    for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], [bx, bz] = P[i], L = Math.hypot(bx - ax, bz - az); if (L < .2 || !inBound(ax, az)) continue;
      const ux = (bx - ax) / L, uz = (bz - az) / L, nx = -uz, nz = ux;
      for (const o of [-.72, .72]) strip(railPos, ax + nx * o, az + nz * o, bx + nx * o, bz + nz * o, .05, .09);
      strip(wirePos, ax, az, bx, bz, 6.3, .03);
      for (let d = 0; d < L; d += 2) { acc += 2; if (acc < 32) continue; acc = 0; const x = ax + ux * d, z = az + uz * d;
        let k1 = 2; while (k1 < 14 && onRoad(x + nx * k1, z + nz * k1, 0)) k1 += .5; let k2 = 2; while (k2 < 14 && onRoad(x - nx * k2, z - nz * k2, 0)) k2 += .5;
        if (k1 >= 14 || k2 >= 14) continue; const p1 = [x + nx * (k1 + .3), z + nz * (k1 + .3)], p2 = [x - nx * (k2 + .3), z - nz * (k2 + .3)];
        if (blockedPt(...p1) || blockedPt(...p2)) continue; poles.push(p1, p2); strip(wirePos, p1[0], p1[1], p2[0], p2[1], 6.5, .025); } } }
  const mk = (pos, m) => { if (!pos.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); const o = new THREE.Mesh(g, m); scene.add(o); };
  mk(railPos, toon(0x8e9196, { side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 })); mk(wirePos, new THREE.MeshBasicMaterial({ color: 0x111111, side: THREE.DoubleSide }));
  const pg = new THREE.CylinderGeometry(.09, .13, 7, 8); pg.translate(0, 3.5, 0); const cg = new THREE.SphereGeometry(.14, 8, 6); cg.translate(0, 7.05, 0); const bg = new THREE.CylinderGeometry(.16, .2, .9, 8); bg.translate(0, .45, 0);
  const pm = toon(0x2f3a34); for (const g of [pg, cg, bg]) { const im = new THREE.InstancedMesh(g, pm, poles.length); poles.forEach(([x, z], i) => { M.makeTranslation(x, 0, z); im.setMatrixAt(i, M); }); im.castShadow = true; scene.add(im); }
  poles.forEach(([x, z]) => circles.push([x, z, .25]));
  // chain the track into runs end to end, and put a tram on each of the longest
  const key = ([x, z]) => Math.round(x / 3) + ',' + Math.round(z / 3), used = new Set(), runs = [];
  for (let i = 0; i < ways.length; i++) { if (used.has(i)) continue; used.add(i); let pts = ways[i][0].slice();
    for (const back of [false, true]) { let grew = true; while (grew) { grew = false; const endK = key(back ? pts[0] : pts[pts.length - 1]);
      for (let j = 0; j < ways.length; j++) { if (used.has(j)) continue; const Q = ways[j][0]; let add = null;
        if (key(Q[0]) === endK) add = Q.slice(1); else if (key(Q[Q.length - 1]) === endK) add = Q.slice(0, -1).reverse();
        if (add) { used.add(j); pts = back ? add.slice().reverse().concat(pts) : pts.concat(add); grew = true; break; } } } }
    let L = 0; for (let k = 1; k < pts.length; k++) L += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]); runs.push({ pts, L }); }
  runs.sort((a, b) => b.L - a.L);
  runs.filter(r => r.L > 250).slice(0, 3).forEach((r, i) => { const cum = [0]; for (let k = 1; k < r.pts.length; k++) cum.push(cum[k - 1] + Math.hypot(r.pts[k][0] - r.pts[k - 1][0], r.pts[k][1] - r.pts[k - 1][1]));
    const g = makeTram(i); scene.add(g); TRAMS.push({ g, P: r.pts, cum, L: r.L, s: r.L * (.2 + i * .3), dir: i % 2 ? -1 : 1, v: 5.5, wait: 0, bell: 0 }); });
  window.__tram = { poles: poles.length, rails: railPos.length / 18, trams: TRAMS.length, runs: runs.slice(0, 4).map(r => Math.round(r.L)) };
}

/* ---------- pigeons: pecking about the Clock Tower and the gardens, scattering up onto the roofs when you walk at them ---------- */
function pigeons() {
  const flocks = [[0, 0, 6.5, 9], [roadPt.get('North Street'), 0, 3, 5]], birds = [];
  const rp = namedB.get('Royal Pavilion'); if (rp) flocks.push([[rp[0] - 50, rp[1] - 60], 0, 4, 7]);
  // a feral pigeon: blue-grey teardrop body, a head that bobs, an oil-sheen neck, two dark bars across each folded wing, pink feet
  const body = birdBody([[0, -.13], [.035, -.11], [.07, -.05], [.085, .01], [.078, .06], [.055, .1], [0, .12]]), head = new THREE.SphereGeometry(.038, 10, 8), wing = new THREE.PlaneGeometry(.2, .09).rotateX(-Math.PI / 2).rotateY(Math.PI / 2);
  const tail = new THREE.PlaneGeometry(.07, .13);
  const pwTex = BIRD.pw || (BIRD.pw = canvasTex(64, 32, (x, w, h) => { x.clearRect(0, 0, w, h); x.beginPath(); x.ellipse(32, 16, 31, 15, 0, 0, 7); x.clip(); x.fillStyle = '#8b909a'; x.fillRect(0, 0, w, h); x.fillStyle = '#2c2e33'; x.fillRect(20, 0, 5, h); x.fillRect(32, 0, 5, h); x.fillStyle = '#4a4d55'; x.fillRect(50, 0, 14, h); }));
  const grey = toon(0x878b95), dark = toon(0x3c3f46, { side: THREE.DoubleSide }), neck = toon(0x55776e), purple = toon(0x6b5876), wingM = toon(0xffffff, { map: pwTex, alphaTest: .5, side: THREE.DoubleSide }), pink = toon(0xc46d6d), eye = toon(0xd9822b);
  flocks.forEach((f, fi) => { const c = Array.isArray(f[0]) ? f[0] : [f[0], f[1]]; if (!c || c[0] == null) return; const n = f[3];
    for (let i = 0; i < n; i++) { let x, z, tries = 0; do { const a = Math.random() * 6.28, r = 2 + Math.random() * f[2]; x = c[0] + Math.cos(a) * r; z = c[1] + Math.sin(a) * r; tries++; } while ((blockedPt(x, z) || onRoad(x, z, .5)) && tries < 20); if (tries >= 20) continue;
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = Math.random() * 6.28; g.scale.setScalar(1.35); scene.add(g);
      const b = new THREE.Mesh(body, grey); b.position.y = .12; b.rotation.x = -.25; g.add(b);
      const nk = new THREE.Mesh(new THREE.SphereGeometry(.05, 10, 8), Math.random() < .5 ? neck : purple); nk.scale.set(1, 1.1, .9); nk.position.set(0, .16, .07); g.add(nk);
      const hd = new THREE.Group(); hd.position.set(0, .2, .1); g.add(hd); hd.add(new THREE.Mesh(head, grey));
      const bk = new THREE.Mesh(new THREE.ConeGeometry(.009, .03, 5), toon(0x2a2a2a)); bk.rotation.x = Math.PI / 2; bk.position.set(0, -.005, .045); hd.add(bk);
      const ce = new THREE.Mesh(new THREE.SphereGeometry(.008, 6, 5), toon(0xe9e6df)); ce.position.set(0, .002, .033); hd.add(ce);
      for (const sd of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.007, 6, 5), eye); e.position.set(sd * .028, .01, .015); hd.add(e);
        const lg = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, .07, 4), pink); lg.position.set(sd * .025, .035, .01); g.add(lg); }
      const tl = new THREE.Mesh(tail, dark); tl.rotation.x = -Math.PI / 2 + .35; tl.position.set(0, .1, -.17); g.add(tl);
      const wl = new THREE.Group(), wr = new THREE.Group(); for (const [wg, sd] of [[wl, -1], [wr, 1]]) { wg.position.set(sd * .07, .15, -.03); const wm = new THREE.Mesh(wing, wingM); wm.rotation.z = -sd * .9; wm.position.x = sd * .01; wg.add(wm); } g.add(wl, wr);
      birds.push({ g, hd, wl, wr, home: [x, z], ph: Math.random() * 6, fly: 0, vx: 0, vz: 0, vy: 0 }); } });
  FX.push((t, dt) => { for (const b of birds) { const d = Math.hypot(player.x - b.g.position.x, player.z - b.g.position.z);
      if (!b.fly && d < 3.2 && b.g.position.y < .1) { b.fly = 1; const a = Math.atan2(b.g.position.x - player.x, b.g.position.z - player.z) + (Math.random() - .5); b.vx = Math.sin(a) * 6; b.vz = Math.cos(a) * 6; b.vy = 4 + Math.random() * 2; b.g.rotation.y = a; }
      if (b.fly) { b.fly += dt; b.g.position.x += b.vx * dt; b.g.position.z += b.vz * dt; b.g.position.y += b.vy * dt; const fl = Math.sin(t * 40 + b.ph) * .9; b.wl.rotation.z = fl; b.wr.rotation.z = -fl; b.wl.position.x = -.09; b.wr.position.x = .09;
        if (b.fly > 6) { b.fly = 0; b.g.position.set(b.home[0], 0, b.home[1]); b.wl.rotation.z = b.wr.rotation.z = 0; b.wl.position.x = -.07; b.wr.position.x = .07; b.g.visible = Math.hypot(player.x - b.home[0], player.z - b.home[1]) > 8 || true; } continue; }
      if (d > 60) continue;
      const k = (t * .9 + b.ph) % 4; b.hd.position.y = k < .5 ? .18 - Math.sin(k / .5 * Math.PI) * .12 : .18; b.hd.position.z = .1 + (k < .5 ? Math.sin(k / .5 * Math.PI) * .05 : 0);
      if (k > 3.6) { b.g.rotation.y += dt * 2; const sp = .35 * dt; b.g.position.x += Math.sin(b.g.rotation.y) * sp; b.g.position.z += Math.cos(b.g.rotation.y) * sp; if (Math.hypot(b.g.position.x - b.home[0], b.g.position.z - b.home[1]) > 2.5) b.g.rotation.y += Math.PI * .5; } } });
  window.__pigeons = birds.map(b => [+b.home[0].toFixed(1), +b.home[1].toFixed(1)]);
}

/* ---------- the Lanes: hanging bracket signs over the twittens (jewellers, antiques, a clockmaker) and gas lanterns on the walls ---------- */
function lanesDressing(data) {
  const LANES = new Set(['Meeting House Lane', 'Union Street', 'Brighton Place', 'Market Street', "Duke's Lane", 'Black Lion Street', 'Ship Street Gardens', 'Nile Street', 'Prince Albert Street', 'Middle Street', 'Bartholomews', 'Little East Street', 'Hanningtons Lane', 'Brighton Square', "Prince's Place", 'The Lanes', 'Ship Street Court', 'Clarence Yard', 'Poplar Place']);
  const SIGNS = [['JEWELLER', '#c9a24a', '#1c1c1c'], ['ANTIQUES', '#2f4a3c', '#e8dcc0'], ['CLOCKS & WATCHES', '#1c1c1c', '#d9b45a'], ['CURIOS', '#6b2a22', '#efe6d0'], ['RARE BOOKS', '#22303a', '#e8dcc0'], ['TOBACCONIST', '#3a2a20', '#e8c88a'], ['PAWNBROKER', '#1c1c1c', '#c9a24a'], ['SILVERSMITH', '#e6e0d0', '#1c1c1c']];
  const wallNear = (x, z, r = 3.6) => { let best = null; for (const sd of solids) { if (sd.lvl || !sd.bld || sd.maxx < x - r || sd.minx > x + r || sd.maxz < z - r || sd.minz > z + r) continue; const Q = sd.P, ccw = area(Q) > 0;
      for (let k = 0; k < Q.length; k++) { const a = Q[k], b = Q[(k + 1) % Q.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 2) continue; const ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len; let nx = uz, nz = -ux; if (!ccw) { nx = -nx; nz = -nz; }
        const t = (x - a[0]) * ux + (z - a[1]) * uz; if (t < .8 || t > len - .8) continue; const wx = a[0] + ux * t, wz = a[1] + uz * t, d = (x - wx) * nx + (z - wz) * nz; if (d < .5 || d > r) continue; if (!best || d < best.d) best = { d, wx, wz, nx, nz, ux, uz }; } } return best; };
  const iron = toon(0x1a1a1a), glow = new THREE.MeshBasicMaterial({ color: 0xffd98a }), LR = new THREE.Group(); scene.add(LR); let ns = 0, nl = 0, acc = 0;
  for (const [P, t, name] of data.r) { if (!LANES.has(name) || P.length < 2) continue;
    for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], [bx, bz] = P[i], L = Math.hypot(bx - ax, bz - az); if (L < .3) continue; const ux = (bx - ax) / L, uz = (bz - az) / L;
      for (let d = 0; d < L; d += 1) { acc += 1; if (acc < (name === 'Meeting House Lane' ? 4 : 8)) continue; const x = ax + ux * d, z = az + uz * d, side = (ns + nl) % 2 ? 1 : -1; const w = wallNear(x - uz * side * .5, z + ux * side * .5) || wallNear(x, z); if (!w) continue;
        if (occupied.some(([ox, oz, r]) => Math.hypot(w.wx - ox, w.wz - oz) < r * .6)) continue; acc = 0;
        const G = new THREE.Group(); G.position.set(w.wx, 0, w.wz); G.rotation.y = Math.atan2(w.nx, w.nz); LR.add(G); (window.__lanesP = window.__lanesP || []).push([+(w.wx + w.nx * 3 + w.ux * 4).toFixed(1), +(w.wz + w.nz * 3 + w.uz * 4).toFixed(1), name]);
        if ((ns + nl) % 3 !== 2) { const [txt, bg, fg] = SIGNS[ns % SIGNS.length]; ns++;
          const arm = new THREE.Mesh(new THREE.BoxGeometry(.05, .05, 1.1), iron); arm.position.set(0, 3.3, .55); G.add(arm); const st = new THREE.Mesh(new THREE.BoxGeometry(.04, .5, .04), iron); st.position.set(0, 3.1, .05); st.rotation.x = .9; G.add(st);
          const tx = canvasTex(256, 160, (c, ww, h) => { c.fillStyle = bg; c.fillRect(0, 0, ww, h); c.strokeStyle = fg; c.lineWidth = 6; c.strokeRect(8, 8, ww - 16, h - 16); c.fillStyle = fg; c.textAlign = 'center'; const words = txt.split(' '); c.font = `bold ${txt.length > 10 ? 30 : 38}px Georgia, serif`; if (words.length > 2) { c.fillText(words.slice(0, 2).join(' '), ww / 2, 70); c.fillText(words.slice(2).join(' '), ww / 2, 112); } else c.fillText(txt, ww / 2, 94); });
          const bd = new THREE.Mesh(new THREE.BoxGeometry(.05, .55, .85), [toon(0xffffff, { map: tx }), toon(0xffffff, { map: tx }), iron, iron, iron, iron]); bd.position.set(0, 2.95, .62); bd.userData.dyn = true; G.add(bd);
          const ph = ns * 1.7; FX.push(tt => { bd.rotation.x = Math.sin(tt * 1.3 + ph) * .05; }); }
        else { nl++; const br = new THREE.Mesh(new THREE.BoxGeometry(.04, .04, .45), iron); br.position.set(0, 3.0, .22); G.add(br);
          const lan = new THREE.Mesh(new THREE.CylinderGeometry(.13, .09, .32, 6), glow); lan.position.set(0, 2.82, .45); G.add(lan); const cap = new THREE.Mesh(new THREE.ConeGeometry(.17, .16, 6), iron); cap.position.set(0, 3.06, .45); G.add(cap); } } } }
  // the way in to Meeting House Lane is marked: a wrought-iron arch over the mouth of the twitten with the name in gilt and a lantern each side
  { let na = 0; const archT = canvasTex(512, 96, (c, w, h) => { c.fillStyle = '#16120e'; c.fillRect(0, 0, w, h); c.strokeStyle = '#c9a24a'; c.lineWidth = 5; c.strokeRect(6, 6, w - 12, h - 12); c.fillStyle = '#e8c977'; c.font = 'bold 44px Georgia, serif'; c.textAlign = 'center'; c.fillText('MEETING HOUSE LANE', w / 2, 64); });
    const archM = new THREE.MeshBasicMaterial({ map: archT, side: THREE.DoubleSide });
    for (const [P, t, name] of data.r) { if (name !== 'Meeting House Lane' || P.length < 2 || na >= 4) continue;
      for (const [e, f] of [[P[0], P[1]], [P[P.length - 1], P[P.length - 2]]]) { if (na >= 4) break; let ux = f[0] - e[0], uz = f[1] - e[1]; const l = Math.hypot(ux, uz) || 1; ux /= l; uz /= l; const x = e[0] + ux * 2.5, z = e[1] + uz * 2.5, px = -uz, pz = ux;
        let wl = 0, wr = 0; for (let r = .4; r < 4.5; r += .2) { if (!wl && blockedPt(x + px * r, z + pz * r)) wl = r; if (!wr && blockedPt(x - px * r, z - pz * r)) wr = r; } if (!wl || !wr || wl + wr > 7) continue;
        const cx = x + px * (wl - wr) / 2, cz = z + pz * (wl - wr) / 2, half = (wl + wr) / 2 - .15; na++;
        const G = new THREE.Group(); G.position.set(cx, 0, cz); G.rotation.y = Math.atan2(px, pz) + Math.PI / 2; LR.add(G);
        for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.06, .08, 3.6, 8), iron); p.position.set(sx * half, 1.8, 0); G.add(p); const lan = new THREE.Mesh(new THREE.CylinderGeometry(.13, .09, .32, 6), glow); lan.position.set(sx * (half - .25), 3.2, 0); G.add(lan); }
        const arc = new THREE.Mesh(new THREE.TorusGeometry(half, .05, 6, 24, Math.PI), iron); arc.position.y = 3.6; G.add(arc);
        for (let k = 1; k < 8; k++) { const a2 = Math.PI * k / 8, sc = new THREE.Mesh(new THREE.TorusGeometry(.12, .02, 5, 10), iron); sc.position.set(Math.cos(a2) * half * .8, 3.6 + Math.sin(a2) * half * .55, 0); G.add(sc); }
        const sg = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(2.6, half * 1.6), .45), archM); sg.position.y = 3.95 + half * .15; G.add(sg); } } }
  bakeStatic(LR); window.__lanes = { signs: ns, lamps: nl };
}

/* ---------- Meeting House Lane, lived in: front doors set into the walls on both sides, all the way along, between the shops ----------
   a painted surround, a panelled door in one of a handful of colours, a fanlight (some lit), a step, a brass number, now and then a lantern */
function laneHouses(data) {
  const LR = new THREE.Group(); scene.add(LR);
  const cols = [0x2f5a3c, 0x5e1d1a, 0x1b2a40, 0x1a1a1a, 0x3a4a5a, 0x6a5a3a, 0x2a3a30].map(c => toon(c));
  const panel = cols.map(m => toon(new THREE.Color(m.color).multiplyScalar(.82).getHex()));
  const cream = toon(0xe6e0d2), stone = toon(0x8c8a84), brass = toon(0xc9a24a), dark = toon(0x1a1a1a), fanD = toon(0x2a2c2a), fanL = new THREE.MeshBasicMaterial({ color: 0xf2cf86 }), glow = new THREE.MeshBasicMaterial({ color: 0xffd98a });
  const numM = []; for (let i = 0; i < 24; i++) { const n = 2 + i * 2 - (i % 2); numM.push(new THREE.MeshBasicMaterial({ map: canvasTex(64, 64, (c) => { c.fillStyle = '#1a1a1a'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#d8b45a'; c.font = 'bold 40px Georgia'; c.textAlign = 'center'; c.fillText(String(n), 32, 46); }) })); }
  const clear = (x, z, dx, dz, max) => { for (let r = .4; r <= max; r += .2) if (blockedPt(x + dx * r, z + dz * r)) return r; return 0; };
  let n = 0;
  // the twitten the designer lives on: not a mapped road, so its centre line is set out here, from the street end down past the green door
  const ALLEY = [[224.5, 116], [229, 120], [233, 124], [233.6, 127.6], [232.3, 130.7], [231, 132.6]];
  for (const [P, name] of [[ALLEY, 'alley']]) {
    for (const side of [1, -1]) { let acc = 1.5;
      for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], [bx, bz] = P[i], L = Math.hypot(bx - ax, bz - az); if (L < .3) continue; const ux = (bx - ax) / L, uz = (bz - az) / L, px = -uz * side, pz = ux * side;
        for (let d = 0; d < L; d += .5) { acc += .5; if (acc < 2.8) continue; const x = ax + ux * d, z = az + uz * d;
          const wd = clear(x, z, px, pz, 4.2); if (!wd) continue; const wx = x + px * wd, wz = z + pz * wd, nx = -px, nz = -pz;
          if (occupied.some(([ox, oz, r]) => Math.hypot(wx - ox, wz - oz) < Math.min(r, 2) + .7)) continue;
          if (GDOOR && Math.hypot(wx - GDOOR.x, wz - GDOOR.z) < 4.6) continue;   // the designer's own house front
          if (!blockedPt(wx + ux * .8 - nx * .25, wz + uz * .8 - nz * .25) || !blockedPt(wx - ux * .8 - nx * .25, wz - uz * .8 - nz * .25)) continue;   // a straight bit of wall either side
          if (blockedPt(wx + nx * .7, wz + nz * .7)) continue;
          acc = 0; occupied.push([wx, wz, 1.3]); const k = n++, c = (k * 5 + (side > 0 ? 2 : 0)) % cols.length;
          const G = new THREE.Group(); G.position.set(wx + nx * .02, 0, wz + nz * .02); G.rotation.y = Math.atan2(nx, nz); LR.add(G);
          const A = (geo, m, X, Y, Z) => { const o = new THREE.Mesh(geo, m); o.position.set(X, Y, Z); o.castShadow = o.receiveShadow = true; G.add(o); return o; };
          A(new THREE.BoxGeometry(1.4, 2.98, .12), cream, 0, 1.49, .01); A(new THREE.BoxGeometry(1.56, .12, .2), cream, 0, 3.0, .05);   // surround and its little cornice
          A(new THREE.BoxGeometry(1.0, 2.15, .06), cols[c], 0, 1.235, .08);                               // the door
          for (const [y, h] of [[.6, .66], [1.66, .78]]) for (const X of [-.22, .22]) A(new THREE.BoxGeometry(.33, h, .025), panel[c], X, y, .12);
          A(new THREE.SphereGeometry(.03, 8, 6), brass, .36, 1.1, .13); A(new THREE.BoxGeometry(.24, .05, .02), brass, 0, .95, .12);
          if (k % 3) { const kn = A(new THREE.TorusGeometry(.06, .014, 6, 14), brass, 0, 1.55, .13); }
          const lit = k % 3 === 1; A(new THREE.CircleGeometry(.46, 16, 0, Math.PI), lit ? fanL : fanD, 0, 2.33, .075); A(new THREE.TorusGeometry(.47, .03, 5, 16, Math.PI), cream, 0, 2.33, .08);
          for (let s2 = 1; s2 < 5; s2++) { const sp = A(new THREE.BoxGeometry(.02, .4, .02), cream, Math.cos(Math.PI * s2 / 5) * .2, 2.33 + Math.sin(Math.PI * s2 / 5) * .2, .11); sp.rotation.z = Math.PI * s2 / 5 - Math.PI / 2; }
          A(new THREE.BoxGeometry(1.55, .14, .45), stone, 0, .07, .24);                                    // the step
          const nm = new THREE.Mesh(new THREE.PlaneGeometry(.12, .12), numM[k % numM.length]); nm.position.set(0, 2.0, .115); G.add(nm);
          if (k % 4 === 2) { A(new THREE.BoxGeometry(.28, .02, .06), dark, -.55, .2, .5); }               // boot scraper
          if (k % 4 === 0) { A(new THREE.CylinderGeometry(.045, .05, .2, 8), toon(0xeeeeea), .55, .24, .38); }   // a milk bottle
          if (k % 3 === 0) { A(new THREE.BoxGeometry(.04, .04, .38), dark, -.85, 2.75, .2); A(new THREE.CylinderGeometry(.12, .09, .28, 6), glow, -.85, 2.56, .38); A(new THREE.ConeGeometry(.15, .14, 6), dark, -.85, 2.77, .38); }
          circles.push([wx + nx * .35, wz + nz * .35, .45]); } } } }
  bakeStatic(LR); window.__laneHouses = n;
}

/* ---------- the Lanes, busy: bunting strung wall to wall across the twittens, bow-fronted little shops with their windows lit
   (jewellers, books, clocks, sweets, hats, flowers), crates and pots and café chairs spilling out, and people window-shopping ---------- */
function lanesLife(data) {
  const LANES = new Set(['Meeting House Lane', 'Union Street', 'Brighton Place', 'Market Street', "Duke's Lane", 'Black Lion Street', 'Ship Street Gardens', 'Nile Street', 'Prince Albert Street', 'Middle Street', 'Bartholomews', 'Little East Street', 'Hanningtons Lane', 'Brighton Square', "Prince's Place", 'The Lanes', 'Ship Street Court', 'Clarence Yard', 'Poplar Place']);
  // march out sideways from the lane's centre line until a wall is hit
  const cast = (x, z, dx, dz, max) => { for (let r = .4; r <= max; r += .2) if (blockedPt(x + dx * r, z + dz * r)) { const S0 = solids.find(s => !s.lvl && s.bld && x + dx * r > s.minx - .1 && x + dx * r < s.maxx + .1 && z + dz * r > s.minz - .1 && z + dz * r < s.maxz + .1 && pip(x + dx * r, z + dz * r, s.P)); return S0 ? r : null; } return null; };
  const LR = new THREE.Group(); scene.add(LR);
  // ---- shop names and what each sells; one atlas for fascias, one for the lit windows, so it all merges into a few draws
  const SHOPS = [['A. PELHAM · JEWELLER', 0], ['SHIP STREET BOOKS', 1], ['KEMP & SON · CLOCKS', 2], ['THE PEBBLE · SWEETS', 3], ['MADAME LUCE · MILLINER', 4], ['LANES FLORIST', 5],
    ['REGENCY ANTIQUES', 2], ['BRIGHTON ROCK CO.', 3], ['GOLDSTONE · PAWNBROKER', 0], ['THE OLD CURIOSITY', 2], ['MOLLY’S TEA ROOM', 3], ['J. FINCH · TOBACCONIST', 1],
    ['OYSTER BAR', 5], ['DUKE’S BARBER', 4], ['PIER PHOTOGRAPHIC', 1], ['NORTH LAINE PRINTS', 1]];
  const FAS = [['#1d3a2c', '#e8d9a8'], ['#5e1d1a', '#efe2c4'], ['#1b2433', '#d8c07a'], ['#2a2420', '#e8c88a'], ['#e6e0d0', '#1c1c1c'], ['#3d2a4a', '#efe2c4']];
  const fasTex = canvasTex(512, 16 * 64, (c, w, h) => { SHOPS.forEach(([n], i) => { const [bg, fg] = FAS[i % FAS.length], y = i * 64; c.fillStyle = bg; c.fillRect(0, y, w, 64); c.strokeStyle = fg; c.lineWidth = 3; c.strokeRect(6, y + 6, w - 12, 52);
    c.fillStyle = fg; c.font = 'bold 30px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n, w / 2, y + 34, w - 30); }); });
  const winTex = canvasTex(6 * 128, 128, (c, w, h) => { for (let k = 0; k < 6; k++) { const x0 = k * 128; c.fillStyle = ['#3a1420', '#2c2016', '#2a2418', '#3a2a1a', '#2a1e28', '#1e2a1c'][k]; c.fillRect(x0, 0, 128, 128);
      const g = c.createRadialGradient(x0 + 64, 40, 5, x0 + 64, 60, 90); g.addColorStop(0, 'rgba(255,220,150,.75)'); g.addColorStop(1, 'rgba(255,200,120,.05)'); c.fillStyle = g; c.fillRect(x0, 0, 128, 128);
      c.fillStyle = '#6b4a2a'; c.fillRect(x0, 92, 128, 8); c.fillRect(x0, 52, 128, 5);
      const R = (a, b) => a + Math.random() * (b - a);
      for (let i = 0; i < 9; i++) { const px = x0 + 10 + i * 13, sh = k;
        if (sh === 0) { c.strokeStyle = '#e8c35a'; c.lineWidth = 2.5; c.beginPath(); c.arc(px, R(72, 84), 4, 0, 7); c.stroke(); c.fillStyle = '#d9e8ff'; c.fillRect(px - 1, R(30, 44), 3, 3); }
        else if (sh === 1) { c.fillStyle = ['#7a2a22', '#2a4a5a', '#c9a24a', '#3a5a2a', '#e6dcc0'][i % 5]; c.fillRect(px - 5, R(60, 70), 10, 92 - 62); c.fillRect(px - 5, 22 + (i % 3) * 2, 10, 30); }
        else if (sh === 2) { if (i % 3 === 0) { c.fillStyle = '#c9a24a'; c.beginPath(); c.arc(px + 6, 70, 10, 0, 7); c.fill(); c.fillStyle = '#f3ead0'; c.beginPath(); c.arc(px + 6, 70, 7, 0, 7); c.fill(); c.strokeStyle = '#111'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(px + 6, 70); c.lineTo(px + 6, 65); c.moveTo(px + 6, 70); c.lineTo(px + 10, 71); c.stroke(); } else { c.fillStyle = '#5a3a22'; c.fillRect(px - 4, 28, 9, 24); } }
        else if (sh === 3) { c.fillStyle = 'rgba(220,235,240,.5)'; c.fillRect(px - 5, 62, 10, 30); c.fillStyle = ['#e85a7a', '#f2d24a', '#7ac46a', '#f28a3a'][i % 4]; c.fillRect(px - 4, 72, 8, 20); c.fillStyle = '#fff'; c.fillRect(px - 2, 24, 4, 28); c.fillStyle = '#e8394a'; c.fillRect(px - 2, 30, 4, 3); c.fillRect(px - 2, 40, 4, 3); }
        else if (sh === 4) { if (i % 2 === 0) { c.fillStyle = ['#2a2a2a', '#7a2a3a', '#3a4a6a', '#6a5a3a'][i % 4]; c.fillRect(px - 2, 76, 22, 6); c.fillRect(px + 3, 64, 12, 13); } c.fillStyle = '#d8c8a8'; c.fillRect(px - 1, 24, 2, 28); }
        else { c.fillStyle = ['#c8303a', '#f2d24a', '#e8e2d2', '#b05ac0', '#f28a6a'][i % 5]; for (let j = 0; j < 4; j++) { c.beginPath(); c.arc(px + R(-4, 4), R(62, 86), 4, 0, 7); c.fill(); } c.fillStyle = '#2c4a2a'; c.fillRect(px - 1, 84, 3, 8); } }
      c.strokeStyle = '#efe8d6'; c.lineWidth = 5; c.strokeRect(x0 + 2, 2, 124, 124); c.lineWidth = 3; c.beginPath(); for (const gx of [43, 86]) { c.moveTo(x0 + gx, 0); c.lineTo(x0 + gx, 128); } c.moveTo(x0, 64); c.lineTo(x0 + 128, 64); c.stroke(); } });
  const fasM = toon(0xffffff, { map: fasTex }), winM = new THREE.MeshBasicMaterial({ map: winTex }), frameM = toon(0xe9e2cf), doorM = toon(0x2a3a48), darkM = toon(0x1a1a1a);
  const atlasPlane = (w, h, u0, v0, u1, v1) => { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; uv.setXY(0, u0, v1); uv.setXY(1, u1, v1); uv.setXY(2, u0, v0); uv.setXY(3, u1, v0); return g; };
  const stripes = [toon(0x8e231b), toon(0x1d3a5f), toon(0x2c5a3a)], cream = toon(0xefe6d0);
  const crateM = toon(0x8a6a44), appleM = [toon(0xb3261e), toon(0x7ab040), toon(0xe0a030)], potM = toon(0x9a5a3a), leafM = toon(0x2f5a30), bloomM = [toon(0xd9364a), toon(0xf2d24a), toon(0xe8e2d2), toon(0x9a5ac0)];
  const chairM = toon(0x2a2a2a), clothM = toon(0xf0ece0);
  let nShops = 0, nBunt = 0, nProps = 0, acc = 6, side = 1, accB = 4; const shoppers = [];
  const bverts = [], bcols = [], lineP = [], PAL = [[.75, .12, .1], [.95, .93, .86], [.12, .23, .45], [.92, .74, .18], [.2, .45, .25]];
  for (const [P, t, name] of data.r) { if (!LANES.has(name) || P.length < 2) continue;
    for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], [bx, bz] = P[i], L = Math.hypot(bx - ax, bz - az); if (L < .3) continue; const ux = (bx - ax) / L, uz = (bz - az) / L, px = -uz, pz = ux;
      for (let d = 0; d < L; d += 1) { const x = ax + ux * d, z = az + uz * d; acc += 1; accB += 1;
        // ---- bunting: every ~8 m where the lane is narrow enough to string across
        if (accB >= 8) { const l = cast(x, z, px, pz, 7), r = cast(x, z, -px, -pz, 7);
          if (l && r && l + r > 2.4 && l + r < 12) { accB = 0; nBunt++;
            const A = [x + px * l, 4.7 + (nBunt % 3) * .25, z + pz * l], B = [x - px * r, 4.6 + ((nBunt + 1) % 3) * .25, z - pz * r], span = l + r, sag = .35 + span * .04, n = Math.max(3, Math.floor(span / .42));
            const pt = s => [A[0] + (B[0] - A[0]) * s, A[1] + (B[1] - A[1]) * s - sag * 4 * s * (1 - s), A[2] + (B[2] - A[2]) * s];
            const wash = nBunt % 2 === 0;   // every other span is somebody's washing line instead of bunting
            for (let k = 0; k < n; k++) { const p0 = pt(k / n), p1 = pt((k + .7) / n), pm = pt((k + .35) / n); lineP.push(...pt(k / n), ...pt((k + 1) / n));
              if (wash) { if ((k + nBunt) % 3 === 2) continue; const kind = (k * 7 + nBunt) % 4, c = [[.86, .85, .8], [.7, .72, .74], [.62, .68, .78], [.55, .5, .46]][(k + nBunt) % 4], dh = kind === 1 ? .75 : kind === 2 ? .3 : .5, q0 = pt(k / n), q1 = pt((k + (kind === 1 ? .45 : .85)) / n);
                const a0 = q0, b0 = q1, a1 = [q0[0], q0[1] - dh, q0[2]], b1 = [q1[0], q1[1] - dh * (kind === 3 ? .8 : 1), q1[2]]; bverts.push(...a0, ...b0, ...b1, ...a0, ...b1, ...a1); for (let v = 0; v < 6; v++) bcols.push(...c); continue; }
              const c = PAL[(k + nBunt) % PAL.length]; bverts.push(...p0, ...p1, pm[0], pm[1] - .32, pm[2]); bcols.push(...c, ...c, ...c); } } }
        const mhl = name === 'Meeting House Lane'; if (acc < (mhl ? 3 : 5)) continue;
        // ---- a shopfront on one side or the other, wherever there is a clear wall
        side = -side; const wd = cast(x, z, px * side, pz * side, 4.2); if (!wd) continue;
        const wx = x + px * side * wd, wz = z + pz * side * wd, nx = -px * side, nz = -pz * side;
        if (occupied.some(([ox, oz, rr]) => Math.hypot(wx - ox, wz - oz) < rr + (mhl ? .4 : 1.2))) continue;
        { const reach = mhl ? .9 : 1.3; if (!blockedPt(wx + ux * reach - nx * .25, wz + uz * reach - nz * .25) || !blockedPt(wx - ux * reach - nx * .25, wz - uz * reach - nz * .25)) continue; }   // the wall runs on both sides
        acc = 0; const k = nShops % SHOPS.length, kind = SHOPS[k][1]; nShops++; occupied.push([wx, wz, 2]);
        const G = new THREE.Group(); G.position.set(wx + nx * .02, 0, wz + nz * .02); G.rotation.y = Math.atan2(nx, nz); LR.add(G);
        const A = (geo, m, X, Y, Z, ry = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(X, Y, Z); o.rotation.y = ry; G.add(o); return o; };
        // stallriser, a shallow bow window with glazing bars, a fascia with the name, and a narrow panelled door beside it
        A(new THREE.BoxGeometry(2.0, .6, .42), frameM, -.35, .3, .21);
        for (const [ang, ox, w] of [[0, -.35, 1.3], [.6, -1.17, .52], [-.6, .47, .52]]) { const wn = A(atlasPlane(w, 1.45, kind / 6, 0, (kind + .99) / 6, 1), winM, ox, 1.35, ang ? .28 : .42, ang); }
        A(new THREE.BoxGeometry(2.05, .1, .5), frameM, -.35, 2.1, .22); A(new THREE.BoxGeometry(2.05, .08, .46), frameM, -.35, .62, .22);
        A(atlasPlane(2.6, .42, 0, 1 - (k + 1) / 16 + .002, 1, 1 - k / 16 - .002), fasM, -.1, 2.45, .09); A(new THREE.BoxGeometry(2.75, .5, .06), darkM, -.1, 2.45, .05);
        A(new THREE.BoxGeometry(.85, 2.0, .05), doorM, 1.15, 1.0, .03); A(new THREE.BoxGeometry(.06, .06, .06), toon(0xc9a24a), .85 + .1, 1.0, .08);
        // every other shop has a striped canvas sunblind rolled half out
        if (nShops % 2) for (let s2 = 0; s2 < 7; s2++) { const st = A(new THREE.BoxGeometry(.38, .03, .9), s2 % 2 ? cream : stripes[nShops % 3], -1.35 + s2 * .38 + .19, 2.85, .45); st.rotation.x = .38; }
        // and outside: produce crates, a potted bay, a café table, a bench of buckets of flowers
        const wide = wd + (cast(x, z, -px * side, -pz * side, 6) || 0); if (wide > 4.2 && nShops % 3 !== 1) { nProps++;
          const fx = wx + nx * .6 - ux * .3, fz = wz + nz * .6 - uz * .3;
          if (kind === 3 || kind === 5) { for (let c2 = 0; c2 < 2; c2++) { A(new THREE.BoxGeometry(.55, .32, .38), crateM, -1.1 + c2 * .6, .16, .62); for (let a2 = 0; a2 < 5; a2++) A(new THREE.SphereGeometry(.07, 6, 5), (kind === 5 ? bloomM : appleM)[(a2 + c2) % 3], -1.3 + c2 * .6 + a2 * .1, .36, .55 + (a2 % 2) * .12); } circles.push([fx, fz, .6]); }
          else if (kind === 2 || kind === 4) { A(new THREE.CylinderGeometry(.22, .17, .4, 8), potM, -1.5, .2, .5); A(new THREE.SphereGeometry(.38, 8, 6), leafM, -1.5, .78, .5); circles.push([wx + nx * .5 - ux * 1.5, wz + nz * .5 - uz * 1.5, .4]); }
          else { A(new THREE.CylinderGeometry(.32, .32, .03, 12), clothM, -.4, .72, .75); A(new THREE.CylinderGeometry(.03, .03, .72, 6), chairM, -.4, .36, .75); for (const cx2 of [-.95, .15]) { A(new THREE.BoxGeometry(.36, .04, .36), chairM, cx2, .45, .75); A(new THREE.BoxGeometry(.36, .4, .03), chairM, cx2, .67, cx2 < 0 ? .6 : .9); }
            A(new THREE.CylinderGeometry(.04, .035, .08, 8), toon(0xf0ece0), -.35, .77, .72); circles.push([wx + nx * .75 - ux * .4, wz + nz * .75 - uz * .4, .65]); } }
        // a hanging basket on a bracket, high on every third shop
        if (nShops % 3 === 0) { A(new THREE.BoxGeometry(.04, .04, .5), darkM, -1.55, 3.25, .25); A(new THREE.SphereGeometry(.26, 8, 6), leafM, -1.55, 2.95, .5); for (let b2 = 0; b2 < 6; b2++) A(new THREE.SphereGeometry(.06, 5, 4), bloomM[b2 % 4], -1.55 + Math.cos(b2) * .22, 2.9 + (b2 % 2) * .12, .5 + Math.sin(b2) * .22); }
        if (nShops % 4 === 2 && shoppers.length < 7) shoppers.push([wx + nx * .85 - ux * .4, wz + nz * .85 - uz * .4, Math.atan2(-nx, -nz)]);
      } } }
  // the bunting itself: one mesh of little flags and one line for the strings
  if (bverts.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(bverts, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(bcols, 3)); g.computeVertexNormals();
    const fl = new THREE.Mesh(g, new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: grad, side: THREE.DoubleSide })); scene.add(fl);
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lineP, 3)); scene.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x222222 }))); }
  bakeStatic(LR);
  // a handful of people stopped at the windows, looking in
  for (const [sx, sz, ry] of shoppers) { if (blockedPt(sx, sz)) continue; const p = toonPerson(PED_KEYS[(sx * 7 + sz) & 3 ? (Math.abs(sx * 3 + sz) | 0) % 5 : 1], { seed: sx * 13 + sz }); p.g.position.set(sx, 0, sz); p.g.rotation.y = ry; scene.add(p.g); circles.push([sx, sz, .4]);
    const ph = sx; FX.push(tt => { p.head.rotation.y = Math.sin(tt * .4 + ph) * .35; p.head.rotation.x = .12; }); }
  window.__lanesLife = { shops: nShops, bunting: nBunt, props: nProps, shoppers: shoppers.length };
}

/* Shelter Hall's two flights, one down each side of the hall, registered with the other seafront stairs so the
   promenade railing opens at the top and they're walkable; any older flight that would run into the hall is dropped */
function shelterStairs(data) {
  const b = data.b.find(q => q[2] === 'Shelter Hall'); if (!b || !SF.wall.length) return; const P = b[0];
  const cx = P.reduce((a, q) => a + q[0], 0) / P.length, cz = P.reduce((a, q) => a + q[1], 0) / P.length;
  const near = x => SF.wall.reduce((m, e) => !m || Math.abs(e[0] - x) < Math.abs(m[0] - x) ? e : m, null);
  // line the hall up with the wall's chord between its two wing ends, so the curve of the sea wall doesn't leave it floating or buried
  const eL = near(cx - 16), eR = near(cx + 16), e0 = near(cx); let ux = eR[0] - eL[0], uz = eR[1] - eL[1]; const ul = Math.hypot(ux, uz); ux /= ul; uz /= ul;
  let sx = -uz, sz = ux; if (sx * -e0[5] + sz * -e0[6] < 0) { sx = -sx; sz = -sz; }
  const mxC = (eL[0] + eR[0]) / 2, mzC = (eL[1] + eR[1]) / 2, dOff = (e0[0] - mxC) * sx + (e0[1] - mzC) * sz;   // the wall bows out a little in the middle
  const ox = mxC + sx * (Math.max(0, dOff) + .1), oz = mzC + sz * (Math.max(0, dOff) + .1), ry = Math.atan2(sx, sz), cR = Math.cos(ry), sR = Math.sin(ry);
  const W2 = (lx, lz) => [ox + cR * lx + sR * lz, oz - sR * lx + cR * lz];
  SF.shelter = { ox, oz, ry, sx, sz };
  SF.stairs = SF.stairs.filter(st => { const dx = st.x - ox, dz = st.z - oz, lx = dx * cR - dz * sR; return Math.abs(lx) > 26; });
  // each flight starts from the actual wall beside it and runs straight down its face
  for (const x0 of [-18.6, 16.4]) { const [tx, tz] = W2(x0 + 1.1, 0); const e = SF.wall.reduce((m, q) => !m || Math.hypot(q[0] - tx, q[1] - tz) < Math.hypot(m[0] - tx, m[1] - tz) ? q : m, null);
    const s2x = -e[5], s2z = -e[6]; let n2x = s2z, n2z = -s2x; if (n2x * cR + n2z * -sR < 0) { n2x = -n2x; n2z = -n2z; }
    SF.stairs.push({ x: e[0] + s2x * .05 - n2x * 1.1, z: e[1] + s2z * .05 - n2z * 1.1, ux: s2x, uz: s2z, nx: n2x, nz: n2z, L: 11, W: 2.2, shelter: true }); }
}

/* ---------- front doors all over town: panelled, painted, with a fanlight, a step and a knocker, some with a lamp over
   or milk on the step, so blank stretches of wall read as houses people live in ---------- */
function streetDoors() {
  const cols = [0x1c1c1c, 0x1e2b45, 0x6b1d1a, 0x2f5a3c, 0xe6e0d2, 0x4a2f22, 0x3a4a5a, 0x7a5a2a].map(c => toon(c, { detail: 'paint' }));
  const stone = toon(0xd9d3c4, { detail: 'stone' }), stepM = toon(0x9a958a), brass = toon(0xc9a24a), fan = new THREE.MeshBasicMaterial({ color: 0xf2cf86 }), fanD = toon(0x2a2a2a), milk = toon(0xf4f1ea), lampM = new THREE.MeshBasicMaterial({ color: 0xffe0a0 }), ironD = toon(0x1a1a1a);
  const root = new THREE.Group(); scene.add(root); const placed = []; let n = 0, sd = 91; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const near = (x, z, r) => placed.some(([px, pz]) => Math.hypot(px - x, pz - z) < r) || occupied.some(([ox, oz, rr]) => Math.hypot(ox - x, oz - z) < rr + 1.4);
  for (const sdd of solids) { if (sdd.lvl || !sdd.bld || n > 900) continue; const Q = sdd.P, ccw = area(Q) > 0;
    for (let k = 0; k < Q.length; k++) { const a = Q[k], b = Q[(k + 1) % Q.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 3) continue;
      const ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len; let nx = uz, nz = -ux; if (!ccw) { nx = -nx; nz = -nz; }
      for (let t = 1.3 + rnd() * 4; t < len - 1.3; t += 7 + rnd() * 8) { const x = a[0] + ux * t, z = a[1] + uz * t;
        if (!inBound(x, z) || blockedPt(x + nx * 1.2, z + nz * 1.2) || blockedPt(x + nx * .5 + ux * .8, z + nz * .5 + uz * .8) || blockedPt(x + nx * .5 - ux * .8, z + nz * .5 - uz * .8)) continue;
        if (!onRoad(x + nx * 4, z + nz * 4, 2.5) && !pathNear(x + nx * 2.5, z + nz * 2.5, 3) && streetName(x + nx * 3, z + nz * 3) === '') continue;
        if (isLower(x + nx * 1.2, z + nz * 1.2) || isLower(x + nx * 3, z + nz * 3) || isLower(x - nx * 1, z - nz * 1)) continue;   // a wall above the drop to the lower prom: no front door hanging in mid-air
        if (onRoad(x + nx * .9, z + nz * .9, 0) || near(x, z, 3.2) || rnd() < .35) continue;
        placed.push([x, z]); n++;
        const g = new THREE.Group(); g.position.set(x + nx * .01, 0, z + nz * .01); g.rotation.y = Math.atan2(nx, nz); root.add(g);
        const A = (geo, m, px, py, pz) => { const o = new THREE.Mesh(geo, m); o.position.set(px, py, pz); g.add(o); return o; };
        const v = rnd(), col = cols[(rnd() * cols.length) | 0];
        A(new THREE.BoxGeometry(1.4, 2.75, .1), stone, 0, 1.37, .03);                     // the surround
        A(new THREE.BoxGeometry(.98, 2.15, .08), col, 0, 1.2, .1);                        // the door
        for (const py of [.55, 1.55]) for (const px of [-.22, .22]) A(new THREE.BoxGeometry(.34, py < 1 ? .62 : .9, .02), col, px, py + (py < 1 ? 0 : .02), .15);   // raised panels
        const fl = A(new THREE.CircleGeometry(.48, 12, 0, Math.PI), rnd() < .5 ? fan : fanD, 0, 2.3, .09);    // fanlight
        A(new THREE.BoxGeometry(1.5, .14, .5), stepM, 0, .07, .25);                       // step
        A(new THREE.SphereGeometry(.035, 6, 5), brass, .36, 1.12, .16);                    // knob
        if (v < .45) A(new THREE.TorusGeometry(.07, .015, 5, 10), brass, 0, 1.45, .16);  // knocker
        if (v > .8) { A(new THREE.BoxGeometry(.05, .05, .4), ironD, 0, 2.95, .2); A(new THREE.CylinderGeometry(.11, .08, .26, 6), lampM, 0, 2.78, .38); }
        else if (v > .62) for (const px of [-.42, -.3]) A(new THREE.CylinderGeometry(.04, .035, .2, 8), milk, px, .24, .32);
        occupied.push([x, z, 1.1]); } } }
  bakeStatic(root); window.__doors = n;
}

/* ---------- the alleys that go nowhere: a builder's hoarding of plywood across them a few metres in,
   and a heap of rubbish in front of it, so they look shut rather than unfinished ---------- */
function deadEnds(data) {
  const cnt = new Map(), K = q => Math.round(q[0]) + ',' + Math.round(q[1]);
  for (const [P] of data.r) if (P.length > 1) for (const q of [P[0], P[P.length - 1]]) cnt.set(K(q), (cnt.get(K(q)) || 0) + 1);
  // mid-way points touch other ways too
  const mids = new Set(); for (const [P] of data.r) for (let i = 1; i < P.length - 1; i++) mids.add(K(P[i]));
  const ply = toon(0xb08a5a), batten = toon(0x6e5638), binM = toon(0x3a3d3a), sack = [toon(0x6b6250), toon(0x4f4a42), toon(0x7d7464)], crateM = toon(0x8a6a44), paper = toon(0xd8d2c2);
  const keep = [GDOOR && [GDOOR.x, GDOOR.z], TEA && [TEA.x, TEA.z], QUIET && QUIET.door, PIER_CHIPS && [PIER_CHIPS.x, PIER_CHIPS.z], ...PAVCLUES.map(q => [q.x, q.z])].filter(Boolean);
  const stencil = canvasTex(256, 128, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = 'rgba(20,20,20,.85)'; c.font = 'bold 40px Georgia, serif'; c.textAlign = 'center'; c.fillText('KEEP OUT', w / 2, 56); c.font = 'bold 22px Georgia, serif'; c.fillText('BY ORDER · BRIGHTON CORPORATION', w / 2, 96); });
  const stM = new THREE.MeshBasicMaterial({ map: stencil, transparent: true, alphaTest: .2 });
  const root = new THREE.Group(); scene.add(root); let nb = 0, nr = 0; const DE = [];
  const cast = (x, z, dx, dz, max) => { for (let r = .3; r <= max; r += .15) if (blockedPt(x + dx * r, z + dz * r)) return r; return null; };
  for (const [P, t] of data.r) { if (P.length < 2 || !/^(service|footway|path|pedestrian|steps|alley|living_street)$/.test(t)) continue;
    for (const end of [0, 1]) { const q = end ? P[P.length - 1] : P[0], prev = end ? P[P.length - 2] : P[1], k = K(q);
      if (cnt.get(k) !== 1 || mids.has(k) || !inBound(q[0], q[1])) continue;
      if (keep.some(([x, z]) => Math.hypot(x - q[0], z - q[1]) < 22)) continue;
      // only where it really stops against buildings
      let walls = 0; for (let a = 0; a < 6.28; a += .52) if (blockedPt(q[0] + Math.cos(a) * 2.6, q[1] + Math.sin(a) * 2.6)) walls++; if (walls < 5) continue;
      let dx = prev[0] - q[0], dz = prev[1] - q[1]; const L = Math.hypot(dx, dz); if (L < 1) continue; dx /= L; dz /= L;
      const back = Math.min(4, L * .6), x = q[0] + dx * back, z = q[1] + dz * back, px = -dz, pz = dx;
      const l = cast(x, z, px, pz, 4.5), r = cast(x, z, -px, -pz, 4.5);
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = Math.atan2(dx, dz); root.add(g);    // local +z looks back out of the alley
      const A = (geo, m, ax, ay, az) => { const o = new THREE.Mesh(geo, m); o.position.set(ax, ay, az); g.add(o); return o; };
      if (l && r && l + r < 8) { const W = l + r, cx = (l - r) / 2;   // hoarding wall to wall
        A(new THREE.BoxGeometry(W, 2.3, .05), ply, -cx, 1.15, 0); for (const yy of [.35, 1.95]) A(new THREE.BoxGeometry(W, .1, .06), batten, -cx, yy, .05);
        for (let s = -W / 2 + .6; s < W / 2; s += 1.22) A(new THREE.BoxGeometry(.04, 2.3, .03), batten, -cx + s, 1.15, .04);
        if (W > 2.4) A(new THREE.PlaneGeometry(2.2, 1.1), stM, -cx, 1.3, .08);
        const c0 = [x + px * l, z + pz * l], c1 = [x - px * r, z - pz * r]; const pts = [[c0[0] - dx * .1, c0[1] - dz * .1], [c1[0] - dx * .1, c1[1] - dz * .1], [c1[0] + dx * .25, c1[1] + dz * .25], [c0[0] + dx * .25, c0[1] + dz * .25]]; addSolid(area(pts) < 0 ? pts.reverse() : pts); nb++; }
      // the rubbish: a dustbin or two, sacks, a broken crate, old newspaper
      const R = (a) => Math.sin(x * 12.9 + z * 7.1 + a) * .5 + .5;
      A(new THREE.CylinderGeometry(.3, .27, .75, 10), binM, -.5, .38, .6); A(new THREE.CylinderGeometry(.32, .32, .06, 10), binM, -.5, .78, .6);
      if (R(1) > .4) { const lid = A(new THREE.CylinderGeometry(.32, .32, .05, 10), binM, .1, .03, .95); }
      for (let s = 0; s < 3; s++) { const sk = A(new THREE.SphereGeometry(.32, 8, 6), sack[s], .2 + s * .32 - .3, .25, .45 + (s % 2) * .3); sk.scale.set(1, .75, .85); }
      const cr = A(new THREE.BoxGeometry(.6, .4, .45), crateM, .7, .2, .5); cr.rotation.y = .5;
      for (let s = 0; s < 3; s++) { const pp = A(new THREE.PlaneGeometry(.4, .3), paper, -.2 + s * .45, .02, 1.1 + s * .2); pp.rotation.x = -Math.PI / 2; pp.rotation.z = s; }
      circles.push([x + dx * .6, z + dz * .6, 1.0]); nr++; DE.push([+(x + dx * 5).toFixed(1), +(z + dz * 5).toFixed(1), +Math.atan2(dx, dz).toFixed(2)]); } }
  bakeStatic(root); window.__deadEnds = { boarded: nb, rubbish: nr, at: DE };
}

/* ---------- the Pavilion estate's gateways, in the Pavilion's own Indian style: the North Gate on Church Street (1832)
   and the South Gate (the India Gate, 1921) — stucco piers, an ogee arch you walk through, chattris and an onion dome ---------- */
function pavilionGates() {
  const cream = toon(0xe9e2cf, { detail: 'stone' }), shade = toon(0xd6cdb6, { detail: 'stone' }), lamp = new THREE.MeshBasicMaterial({ color: 0xf6d690 });
  const onion = (r, h) => new THREE.LatheGeometry([[0, 0], [r * .8, 0], [r, h * .22], [r * .92, h * .45], [r * .55, h * .7], [r * .15, h * .9], [0, h]].map(([a, b]) => new THREE.Vector2(a, b)), 16);
  const gate = (P, W, D, H, dome) => {
    const cx = P.reduce((a, q) => a + q[0], 0) / P.length, cz = P.reduce((a, q) => a + q[1], 0) / P.length;
    // the arch is a passage into the gardens, so the front runs across the line to the Pavilion: pick the wall edge most square to it
    const pc = namedB.get('Royal Pavilion') || [414, 144]; let dx = pc[0] - cx, dz = pc[1] - cz; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
    let best = -1e9, ux = -dz, uz = dx; for (let k = 0; k < P.length; k++) { const a = P[k], b = P[(k + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1.5) continue; const ex = (b[0] - a[0]) / L, ez = (b[1] - a[1]) / L, sc = -Math.abs(ex * dx + ez * dz) * 10 + L * .05; if (sc > best) { best = sc; ux = ex; uz = ez; } }
    const G = new THREE.Group(); G.position.set(cx, 0, cz); G.rotation.y = Math.atan2(-uz, ux); scene.add(G);   // local x runs along the gate front
    const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; G.add(o); return o; };
    // the front: a wall W wide and H high with a tall ogee arch cut through it, extruded D deep
    const ow = W * .42, oh = H * .66, sh = new THREE.Shape([new THREE.Vector2(-W / 2, 0), new THREE.Vector2(W / 2, 0), new THREE.Vector2(W / 2, H), new THREE.Vector2(-W / 2, H)]);
    const hole = new THREE.Path(); hole.moveTo(-ow / 2, 0); hole.lineTo(-ow / 2, oh * .62); hole.bezierCurveTo(-ow / 2, oh * .85, -ow * .1, oh * .86, 0, oh); hole.bezierCurveTo(ow * .1, oh * .86, ow / 2, oh * .85, ow / 2, oh * .62); hole.lineTo(ow / 2, 0); hole.lineTo(-ow / 2, 0); sh.holes.push(hole);
    const fg = new THREE.ExtrudeGeometry(sh, { depth: D, bevelEnabled: false }); fg.translate(0, 0, -D / 2); add(fg, cream, 0, 0, 0);
    // pilasters, a cornice and a pierced parapet
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(new THREE.BoxGeometry(.5, H, .3), shade, sx * (W / 2 - .25), H / 2, sz * (D / 2 + .1));
    add(new THREE.BoxGeometry(W + .5, .3, D + .5), cream, 0, H + .15, 0);
    for (let x = -W / 2 + .3; x <= W / 2 - .3; x += .6) for (const sz of [-1, 1]) add(new THREE.BoxGeometry(.3, .5, .12), cream, x, H + .55, sz * (D / 2 + .1));
    // chattris on the corners: four little columns under a dome
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const x = sx * (W / 2 - .4), z = sz * (D / 2 - .4);
      for (const [a, b] of [[-.3, -.3], [.3, -.3], [-.3, .3], [.3, .3]]) add(new THREE.CylinderGeometry(.06, .06, .9), cream, x + a, H + .75, z + b);
      add(new THREE.BoxGeometry(.85, .1, .85), cream, x, H + 1.25, z); add(onion(.42, 1.0), cream, x, H + 1.3, z); add(new THREE.ConeGeometry(.04, .45, 6), toon(0x8a7a50), x, H + 2.5, z); }
    // the central onion dome on a drum, with a finial
    add(new THREE.CylinderGeometry(dome * .8, dome * .85, dome * .7, 16), cream, 0, H + .3 + dome * .35, 0);
    add(onion(dome, dome * 2.3), cream, 0, H + .3 + dome * .7, 0);
    add(new THREE.ConeGeometry(.06, .8, 6), toon(0x8a7a50), 0, H + .3 + dome * 3.0 + .3, 0);
    // a lantern hanging in the arch, and the iron gates folded back
    add(new THREE.CylinderGeometry(.14, .1, .35, 6), lamp, 0, oh - .7, 0); const L = new THREE.PointLight(0xffd59a, 4, 9, 1.6); L.position.set(cx, oh - 1, cz); scene.add(L);
    for (const sx of [-1, 1]) { for (let k = 0; k < 6; k++) add(new THREE.BoxGeometry(.04, oh * .55, .04), toon(0x1c1c1c), sx * (ow / 2 - .05), oh * .275, -D / 2 + .3 + k * .22); add(new THREE.BoxGeometry(.04, .04, 1.3), toon(0x1c1c1c), sx * (ow / 2 - .05), oh * .5, -D / 2 + .85); }
    bakeStatic(G);
    // walk through the arch: only the two piers are solid
    G.updateMatrixWorld(true); const pw = (W - ow) / 2;
    for (const sx of [-1, 1]) { const c = [[-pw / 2, -D / 2], [pw / 2, -D / 2], [pw / 2, D / 2], [-pw / 2, D / 2]].map(([a, b]) => { const v = new THREE.Vector3(sx * (ow / 2 + pw / 2) + a, 0, b).applyMatrix4(G.matrixWorld); return [v.x, v.z]; }); addSolid(area(c) < 0 ? c.reverse() : c); }
    return [cx, cz];
  };
  const sg = namedPoly.get('South Gate'), ng = namedPoly.get('North Gate');
  if (sg) GATES.south = gate(sg, 7.2, 3.2, 5.6, 1.15);
  if (ng) GATES.north = gate(ng, 10, 6.5, 7.5, 1.9);
}
const GATES = {};

/* ---------- the Pavilion's gardens planted up, as Nash laid them out: clumps of shrubs, clipped bays and flower beds,
   and the same for the lawns on the Old Steine ---------- */
function pavilionPlanting(data) {
  const beds = data.parks.filter(([P, n]) => { const cx = P.reduce((a, q) => a + q[0], 0) / P.length, cz = P.reduce((a, q) => a + q[1], 0) / P.length; return n === 'Pavilion Gardens' || Math.hypot(cx - 474, cz - 235) < 30; });
  const paths = data.r.filter(([P, t]) => /footway|path|pedestrian|cycleway|service/.test(t)).map(([P]) => P);
  const nearPath = (x, z, r) => paths.some(P => { for (let k = 1; k < P.length; k++) if (segDist(x, z, P[k - 1], P[k]) < r) return true; return false; });
  const greens = [0x2c4529, 0x3a5833, 0x27402a, 0x456b3c], blooms = [0xb3261e, 0xd9b43a, 0xe8e2d2, 0x7a4a8f, 0xd46a8a], shr = greens.map(() => []), fl = blooms.map(() => []), cones = [], soil = [];
  let sd = 11; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  for (const [P] of beds) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    const area_ = Math.abs(area(P)), nShrub = Math.min(160, area_ / 60 | 0), nBed = Math.min(16, area_ / 700 | 0);
    for (let n = 0, tries = 0; n < nShrub && tries < nShrub * 12; tries++) { const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0); if (!pip(x, z, P) || blockedPt(x, z) || nearPath(x, z, 2.2)) continue;
      // edge the lawns: shrubs go near the boundary or in clumps, leaving open grass in the middle
      const k = rnd() * 4 | 0, m = 2 + (rnd() * 3 | 0), base = .55 + rnd() * .6;
      for (let j = 0; j < m; j++) { const a = rnd() * 6.28, d = rnd() * base * 1.2, r = base * (.6 + rnd() * .5); shr[(k + j) % greens.length].push([x + Math.cos(a) * d, r * .75, z + Math.sin(a) * d, r]); }
      circles.push([x, z, base * 1.3]); n++; }
    for (let n = 0, tries = 0; n < nBed && tries < 300; tries++) { const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0), rx = 1.6 + rnd() * 1.6, rz = 1.0 + rnd(); if (!pip(x, z, P) || blockedPt(x, z) || nearPath(x, z, rx + 1.5) || circles.some(c => !c[3] && Math.hypot(c[0] - x, c[1] - z) < c[2] + rx)) continue;
      soil.push([x, z, rx, rz]); const k = n % blooms.length;
      for (let j = 0; j < 70; j++) { const a = rnd() * 6.28, d = Math.sqrt(rnd()) * .92; fl[(k + (j % 9 === 0 ? 1 : 0)) % blooms.length].push([x + Math.cos(a) * d * rx, .16 + rnd() * .08, z + Math.sin(a) * d * rz, .07 + rnd() * .04]); }
      // a clipped bay in a tub at each end of the bed
      for (const sx of [-1, 1]) cones.push([x + sx * (rx + .6), z]);
      n++; }
  }
  const M = new THREE.Matrix4(), inst = (geo, m, list, fn) => { if (!list.length) return; const im = new THREE.InstancedMesh(geo, m, list.length); list.forEach((e, i) => { fn(e); im.setMatrixAt(i, M); }); im.castShadow = true; im.receiveShadow = true; scene.add(im); };
  const sph = new THREE.SphereGeometry(1, 10, 8);
  shr.forEach((list, i) => inst(sph, toon(greens[i]), list, ([x, y, z, r]) => M.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(r, r * .8, r))));
  const fsph = new THREE.SphereGeometry(1, 6, 5);
  fl.forEach((list, i) => inst(fsph, toon(blooms[i]), list, ([x, y, z, r]) => M.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(r, r, r))));
  const disc = new THREE.CylinderGeometry(1, 1, .12, 20);
  inst(disc, toon(0x3a2c22), soil, ([x, z, rx, rz]) => M.compose(new THREE.Vector3(x, .06, z), new THREE.Quaternion(), new THREE.Vector3(rx, 1, rz)));
  inst(new THREE.ConeGeometry(.45, 1.5, 10), toon(0x2c4529), cones, ([x, z]) => M.compose(new THREE.Vector3(x, 1.25, z), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1)));
  inst(new THREE.CylinderGeometry(.32, .26, .5, 10), toon(0x6b5a48), cones, ([x, z]) => M.compose(new THREE.Vector3(x, .25, z), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1)));
  cones.forEach(([x, z]) => circles.push([x, z, .45]));
  window.__planting = { shrubs: shr.reduce((a, l) => a + l.length, 0), beds: soil.length };
}

/* ---------- shopfronts and pubs: a different ground floor on every plot along the busy streets ---------- */
function shopfronts() {
  const NAMES = {
    shop: ['DRAPER & SONS', 'ELLERY’S BOOKS', 'SUSSEX HATTERS', 'FOTHERGILL CHEMIST', 'GREY’S SHOES', 'W. HARTLEY IRONMONGER', 'BELLAMY PAWNBROKER', 'ALBION WIRELESS', 'PENNY BAZAAR', 'R. COLE GLOVER', 'HOLLIS & DAUGHTER', 'KINGSWAY TAILORS', 'MERRIDEW CLOCKS', 'S. ABBOT STATIONER', 'THE UMBRELLA SHOP', 'LINDEN GROCER'],
    pub: ['THE GULL & LANTERN', 'THE TIDEWATER ARMS', 'THE BRASS COMPASS', 'THE SALT HOUSE', 'THE OLD ROPERY', 'THE NIGHT FERRY', 'THE SHINGLE INN', 'THE KEEL & CABLE', 'THE PRINTER’S DEVIL'],
    deco: ['MODERNE CAFE', 'ODDS & ENDS', 'MILK BAR', 'RADIO HOUSE', 'SNACK BAR', 'THE AUTOMAT', 'ESPRESSO'],
    butch: ['J. WHITLOCK  BUTCHER', 'S. CORBIN  FRESH FISH', 'CORNER DAIRY', 'KEMP BAKERY', 'GREENGROCER'],
    news: ['NEWSAGENT & TOBACCONIST', 'H. PENNOCK  TOBACCO', 'THE PAPER SHOP', 'LIBRARY & NEWS'],
    tea: ['Marlowe’s Tea Rooms', 'The Copper Kettle', 'Cream Teas', 'Dorothy’s', 'The Blue Plate']
  };
  const KINDS = ['shop', 'pub', 'deco', 'butch', 'news', 'tea'];
  // name boards, all on one atlas (4 x 32 slots of 512 x 64)
  const FA = document.createElement('canvas'); FA.width = 2048; FA.height = 2048; const fa = FA.getContext('2d'); let slot = 0;
  const board = (kind, name) => { const i = slot++ % 128, x = (i % 4) * 512, y = (i / 4 | 0) * 64;
    const st = { shop: ['#e8e2d2', '#141414', 'bold 34px Georgia'], pub: ['#151a17', '#d9b45a', 'bold 32px Georgia'], deco: ['#efefe9', '#1a1a1a', 'bold 34px Futura, Century Gothic, Arial'], butch: ['#1d1d1d', '#f2f2ec', 'bold 30px Georgia'], news: ['#2e2e30', '#f2f2ec', 'bold 28px Arial'], tea: ['#e9e1cf', '#262626', 'italic bold 36px Georgia'] }[kind];
    fa.fillStyle = st[0]; fa.fillRect(x, y, 512, 64); fa.strokeStyle = st[1]; fa.lineWidth = 3; fa.strokeRect(x + 6, y + 6, 500, 52);
    if (kind === 'deco') { fa.fillRect(x + 14, y + 12, 40, 3); fa.fillRect(x + 458, y + 49, 40, 3); }
    fa.fillStyle = st[1]; fa.font = st[2]; fa.textAlign = 'center'; fa.textBaseline = 'middle';
    let fs = parseInt(st[2].match(/(\d+)px/)[1]); while (fa.measureText(name).width > 470 && fs > 14) { fs -= 2; fa.font = st[2].replace(/\d+px/, fs + 'px'); }
    fa.fillText(name, x + 256, y + 34); return [x / 2048, 1 - (y + 64) / 2048, 512 / 2048, 64 / 2048]; };
  // windows: shop goods, pub etched glass, cafe, butcher's slab, newsagent, tea room
  const WA = document.createElement('canvas'); WA.width = 1536; WA.height = 256; const wa = WA.getContext('2d');
  const win = (i, fn) => { wa.save(); wa.translate(i * 256, 0); wa.fillStyle = '#e9c98b'; wa.fillRect(0, 0, 256, 256); const g = wa.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, 'rgba(255,240,200,.6)'); g.addColorStop(1, 'rgba(120,80,30,.35)'); wa.fillStyle = g; wa.fillRect(0, 0, 256, 256); wa.fillStyle = '#3a2e22'; fn(); wa.strokeStyle = '#1a1a1a'; wa.lineWidth = 8; wa.strokeRect(0, 0, 256, 256); wa.restore(); };
  win(0, () => { for (const y of [90, 170]) { wa.fillRect(10, y, 236, 6); for (let x = 18; x < 240; x += 34) { const h = 22 + (x * 7 % 30); wa.fillRect(x, y - h, 22, h); } } wa.fillRect(60, 200, 130, 46); });
  win(1, () => { wa.fillStyle = 'rgba(255,248,230,.75)'; wa.fillRect(0, 0, 256, 256); wa.strokeStyle = '#8a7350'; wa.lineWidth = 3; wa.strokeRect(24, 24, 208, 208); wa.beginPath(); wa.ellipse(128, 128, 80, 52, 0, 0, 7); wa.stroke(); wa.fillStyle = '#6d5a3c'; wa.font = 'italic bold 26px Georgia'; wa.textAlign = 'center'; wa.fillText('Saloon', 128, 120); wa.fillText('Bar', 128, 150); });
  win(2, () => { for (const x of [40, 150]) { wa.beginPath(); wa.arc(x + 30, 170, 30, 0, 7); wa.fill(); wa.fillRect(x + 27, 170, 6, 70); wa.fillRect(x - 10, 150, 8, 90); wa.fillRect(x + 62, 150, 8, 90); } wa.fillStyle = '#1a1a1a'; wa.font = 'bold 30px Arial'; wa.textAlign = 'center'; wa.fillText('TEAS · ICES', 128, 60); });
  win(3, () => { wa.fillStyle = '#efe9df'; wa.fillRect(0, 190, 256, 66); wa.fillStyle = '#3a2e22'; wa.fillRect(10, 30, 236, 6); for (let x = 24; x < 240; x += 40) { wa.fillRect(x + 8, 36, 4, 20); wa.beginPath(); wa.ellipse(x + 10, 92, 16, 34, 0, 0, 7); wa.fill(); } for (let x = 20; x < 240; x += 46) { wa.beginPath(); wa.ellipse(x + 18, 210, 22, 10, 0, 0, 7); wa.fill(); } });
  win(4, () => { for (let i = 0; i < 6; i++) { wa.fillStyle = i % 2 ? '#f4f1e8' : '#d8d2c4'; wa.fillRect(16 + (i % 3) * 78, 30 + (i / 3 | 0) * 100, 66, 86); wa.fillStyle = '#1a1a1a'; wa.font = 'bold 13px Arial'; wa.fillText(['NEWS', 'MAIL', 'ARGUS', 'TIMES', 'STAR', 'POST'][i], 22 + (i % 3) * 78, 50 + (i / 3 | 0) * 100); for (let l = 0; l < 4; l++) wa.fillRect(22 + (i % 3) * 78, 62 + l * 10 + (i / 3 | 0) * 100, 52, 3); } });
  win(5, () => { wa.fillStyle = 'rgba(255,255,255,.7)'; for (let x = 0; x < 256; x += 16) { wa.beginPath(); wa.arc(x + 8, 18, 9, 0, Math.PI); wa.fill(); } wa.fillRect(0, 0, 256, 14); wa.fillStyle = '#3a2e22'; wa.beginPath(); wa.moveTo(70, 220); wa.lineTo(186, 220); wa.lineTo(170, 150); wa.lineTo(86, 150); wa.fill(); wa.beginPath(); wa.arc(128, 140, 34, Math.PI, 0); wa.fill(); });
  const WIN = { shop: 0, pub: 1, deco: 2, butch: 3, news: 4, tea: 5 };
  const tileTex = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#f1eee6'; g.fillRect(0, 0, w, h); g.strokeStyle = '#b9b5ad'; g.lineWidth = 2; for (let i = 0; i <= w; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); } });
  tileTex.wrapS = tileTex.wrapT = THREE.RepeatWrapping;
  const awnTex = canvasTex(128, 64, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#ece8de' : '#3b3f3a'; g.fillRect(i * 16, 0, 16, h); } g.fillStyle = '#ece8de'; for (let i = 0; i < 8; i++) { g.beginPath(); g.arc(i * 16 + 8, h - 2, 8, 0, Math.PI); g.fill(); } });
  const fTex = new THREE.CanvasTexture(FA), wTex = new THREE.CanvasTexture(WA); fTex.colorSpace = wTex.colorSpace = THREE.SRGBColorSpace; fTex.anisotropy = 8;
  const MATS = { dark: toon(0x1d1d1d), wood: toon(0x4a423b), cream: toon(0xe6e0d2), chrome: toon(0xc7c9cc), ptile: toon(0x1f2a25), tile: toon(0xffffff, { map: tileTex }), awn: toon(0xffffff, { map: awnTex, side: THREE.DoubleSide }),
    fascia: new THREE.MeshBasicMaterial({ map: fTex, color: 0xd8d8d8 }), glass: new THREE.MeshBasicMaterial({ map: wTex }), lamp: new THREE.MeshBasicMaterial({ color: 0xffe2a8 }), gold: toon(0xc9a24a) };
  const B = {}; for (const k in MATS) B[k] = [];
  const put = (geo, mk, M) => { const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(M); B[mk].push(g); };
  const Mx = new THREE.Matrix4(), L = new THREE.Matrix4();
  const box = (w, h, d, x, y, z, mk, M) => put(new THREE.BoxGeometry(w, h, d), mk, L.makeTranslation(x, y, z).premultiply(M));
  const plane = (w, h, x, y, z, mk, M, uvr, ry = 0) => { const g = new THREE.PlaneGeometry(w, h); if (uvr) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uvr[0] + uv.getX(i) * uvr[2], uvr[1] + uv.getY(i) * uvr[3]); }
    if (ry) g.rotateY(ry); put(g, mk, L.makeTranslation(x, y, z).premultiply(M)); };
  const winUV = k => [k / 6, 0, 1 / 6, 1];
  // pick plots along street-facing walls
  const plots = []; let count = 0, nameI = 0;
  const NO = [[0, 6, 26], ...(namedB.has('Royal Pavilion') ? [[...namedB.get('Royal Pavilion'), 70]] : []), ...(QUIET ? [[QUIET.x, QUIET.z, QUIET.W / 2 + 5]] : []), ...(namedPoly.has('Brighton War Memorial') ? [[...namedPoly.get('Brighton War Memorial').reduce((a, [x, z], i, P) => [a[0] + x / P.length, a[1] + z / P.length], [0, 0]), 45]] : [])];
  for (const s of solids) {
    if (count > 190) break; const P = s.P; if (P.length < 4) continue; const A = Math.abs(area(P)); if (A > 2600 || A < 40) continue;
    const cx = (s.minx + s.maxx) / 2, cz = (s.minz + s.maxz) / 2; if (!inBound(cx, cz) || inSite(cx, cz, 4) || NO.some(([x, z, r]) => Math.hypot(cx - x, cz - z) < r)) continue;
    const ccw = area(P) > 0;
    for (let k = 0; k < P.length && count <= 190; k++) {
      const a = P[k], b = P[(k + 1) % P.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 5) continue;
      const ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len; let nx = uz, nz = -ux; if (!ccw) { nx = -nx; nz = -nz; }
      const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
      if (!(roadAt(mx + nx * 5, mz + nz * 5) > .5 || roadAt(mx + nx * 8, mz + nz * 8) > .5)) continue;    // faces a street
      if (blockedPt(mx + nx * 1.5, mz + nz * 1.5)) continue;
      { let near = false; for (let r = 2; r <= 4.5; r += .5) if (blockedPt(mx + nx * r, mz + nz * r)) { near = true; break; } if (near) continue; }   // a twitten: no room for a shopfront
      const n = Math.max(1, Math.floor((len - .8) / 6.5)), w = (len - .8) / n;
      for (let i = 0; i < n && count <= 190; i++) { const t = .4 + w * (i + .5), x = a[0] + ux * t, z = a[1] + uz * t;
        if (occupied.some(([ox, oz, r]) => Math.hypot(x - ox, z - oz) < r + w / 2 - .5)) continue;
        { let near = false; for (let r = 2; r <= 4.5; r += .5) if (blockedPt(x + nx * r, z + nz * r)) { near = true; break; } if (near) continue; }
        const h = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;
        if (h < .22) continue;                                                       // the odd house or blank wall in between
        const kind = h < .37 ? 'pub' : h < .55 ? 'shop' : h < .65 ? 'deco' : h < .75 ? 'butch' : h < .86 ? 'news' : h < .94 ? 'tea' : 'shop';
        plots.push({ x, z, ry: Math.atan2(nx, nz), w: Math.min(w, 8.5), kind }); count++; } } }
  window.__shops = { plots: plots.length, first: plots.slice(0, 6).map(p => [p.x.toFixed(1), p.z.toFixed(1), p.ry.toFixed(2), p.kind]) };
  for (const p of plots) {
    const { kind, w } = p, H = 3.5, nm = NAMES[kind][nameI++ % NAMES[kind].length], fuv = board(kind, nm);
    Mx.makeRotationY(p.ry).setPosition(p.x, 0, p.z);
    const frame = kind === 'deco' ? 'cream' : kind === 'butch' ? 'tile' : kind === 'pub' ? 'ptile' : kind === 'tea' ? 'cream' : kind === 'news' ? 'dark' : 'wood';
    const door = .95, dX = (p.x * 3 + p.z) % 2 > 1 ? w / 2 - .45 - door / 2 : -w / 2 + .45 + door / 2, wl = -w / 2 + .3, wr = w / 2 - .3;
    // back panel over the old ground floor, pilasters, fascia and cornice
    box(w, H, .08, 0, H / 2, .04, kind === 'pub' ? 'ptile' : kind === 'butch' ? 'tile' : 'dark', Mx);
    for (const sx of [-1, 1]) box(.3, H, .26, sx * (w / 2 - .15), H / 2, .13, frame === 'tile' ? 'dark' : frame, Mx);
    box(w, .62, .2, 0, H - .32, .2, kind === 'pub' ? 'ptile' : 'dark', Mx); plane(w - .5, .5, 0, H - .32, .305, 'fascia', Mx, fuv);
    box(w + .2, .12, .36, 0, H + .02, .18, kind === 'deco' ? 'chrome' : frame === 'tile' ? 'dark' : frame, Mx);
    // the door, recessed, with a fanlight
    box(door + .1, 2.3, .06, dX, 1.15, .02, 'wood', Mx); plane(door * .8, .35, dX, 2.55, .06, 'glass', Mx, winUV(WIN[kind]));
    // window(s) either side of the door, on a stallriser
    for (const [x0, x1] of [[wl, dX - door / 2 - .1], [dX + door / 2 + .1, wr]]) { const ww = x1 - x0; if (ww < .6) continue; const xc = (x0 + x1) / 2;
      box(ww, .55, .16, xc, .275, .13, kind === 'butch' ? 'tile' : kind === 'pub' ? 'ptile' : kind === 'deco' ? 'chrome' : 'wood', Mx);
      if (kind === 'tea') { const r = Math.min(ww / 2, 1.1), cyl = new THREE.CylinderGeometry(r, r, 2.0, 14, 1, true, -Math.PI / 2, Math.PI), uv = cyl.attributes.uv; const wu = winUV(5); for (let i = 0; i < uv.count; i++) uv.setXY(i, wu[0] + uv.getX(i) * wu[2], uv.getY(i)); put(cyl, 'glass', L.makeScale(1, 1, .45).premultiply(L.clone().makeTranslation(xc, 1.6, .1)).premultiply(Mx));
        const capt = new THREE.CylinderGeometry(r + .06, r + .06, .1, 14, 1, false, -Math.PI / 2, Math.PI); put(capt, 'cream', L.makeScale(1, 1, .5).premultiply(L.clone().makeTranslation(xc, 2.65, .1)).premultiply(Mx)); }
      else { plane(ww - .1, 2.0, xc, 1.6, .1, 'glass', Mx, winUV(WIN[kind])); box(.05, 2.0, .06, xc, 1.6, .12, 'dark', Mx); box(ww, .06, .08, xc, 2.62, .12, 'dark', Mx); }
      if (kind === 'deco') for (const y of [2.75, 2.85]) box(ww, .035, .1, xc, y, .14, 'chrome', Mx); }
    // per kind dressing
    if (kind === 'pub') { for (const sx of [-1, 1]) { box(.05, .05, .5, sx * (w / 2 - .5), 2.75, .38, 'dark', Mx); box(.22, .32, .22, sx * (w / 2 - .5), 2.55, .62, 'lamp', Mx); box(.28, .06, .28, sx * (w / 2 - .5), 2.74, .62, 'dark', Mx); }
      box(.06, .06, .9, -w / 2 + .15, H + .4, .45, 'dark', Mx); box(.06, .85, .7, -w / 2 + .15, H - .2, .85, 'ptile', Mx);
      plane(.65, .62, -w / 2 + .19, H - .2, .85, 'fascia', Mx, [fuv[0] + fuv[2] * .32, fuv[1], fuv[2] * .36, fuv[3]], Math.PI / 2); plane(.65, .62, -w / 2 + .11, H - .2, .85, 'fascia', Mx, [fuv[0] + fuv[2] * .32, fuv[1], fuv[2] * .36, fuv[3]], -Math.PI / 2); }
    if (kind === 'butch' || (kind === 'shop' && (p.x | 0) % 3 === 0)) { const g = new THREE.PlaneGeometry(w - .4, 1.4); g.rotateX(-Math.PI / 2 + .55); put(g, 'awn', L.makeTranslation(0, H - .85, .62).premultiply(Mx)); box(w - .4, .06, .06, 0, H - 1.15, 1.2, 'dark', Mx); }
    if (kind === 'news') { const ab = new THREE.BoxGeometry(.6, .95, .04); for (const s of [-1, 1]) { const g = ab.clone(); g.rotateX(-s * .2); put(g, 'cream', L.makeTranslation(dX + (dX > 0 ? -1.3 : 1.3), .46, 1.0 + s * .09).premultiply(Mx)); } plane(.5, .3, dX + (dX > 0 ? -1.3 : 1.3), .62, 1.1 + .005, 'fascia', Mx, [fuv[0] + fuv[2] * .1, fuv[1], fuv[2] * .8, fuv[3]]); }
    if (kind === 'deco') box(w + .2, .1, .9, 0, H - .7, .45, 'chrome', Mx);
    occupied.push([p.x, p.z, w / 2]);
  }
  fTex.needsUpdate = true;
  // party-wall pilasters that would run down through a shopfront start above its cornice instead
  if (PILASTERS.mesh) { const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Yv = new THREE.Vector3(0, 1, 0); let cut = 0;
    const extra = []; if (QUIET) extra.push({ x: QUIET.x, z: QUIET.z, ry: Math.atan2(QUIET.nx, QUIET.nz), w: QUIET.W + 1 }); if (GDOOR) extra.push({ x: GDOOR.x, z: GDOOR.z, ry: Math.atan2(GDOOR.nx, GDOOR.nz), w: 7 });
    PILASTERS.list.forEach(([x, z, hh, r], k) => { for (const p of [...plots, ...extra]) { const dx = x - p.x, dz = z - p.z, sn = Math.sin(p.ry), cs = Math.cos(p.ry), along = dx * cs - dz * sn, out = dx * sn + dz * cs;
      if (Math.abs(along) < p.w / 2 + .4 && Math.abs(out) < 1.2) { const y0 = 3.75; Q.setFromAxisAngle(Yv, r); M.compose(new THREE.Vector3(x, y0, z), Q, new THREE.Vector3(1, Math.max(.01, hh - y0), 1)); PILASTERS.mesh.setMatrixAt(k, M); cut++; break; } } });
    PILASTERS.mesh.instanceMatrix.needsUpdate = true; window.__pilcut = cut; }
  for (const k in B) { if (!B[k].length) continue; const geo = mergeFlat(B[k]); const m = new THREE.Mesh(geo, MATS[k]); m.castShadow = k !== 'glass' && k !== 'fascia'; m.receiveShadow = true; scene.add(m); }
}
// merge every plain static mesh under a group into one mesh per material, kept in the group's own space:
// hundreds of little windows, columns and brackets become a handful of draw calls
function bakeStatic(root) {
  root.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), byMat = new Map(), dead = [];
  root.traverse(o => { if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material) || o.userData.dyn || o === root) return; let p = o.parent, skip = false; while (p && p !== root) { if (p.userData.dyn) skip = true; p = p.parent; } if (skip) return;
    const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()); g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    if (!g.attributes.normal) g.computeVertexNormals(); const k = o.material.uuid; if (!byMat.has(k)) byMat.set(k, { m: o.material, list: [], shadow: o.castShadow }); byMat.get(k).list.push(g); dead.push(o); });
  const deadSet = new Set(dead); for (const o of dead) { for (const ch of [...o.children]) if (!deadSet.has(ch)) root.attach(ch); }
  for (const o of dead) o.parent.remove(o);
  for (const { m, list, shadow } of byMat.values()) { const mesh = new THREE.Mesh(mergeFlat(list), m); mesh.castShadow = shadow; mesh.receiveShadow = true; root.add(mesh); }
  return root;
}
function mergeFlat(list) {
  let n = 0; for (const g of list) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2); let o = 0;
  for (const g of list) { const c = g.attributes.position.count; pos.set(g.attributes.position.array, o * 3); if (g.attributes.normal) nor.set(g.attributes.normal.array, o * 3); if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2); o += c; }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); out.computeBoundingSphere(); return out;
}

/* ---------- the Aquarium, Madeira Drive: the 1927-29 front. A long low arcade facing the sea drive, a roof terrace
   with balustrades level with Marine Parade, two square kiosks with curved metal roofs framing the broad entrance stair,
   and the lift tower and entrance kiosk that are all you see of it from the Parade ---------- */
function aquarium() {
  const P = namedPoly.get('Brighton Aquarium'); if (!P) return;
  // principal axis of the footprint
  let cx = 0, cz = 0; for (const [x, z] of P) { cx += x; cz += z; } cx /= P.length; cz /= P.length;
  let sxx = 0, szz = 0, sxz = 0; for (const [x, z] of P) { sxx += (x - cx) ** 2; szz += (z - cz) ** 2; sxz += (x - cx) * (z - cz); }
  let ang = .5 * Math.atan2(2 * sxz, sxx - szz); if (Math.cos(ang) < 0) ang += Math.PI; const ux = Math.cos(ang), uz = Math.sin(ang);
  let l0 = 1e9, l1 = -1e9, d0 = 1e9, d1 = -1e9; for (const [x, z] of P) { const l = (x - cx) * ux + (z - cz) * uz, d = -(x - cx) * uz + (z - cz) * ux; l0 = Math.min(l0, l); l1 = Math.max(l1, l); d0 = Math.min(d0, d); d1 = Math.max(d1, d); }
  const G = new THREE.Group(); G.position.set(cx + ux * (l0 + l1) / 2 - uz * (d0 + d1) / 2, 0, cz + uz * (l0 + l1) / 2 + ux * (d0 + d1) / 2); G.rotation.y = -ang; scene.add(G);
  const Lx = l1 - l0, Dz = Math.min(26, d1 - d0), H = 5.6;     // local: x along the drive, +z toward the sea
  const cream = toon(0xe7e1d3), stone = toon(0xcac4b6), dark = toon(0x1d1d1d), roofM = toon(0x6a6e70), glassM = new THREE.MeshBasicMaterial({ color: 0xe6c88f });
  const add = (geo, m, x, y, z, par = G) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; par.add(o); return o; };
  const front = Dz / 2;
  add(new THREE.BoxGeometry(Lx, H, Dz), cream, 0, H / 2, 0);
  add(new THREE.BoxGeometry(Lx + .6, .35, Dz + .6), stone, 0, H + .17, 0);                                   // cornice
  // the arcade: square piers with carved capitals, round arches, deep shadow behind, lit doors here and there
  const bay = 3.4, nb = Math.floor((Lx - 6) / bay), x0 = -nb * bay / 2;
  add(new THREE.BoxGeometry(nb * bay, H - .8, .1), toon(0x2a2a2a), 0, (H - .8) / 2, front + .06);
  for (let i = 0; i <= nb; i++) { const x = x0 + i * bay;
    add(new THREE.CylinderGeometry(.26, .3, H - 1.4, 10), stone, x, (H - 1.4) / 2, front + .7);
    add(new THREE.BoxGeometry(.75, .35, .75), stone, x, H - 1.25, front + .7);                               // capital (sea-life carving)
    add(new THREE.BoxGeometry(.7, .25, .7), stone, x, .12, front + .7);
    if (i < nb) { const arch = add(new THREE.TorusGeometry(bay / 2 - .2, .16, 6, 16, Math.PI), stone, x + bay / 2, H - 2.6, front + .7); arch.scale.y = .55;
      add(new THREE.BoxGeometry(bay, .9, .35), cream, x + bay / 2, H - .65, front + .7);
      if (i % 4 === 1) add(new THREE.PlaneGeometry(1.4, 2.4), glassM, x + bay / 2, 1.2, front + .13); } }
  add(new THREE.BoxGeometry(nb * bay + 1, .14, 1.3), stone, 0, .07, front + .65);                              // arcade floor
  // the name in big letters along the parapet
  { const c = document.createElement('canvas'); c.width = 2048; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#e7e1d3'; g.fillRect(0, 0, 2048, 128); g.fillStyle = '#1a1a1a'; g.font = 'bold 96px Georgia'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('A  Q  U  A  R  I  U  M', 1024, 68);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; add(new THREE.PlaneGeometry(26, 1.6), new THREE.MeshBasicMaterial({ map: t, color: 0xcfcfcf }), 0, H - .7, front + .89); }
  // roof terrace with balustrades
  const balG = new THREE.CylinderGeometry(.07, .1, .75, 8), bals = [];
  for (const z of [front - .3, -front + .3]) { for (let x = -Lx / 2 + .4; x < Lx / 2 - .3; x += .32) bals.push([x, z]); add(new THREE.BoxGeometry(Lx - .4, .12, .3), stone, 0, H + 1.16, z); }
  { const im = new THREE.InstancedMesh(balG, stone, bals.length), M = new THREE.Matrix4(); bals.forEach(([x, z], i) => im.setMatrixAt(i, M.makeTranslation(x, H + .73, z))); G.add(im); }
  // the entrance at the pier end: broad stair framed by two square kiosks with curved metal roofs
  const ex = -Lx / 2 + 14;
  add(new THREE.BoxGeometry(12, 4.4, 4), toon(0x2a2a2a), ex, 2.2, front + 1.2);
  for (let k = 0; k < 4; k++) add(new THREE.BoxGeometry(10 - k * .6, .16, 1.0), stone, ex, .08 + (3 - k) * .16, front + 3.3 + k * .9);   // the broad stair down from the drive to the entrance
  add(new THREE.PlaneGeometry(4.2, 3.0), glassM, ex, 1.6, front + 3.25);
  for (const s of [-1, 1]) { const kx = ex + s * 7.2, kz = front + 6;
    add(new THREE.BoxGeometry(3.4, 3.2, 3.4), cream, kx, 1.6, kz); add(new THREE.BoxGeometry(3.7, .25, 3.7), stone, kx, 3.3, kz);
    const roof = add(new THREE.SphereGeometry(2.2, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), roofM, kx, 3.4, kz); roof.scale.y = .55;
    add(new THREE.ConeGeometry(.12, .7, 8), dark, kx, 4.8, kz);
    for (const f of [[0, 1.71], [1.71, 0], [0, -1.71], [-1.71, 0]]) { const w = add(new THREE.PlaneGeometry(1.8, 1.4), glassM, kx + f[0], 1.9, kz + f[1]); w.rotation.y = Math.atan2(f[0], f[1]); }
    circles.push([0, 0, 0]); }
  // lift tower and entrance kiosk up on the Marine Parade side
  const tx = ex - 3, tz = -front - 2.5;
  add(new THREE.BoxGeometry(4, 11, 4), cream, tx, 5.5, tz); add(new THREE.BoxGeometry(4.6, .4, 4.6), stone, tx, 11.2, tz);
  const tr = add(new THREE.ConeGeometry(3.3, 2.2, 4), roofM, tx, 12.5, tz); tr.rotation.y = Math.PI / 4;
  for (const f of [[0, 2.01], [2.01, 0], [0, -2.01], [-2.01, 0]]) for (const y of [3, 6, 9]) { const w = add(new THREE.PlaneGeometry(1.2, 1.6), y === 3 ? glassM : toon(0x2a2a2a), tx + f[0], y, tz + f[1]); w.rotation.y = Math.atan2(f[0], f[1]); }
  add(new THREE.BoxGeometry(6, 3.4, 4), cream, tx + 5.5, 1.7, tz - .2);
  { const k = add(new THREE.SphereGeometry(2.6, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), roofM, tx + 5.5, 3.4, tz - .2); k.scale.set(1.25, .5, .85); }
  // solid footprint for collisions (the building plus the kiosks' plinth)
  G.updateMatrixWorld(); const W = (x, z) => { const v = new THREE.Vector3(x, 0, z).applyMatrix4(G.matrixWorld); return [v.x, v.z]; };
  const c = [W(-Lx / 2, -front - 4.5), W(Lx / 2, -front - 4.5), W(Lx / 2, front + 1.1), W(-Lx / 2, front + 1.1)]; addSolid(area(c) < 0 ? c.reverse() : c);
  for (const s of [-1, 1]) { const k = [W(ex + s * 7.2 - 1.75, front + 4.25), W(ex + s * 7.2 + 1.75, front + 4.25), W(ex + s * 7.2 + 1.75, front + 7.75), W(ex + s * 7.2 - 1.75, front + 7.75)]; addSolid(area(k) < 0 ? k.reverse() : k); }
  for (let i = circles.length - 1; i >= 0; i--) if (circles[i][2] === 0) circles.splice(i, 1);
}

/* ---------- Brighton War Memorial (1922): a Roman water garden. A reflecting pool with a fountain in the middle, and at
   its north end a stepped, U-shaped colonnade of square Portland stone columns, flanked by two bronze pylons ---------- */
function warMemorial() {
  const P = namedPoly.get('Brighton War Memorial'); if (!P) return;
  let cx = 0, cz = 0; for (const [x, z] of P) { cx += x; cz += z; } cx /= P.length; cz /= P.length;
  let sxx = 0, szz = 0, sxz = 0; for (const [x, z] of P) { sxx += (x - cx) ** 2; szz += (z - cz) ** 2; sxz += (x - cx) * (z - cz); }
  let ang = .5 * Math.atan2(2 * sxz, sxx - szz); if (Math.cos(ang) < 0) ang += Math.PI;
  const G = new THREE.Group(); G.position.set(cx, 0, cz); G.rotation.y = -ang; scene.add(G);   // local x along the colonnade, +z to the pool (south)
  const port = toon(0xe2ddd0, { detail: 'stone' }), portD = toon(0xbdb7a9, { detail: 'stone' }), bronze = toon(0x3a3833);
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; G.add(o); return o; };
  // the colonnade: back row of six, then stepped wings coming forward either side
  add(new THREE.BoxGeometry(12, .35, 4), portD, 0, .17, 0);
  const cols = []; for (let i = 0; i < 6; i++) cols.push([-4.5 + i * 1.8, -1.2]); for (const s of [-1, 1]) { cols.push([s * 5.4, 0]); cols.push([s * 5.4, 1.4]); }
  for (const [x, z] of cols) { add(new THREE.BoxGeometry(.55, 4.2, .55), port, x, 2.45, z); add(new THREE.BoxGeometry(.75, .25, .75), portD, x, 4.65, z); add(new THREE.BoxGeometry(.7, .2, .7), portD, x, .45, z); }
  add(new THREE.BoxGeometry(10.4, .7, .8), port, 0, 5.1, -1.2); for (const s of [-1, 1]) add(new THREE.BoxGeometry(.8, .7, 3.4), port, s * 5.4, 5.1, .2);
  add(new THREE.BoxGeometry(11.6, .2, 4.2), portD, 0, 5.55, -.2);
  // the pool and its fountain
  add(new THREE.BoxGeometry(11, .5, .5), portD, 0, .25, 3.0); add(new THREE.BoxGeometry(11, .5, .5), portD, 0, .25, 14.5);
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(.5, .5, 12), portD, s * 5.25, .25, 8.75);
  const w = add(new THREE.PlaneGeometry(10, 11), new THREE.MeshToonMaterial({ color: 0x5f7781 }), 0, .35, 8.75); w.rotation.x = -Math.PI / 2;
  add(new THREE.CylinderGeometry(.5, .6, .5, 16), portD, 0, .5, 8.75); add(new THREE.CylinderGeometry(.12, .15, .9, 10), portD, 0, 1.1, 8.75);
  const jet = add(new THREE.CylinderGeometry(.04, .14, 1.6, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xdfe8ea, transparent: true, opacity: .55, depthWrite: false }), 0, 2.3, 8.75); jet.castShadow = false;
  FX.push(t => { jet.scale.y = 1 + Math.sin(t * 3.1) * .06; });
  // two bronze pylons with the names
  for (const s of [-1, 1]) { add(new THREE.BoxGeometry(1, .5, 1), portD, s * 6.6, .25, 3.2); add(new THREE.BoxGeometry(.7, 3.4, .7), bronze, s * 6.6, 2.2, 3.2); add(new THREE.ConeGeometry(.55, .7, 4), bronze, s * 6.6, 4.25, 3.2).rotation.y = Math.PI / 4; }
  G.updateMatrixWorld(); const Wd = (x, z) => { const v = new THREE.Vector3(x, 0, z).applyMatrix4(G.matrixWorld); return [v.x, v.z]; };
  for (const r of [[-6, -2.2, 6, 2], [-5.5, 2.75, 5.5, 14.75]]) { const c = [Wd(r[0], r[1]), Wd(r[2], r[1]), Wd(r[2], r[3]), Wd(r[0], r[3])]; addSolid(area(c) < 0 ? c.reverse() : c); }
  KEEP_CLEAR.push([...Wd(0, 6), 11]);
}



/* ---------- Brighton shingle: rounded flint pebbles, egg to fist sized, in the beach's greys, creams, ochres and blue-greys,
   packed close with dark gaps between, and a matching normal map so each stone catches the light ---------- */
let PEBBLES = null;
function pebbleTextures() {
  if (PEBBLES) return PEBBLES;
  const S = 512, M = 1.3;   // one tile is 1.3 m of beach
  const col = document.createElement('canvas'), hgt = document.createElement('canvas'); col.width = col.height = hgt.width = hgt.height = S;
  const c = col.getContext('2d'), h = hgt.getContext('2d'); c.fillStyle = '#2c2a27'; c.fillRect(0, 0, S, S); h.fillStyle = '#000'; h.fillRect(0, 0, S, S);
  let sd = 1234; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const PAL = [[128, 126, 120], [150, 146, 136], [176, 168, 150], [112, 112, 114], [140, 128, 108], [196, 186, 164], [96, 98, 104], [160, 140, 112], [122, 120, 126], [184, 176, 160]];
  const peb = [];
  // big ones first, then fill the gaps with smaller
  for (const [n, rMin, rMax] of [[260, 16, 28], [700, 9, 16], [1400, 5, 9]]) for (let i = 0; i < n; i++) {
    const x = r() * S, y = r() * S, rx = rMin + r() * (rMax - rMin), ry = rx * (.62 + r() * .3), a = r() * Math.PI;
    if (peb.some(p => { let dx = Math.abs(p.x - x), dy = Math.abs(p.y - y); dx = Math.min(dx, S - dx); dy = Math.min(dy, S - dy); return Math.hypot(dx, dy) < (p.rx + rx) * .62; })) continue;
    peb.push({ x, y, rx, ry, a, c: PAL[r() * PAL.length | 0], v: .85 + r() * .3, spk: r() < .25 }); }
  for (const p of peb) for (const [dx, dy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S], [S, S], [-S, -S], [S, -S], [-S, S]]) {
    const x = p.x + dx, y = p.y + dy; if (x < -40 || y < -40 || x > S + 40 || y > S + 40) continue;
    c.save(); c.translate(x, y); c.rotate(p.a); const [R, G, B] = p.c.map(k => k * p.v | 0);
    const gr = c.createRadialGradient(-p.rx * .35, -p.ry * .4, p.rx * .1, 0, 0, p.rx * 1.05); gr.addColorStop(0, `rgb(${Math.min(255, R + 40)},${Math.min(255, G + 40)},${Math.min(255, B + 36)})`); gr.addColorStop(.6, `rgb(${R},${G},${B})`); gr.addColorStop(1, `rgb(${R * .6 | 0},${G * .6 | 0},${B * .6 | 0})`);
    c.fillStyle = gr; c.beginPath(); c.ellipse(0, 0, p.rx, p.ry, 0, 0, 7); c.fill();
    if (p.spk) { c.fillStyle = 'rgba(255,255,255,.18)'; c.beginPath(); c.ellipse(-p.rx * .2, p.ry * .15, p.rx * .35, p.ry * .1, .6, 0, 7); c.fill(); }   // a band of quartz in the flint
    c.restore();
    h.save(); h.translate(x, y); h.rotate(p.a); const hg = h.createRadialGradient(0, 0, 0, 0, 0, p.rx); hg.addColorStop(0, '#fff'); hg.addColorStop(.7, '#9a9a9a'); hg.addColorStop(1, '#202020'); h.fillStyle = hg; h.beginPath(); h.ellipse(0, 0, p.rx, p.ry, 0, 0, 7); h.fill(); h.restore(); }
  // normal map from the height field
  const H = h.getImageData(0, 0, S, S).data, nc = document.createElement('canvas'); nc.width = nc.height = S; const ng = nc.getContext('2d'), N = ng.createImageData(S, S);
  const hv = (x, y) => H[(((y + S) % S) * S + ((x + S) % S)) * 4] / 255;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const dx = (hv(x - 1, y) - hv(x + 1, y)) * 3, dy = (hv(x, y + 1) - hv(x, y - 1)) * 3, l = Math.hypot(dx, dy, 1), i = (y * S + x) * 4;
    N.data[i] = (dx / l * .5 + .5) * 255; N.data[i + 1] = (dy / l * .5 + .5) * 255; N.data[i + 2] = (1 / l * .5 + .5) * 255; N.data[i + 3] = 255; }
  ng.putImageData(N, 0, 0);
  const mk = (cv, srgb) => { const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; return t; };
  return (PEBBLES = { map: mk(col, true), normalMap: mk(nc, false), M });
}
function shingleMat(color, uvScale = 4) { const P = pebbleTextures(), rep = uvScale / P.M, map = P.map.clone(), nm = P.normalMap.clone(); map.repeat.set(rep, rep); nm.repeat.set(rep, rep); map.needsUpdate = nm.needsUpdate = true;
  return toon(color, { map, normalMap: nm, normalScale: new THREE.Vector2(1.4, 1.4), side: THREE.DoubleSide }); }
/* ---------- the sea: a dark swell with the moon breaking up on it, and surf that rolls in and breaks white on the shingle ---------- */
const SEA_T = { value: 0 }; window.__SEA_T = SEA_T;
const SEA_GLSL = `float shh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float snz(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(shh(i), shh(i + vec2(1, 0)), f.x), mix(shh(i + vec2(0, 1)), shh(i + vec2(1, 1)), f.x), f.y); }
  float sfbm(vec2 p){ return snz(p) * .55 + snz(p * 2.3 + 7.1) * .3 + snz(p * 5.1 + 3.7) * .15; }
  vec3 seaCol(vec2 xz, float t){ float r = sfbm(xz * .18 + vec2(t * .05, t * .11)) - sfbm(xz * .23 - vec2(t * .07, -t * .04));
    vec3 c = vec3(.011, .017, .024) + r * vec3(.008, .011, .014);
    float g = smoothstep(.82, .97, sfbm(xz * vec2(.9, 2.2) + vec2(t * .3, t * .5))); return c + g * vec3(.11, .115, .1); }`;
function seaMat() {
  const m = new THREE.MeshBasicMaterial({ color: 0xffffff });
  m.onBeforeCompile = sh => { sh.uniforms.uSeaT = SEA_T;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSW;').replace('#include <project_vertex>', '#include <project_vertex>\nvSW = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSeaT;varying vec3 vSW;' + SEA_GLSL).replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4(seaCol(vSW.xz, uSeaT), opacity);'); };
  m.customProgramCacheKey = () => 'sea'; return m; }
function surfMat() {
  const m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  m.onBeforeCompile = sh => { sh.uniforms.uSeaT = SEA_T;
    const wave = `float wph = (aD + uSeaT * 3.1 + snz(vec2(aS * .045, 0.)) * 6.) / 9.;
      float ws = .5 + .5 * cos(6.2832 * wph); float wamp = mix(.04, .32, (1. - smoothstep(6., 34., aD))) * smoothstep(-.3, 2.5, aD);`;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uSeaT;attribute float aD;attribute float aS;varying float vD;varying float vS;varying vec3 vSW;' + SEA_GLSL)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${wave}\ntransformed.y += wamp * ws * ws * ws; vD = aD; vS = aS;`)
      .replace('#include <project_vertex>', '#include <project_vertex>\nvSW = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSeaT;varying float vD;varying float vS;varying vec3 vSW;' + SEA_GLSL)
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', `float aD = vD, aS = vS; ${wave}
        float n = sfbm(vSW.xz * 1.3 + vec2(0., uSeaT * .6));
        // white water: the crest as it steepens and tips over near the shore, then the broken wave's foam trailing behind it
        float crest = smoothstep(.72, .98, ws) * (1. - smoothstep(3.5, 14., aD)) * smoothstep(-.5, 1., aD);
        float trail = smoothstep(.0, .5, fract(wph + .15)) * (1. - smoothstep(.5, .95, fract(wph + .15))) * (1. - smoothstep(1., 9., aD)) * smoothstep(-.5, .8, aD) * .7;
        // the swash: a thin sheet running up the stones and drawing back, laced with foam
        float cyc = fract(uSeaT * 3.1 / 9. + snz(vec2(aS * .045, 0.)) * 6. / 9.);
        float run = 1.7 * sin(3.1416 * clamp(cyc * 1.4, 0., 1.)) * (.7 + .3 * snz(vec2(aS * .3, 1.)));
        float sheet = (1. - smoothstep(-run - .05, -run + .25, -aD - 0.)) * step(aD, .3);
        sheet = aD < .3 ? smoothstep(-run - .1, -run + .35, aD) : 0.;
        float foam = clamp(max(crest * (.5 + .55 * n), trail * smoothstep(.45, .8, n) * .7) + sheet * smoothstep(.45, .8, n) * .6, 0., 1.);
        vec3 water = seaCol(vSW.xz, uSeaT);
        float wa = aD > .3 ? smoothstep(.3, 1.4, aD) * (1. - smoothstep(30., 40., aD)) : sheet * .55;
        vec4 diffuseColor = vec4(mix(water, vec3(.34, .36, .37), foam), max(wa, foam * (1. - smoothstep(30., 40., aD))));`); };
  m.customProgramCacheKey = () => 'surf'; return m; }
/* ---------- the seafront: shingle beach below the promenade, railings and lamps along its edge, muted beach huts,
   deckchairs, groynes, boats pulled up on the stones, people at the rail, and the West Pier, lit up out at sea ---------- */
function seafront(data) {
  if (!SF.ok) return; const LOW = SF.LOW, SFG = new THREE.Group(); SFG.userData.noDrop = true; scene.add(SFG);
  SF.stairs = SF.stairs.filter(st => { for (let a = 1; a <= st.L; a += 1.5) for (const b of [.7, st.W - .1]) if (blockedPt(st.x + st.ux * a + st.nx * b, st.z + st.uz * a + st.nz * b)) return false; return inBound(st.x, st.z); });
  { const seen = new Set(); SF.stairs = SF.stairs.filter(st => st.grp == null || (!seen.has(st.grp) && seen.add(st.grp))); }
  { const cnt = {}; for (const st of SF.stairs) if (st.grp2) cnt[st.grp2] = (cnt[st.grp2] || 0) + 1; SF.stairs = SF.stairs.filter(st => !st.grp2 || cnt[st.grp2] === 2); }
  const rnd = (i, k = 1) => (Math.abs(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1);
  const onPier = (x, z) => SF.pier && pip(x, z, SF.pier);
  const nearPier = (x, z) => { if (!SF.pier) return false; if (pip(x, z, SF.pier)) return true; const P = SF.pier; for (let k = 0; k < P.length; k++) { const a = P[k], b = P[(k + 1) % P.length], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)); if (Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz) < 5) return true; } return inEntr(x, z); };
  // rows along the wall: wall point, coast point, inland normal, depth of the lower zone
  const rows = SF.wall.map(e => ({ wx: e[0], wz: e[1], d: e[2], x: e[3], z: e[4], nx: e[5], nz: e[6] }));
  rows.forEach((r, i) => { const q = rows[Math.min(rows.length - 1, i + 1)], p = rows[Math.max(0, i - 1)]; let ux = q.wx - p.wx, uz = q.wz - p.wz; const l = Math.hypot(ux, uz) || 1; r.ux = ux / l; r.uz = uz / l; });
  const at = (r, f, y = LOW) => [r.x + r.nx * f, y, r.z + r.nz * f];      // f = metres inland from the water's edge
  const tex = (w, h, fn) => { const t = canvasTex(w, h, fn); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  const strip = (fA, fB, yA, yB, mat, uvScale = 4) => { const pos = [], uv = [];
    for (let i = 0; i < rows.length - 1; i++) { const r = rows[i], q = rows[i + 1]; if (Math.hypot(q.wx - r.wx, q.wz - r.wz) > 9) continue;
      const fa = r => typeof fA === 'function' ? fA(r) : fA, fb = r => typeof fB === 'function' ? fB(r) : fB;
      const P = [at(r, fa(r), yA), at(q, fa(q), yA), at(q, fb(q), yB), at(r, fb(r), yB)];
      for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(...P[k]); uv.push(P[k][0] / uvScale, P[k][2] / uvScale); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; SFG.add(m); return m; };
  // the lower promenade (slabs) by the wall, then the shingle shelving down to the water
  strip(r => r.d - 9.5, r => r.d, LOW + .01, LOW + .01, toon(SCAN.concrete_tiles ? new THREE.Color(1.35, 1.58, 1.9) : 0xffffff, { ...scanMat('concrete_tiles', flagTexture, 1.5), side: THREE.DoubleSide }), 3.2);
  const pt = tex(256, 256, (c, w, h) => { c.fillStyle = '#8c867c'; c.fillRect(0, 0, w, h); for (let i = 0; i < 1400; i++) { const v = 95 + (i * 37) % 110; c.fillStyle = `rgb(${v},${v - 3},${v - 9})`; c.beginPath(); c.ellipse((i * 97) % w, (i * 61 + (i >> 3)) % h, 2 + i % 4, 1.5 + i % 3, i, 0, 7); c.fill(); } });
  strip(r => -1.5, r => r.d - 9.5, LOW - 1.1, LOW + .03, shingleMat(0xd8d4cc));
  strip(r => -6, r => -1.5, -6.4, LOW - 1.1, shingleMat(0x6e6a66));   // the wet stones at the water's edge: darker                           // wet shingle into the sea
  // the surf, laid along the waterline: d is metres out from where the sea meets the stones (negative up the beach)
  { const beachY = f => -6.4 + (f + 6) / 4.5 * (LOW - 1.1 + 6.4), FS = [-2.6, -3.0, -3.4, -3.8, -4.2, -4.5]; for (let f = -4.9; f > -12; f -= .5) FS.push(f); FS.push(-13.5, -15.5, -18, -21, -25, -30, -36, -44.5);
    const pos = [], aD = [], aS = [], idx = []; let sAcc = 0, base = 0;
    for (let i = 0; i < rows.length - 1; i++) { const r = rows[i], q = rows[i + 1], L = Math.hypot(q.x - r.x, q.z - r.z); if (Math.hypot(q.wx - r.wx, q.wz - r.wz) > 9) { sAcc += L; continue; }
      for (const [rr, sv] of [[r, sAcc], [q, sAcc + L]]) for (const f of FS) { const y = f > -4.5 ? beachY(f) + .025 : -6.29; pos.push(rr.x + rr.nx * f, y, rr.z + rr.nz * f); aD.push(-f - 4.5); aS.push(sv); }
      const n = FS.length; for (let k = 0; k < n - 1; k++) { const a0 = base + k, a1 = base + k + 1, b0 = base + n + k, b1 = base + n + k + 1; idx.push(a0, b0, a1, a1, b0, b1); }
      base += 2 * n; sAcc += L; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(aD, 1)); g.setAttribute('aS', new THREE.Float32BufferAttribute(aS, 1)); g.setIndex(idx);
    SF.shore = rows.filter((r, i) => i % 3 === 0).map(r => [r.x - r.nx * 4.5, r.z - r.nz * 4.5]); const surf = new THREE.Mesh(g, surfMat()); surf.userData.dyn = true; surf.renderOrder = 2; surf.frustumCulled = false; SFG.add(surf); FX.push(t => { SEA_T.value = t; }); SF.surf = true; }
  // the retaining wall: the King's Road arches, fishermen's stores and cafes in the vaults, facing the sea
  const archT = tex(512, 256, (c, w, h) => { c.fillStyle = '#d9d3c4'; c.fillRect(0, 0, w, h); c.fillStyle = '#bdb6a6'; c.fillRect(0, 0, w, 18); c.fillRect(0, h - 10, w, 10);
    for (let k = 0; k < 4; k++) { const x0 = 14 + k * 128, lit = (k * 7) % 3 === 0; c.fillStyle = lit ? '#e9c98b' : '#2b2b2b'; c.beginPath(); c.moveTo(x0, h - 10); c.lineTo(x0, 110); c.arc(x0 + 50, 110, 50, Math.PI, 0); c.lineTo(x0 + 100, h - 10); c.fill();
      c.strokeStyle = '#7d776b'; c.lineWidth = 6; c.beginPath(); c.arc(x0 + 50, 110, 56, Math.PI, 0); c.stroke(); c.fillStyle = '#1d1d1d'; c.fillRect(x0 + 48, 112, 4, h - 122); c.fillRect(x0, 160, 100, 3);
      if (!lit) { c.fillStyle = '#4a423b'; c.fillRect(x0 + 8, 168, 84, h - 178); } } });
  { const pos = [], uv = [], nrm = []; let u = 0;
    for (let i = 0; i < rows.length - 1; i++) { const r = rows[i], q = rows[i + 1], L = Math.hypot(q.wx - r.wx, q.wz - r.wz); if (L > 9) { u = 0; continue; }
      const A = [r.wx, LOW, r.wz], B = [q.wx, LOW, q.wz], Cc = [q.wx, 0, q.wz], Dd = [r.wx, 0, r.wz], u2 = u + L / 14; { const zs = zaraSite(); if (zs && Math.hypot((r.wx + q.wx) / 2 - zs[0], (r.wz + q.wz) / 2 - zs[1]) < 2.9) { u = u2; continue; } }
      for (const [P, U, V] of [[A, u, 0], [B, u2, 0], [Cc, u2, 1], [A, u, 0], [Cc, u2, 1], [Dd, u, 1]]) { pos.push(...P); uv.push(U, V); } u = u2; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, toon(0x8e877a, { detail: 'stone', side: THREE.DoubleSide })); m.receiveShadow = true; SFG.add(m); }
  // ---- the arches themselves, built rather than painted: a stone arcade standing proud of the wall, a bay every 3.6 m,
  //      piers and spandrels with a keystone, a cornice along the top and a plinth, and in each opening a shopfront, lit or shuttered
  { const BW = 3.6, HW = -LOW, R = 1.25, SPR = 3.0, D = .5, bays = [];
    const sh = new THREE.Shape(); sh.moveTo(-BW / 2, 0); sh.lineTo(BW / 2, 0); sh.lineTo(BW / 2, HW); sh.lineTo(-BW / 2, HW); sh.lineTo(-BW / 2, 0);
    const hole = new THREE.Path(); hole.moveTo(-R, 0); hole.lineTo(-R, SPR); hole.absarc(0, SPR, R, Math.PI, 0, true); hole.lineTo(R, 0); hole.lineTo(-R, 0); sh.holes.push(hole);
    const bayG = new THREE.ExtrudeGeometry(sh, { depth: D, bevelEnabled: false, curveSegments: 14 });
    const op = new THREE.Shape(); op.moveTo(-R, 0); op.lineTo(R, 0); op.lineTo(R, SPR); op.absarc(0, SPR, R, 0, Math.PI, false); op.lineTo(-R, 0); const opG = new THREE.ShapeGeometry(op, 14); opG.translate(0, 0, .03);
    const corG = new THREE.BoxGeometry(BW + .02, .28, D + .3); corG.translate(0, HW - .14, (D + .3) / 2); const plG = new THREE.BoxGeometry(BW + .02, .35, D + .12); plG.translate(0, .175, (D + .12) / 2);
    const keyG = new THREE.BoxGeometry(.38, .55, D + .08); keyG.translate(0, SPR + R + .05, (D + .08) / 2);
    const mulG = new THREE.BoxGeometry(.1, SPR + R - .1, .08); mulG.translate(0, (SPR + R - .1) / 2, .12); const trG = new THREE.BoxGeometry(2 * R, .1, .08); trG.translate(0, 2.2, .12);
    const doorG = new THREE.BoxGeometry(1.0, 2.1, .06); doorG.translate(-.55, 1.05, .1);
    let acc = 0;
    for (let i = 0; i < rows.length - 1; i++) { const r = rows[i], q = rows[i + 1], L = Math.hypot(q.wx - r.wx, q.wz - r.wz); if (L > 9) { acc = 0; continue; }
      const ux = (q.wx - r.wx) / L, uz = (q.wz - r.wz) / L;
      for (let t = (BW - acc % BW) % BW; t < L; t += BW) { const x = r.wx + ux * t + ux * BW / 2, z = r.wz + uz * t + uz * BW / 2, sx = -r.nx, sz = -r.nz;
        const zs = zaraSite(); if (zs && Math.hypot(x - zs[0], z - zs[1]) < 4.5) continue;
        if (SF.pier && pip(x + sx * 1.5, z + sz * 1.5, SF.pier)) continue;
        if (nearStair(x + sx * 1.2, z + sz * 1.2, 2.2)) continue;
        bays.push([x, z, Math.atan2(sx, sz), (Math.round(x * 3 + z * 7) & 3) === 0]); }
      acc += L; }
    const stoneF = toon(0xd2c9b4, { detail: 'stone' }), stoneD = toon(0xb9b09c, { detail: 'stone' }), litM = new THREE.MeshBasicMaterial({ color: 0xd9b46e }), darkM = toon(0x2e2a26), frameM = toon(0x2a2a2a), doorM = toon(0x4a3426, { detail: 'wood' });
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Yv = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
    const inst = (geo, mat, list, shadow = true) => { const im = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length)); list.forEach(([x, z, ry], k) => { Q.setFromAxisAngle(Yv, ry); M.compose(new THREE.Vector3(x, LOW, z), Q, one); im.setMatrixAt(k, M); }); im.count = list.length; im.castShadow = shadow; im.receiveShadow = true; im.userData.noDrop = true; SFG.add(im); return im; };
    inst(bayG, stoneF, bays); inst(corG, stoneD, bays); inst(plG, stoneD, bays); inst(keyG, stoneD, bays);
    const lit = bays.filter(b => b[3]), dark = bays.filter(b => !b[3]); inst(opG, litM, lit, false); inst(opG, darkM, dark, false);
    inst(mulG, frameM, lit); inst(trG, frameM, lit); inst(doorG, doorM, dark);
    SF.bays = bays; }
  // ---- railings along the top, gaps at the head of each stair; lamps on the upper prom and down below
  const railM = toon(0x81c0bb, { detail: 'paint' }), iron = toon(0x1d1d1d), stone = toon(0xcfc9bc);
  const stairTop = (x, z) => SF.stairs.some(s => { const dx = x - s.x, dz = z - s.z, a = dx * s.ux + dz * s.uz, b = dx * s.nx + dz * s.nz; return a > -3 && a < 3 && b > -3 && b < s.W + 3; });
  const rail = [], posts = [], lampsU = [], lampsL = [];
  rows.forEach((r, i) => { const q = rows[i + 1]; if (!q || Math.hypot(q.wx - r.wx, q.wz - r.wz) > 9) return; const mx = (r.wx + q.wx) / 2, mz = (r.wz + q.wz) / 2;
    const cut = (x, z) => onPier(x, z) || (SF.entr && x > SF.entr[0] && x < SF.entr[1] && z < SF.entr[2] + 1);
    // where the pier meets the wall, run the promenade rail right up to the pier's own railing in short pieces instead of dropping the whole bay
    if (cut(mx, mz) || cut(r.wx, r.wz) || cut(q.wx, q.wz)) { const L = Math.hypot(q.wx - r.wx, q.wz - r.wz), n = Math.max(1, Math.ceil(L / .25)); let any = false;
      for (let k = 0; k < n; k++) { const ax = r.wx + (q.wx - r.wx) * k / n, az = r.wz + (q.wz - r.wz) * k / n, bx = r.wx + (q.wx - r.wx) * (k + 1) / n, bz = r.wz + (q.wz - r.wz) * (k + 1) / n, cx = (ax + bx) / 2, cz = (az + bz) / 2;
        if (cut(cx, cz) || cut(cx - r.nx * .5, cz - r.nz * .5)) { circles.push([cx, cz, .45, 'lo']); continue; } rail.push([ax, az, bx, bz]); circles.push([cx, cz, .4]); any = true; }
      return; }
    // the rail opens exactly over the head of a flight: a piece stays unless the ground just beyond it is the top of a stair
    const open = (x, z) => { const px = x - r.nx * .6, pz = z - r.nz * .6; return SF.stairs.some(s => { const dx = px - s.x, dz = pz - s.z, a = dx * s.ux + dz * s.uz, b = dx * s.nx + dz * s.nz; return a > .05 && a < 2.6 && b > .1 && b < s.W - .1; }); };
    if (stairTop(mx, mz)) { const L = Math.hypot(q.wx - r.wx, q.wz - r.wz), n = Math.max(1, Math.ceil(L / .25));
      for (let k = 0; k < n; k++) { const ax = r.wx + (q.wx - r.wx) * k / n, az = r.wz + (q.wz - r.wz) * k / n, bx = r.wx + (q.wx - r.wx) * (k + 1) / n, bz = r.wz + (q.wz - r.wz) * (k + 1) / n;
        if (open((ax + bx) / 2, (az + bz) / 2)) continue; rail.push([ax, az, bx, bz]); circles.push([(ax + bx) / 2, (az + bz) / 2, .4]); }
      return; }
    rail.push([r.wx, r.wz, q.wx, q.wz]); posts.push([r.wx, r.wz]); { const L = Math.hypot(q.wx - r.wx, q.wz - r.wz), n = Math.ceil(L / .5); for (let k = 0; k <= n; k++) circles.push([r.wx + (q.wx - r.wx) * k / n, r.wz + (q.wz - r.wz) * k / n, .4]); }
    if (i % 6 === 0 && !nearStair(r.wx + r.nx * .4, r.wz + r.nz * .4, 1.6)) lampsU.push([r.wx + r.nx * .4, r.wz + r.nz * .4]);
    if (i % 7 === 3 && r.d > 12) { const L = at(r, r.d - 1.2); if (!nearStair(L[0], L[2])) lampsL.push(L); } });
  // the edges of the raised pier approach get a balustrade too
  if (SF.entr) { const ps = SF.stairs.filter(st => st.pier), z0 = (SF.entrZ0 ?? SF.entr[2] - 25) - .3;
    for (const x of [SF.entr[0], SF.entr[1]]) for (let z = z0; z < SF.entr[2] - .2; z += 1.2) { const z2 = Math.min(z + 1.2, SF.entr[2] - .2); if (ps.some(st => z2 > st.z - .3 && z < st.z + st.W + .1)) continue; rail.push([x, z, x, z2]); for (let zz = z; zz <= z2 + .01; zz += .5) circles.push([x, zz, .4, 'hi']); }
    // the planked approach from the promenade out to the pier, on iron legs like the rest of it
    const plank = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#8f877a'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) { c.fillStyle = (y / 16) % 2 ? '#857d70' : '#948c7f'; c.fillRect(0, y, w, 14); c.fillStyle = '#4a453e'; c.fillRect(0, y + 14, w, 2); } });
    plank.wrapS = plank.wrapT = THREE.RepeatWrapping; const AP = [[SF.entr[0], z0], [SF.entr[1], z0], [SF.entr[1], SF.entr[2]], [SF.entr[0], SF.entr[2]]];
    const deck = flatShape(AP, .07, 0xffffff, { map: plank }); SFG.add(deck);
    const fas = new THREE.Mesh(new THREE.BoxGeometry(.3, .8, SF.entr[2] - z0), toon(0xece8de)); for (const x of [SF.entr[0], SF.entr[1]]) { const f = fas.clone(); f.position.set(x, -.33, (z0 + SF.entr[2]) / 2); SFG.add(f); }
    addPierLegs(AP);

    // close off the end of the approach wherever the pier deck doesn't carry on beyond it
    for (let x = SF.entr[0]; x <= SF.entr[1] + .01; x += .5) { if (!(SF.pier && pip(x, SF.entr[2] + .8, SF.pier))) { circles.push([x, SF.entr[2], .4, 'hi']); rail.push([x - .25, SF.entr[2], x + .25, SF.entr[2]]); } } }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), Pp = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  const inst = (geo, mat, arr, fn) => { if (!arr.length) return null; const im = new THREE.InstancedMesh(geo, mat, arr.length); arr.forEach((e, i) => { fn(e, i); im.setMatrixAt(i, M.compose(Pp, Q, S)); }); im.castShadow = true; im.receiveShadow = true; SFG.add(im); return im; };
  const seg = ([ax, az, bx, bz], y, h) => { Pp.set((ax + bx) / 2, y, (az + bz) / 2); Q.setFromAxisAngle(Y, Math.atan2(-(bz - az), bx - ax)); S.set(Math.hypot(bx - ax, bz - az) + .05, h, 1); };
  inst(new THREE.BoxGeometry(1, 1, .5), stone, rail, e => seg(e, .25, .5));
  inst(new THREE.BoxGeometry(1, 1, .07), railM, rail, e => seg(e, 1.45, .07));
  inst(new THREE.BoxGeometry(1, 1, .05), railM, rail, e => seg(e, .95, .05));
  const bars = []; for (const [ax, az, bx, bz] of rail) { const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / .3)); for (let k = 0; k < n; k++) bars.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n]); }
  // ornate cast-iron panels between the rails, as on the pier: roundels and scrolls between uprights, in the Brighton turquoise
  { const latT = canvasTex(128, 104, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = '#fff'; c.lineCap = 'round'; c.lineWidth = 5; c.beginPath(); c.moveTo(2, 0); c.lineTo(2, h); c.moveTo(w / 2, 0); c.lineTo(w / 2, h / 2 - 22); c.moveTo(w / 2, h / 2 + 22); c.lineTo(w / 2, h); c.stroke();
      c.lineWidth = 4; c.beginPath(); c.arc(w / 2, h / 2, 22, 0, 7); c.stroke(); c.beginPath(); c.arc(w / 2, h / 2, 9, 0, 7); c.stroke();
      for (const [x, y, a0] of [[24, 22, 0], [w - 24, 22, Math.PI / 2], [w - 24, h - 22, Math.PI], [24, h - 22, -Math.PI / 2]]) { c.beginPath(); c.arc(x, y, 13, a0, a0 + Math.PI * 1.5); c.stroke(); }
      c.lineWidth = 3; c.beginPath(); c.moveTo(2, h / 2); c.lineTo(w / 2 - 22, h / 2); c.moveTo(w / 2 + 22, h / 2); c.lineTo(w, h / 2); c.stroke(); });
    latT.wrapS = THREE.RepeatWrapping; const latM = toon(0x81c0bb, { map: latT, alphaTest: .5, side: THREE.DoubleSide });
    const pos = [], uv = []; for (const [ax, az, bx, bz] of rail) { const L = Math.hypot(bx - ax, bz - az), u = L / 1.1, y0 = .5, y1 = 1.42;
      pos.push(ax, y0, az, bx, y0, bz, bx, y1, bz, ax, y0, az, bx, y1, bz, ax, y1, az); uv.push(0, 0, u, 0, u, 1, 0, 0, u, 1, 0, 1); }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); lg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); lg.computeVertexNormals();
    const lm = new THREE.Mesh(lg, latM); lm.userData.dyn = true; SFG.add(lm); }
  const lampAt = (arr, y0) => { const lp = new THREE.CylinderGeometry(.07, .12, 4.6, 8); lp.translate(0, 2.3, 0); inst(lp, railM, arr, ([x, , z]) => { Pp.set(x, y0, z); Q.identity(); S.set(1, 1, 1); });
    inst(new THREE.BoxGeometry(1.4, .07, .07), railM, arr, ([x, , z], i) => { Pp.set(x, y0 + 4.45, z); Q.setFromAxisAngle(Y, i * .7); S.set(1, 1, 1); });
    const lan = []; arr.forEach(([x, , z], i) => { for (const s of [-1, 1]) lan.push([x + Math.cos(i * .7) * .65 * s, z - Math.sin(i * .7) * .65 * s]); });
    inst(new THREE.SphereGeometry(.2, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe2a8 }), lan, ([x, z]) => { Pp.set(x, y0 + 4.25, z); Q.identity(); S.set(1, 1.2, 1); });
    for (const [x, z] of lan) { const g = new THREE.Mesh(new THREE.SphereGeometry(.7, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffd58a, transparent: true, opacity: .12, depthWrite: false })); g.position.set(x, y0 + 4.25, z); g.layers.set(1); SFG.add(g); } };
  lampAt(lampsU.map(([x, z]) => [x, 0, z]), 0); lampAt(lampsL, LOW);
  // ---- the staircases: stone flights down the face of the wall, with a balustrade on the open side
  const Y3 = new THREE.Vector3(0, 1, 0);
  for (const s of SF.stairs) { const ang = Math.atan2(s.ux, s.uz), a0s = (s.grp2 || s.pier) ? STAIR_LAND : 0, n = (s.grp2 || s.pier) ? 18 : 22, Y = a => stairY(s, a);
    const P3 = (a, off, y) => [s.x + s.ux * a + s.nx * off, y, s.z + s.uz * a + s.nz * off];
    if ((s.grp2 || s.pier)) { const hgt = -LOW + .05; const ld = new THREE.Mesh(new THREE.BoxGeometry(s.W, hgt, a0s + .02), stone); ld.position.set(s.x + s.ux * a0s / 2 + s.nx * s.W / 2, LOW + hgt / 2, s.z + s.uz * a0s / 2 + s.nz * s.W / 2); ld.rotation.y = ang; ld.castShadow = ld.receiveShadow = true; SFG.add(ld); }
    for (let k = 0; k < n; k++) { const a = a0s + (k + .5) / n * (s.L - a0s), y = LOW * (k + 1) / n, hgt = y - LOW + .05;
      const st = new THREE.Mesh(new THREE.BoxGeometry(s.W, hgt, (s.L - a0s) / n + .02), stone); st.position.set(s.x + s.ux * a + s.nx * (s.W / 2), LOW + hgt / 2, s.z + s.uz * a + s.nz * (s.W / 2)); st.rotation.y = ang; st.castShadow = st.receiveShadow = true; SFG.add(st); }
    const post = (x, y, z) => { const p = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 1, 6), railM); p.position.set(x, y + .5, z); SFG.add(p); circles.push([x, z, .3]); };
    const bar = (A, B) => { for (const hy of [1, .55]) { const hr = new THREE.Mesh(new THREE.CylinderGeometry(hy === 1 ? .04 : .025, hy === 1 ? .04 : .025, 1, 6), railM), d = new THREE.Vector3(B[0] - A[0], B[1] - A[1], B[2] - A[2]); hr.scale.y = d.length(); hr.position.set((A[0] + B[0]) / 2, (A[1] + B[1]) / 2 + hy, (A[2] + B[2]) / 2); hr.quaternion.setFromUnitVectors(Y3, d.normalize()); SFG.add(hr); } };
    for (const off of [.12, s.W - .12]) {      // a handrail on both sides of every flight
      const r0 = (s.grp2 || s.pier) && off < 1 ? a0s : 0;    // on the wall side the landing is the way in: that rail starts where the steps do
      const segs = (s.grp2 || s.pier) && r0 === 0 ? [[0, a0s], [a0s, s.L - 1]] : [[r0, s.L - 1]];
      for (const [p0, p1] of segs) { const m = Math.max(2, Math.round((p1 - p0) / 1)); for (let k = 0; k <= m; k++) { const a = p0 + k / m * (p1 - p0); const [x, y, z] = P3(a, off, Y(a)); post(x, y, z); } bar(P3(p0, off, Y(p0)), P3(p1, off, Y(p1))); } }
    // the landing's outer end is railed off too, so its railings run straight into the promenade rail
    if ((s.grp2 || s.pier)) { const m = 3; for (let k = 0; k <= m; k++) { const off = .12 + k / m * (s.W - .24), [x, y, z] = P3(.06, off, 0); post(x, y, z); } bar(P3(.06, .12, 0), P3(.06, s.W - .12, 0)); }
  }
  // everything on the lower level registers here, so nothing is placed through anything else
  const occ = [], wood = toon(0x4b433b, { detail: 'wood' });
  const free = (x, z, r) => !occ.some(([ox, oz, or]) => Math.hypot(x - ox, z - oz) < r + or) && !nearPier(x, z) && !SF.stairs.some(st => { const dx = x - st.x, dz = z - st.z, a = dx * st.ux + dz * st.uz, b = dx * st.nx + dz * st.nz; return a > -2 - r && a < st.L + 3 + r && b > -1 && b < st.W + 1.5 + r; });
  for (const st of SF.stairs) occ.push([st.x + st.ux * (st.L + 1.5) + st.nx * 1.3, st.z + st.uz * (st.L + 1.5) + st.nz * 1.3, 1.6]);
  // keep the way out of each flight open: a clear run from the foot of the stairs down to the shingle
  for (const st of SF.stairs) { const fx = st.x + st.ux * (st.L + .8) + st.nx * 1.3, fz = st.z + st.uz * (st.L + .8) + st.nz * 1.3; for (let k = 1; k <= 12; k += 1.5) occ.push([fx + st.nx * k, fz + st.nz * k, 2.2]); if (st.pier) for (let k = 0; k <= 8; k += 1.5) occ.push([fx + st.ux * k, fz + st.uz * k, 2.2]); }
  for (const [x, , z] of lampsL) occ.push([x, z, .6]);
  // ---- groynes running down the shingle into the sea
  //      timber, as they were: tarred posts every couple of metres with weathered planks between them, starting well down the
  //      beach (not at the promenade) and sitting low in the stones
  const postM = toon(0x3a2818, { detail: 'wood' }), plankM = toon(0x7a5a3a, { detail: 'wood' });
  rows.forEach((r, i) => { if (i % 16 !== 8 || nearPier(r.x, r.z)) return; const f0 = r.d - 15, L = f0 + 22, ang = Math.atan2(r.nx, r.nz);
    for (let k = 0; k < L; k += 2) { const f = f0 - k, y = f > -1.5 ? LOW - 1.1 * (1 - (f + 1.5) / (r.d - 8)) : -6.3;
      const p = new THREE.Mesh(new THREE.BoxGeometry(.22, 1.3, .22), postM); p.position.set(...at(r, f, y + .25)); p.rotation.y = ang; SFG.add(p);
      for (let b = 0; b < 3; b++) { const pl = new THREE.Mesh(new THREE.BoxGeometry(.08, .22, 2.02), plankM); pl.position.set(...at(r, f - 1, y - .15 + b * .26)); pl.rotation.y = ang; SFG.add(pl); }
      occ.push([p.position.x, p.position.z, 1.3]); } });
  // ---- the Victorian promenade shelters on the upper prom (c1883-7): six iron columns, brackets meeting in a round arch
  //      in the middle, a metal roof gone green, back-to-back seats behind a glazed screen
  const verd = toon(0x6f8a7f), ironG = toon(0x2f3a36), woodS = toon(0x6a5a4a), glassS = new THREE.MeshBasicMaterial({ color: 0xc9d6da, transparent: true, opacity: .2, side: THREE.DoubleSide, depthWrite: false });
  const promShelter = (x, z, ry) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; SFG.add(g); const A = (geo, m, px, py, pz) => { const o = new THREE.Mesh(geo, m); o.position.set(px, py, pz); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
    for (const px of [-3, -.6, .6, 3]) for (const pz of [-1.2, 1.2]) { if (Math.abs(px) < 1 && Math.abs(pz) < 2 && px === 0) continue; A(new THREE.CylinderGeometry(.07, .09, 2.8, 8), ironG, px, 1.4, pz); }
    for (const pz of [-1.2, 1.2]) { const arch = A(new THREE.TorusGeometry(.6, .06, 6, 16, Math.PI), ironG, 0, 2.55, pz); for (const sx of [-1, 1]) { const br = A(new THREE.TorusGeometry(.7, .05, 6, 12, Math.PI / 2), ironG, sx * 2.3, 2.1, pz); br.rotation.z = sx > 0 ? 0 : Math.PI / 2; } }
    A(new THREE.BoxGeometry(6.6, .14, 3.2), ironG, 0, 2.85, 0);
    const roof = A(new THREE.CylinderGeometry(.2, 2.3, 1.1, 4, 1), verd, 0, 3.45, 0); roof.rotation.y = Math.PI / 4; roof.scale.set(1.45, 1, .72);
    A(new THREE.ConeGeometry(.12, .7, 6), ironG, 0, 4.3, 0);
    A(new THREE.PlaneGeometry(6, 1.6), glassS, 0, 1.6, 0); A(new THREE.BoxGeometry(6, .5, .08), woodS, 0, .7, 0);
    for (const pz of [-.45, .45]) { A(new THREE.BoxGeometry(5.6, .06, .45), woodS, 0, .46, pz); }
    circles.push([x, z, 2.2], [x + Math.cos(ry) * 2.4, z - Math.sin(ry) * 2.4, 1.2], [x - Math.cos(ry) * 2.4, z + Math.sin(ry) * 2.4, 1.2]); };
  rows.forEach((r, i) => { if (i % 36 !== 20) return; const x = r.wx + r.nx * 4.2, z = r.wz + r.nz * 4.2; if (!inBound(x, z) || (SF.pa && Math.hypot(...SF.pa.P(SF.pa.sW, 0).map((v, k) => v - [x, z][k])) < 30) || SF.stairs.some(s => Math.hypot(s.x - x, s.z - z) < 16) || roadAt(x, z) > .2 || blockedPt(x, z)) return; promShelter(x, z, Math.atan2(r.uz, r.ux) * -1); });
  // ---- Shelter Hall, at the foot of West Street: a red-brick hall on the lower promenade with cream stone dressings,
  //      round porthole windows and tall arched windows with curved iron balconies, its roof level with the upper prom
  //      as a terrace edged in mint-green railings, a glazed octagonal pavilion on top under a zinc roof and lantern,
  //      and flights of steps down either side
  { const F = SF.shelter;
    if (F) { const { sx, sz, ox, oz, ry } = F;
      const g = new THREE.Group(); g.position.set(ox, LOW, oz); g.rotation.y = ry; SFG.add(g); const H = -LOW;   // local +z runs out to sea, y=0 is the lower prom
      const A = (geo, m, px, py, pz, p = g) => { const o = new THREE.Mesh(geo, m); o.position.set(px, py, pz); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
      const brickT = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#7a3324'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 12) for (let x = ((y / 12) % 2) * 14; x < w + 28; x += 28) { const v = (x * 13 + y * 7) % 26; c.fillStyle = `rgb(${168 + v},${78 + v / 2},${58 + v / 3})`; c.fillRect(x - 13, y + 1, 26, 10); } });
      brickT.wrapS = brickT.wrapT = THREE.RepeatWrapping; brickT.repeat.set(.25, .25);
      const brick = toon(0xffffff, { map: brickT }), stone = toon(0xebe4d2), mint = toon(0x8fcfbf), dark = toon(0x2a2d30), zinc = toon(0xa9aeb0), glass = new THREE.MeshBasicMaterial({ color: 0xf0d394 });
      // the plan: two wings against the sea wall and a canted central bay pushed out onto the promenade
      const plan = [[-16, 0], [16, 0], [16, 6], [9.5, 6], [7, 10.5], [0, 12.2], [-7, 10.5], [-9.5, 6], [-16, 6]];
      const shp = new THREE.Shape(plan.map(([x, z]) => new THREE.Vector2(x, -z))); const body = new THREE.ExtrudeGeometry(shp, { depth: H, bevelEnabled: false }); body.rotateX(-Math.PI / 2);
      body.computeVertexNormals(); { const pos = body.attributes.pos || body.attributes.position, uv = body.attributes.uv; for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + pos.getZ(i)) * .25, pos.getY(i) * .25); }
      A(body, brick, 0, 0, 0);
      // cream cornice and a plinth course, following the plan
      for (let k = 0; k < plan.length; k++) { const [ax, az] = plan[k], [bx, bz] = plan[(k + 1) % plan.length]; if (az === 0 && bz === 0) continue; const L = Math.hypot(bx - ax, bz - az), mx = (ax + bx) / 2, mz = (az + bz) / 2, a = Math.atan2(bx - ax, bz - az);
        for (const [yy, hh, dd] of [[H - .25, .5, .5], [.25, .5, .3], [H - 1.6, .18, .25]]) { const b = A(new THREE.BoxGeometry(dd, hh, L + .4), stone, mx, yy, mz); b.rotation.y = a; }
        // openings on each face: arched glazed doors on the bay, portholes and a white door on the wings
        const nx = (bz - az) / L, nz = -(bx - ax) / L, fx = mx + nx * .06, fz = mz + nz * .06, ang = Math.atan2(nx, nz);
        const bay = Math.abs(mx) < 10 && mz > 5.5;
        if (bay) { const win = new THREE.Group(); win.position.set(fx, 0, fz); win.rotation.y = ang; g.add(win);
          const ww = Math.min(2.6, L - 1.2), sh2 = new THREE.Shape(); sh2.moveTo(-ww / 2, .4); sh2.lineTo(ww / 2, .4); sh2.lineTo(ww / 2, 3); sh2.absarc(0, 3, ww / 2, 0, Math.PI, false); sh2.lineTo(-ww / 2, .4);
          A(new THREE.ShapeGeometry(sh2), glass, 0, 0, .02, win); A(new THREE.TorusGeometry(ww / 2 + .12, .12, 6, 16, Math.PI), stone, 0, 3, .05, win);
          for (const xx of [-ww / 4, 0, ww / 4]) A(new THREE.BoxGeometry(.06, 2.6, .05), dark, xx, 1.7, .06, win); A(new THREE.BoxGeometry(ww, .06, .05), dark, 0, 2.2, .06, win);
          // a curved iron balcony at first-floor height
          const bal = A(new THREE.CylinderGeometry(ww / 2 + .3, ww / 2 + .3, .9, 16, 1, true, -Math.PI / 2, Math.PI), toon(0x34383a, { side: THREE.DoubleSide }), 0, 2.4, 0, win); bal.scale.z = .45;
          A(new THREE.CylinderGeometry(ww / 2 + .3, ww / 2 + .3, .08, 16, 1, false, -Math.PI / 2, Math.PI), dark, 0, 1.95, 0, win).scale.z = .45; }
        else if (L > 4) { const win = new THREE.Group(); win.position.set(fx, 0, fz); win.rotation.y = ang; g.add(win);
          A(new THREE.TorusGeometry(.75, .16, 8, 20), stone, L > 7 ? -1.6 : 0, 3.1, .06, win); A(new THREE.CircleGeometry(.72, 20), glass, L > 7 ? -1.6 : 0, 3.1, .04, win);
          const sp = A(new THREE.BoxGeometry(1.44, .06, .04), dark, L > 7 ? -1.6 : 0, 3.1, .08, win), sp2 = A(new THREE.BoxGeometry(.06, 1.44, .04), dark, L > 7 ? -1.6 : 0, 3.1, .08, win);
          if (L > 7) { A(new THREE.BoxGeometry(1.6, 2.3, .06), toon(0xf2efe6), 1.8, 1.15, .04, win); A(new THREE.BoxGeometry(1.9, .2, .1), stone, 1.8, 2.4, .06, win); } } }
      // the roof terrace: paved, with mint railings round the open edges
      const terr = A(new THREE.ShapeGeometry(shp), toon(0xc9c2b4), 0, H + .02, 0); terr.rotation.x = -Math.PI / 2;
      for (let k = 0; k < plan.length; k++) { const [ax, az] = plan[k], [bx, bz] = plan[(k + 1) % plan.length]; if (az === 0 && bz === 0) continue; const L = Math.hypot(bx - ax, bz - az), mx = (ax + bx) / 2, mz = (az + bz) / 2, a = Math.atan2(bx - ax, bz - az);
        const r = A(new THREE.BoxGeometry(.08, .08, L), mint, mx, H + 1.05, mz); r.rotation.y = a; const r2 = A(new THREE.BoxGeometry(.05, .05, L), mint, mx, H + .2, mz); r2.rotation.y = a;
        for (let t = 0; t <= L; t += .32) A(new THREE.BoxGeometry(.04, .85, .04), mint, ax + (bx - ax) * t / L, H + .62, az + (bz - az) * t / L);
        for (let t = 0; t <= L; t += 2.4) A(new THREE.BoxGeometry(.14, 1.15, .14), mint, ax + (bx - ax) * t / L, H + .58, az + (bz - az) * t / L); }
      // the glazed octagon on the roof, its zinc roof, clerestory and lantern
      const cz = 5.2, R = 5.6, oh = 3.4; const rot8 = Math.PI / 8;
      for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2 + rot8, a2 = (k + 1) / 8 * Math.PI * 2 + rot8, mx = Math.sin((a + a2) / 2) * R * Math.cos(Math.PI / 8), mz = cz + Math.cos((a + a2) / 2) * R * Math.cos(Math.PI / 8), L = 2 * R * Math.sin(Math.PI / 8);
        const p = A(new THREE.PlaneGeometry(L, oh - .5), glass, mx, H + .25 + (oh - .5) / 2, mz); p.rotation.y = (a + a2) / 2; p.material = new THREE.MeshBasicMaterial({ color: 0xf0d394, side: THREE.DoubleSide });
        A(new THREE.BoxGeometry(.16, oh, .16), dark, Math.sin(a) * R, H + oh / 2, cz + Math.cos(a) * R);
        for (const t of [-.25, .25]) { const m = A(new THREE.BoxGeometry(.05, oh - .5, .05), dark, mx + Math.cos((a + a2) / 2) * L * t, H + .25 + (oh - .5) / 2, mz - Math.sin((a + a2) / 2) * L * t); }
        const tr = A(new THREE.BoxGeometry(L, .08, .06), dark, mx, H + oh * .72, mz); tr.rotation.y = (a + a2) / 2; }
      A(new THREE.CylinderGeometry(R + .5, R + .5, .3, 8), toon(0x6e7275), 0, H + oh + .1, cz).rotation.y = rot8;
      A(new THREE.CylinderGeometry(2.2, R + .7, 1.7, 8), zinc, 0, H + oh + 1.1, cz).rotation.y = rot8;
      A(new THREE.CylinderGeometry(1.9, 2.1, .7, 8), toon(0x7d8285), 0, H + oh + 2.3, cz).rotation.y = rot8;
      A(new THREE.CylinderGeometry(.3, 2.1, .9, 8), zinc, 0, H + oh + 3.1, cz).rotation.y = rot8;
      A(new THREE.SphereGeometry(.16, 8, 6), zinc, 0, H + oh + 3.65, cz); A(new THREE.ConeGeometry(.05, .6, 6), dark, 0, H + oh + 4.0, cz);
      // tables and parasols out on the terrace either side of the octagon, and on the promenade in front
      for (const tx of [-12.5, -9.8, 9.8, 12.5]) { A(new THREE.CylinderGeometry(.35, .35, .04, 12), toon(0xf2efe6), tx, H + .74, 3.2); A(new THREE.CylinderGeometry(.03, .03, .74, 5), dark, tx, H + .37, 3.2); for (const s of [-1, 1]) A(new THREE.BoxGeometry(.4, .45, .4), toon(0x9a7a4e), tx + s * .6, H + .23, 3.2); }
      for (const [tx, tz] of [[-12, 9], [-9, 12.5], [9, 12.5], [12, 9], [-4, 15], [4, 15], [0, 17]]) { A(new THREE.CylinderGeometry(.35, .35, .04, 12), toon(0xf2efe6), tx, .74, tz); A(new THREE.CylinderGeometry(.03, .03, .74, 5), dark, tx, .37, tz); for (const s of [-1, 1]) A(new THREE.BoxGeometry(.4, .45, .4), toon(0x9a7a4e), tx + s * .6, .23, tz); }
      const glow = new THREE.PointLight(0xffd59a, 8, 18, 1.5); glow.position.set(ox + sx * cz, LOW + H + 2, oz + sz * cz); scene.add(glow);
      // collisions: the hall on the lower prom; keep huts, benches and deckchairs out of its footprint
      const cR = Math.cos(ry), sR = Math.sin(ry), W2 = (lx, lz) => [ox + cR * lx + sR * lz, oz - sR * lx + cR * lz];
      const foot = plan.map(([lx, lz]) => W2(lx, lz)); addSolid(area(foot) < 0 ? foot.reverse() : foot); solids[solids.length - 1].lvl = 'lo';
      for (let lx = -19; lx <= 19; lx += 3) for (let lz = 1; lz <= 18; lz += 3) { const [wx, wz] = W2(lx, lz); occ.push([wx, wz, 2.2]); }
      for (const [tx, tz] of [[-12, 9], [-9, 12.5], [9, 12.5], [12, 9], [-4, 15], [4, 15], [0, 17]]) { const [wx, wz] = W2(tx, tz); circles.push([wx, wz, .7, 'lo']); }
      SF.shelterHall = [ox, oz]; } }
  // ---- benches against the wall on the lower prom, facing the sea
  rows.forEach((r, i) => { if (i % 9 !== 5 || r.d < 12) return; const [x, , z] = at(r, r.d - 1.1); if (!inBound(x, z) || !free(x, z, 1.1)) return;
    const b = bench(); b.position.set(x, LOW, z); b.rotation.y = Math.atan2(r.nx, r.nz); SFG.add(b); circles.push([x, z, .9, 'lo']); occ.push([x, z, 1.1]); });
  // ---- beach huts in muted colours along the seaward edge of the lower prom, in short terraces
  const HUT = [0x9fb3a4, 0xc9a9a1, 0xa9bccb, 0xd8c79a, 0xe5dfd0, 0x8f9aa8, 0xbfa58a, 0xb7c2b0];
  const huts = [];
  rows.forEach((r, i) => { const run = (i / 1 | 0) % 14; if (run > 6 || r.d < 18) return; const [x, , z] = at(r, r.d - 8.6);
    if (!inBound(x, z) || !free(x, z, 1.5)) return; huts.push({ x, z, ry: Math.atan2(-r.nx, -r.nz), c: HUT[(i * 7) % HUT.length] }); occ.push([x, z, 1.15]); });
  for (const h of huts) { const g = new THREE.Group(); g.position.set(h.x, LOW, h.z); g.rotation.y = h.ry; SFG.add(g);
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.2, 2.0), toon(h.c, { detail: 'wood' })); body.position.y = 1.3; g.add(body);
    const plank = new THREE.Mesh(new THREE.BoxGeometry(2.3, .25, 2.3), toon(0x6a4e34, { detail: 'wood' })); plank.position.y = .13; g.add(plank);
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(.01, 1.62, .9, 4, 1), toon(0xefebe2)); roof.rotation.y = Math.PI / 4; roof.position.y = 2.85; g.add(roof);
    for (const sx of [-1, 1]) { const d = new THREE.Mesh(new THREE.BoxGeometry(.8, 1.7, .05), toon(0xefebe2, { detail: 'wood' })); d.position.set(sx * .42, 1.25, 1.02); g.add(d); }
    g.traverse(o => o.isMesh && (o.castShadow = o.receiveShadow = true)); circles.push([h.x, h.z, 1.3, 'lo']); }
  // ---- deckchairs on the stones, boats hauled up
  const chair = c => { const g = new THREE.Group(); const fr = toon(0x7a6450, { detail: 'wood' }); const cl = canvasTex(32, 64, (x, w, h) => { for (let i = 0; i < 4; i++) { x.fillStyle = i % 2 ? '#efebe2' : c; x.fillRect(i * 8, 0, 8, h); } });
    for (const sx of [-.3, .3]) { const a = new THREE.Mesh(new THREE.BoxGeometry(.04, .04, 1.1), fr); a.position.set(sx, .45, 0); a.rotation.x = .75; g.add(a); const b2 = new THREE.Mesh(new THREE.BoxGeometry(.04, .04, .8), fr); b2.position.set(sx, .3, .05); b2.rotation.x = -.6; g.add(b2); }
    const sl = new THREE.Mesh(new THREE.PlaneGeometry(.58, 1.0), toon(0xffffff, { map: cl, side: THREE.DoubleSide })); sl.position.set(0, .45, -.02); sl.rotation.x = -.85; g.add(sl); return g; };
  const CH = ['#9fb3a4', '#c9a9a1', '#a9bccb', '#d8c79a'];
  const shY = (r, f) => LOW + .03 - 1.13 * (1 - Math.max(0, Math.min(1, (f + 1.5) / (r.d - 8))));
  rows.forEach((r, i) => { if (i % 11 !== 3 || r.d < 20 || nearPier(r.x, r.z)) return; for (let k = 0; k < 3; k++) { const f = (r.d - 9.5) * .55, x = r.x + r.nx * f + r.ux * (k - 1) * 1.1, z = r.z + r.nz * f + r.uz * (k - 1) * 1.1; if (!inBound(x, z) || !free(x, z, .6)) continue; occ.push([x, z, .55]);
    const c = chair(CH[(i + k) % 4]); c.position.set(x, shY(r, f), z); c.rotation.y = Math.atan2(-r.nx, -r.nz) + (k - 1) * .25; SFG.add(c); } });
  rows.forEach((r, i) => { if (i % 23 !== 12 || r.d < 20 || nearPier(r.x, r.z)) return; const f = (r.d - 9.5) * .35, [x, , z] = at(r, f); if (!inBound(x, z) || !free(x, z, 3.4)) return; occ.push([x, z, 3.3]);
    const hull = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), toon(rnd(i) > .5 ? 0x5f6f78 : 0x8a5f52, { side: THREE.DoubleSide, detail: 'wood' })); hull.scale.set(1.1, .7, 3.2); hull.rotation.order = 'YXZ'; hull.rotation.set(-.12, Math.atan2(r.ux, r.uz) + .3, Math.PI); hull.position.set(x, shY(r, f) - .06, z);   // turned over on the stones: the gunwale rests on the shingle
     SFG.add(hull); const kl = new THREE.Mesh(new THREE.BoxGeometry(.1, .12, 6.2), wood); kl.position.set(x, shY(r, f) + .66, z); kl.rotation.y = hull.rotation.y; kl.rotation.x = -.12; SFG.add(kl); circles.push([x, z, 2, 'lo']); });
  // ---- people: at the top rail looking out, and down on the lower prom
  const keys = PED_KEYS.filter(k => k !== 'bobby'); let np = 0;
  rows.forEach((r, i) => { if (i % 9 !== 4 || np > 18) return; const lowP = i % 2 === 0, [x, y, z] = lowP ? at(r, r.d - 5) : [r.wx + r.nx * .9, 0, r.wz + r.nz * .9]; if (!inBound(x, z) || nearPier(x, z) || SF.stairs.some(s => Math.hypot(s.x - x, s.z - z) < 12)) return;
    if (lowP && !free(x, z, .6)) return; if (lowP) occ.push([x, z, .5]); const p = toonPerson(keys[(i * 5) % keys.length], { seed: i * 3.1 + 101 }); p.g.position.set(x, y, z); p.g.rotation.y = Math.atan2(-r.nx, -r.nz) + (rnd(i) - .5) * .6; SFG.add(p.g); circles.push([x, z, .45, lowP ? 'lo' : 'hi']); np++;
    const ph = i * .9; if (!lowP) playAct(p, 'idle_rail_loop', { loop: true, off: (i * .37) % 1, speed: .8 }); else FX.push(t => { p.head.rotation.y = Math.sin(t * .4 + ph) * .5; }); });
  // the West Pier in its heyday (1866, concert hall 1916): a long neck on iron legs with toll kiosks at the shore end,
  // the concert hall halfway out, the pavilion theatre on the head, and strings of lamps the whole way
  { const wx = -330, wz = 470, G = new THREE.Group(); G.position.set(wx, -6.3, wz); G.userData.noDrop = true; G.rotation.y = .12; G.scale.setScalar(1.35); scene.add(G);
    const iron = new THREE.MeshToonMaterial({ color: 0x3a3f42, fog: false }), cream = new THREE.MeshToonMaterial({ color: 0xe6e0d0, fog: false }), roof = new THREE.MeshToonMaterial({ color: 0x5e8579, fog: false }),
      warm = new THREE.MeshBasicMaterial({ color: 0xf6d690, fog: false });
    const A = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); G.add(o); return o; };
    const NECK = 140, DY = 4.85;
    G.updateMatrixWorld(true); { const v = G.localToWorld(new THREE.Vector3(0, DY, -NECK - 4)); WESTPIER = [v.x, v.z]; }   // deck level with the upper promenade, as the real one was (-6.3 + 4.85 × 1.35 ≈ 0.25)
    // legs and bracing under the neck and the head
    for (let z = -4; z > -NECK; z -= 5.5) for (const sx of [-3.6, 3.6]) A(new THREE.CylinderGeometry(.16, .2, DY, 6), iron, sx, DY / 2, z);
    for (let x = -16; x <= 16; x += 5.3) for (let z = -12; z <= 14; z += 5.2) A(new THREE.CylinderGeometry(.18, .22, DY, 6), iron, x, DY / 2, z);
    // decks
    A(new THREE.BoxGeometry(9, .4, NECK), cream, 0, DY, -NECK / 2 - 4); A(new THREE.BoxGeometry(36, .45, 30), cream, 0, DY, 1);
    for (const sx of [-4.4, 4.4]) A(new THREE.BoxGeometry(.08, .9, NECK), iron, sx, DY + .6, -NECK / 2 - 4);
    // toll kiosks at the shore end
    for (const sx of [-6, 6]) { A(new THREE.CylinderGeometry(1.6, 1.6, 3.2, 8), cream, sx, DY + 1.8, -NECK + 6); A(new THREE.ConeGeometry(1.9, 2.4, 8), roof, sx, DY + 4.6, -NECK + 6); A(new THREE.PlaneGeometry(1, 1.2), warm, sx, DY + 1.9, -NECK + 7.62); }
    // the concert hall halfway out: arched windows lit all round, a curved roof
    { const z = -70; A(new THREE.BoxGeometry(18, 6, 14), cream, 0, DY + 3.2, z); const rf = A(new THREE.CylinderGeometry(7.2, 7.2, 18.4, 18, 1, false, 0, Math.PI), roof, 0, DY + 6.2, z); rf.rotation.z = Math.PI / 2; rf.scale.y = 1; rf.scale.x = .45;
      for (let k = -3; k <= 3; k++) for (const sz of [-1, 1]) A(new THREE.PlaneGeometry(1.4, 2.6), warm, k * 2.4, DY + 3.4, z + sz * 7.02).rotation.y = sz < 0 ? Math.PI : 0;
      for (const sx of [-1, 1]) A(new THREE.SphereGeometry(1.2, 10, 8), roof, sx * 8.6, DY + 7.4, z); }
    // the pavilion theatre on the head, onion domes at its corners
    { A(new THREE.BoxGeometry(16, 8, 20), cream, 0, DY + 4.2, 2); A(new THREE.BoxGeometry(17, .6, 21), roof, 0, DY + 8.5, 2);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) { A(new THREE.CylinderGeometry(1.3, 1.3, 10, 8), cream, sx * 8, DY + 5.2, 2 + sz * 10); A(new THREE.SphereGeometry(1.5, 10, 8), roof, sx * 8, DY + 10.8, 2 + sz * 10).scale.y = 1.3; A(new THREE.ConeGeometry(.15, 1.4, 6), iron, sx * 8, DY + 12.9, 2 + sz * 10); }
      A(new THREE.SphereGeometry(3.4, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), roof, 0, DY + 8.8, 2);
      for (let k = -3; k <= 3; k++) for (const sx of [-1, 1]) A(new THREE.PlaneGeometry(1.4, 3), warm, sx * 8.02, DY + 4.2, 2 + k * 2.6).rotation.y = sx * Math.PI / 2; }
    // lamps strung the whole length
    const bulbs = []; for (let z = -NECK; z < 14; z += 2.2) for (const sx of [-4.4, 4.4]) bulbs.push([sx * (z > -6 ? 4 : 1), DY + 2.6 + Math.abs(Math.sin(z * .28)) * .6, z]);
    for (let x = -18; x <= 18; x += 2.2) for (const sz of [-14, 16]) bulbs.push([x, DY + 2.2, sz]);
    const bm = new THREE.InstancedMesh(new THREE.SphereGeometry(.16, 6, 5), warm, bulbs.length), M = new THREE.Matrix4(); bulbs.forEach(([x, y, z], i) => { M.makeTranslation(x, y, z); bm.setMatrixAt(i, M); }); G.add(bm);
    for (let z = -NECK; z < -8; z += 22) for (const sx of [-4.2, 4.2]) { A(new THREE.CylinderGeometry(.08, .1, 4, 6), iron, sx, DY + 2.2, z); A(new THREE.SphereGeometry(.3, 8, 6), warm, sx, DY + 4.3, z); }
    bakeStatic(G);
  }
  bakeStatic(SFG);   // railings, stairs, huts, chairs, groynes: static, so merged
}

/* lamp posts that ended up standing in a carriageway (wide junctions, dual carriageways) are taken away */
function cullStreetLamps() {
  const Z = new THREE.Matrix4().makeScale(0, 0, 0); const keep = [];
  STREETLAMP.good.forEach(([x, z], i) => { if (nearStair(x, z) || (window.__hoard || []).some(([hx, hz, ux, uz, W]) => { const dx = x - hx, dz = z - hz; return Math.abs(dx * ux + dz * uz) < W / 2 + .8 && Math.abs(-dx * uz + dz * ux) < 3.2; }) || roadAt(x, z) > .25 || roadAt(x + .4, z) > .25 || roadAt(x - .4, z) > .25 || roadAt(x, z + .4) > .25 || roadAt(x, z - .4) > .25) { for (const im of STREETLAMP.ims) im.setMatrixAt(i, Z); } else keep.push(new THREE.Vector3(x, 4.5, z)); });
  for (const im of STREETLAMP.ims) im.instanceMatrix.needsUpdate = true;
  lamps.length = 0; lamps.push(...keep);
}

/* ---------- after the town is built: everything standing in the lower zone goes down to the lower promenade ---------- */
function dropLower() {
  if (!SF.ok) return; const D = SF.LOW, v = new THREE.Vector3(), M = new THREE.Matrix4(), Mi = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3();
  const onPier = (x, z) => SF.pier && pip(x, z, SF.pier);
  const nearP = (x, z) => { if (!SF.pier) return false; if (onPier(x, z)) return true; const P = SF.pier; for (let k = 0; k < P.length; k++) { const a = P[k], b = P[(k + 1) % P.length], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)); if (Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz) < .6) return true; } return false; };
  const low = (x, z) => isLower(x, z) && !nearP(x, z) && !inEntr(x, z);
  // roads, kerbs and things on the lower level go down even where the pier passes over them: nothing of theirs is left hanging up at deck height
  const lowV = (x, z) => isLower(x, z) && !inEntr(x, z);
  scene.updateMatrixWorld(true);
  for (const L of lamps) if (low(L.x, L.z)) L.y += D;
  for (const o of [...scene.children]) {
    if (o.userData.noDrop || o.isCamera || o.isLight && !o.isPointLight) continue;
    if (o.isInstancedMesh) { let ch = false; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); M.decompose(P, Q, S); v.copy(P).applyMatrix4(o.matrixWorld); if (lowV(v.x, v.z)) { P.y += D; M.compose(P, Q, S); o.setMatrixAt(i, M); ch = true; } } if (ch) { o.instanceMatrix.needsUpdate = true; o.computeBoundingSphere?.(); } continue; }
    if (o.isMesh && o.geometry) { const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
      if (g.boundingSphere.radius > 14) { const pos = g.attributes.position; Mi.copy(o.matrixWorld).invert(); let ch = false;
        for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); if (lowV(v.x, v.z)) { v.y += D; v.applyMatrix4(Mi); pos.setXYZ(i, v.x, v.y, v.z); ch = true; } }
        if (ch) { pos.needsUpdate = true; g.computeBoundingSphere(); g.computeBoundingBox(); } continue; } }
    v.setFromMatrixPosition(o.matrixWorld); if (low(v.x, v.z)) o.position.y += D;
  }
}

/* ---------- the gardens: Victoria Fountain, walls and railings, flower beds, people ---------- */
function gardens() {
  const stone = toon(0xcdc8bc, { detail: 'stone' }), stoneD = toon(0xa9a498, { detail: 'stone' }), iron = toon(0x1b1b1b), V2 = (r, y) => new THREE.Vector2(r, y);
  const lathe = (pts, m, x, y, z, seg = 40) => { const o = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, h]) => V2(r, h)), seg), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; scene.add(o); return o; };
  // --- the Victoria Fountain, Old Steine (1846): a broad basin, three dolphins with their tails up holding two bowls
  { const [fx, fz] = KEEP_CLEAR[0];
    lathe([[0, 0], [7.9, 0], [7.9, .5], [7.55, .62], [7.25, .55], [7.2, .12], [0, .12]], stone, fx, 0, fz, 64);
    const water = new THREE.Mesh(new THREE.CircleGeometry(7.2, 64), new THREE.MeshToonMaterial({ color: 0x6f8791, transparent: true, opacity: .9 })); water.rotation.x = -Math.PI / 2; water.position.set(fx, .42, fz); scene.add(water);
    lathe([[0, 0], [1.5, 0], [1.5, .35], [1.2, .45], [.75, .6], [.55, 1.0], [.5, 2.2], [.62, 2.4], [0, 2.4]], stone, fx, 0, fz);
    for (let k = 0; k < 3; k++) { const a = k * Math.PI * 2 / 3, c = Math.cos(a), sn = Math.sin(a), P = (r, y) => new THREE.Vector3(fx + c * r, y, fz + sn * r);
      const body = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([P(1.45, .75), P(1.2, 1.2), P(.95, 1.8), P(.85, 2.4), P(.95, 2.75)]), 24, .2, 10), stoneD); body.castShadow = true; scene.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(.3, 14, 10), stoneD); head.scale.set(1, .85, 1); head.position.copy(P(1.5, .62)); scene.add(head);
      const snout = new THREE.Mesh(new THREE.CylinderGeometry(.09, .15, .35, 10), stoneD); snout.position.copy(P(1.78, .5)); snout.lookAt(P(2.2, .3)); snout.rotateX(Math.PI / 2); scene.add(snout);
      for (const s of [-1, 1]) { const fin = new THREE.Mesh(new THREE.BoxGeometry(.5, .06, .22), stoneD); fin.position.copy(P(.95, 2.95)).add(new THREE.Vector3(-sn * s * .22, 0, c * s * .22)); fin.rotation.y = -a; fin.rotation.x = s * .5; scene.add(fin); }
      for (const s of [-1, 1]) { const eye = new THREE.Mesh(new THREE.SphereGeometry(.045, 8, 6), iron); eye.position.copy(P(1.62, .78)).add(new THREE.Vector3(-sn * s * .17, 0, c * s * .17)); scene.add(eye); }
      // a spout of water from each dolphin's mouth into the basin
      const sp = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([P(1.95, .42), P(2.5, .5), P(3.1, .43)]), 10, .05, 6), new THREE.MeshBasicMaterial({ color: 0xdfe8ea, transparent: true, opacity: .7 })); scene.add(sp); }
    lathe([[0, 0], [.4, 0], [1.4, .1], [2.3, .3], [2.45, .45], [2.35, .5], [1.3, .36], [0, .36]], stone, fx, 2.8, fz);
    lathe([[0, 0], [.35, 0], [.28, .4], [.25, 1.0], [.38, 1.15], [0, 1.15]], stone, fx, 3.2, fz);
    lathe([[0, 0], [.3, 0], [.8, .1], [1.15, .28], [1.2, .38], [1.1, .4], [.6, .3], [0, .3]], stone, fx, 4.3, fz);
    lathe([[0, 0], [.18, 0], [.12, .3], [.22, .45], [.1, .62], [.16, .7], [0, .9]], stoneD, fx, 4.6, fz, 16);
    // falling water: two veils off the bowl rims, streaming
    const wt = canvasTex(64, 256, (g, w, h) => { g.clearRect(0, 0, w, h); for (let i = 0; i < 70; i++) { const x = (i * 37) % w, y = (i * 91) % h, l = 30 + (i * 13) % 60; g.fillStyle = `rgba(235,242,245,${.25 + (i % 5) * .12})`; g.fillRect(x, y, 2, l); } });
    wt.wrapS = wt.wrapT = THREE.RepeatWrapping; wt.repeat.set(10, 1);
    const veilM = new THREE.MeshBasicMaterial({ map: wt, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const v1 = new THREE.Mesh(new THREE.CylinderGeometry(2.42, 2.75, 2.85, 40, 1, true), veilM); v1.position.set(fx, 3.25 - 2.85 / 2 + .02, fz); scene.add(v1);
    const v2 = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.4, 1.4, 28, 1, true), veilM); v2.position.set(fx, 4.66 - .7, fz); scene.add(v2);
    FX.push((t, dt) => { wt.offset.y += dt * .9; });
    circles.push([fx, fz, 8.1]); }

  // --- garden boundaries: low walls topped with iron railings round the Pavilion grounds, railings round the squares.
  // Gaps with stone gate piers wherever a path or road comes through.
  const paths = [...footWays, ...vehWays.filter(w => w.t === 'service')];
  const pathNear = (x, z, r) => { for (const w of paths) for (let k = 0; k < w.P.length - 1; k++) { const p = w.P[k], q = w.P[k + 1], dx = q[0] - p[0], dz = q[1] - p[1], l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / l2)); if (Math.hypot(x - p[0] - t * dx, z - p[1] - t * dz) < r) return true; } return false; };
  const segX = (p1x, p1z, p2x, p2z, q1x, q1z, q2x, q2z) => { const d = (p2x - p1x) * (q2z - q1z) - (p2z - p1z) * (q2x - q1x); if (Math.abs(d) < 1e-9) return false; const t = ((q1x - p1x) * (q2z - q1z) - (q1z - p1z) * (q2x - q1x)) / d, u = ((q1x - p1x) * (p2z - p1z) - (q1z - p1z) * (p2x - p1x)) / d; return t >= 0 && t <= 1 && u >= 0 && u <= 1; };
  const pathCross = (ax, az, bx, bz) => { for (const w of paths) for (let k = 0; k < w.P.length - 1; k++) { const p = w.P[k], q = w.P[k + 1]; if (segX(ax, az, bx, bz, p[0], p[1], q[0], q[1])) return true; } return false; };
  const wallI = [], capI = [], barI = [], railI = [], pierI = [];
  const flint = toon(0x8f8a84, { map: canvasTex(128, 64, (g, w, h) => { g.fillStyle = '#8f8a84'; g.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { const v = 90 + (i * 47) % 90; g.fillStyle = `rgb(${v},${v - 2},${v - 6})`; g.beginPath(); g.ellipse((i * 29) % w, (i * 17) % h, 4 + i % 4, 3 + i % 3, i, 0, 7); g.fill(); } }) });
  const fenced = parks.filter(([P, name]) => inBound(P[0][0], P[0][1]) || P.some(([x, z]) => inBound(x, z))).filter(([P]) => Math.abs(area(P)) > 300);
  for (const [P, name] of fenced) {
    const walled = name === 'Pavilion Gardens', H = walled ? .75 : .18;
    let gapOpen = false;
    for (let k = 0; k < P.length; k++) { const a = P[k], b = P[(k + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .5) continue;
      const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, n = Math.max(1, Math.round(L / 2.4)), step = L / n;
      for (let i = 0; i < n; i++) { const cx = a[0] + ux * (i + .5) * step, cz = a[1] + uz * (i + .5) * step;
        if (!inBound(cx, cz) || blockedPt(cx, cz) || roadAt(cx, cz) > .4 || pathCross(cx - ux * (step / 2 + .8), cz - uz * (step / 2 + .8), cx + ux * (step / 2 + .8), cz + uz * (step / 2 + .8)) || KEEP_CLEAR.some(([x, z, r]) => Math.hypot(cx - x, cz - z) < r)) { if (!gapOpen) { gapOpen = true; const px = cx - ux * step * .5, pz = cz - uz * step * .5; if (i > 0 && !blockedPt(px, pz)) pierI.push([px, pz]); } continue; }
        if (gapOpen) { gapOpen = false; pierI.push([cx - ux * step * .5, cz - uz * step * .5]); }
        const ry = Math.atan2(-uz, ux);
        wallI.push([cx, cz, ry, step, H]); if (walled) capI.push([cx, cz, ry, step, H]);
        railI.push([cx, cz, ry, step, H + .95]); railI.push([cx, cz, ry, step, H + .12]);
        for (let j = 0; j < Math.round(step / .16); j++) { const d = -step / 2 + (j + .5) * step / Math.round(step / .16); barI.push([cx + ux * d, cz + uz * d, H]); }
        circles.push([cx, cz, .25]); } } }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), Pp = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  const inst = (geo, mat, arr, fn) => { if (!arr.length) return; const im = new THREE.InstancedMesh(geo, mat, arr.length); arr.forEach((e, i) => { fn(e); im.setMatrixAt(i, M.compose(Pp, Q, S)); }); im.castShadow = im.receiveShadow = true; scene.add(im); };
  inst(new THREE.BoxGeometry(1, 1, .42), flint, wallI.filter(w => w[4] > .5), ([x, z, ry, L, H]) => { Pp.set(x, H / 2, z); Q.setFromAxisAngle(Y, ry); S.set(L + .02, H, 1); });
  inst(new THREE.BoxGeometry(1, 1, .2), stone, wallI.filter(w => w[4] < .5), ([x, z, ry, L, H]) => { Pp.set(x, H / 2, z); Q.setFromAxisAngle(Y, ry); S.set(L + .02, H, 1); });
  inst(new THREE.BoxGeometry(1, .08, .5), stone, capI, ([x, z, ry, L, H]) => { Pp.set(x, H + .04, z); Q.setFromAxisAngle(Y, ry); S.set(L + .02, 1, 1); });
  inst(new THREE.BoxGeometry(1, .04, .05), iron, railI, ([x, z, ry, L, y]) => { Pp.set(x, y, z); Q.setFromAxisAngle(Y, ry); S.set(L + .02, 1, 1); });
  const barG = new THREE.CylinderGeometry(.014, .014, 1, 5); barG.translate(0, .5, 0);
  inst(barG, iron, barI, ([x, z, H]) => { Pp.set(x, H, z); Q.identity(); S.set(1, 1.02, 1); });
  const tipG = new THREE.ConeGeometry(.03, .09, 5); inst(tipG, iron, barI, ([x, z, H]) => { Pp.set(x, H + 1.06, z); Q.identity(); S.set(1, 1, 1); });
  inst(new THREE.BoxGeometry(.5, 1.5, .5), stone, pierI, ([x, z]) => { Pp.set(x, .75, z); Q.identity(); S.set(1, 1, 1); });
  inst(new THREE.SphereGeometry(.2, 12, 8), stone, pierI, ([x, z]) => { Pp.set(x, 1.68, z); Q.identity(); S.set(1, 1, 1); });
  pierI.forEach(([x, z]) => circles.push([x, z, .35]));

  // --- flower beds: oval beds of blooms in the lawns, clear of paths, trees and buildings
  const bedPts = [], bloom = [];
  for (const [P, name] of fenced) { let minx = 1e9, maxx = -1e9, minz = 1e9, maxz = -1e9; for (const [x, z] of P) { minx = Math.min(minx, x); maxx = Math.max(maxx, x); minz = Math.min(minz, z); maxz = Math.max(maxz, z); }
    let n = 0; for (let k = 0; k < 400 && n < (name === 'Pavilion Gardens' ? 16 : 7); k++) { const x = minx + (Math.sin(k * 12.9898 + minx) * 43758.5453 % 1 + 1) % 1 * (maxx - minx), z = minz + (Math.sin(k * 78.233 + minz) * 12345.678 % 1 + 1) % 1 * (maxz - minz);
      if (!inBound(x, z) || !pip(x, z, P) || blockedPt(x, z) || roadAt(x, z) > .2 || pathNear(x, z, 3.2) || KEEP_CLEAR.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r + 2) || bedPts.some(([bx, bz]) => Math.hypot(x - bx, z - bz) < 9) || circles.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r + 2.2)) continue;
      const rx = 1.6 + (k % 3) * .5, rz = 1 + (k % 2) * .4, ry = k * .7; bedPts.push([x, z, rx, rz, ry]); n++;
      for (let f = 0; f < rx * rz * 9; f++) { const a = f * 2.399, rr = Math.sqrt((f + .5) / (rx * rz * 9)), lx = Math.cos(a) * rr * rx * .88, lz = Math.sin(a) * rr * rz * .88, c = Math.cos(ry), sn = Math.sin(ry);
        bloom.push([x + lx * c - lz * sn, z + lx * sn + lz * c, (f * 7 + k) % 9 === 0 ? 2 : (f + k) % 3 === 0 ? 1 : 0]); } } }
  const soil = toon(0x3e3a35), leaf = toon(0x4f6e52);
  for (const [x, z, rx, rz, ry] of bedPts) { const b = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, .16, 28), soil); b.scale.set(rx, 1, rz); b.rotation.y = ry; b.position.set(x, .08, z); b.receiveShadow = true; scene.add(b);
    const e = new THREE.Mesh(new THREE.TorusGeometry(1, .05, 5, 28), stone); e.rotation.x = Math.PI / 2; e.scale.set(rx, rz, 1); e.rotation.z = -ry; e.position.set(x, .14, z); scene.add(e); }
  const blobG = new THREE.SphereGeometry(.16, 7, 5); blobG.scale(1, .8, 1);
  inst(blobG, leaf, bloom, ([x, z]) => { Pp.set(x, .22, z); Q.identity(); S.set(1, 1, 1); });
  for (const [col, id] of [[0xf3f3f0, 0], [0xbdbdbd, 1], [GREEN, 2]]) inst(new THREE.SphereGeometry(.07, 6, 5), toon(col), bloom.filter(b => b[2] === id), ([x, z]) => { Pp.set(x + .05, .36, z - .03); Q.identity(); S.set(1, .7, 1); });

  // --- the Pavilion's east lawn, between the domes and Pavilion Parade, (the low hooped rail is gone: it zig-zagged round the jagged lawn edge)
  { const PV = namedPoly.get('Royal Pavilion');
    if (PV) { const pts = [], back = []; let zmin = Math.min(...PV.map(p => p[1])) + 3, zmax = Math.max(...PV.map(p => p[1])) - 3;
      for (let z = zmin; z <= zmax; z += 3) { let x0 = -1e9; for (const [x, zz] of PV) if (Math.abs(zz - z) < 6) x0 = Math.max(x0, x); if (x0 < -1e8) continue; x0 += 2.5; let x1 = x0; while (x1 < x0 + 45 && roadAt(x1, z) < .3 && !blockedPt(x1 + .5, z)) x1 += .5; x1 -= 3; if (x1 - x0 < 6) continue; pts.push([x1, z]); back.push([x0, z]); }
      if (pts.length > 4) { const poly = [...back, ...pts.reverse()]; const lawn = flatShape(poly, .045, 0x5f8f62); scene.add(lawn);
        } } }

  // --- the garden walks: benches set back from the gravel every so often, and lanterns on posts
  { const lamps = []; let nb = 0;
    for (const w of footWays) { const mid = w.P[w.P.length >> 1]; const park = fenced.find(([P]) => pip(mid[0], mid[1], P)); if (!park || !inBound(mid[0], mid[1])) continue;
      let run = 0;
      for (let k = 0; k < w.P.length - 1; k++) { const a = w.P[k], b = w.P[k + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .1) continue; const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
        for (let d = (14 - run % 14); d < L; d += 14) { const n = ((run + d) / 14 | 0), side = n % 2 ? 1 : -1, x = a[0] + ux * d, z = a[1] + uz * d;
          if (n % 3 === 1 && nb < 70) { const bx = x - uz * side * 2.2, bz = z + ux * side * 2.2; if (!blockedPt(bx, bz) && roadAt(bx, bz) < .2 && !pathNear(bx, bz, 1.9) && !circles.some(([cx, cz, r]) => Math.hypot(bx - cx, bz - cz) < r + 1.2) && pip(bx, bz, park[0])) { const b = bench(); b.position.set(bx, 0, bz); b.rotation.y = Math.atan2(-uz * side, ux * side); scene.add(b); circles.push([bx, bz, .9]); nb++; } }
          else if (n % 3 === 2) { const lx = x + uz * side * 1.8, lz = z - ux * side * 1.8; if (!blockedPt(lx, lz) && !pathNear(lx, lz, 1.3) && !circles.some(([cx, cz, r]) => Math.hypot(lx - cx, lz - cz) < r + .6) && lamps.every(([px, pz]) => Math.hypot(px - lx, pz - lz) > 10)) { lamps.push([lx, lz]); circles.push([lx, lz, .2]); } } }
        run += L; } }
    const poleG = new THREE.CylinderGeometry(.05, .08, 3.2, 8); poleG.translate(0, 1.6, 0);
    inst(poleG, iron, lamps, ([x, z]) => { Pp.set(x, 0, z); Q.identity(); S.set(1, 1, 1); });
    const lanG = new THREE.CylinderGeometry(.16, .1, .42, 6); inst(lanG, new THREE.MeshBasicMaterial({ color: 0xffe2a8 }), lamps, ([x, z]) => { Pp.set(x, 3.4, z); Q.identity(); S.set(1, 1, 1); });
    const capG = new THREE.ConeGeometry(.22, .2, 6); inst(capG, iron, lamps, ([x, z]) => { Pp.set(x, 3.71, z); Q.identity(); S.set(1, 1, 1); });
    for (const [x, z] of lamps) { const g = new THREE.Mesh(new THREE.SphereGeometry(.5, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffd58a, transparent: true, opacity: .16, depthWrite: false })); g.position.set(x, 3.4, z); g.layers.set(1); scene.add(g); } }

  // --- people taking the air: pairs chatting by the fountain and along the garden paths
  const spots = [[443.8 + 11, 323 - 3], [443.8 - 10, 323 + 6], [443.8 + 2, 323 + 11.5]];
  for (const w of footWays) { if (spots.length > 16) break; const [x, z] = w.P[w.P.length >> 1]; if (inBound(x, z) && fenced.some(([P]) => pip(x, z, P)) && !blockedPt(x + 1.6, z) && spots.every(([sx, sz]) => Math.hypot(x - sx, z - sz) > 14)) spots.push([x + 1.6, z]); }
  spots.forEach(([x, z], i) => { const pair = i % 3 !== 2, keys = PED_KEYS.filter(k => k !== 'bobby');
    for (let j = 0; j < (pair ? 2 : 1); j++) { const p = toonPerson(keys[(i * 3 + j * 2) % keys.length], { seed: i * 5.7 + j * 13 + 301 }); const px = x + (j ? .9 : 0), pz = z + (j ? .3 : 0); p.g.position.set(px, 0, pz);
      p.g.rotation.y = pair ? Math.atan2((j ? x : x + .9) - px, (j ? z : z + .3) - pz) : (i * 1.7) % 6.28; scene.add(p.g); circles.push([px, pz, .45]);
      const ph = i * 1.3 + j; FX.push(t => { p.head.rotation.y = Math.sin(t * .7 + ph) * .35; p.g.position.y = Math.abs(Math.sin(t * 1.6 + ph)) * .012; }); } });
}

/* ---------- Churchill Square: a 1930s building site behind hoardings ---------- */
function buildingSite() {
  const [X0, X1, Z0, Z1] = SITE, G = new THREE.Group(); scene.add(G);
  const add = (geo, m, x, y, z, par = G) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; par.add(o); return o; };
  const plank = canvasTex(512, 128, (c, w, h) => { c.fillStyle = '#7a6a58'; c.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 32) { c.fillStyle = `rgb(${110 + (x * 7) % 30},${96 + (x * 5) % 24},${80 + (x * 3) % 20})`; c.fillRect(x + 1, 0, 30, h); c.fillStyle = '#3b3128'; c.fillRect(x, 0, 2, h); } });
  plank.wrapS = THREE.RepeatWrapping;
  const posters = [['CHURCHILL SQUARE', 'A MODERN SHOPPING PARADE', 'OPENING 1938'], ['LOREM IPSUM LTD', 'BUILDERS & CONTRACTORS', 'est. 1500'], ['CHURCHILL SQUARE', 'SHOPS · CAFÉS · A CINEMA', 'COMING 1938'], ['NO BILL POSTING', 'by order', ''], ['CHURCHILL SQUARE', 'BRIGHTON BUILDS ITS FUTURE', 'OPENING 1938'], ['KERNING & SONS', 'DEMOLITION', 'we close the gaps'], ['GRID IRON', 'STEEL FRAMES', 'everything aligned']];
  const posterTex = i => canvasTex(256, 340, (c, w, h) => { const [a, b, d] = posters[i % posters.length]; c.fillStyle = i % 2 ? '#e9e3d4' : '#d8d0bd'; c.fillRect(0, 0, w, h); c.strokeStyle = '#111'; c.lineWidth = 8; c.strokeRect(10, 10, w - 20, h - 20); c.fillStyle = '#111'; c.textAlign = 'center'; c.font = '34px Limelight, Georgia, serif'; let y = 120; for (const word of a.split(' ')) { c.fillText(word, w / 2, y); y += 40; } c.font = '18px "Special Elite", monospace'; c.fillText(b, w / 2, y + 30); c.font = 'italic 20px Georgia, serif'; c.fillText(d, w / 2, y + 66); });
  const fence = (ax, az, bx, bz, gap) => {
    const len = Math.hypot(bx - ax, bz - az), ry = -Math.atan2(bz - az, bx - ax);
    const segs = gap ? [[0, len / 2 - 3], [len / 2 + 3, len]] : [[0, len]];
    for (const [s0, s1] of segs) { const l = s1 - s0, mx = ax + (bx - ax) * (s0 + l / 2) / len, mz = az + (bz - az) * (s0 + l / 2) / len;
      const t = plank.clone(); t.needsUpdate = true; t.repeat.set(l / 6, 1);
      const w = add(new THREE.BoxGeometry(l, 2.6, .12), toon(0xffffff, { map: t }), mx, 1.3, mz); w.rotation.y = ry;
      const cap = add(new THREE.BoxGeometry(l, .1, .2), toon(0x3b3128), mx, 2.63, mz); cap.rotation.y = ry;
      const nx = Math.sin(-ry), nz = Math.cos(-ry); addSolid([[mx - Math.cos(ry) * l / 2 - nx * .2, mz + Math.sin(ry) * l / 2 - nz * .2], [mx + Math.cos(ry) * l / 2 - nx * .2, mz - Math.sin(ry) * l / 2 - nz * .2], [mx + Math.cos(ry) * l / 2 + nx * .2, mz - Math.sin(ry) * l / 2 + nz * .2], [mx - Math.cos(ry) * l / 2 + nx * .2, mz + Math.sin(ry) * l / 2 + nz * .2]]);
      for (let p = s0 + 3; p < s1 - 2; p += 7) { const px = ax + (bx - ax) * p / len, pz = az + (bz - az) * p / len; for (const side of [1, -1]) { const ps = add(new THREE.PlaneGeometry(1.3, 1.7), new THREE.MeshBasicMaterial({ map: posterTex(Math.floor(p / 7) + (side > 0 ? 0 : 2)) }), px + nx * .07 * side, 1.4, pz + nz * .07 * side); ps.rotation.y = ry + (side > 0 ? 0 : Math.PI); ps.castShadow = false; } }
      for (let p = s0; p <= s1; p += 12) { const px = ax + (bx - ax) * p / len, pz = az + (bz - az) * p / len; const l2 = add(new THREE.SphereGeometry(.09, 8, 6), new THREE.MeshBasicMaterial({ color: 0xd83a2a }), px, 2.78, pz); l2.userData.dyn = true; blinkers.push(l2); }
    }
  };
  { const yard = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, Z1 - Z0), toon(0x5d574e)); yard.rotation.x = -Math.PI / 2; yard.position.set((X0 + X1) / 2, .035, (Z0 + Z1) / 2); yard.receiveShadow = true; G.add(yard); }
  fence(X0, Z0, X1, Z0); fence(X1, Z0, X1, Z1, true); fence(X1, Z1, X0, Z1); fence(X0, Z1, X0, Z0);
  // the developer's great painted boards up on posts above the hoarding: you can see Churchill Square coming from the street
  const bigBoard = (x, z, ry, W) => { const H = W * .42, tex = canvasTex(1024, 430, (c, w, h) => {
      c.fillStyle = '#ece4cf'; c.fillRect(0, 0, w, h); c.fillStyle = '#1d3a5f'; c.fillRect(0, 0, w, 96); c.fillStyle = '#ece4cf'; c.textAlign = 'center'; c.font = 'bold 64px Georgia, serif'; c.fillText('CHURCHILL SQUARE', w / 2, 70);
      // an artist's impression: a long modern parade with a tower, people strolling
      c.fillStyle = '#c9c1aa'; c.fillRect(70, 140, 520, 180); c.fillStyle = '#e9e3d2'; c.fillRect(380, 110, 90, 210); c.fillStyle = '#1d3a5f'; for (let k = 0; k < 9; k++) c.fillRect(90 + k * 55, 170, 34, 46); for (let k = 0; k < 4; k++) c.fillRect(398, 130 + k * 42, 54, 24);
      c.fillStyle = '#8e231b'; c.fillRect(70, 260, 520, 14); c.fillStyle = '#333'; c.fillRect(40, 320, 580, 8); for (let k = 0; k < 7; k++) { const px = 110 + k * 70; c.beginPath(); c.arc(px, 300, 6, 0, 7); c.fill(); c.fillRect(px - 5, 306, 10, 14); }
      c.fillStyle = '#1a1a1a'; c.textAlign = 'left'; c.font = 'bold 44px Georgia, serif'; c.fillText('NOW BUILDING', 640, 170); c.font = 'italic 30px Georgia, serif'; c.fillText('Brighton\u2019s new shopping', 640, 222); c.fillText('centre: 60 shops, cafés', 640, 260); c.fillText('and a picture house', 640, 298);
      c.fillStyle = '#8e231b'; c.fillRect(640, 330, 330, 64); c.fillStyle = '#ece4cf'; c.font = 'bold 38px Georgia, serif'; c.textAlign = 'center'; c.fillText('OPENING 1938', 805, 375); });
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; G.add(g);
    for (const sx of [-1, 1]) { const pst = new THREE.Mesh(new THREE.BoxGeometry(.25, 3.2 + H, .25), toon(0x3b3128)); pst.position.set(sx * W * .4, (3.2 + H) / 2, -.15); g.add(pst); }
    const bd = new THREE.Mesh(new THREE.BoxGeometry(W + .3, H + .3, .15), toon(0x2a2a2a)); bd.position.set(0, 3.0 + H / 2, 0); g.add(bd);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(W, H), toon(0xffffff, { map: tex, emissive: 0x1a1a10 })); face.position.set(0, 3.0 + H / 2, .08); g.add(face);
    for (const sx of [-.3, 0, .3]) { const lm = new THREE.Mesh(new THREE.BoxGeometry(.3, .15, .5), toon(0x1a1a1a)); lm.position.set(sx * W, 3.0 + H + .35, .35); g.add(lm); } };
  bigBoard(X1 + .3, (Z0 + Z1) / 2 - 14, Math.PI / 2, 11); bigBoard(X1 + .3, (Z0 + Z1) / 2 + 16, Math.PI / 2, 11);
  bigBoard((X0 + X1) / 2 + 10, Z1 + .3, 0, 12); bigBoard(X0 + 30, Z1 + .3, 0, 10);
  // and over the gate itself
  { const t = canvasTex(1024, 128, (c, w, h) => { c.fillStyle = '#1d3a5f'; c.fillRect(0, 0, w, h); c.fillStyle = '#ece4cf'; c.font = 'bold 60px Georgia, serif'; c.textAlign = 'center'; c.fillText('CHURCHILL SQUARE · SITE ENTRANCE', w / 2, 84); });
    const gb = new THREE.Mesh(new THREE.PlaneGeometry(7.5, .95), toon(0xffffff, { map: t })); gb.position.set(X1 + .15, 3.6, (Z0 + Z1) / 2); gb.rotation.y = Math.PI / 2; G.add(gb);
    for (const sz of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.2, 4.2, .2), toon(0x3b3128)); p.position.set(X1, 2.1, (Z0 + Z1) / 2 + sz * 3.4); G.add(p); } }
  // steel frame of the new store, three storeys, half clad
  const steel = toon(0x3a3a3c), conc = toon(0xa6a29a);
  for (let i = 0; i <= 5; i++) for (let j = 0; j <= 3; j++) { const x = -175 + i * 9, z = 58 + j * 9; add(new THREE.BoxGeometry(.4, 13, .4), steel, x, 6.5, z); }
  for (let f = 1; f <= 3; f++) { for (let j = 0; j <= 3; j++) add(new THREE.BoxGeometry(45, .45, .3), steel, -152.5, f * 4.3, 58 + j * 9); for (let i = 0; i <= 5; i++) add(new THREE.BoxGeometry(.3, .45, 27), steel, -175 + i * 9, f * 4.3, 71.5); if (f < 3) add(new THREE.BoxGeometry(45, .3, 27), conc, -152.5, f * 4.3 - .3, 71.5); }
  add(new THREE.BoxGeometry(45, .3, 27), conc, -152.5, .15, 71.5);
  // scaffold along the front with planks
  for (let i = 0; i <= 10; i++) for (const dz of [0, 1.3]) add(new THREE.CylinderGeometry(.05, .05, 12), toon(0x8a8a8a), -175 + i * 4.5, 6, 55.6 - dz);
  for (let f = 1; f <= 3; f++) { add(new THREE.BoxGeometry(45, .08, 1.4), toon(0x8a7457), -152.5, f * 4, 55); add(new THREE.BoxGeometry(45, .06, .06), toon(0x8a8a8a), -152.5, f * 4 + 1, 54.3); }
  // tower crane
  const crane = new THREE.Group(); crane.position.set(-112, 0, 62); crane.rotation.y = .5; G.add(crane);
  const yel = toon(0x2b2b2b);
  for (const [x, z] of [[-.7, -.7], [.7, -.7], [-.7, .7], [.7, .7]]) add(new THREE.BoxGeometry(.14, 30, .14), yel, x, 15, z, crane);
  for (let y = 1; y < 30; y += 2) for (let k = 0; k < 4; k++) { const br = add(new THREE.BoxGeometry(1.96, .08, .08), yel, 0, y, 0, crane); br.rotation.y = k * Math.PI / 2; br.position.set(k === 1 ? .7 : k === 3 ? -.7 : 0, y, k === 0 ? .7 : k === 2 ? -.7 : 0); br.rotation.z = .6 * (y % 4 ? 1 : -1); }
  const jibG = new THREE.Group(); jibG.position.y = 30; crane.add(jibG); craneJib = jibG; jibG.userData.dyn = true;
  add(new THREE.BoxGeometry(34, .6, .9), yel, 9, 0, 0, jibG); add(new THREE.BoxGeometry(2.2, 2.2, 2.2), toon(0x3a3a3a), -7, -.4, 0, jibG); add(new THREE.BoxGeometry(2.4, 2, 1.8), toon(0x6a6a6a), 0, -1.6, 0, jibG);
  const cab = add(new THREE.BoxGeometry(1.4, 1.2, 1.4), toon(0x8a8a8a), 0, -1.2, 1.3, jibG); const cw = add(new THREE.PlaneGeometry(1, .6), new THREE.MeshBasicMaterial({ color: 0xf2cf86 }), 0, -1.1, 2.01, jibG);
  const cable = add(new THREE.CylinderGeometry(.03, .03, 18), toon(0x111111), 18, -9, 0, jibG); const hook = add(new THREE.TorusGeometry(.35, .08, 6, 12, Math.PI * 1.5), toon(0x111111), 18, -18.2, 0, jibG);
  const load = add(new THREE.BoxGeometry(3, .5, .6), steel, 18, -18.9, 0, jibG);
  add(new THREE.SphereGeometry(.18, 8, 6), new THREE.MeshBasicMaterial({ color: 0xd83a2a }), 26, .5, 0, jibG);
  // the rest of the block: a second frame, cabins, pallets and pipe stacks at jumping heights
  { const box = (w, h, d, m, x, z, ry = 0, y = 0) => { const o = add(new THREE.BoxGeometry(w, h, d), m, x, y + h / 2, z); o.rotation.y = ry; const c = Math.cos(ry), sn = Math.sin(ry), hw = w / 2, hd = d / 2; if (y < .5) addSolid([[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([u, v]) => [x + u * c + v * sn, z - u * sn + v * c])); return o; };
    const wood = toon(0x8a7457), cabin = toon(0x6f7a72), cabinD = toon(0x4c554f), blk = toon(0xa6a29a), pipe = toon(0x4a4a4a);
    // second steel frame, one storey up, deck to stand on
    for (let i = 0; i <= 4; i++) for (let j = 0; j <= 2; j++) { const x = -196 + i * 8, z = 92 + j * 8; add(new THREE.BoxGeometry(.4, 8.6, .4), steel, x, 4.3, z); addSolid([[x - .3, z - .3], [x + .3, z - .3], [x + .3, z + .3], [x - .3, z + .3]]); }
    add(new THREE.BoxGeometry(32.6, .35, 16.6), conc, -180, 4.3, 100); add(new THREE.BoxGeometry(32.6, .3, .3), steel, -180, 8.6, 92); add(new THREE.BoxGeometry(32.6, .3, .3), steel, -180, 8.6, 108);
    // site cabins, stacked two high by the gate
    box(6, 2.6, 2.4, cabin, -100, 70, Math.PI / 2); box(6, 2.6, 2.4, cabinD, -100, 70, Math.PI / 2, 2.6); box(6, 2.6, 2.4, cabin, -103, 84, Math.PI / 2);
    for (const [x, z] of [[-98.79, 70], [-101.79, 84]]) add(new THREE.PlaneGeometry(1.1, .7), new THREE.MeshBasicMaterial({ color: 0xf2cf86 }), x, 1.6, z).rotation.y = Math.PI / 2;
    // pallet stacks and concrete blocks: steps up to the cabins and the deck
    [[-110, 62, 1], [-112, 66, 2], [-114, 71, 3], [-160, 120, 1], [-163, 116, 2], [-166, 112, 3], [-142, 140, 2], [-128, 132, 1], [-205, 125, 2], [-118, 96, 1]].forEach(([x, z, n], k) => { for (let l = 0; l < n; l++) box(1.2, .3, 1.2, wood, x, z, k * .3, l * .3); if (n > 1) box(1.2, .3 * n, 1.2, wood, x, z, k * .3); });
    [[-170, 140], [-176, 136], [-120, 110], [-125, 115], [-135, 96], [-190, 70]].forEach(([x, z], k) => box(1.6, .8 + (k % 3) * .4, .8, blk, x, z, k * .5));
    // pipe bundles and a spoil heap
    for (const [x, z, r] of [[-140, 120, .3], [-188, 140, 1.2]]) for (let k = 0; k < 6; k++) { const p = add(new THREE.CylinderGeometry(.22, .22, 6, 12), pipe, x + (k % 3) * .46 - .46, .22 + Math.floor(k / 3) * .4, z); p.rotation.set(0, r, Math.PI / 2); }
    addSolid([[-143.5, 118.5], [-136.5, 118.5], [-136.5, 121.5], [-143.5, 121.5]]);
    add(new THREE.ConeGeometry(5, 2.6, 16), toon(0x7a6e5e), -125, 1.3, 140); circles.push([-125, 140, 4.2]);
    // a second crane, jib idle over the far corner
    const c2 = new THREE.Group(); c2.position.set(-200, 0, 140); G.add(c2); for (const [x, z] of [[-.6, -.6], [.6, -.6], [-.6, .6], [.6, .6]]) add(new THREE.BoxGeometry(.12, 24, .12), toon(0x2b2b2b), x, 12, z, c2);
    for (let y = 1; y < 24; y += 2) add(new THREE.BoxGeometry(1.3, .08, 1.3), toon(0x2b2b2b), 0, y, 0, c2); const slew = new THREE.Group(); slew.position.y = 24; slew.rotation.y = .9; c2.add(slew);
    add(new THREE.BoxGeometry(26, .5, .8), toon(0x2b2b2b), 9, .25, 0, slew); add(new THREE.BoxGeometry(8, .45, .7), toon(0x2b2b2b), -4, .25, 0, slew);
    add(new THREE.BoxGeometry(2, 1.8, 1.4), toon(0x3a3a3a), -7.2, -.5, 0, slew); add(new THREE.BoxGeometry(1.3, 1.1, 1.3), toon(0x8a8a8a), 0, -.8, 1.1, slew);
    add(new THREE.CylinderGeometry(.03, .03, 9), toon(0x111111), 15, -4.5, 0, slew); add(new THREE.TorusGeometry(.3, .07, 6, 12, Math.PI * 1.5), toon(0x111111), 15, -9.2, 0, slew);
    add(new THREE.ConeGeometry(.5, 3, 4), toon(0x2b2b2b), 0, 2, 0, slew);
    for (const sx of [-1, 1]) { const ty = add(new THREE.CylinderGeometry(.025, .025, 1), toon(0x111111), 0, 0, 0, slew); const A = new THREE.Vector3(0, 3.4, 0), B = new THREE.Vector3(sx > 0 ? 18 : -7.5, .5, 0); ty.position.copy(A).add(B).multiplyScalar(.5); ty.scale.y = A.distanceTo(B); ty.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); } addSolid([[-201, 139], [-199, 139], [-199, 141], [-201, 141]]);
  }
  // the yard: bricks, sand, a mixer, the night watchman's hut and brazier
  const brick = toon(0x8a5a48);
  for (let k = 0; k < 6; k++) add(new THREE.BoxGeometry(1.2, .7, .9), brick, -108 + (k % 3) * 1.4, .35 + Math.floor(k / 3) * .7, 104);
  add(new THREE.ConeGeometry(2.4, 1.6, 14), toon(0xb8a888), -92, .8, 122); circles.push([-92, 122, 2]);
  const mix = new THREE.Group(); mix.position.set(-96, 0, 112); G.add(mix); add(new THREE.CylinderGeometry(.7, .5, 1.2, 14), toon(0x6a6a6a), 0, 1.4, 0, mix).rotation.z = .6; add(new THREE.BoxGeometry(1.4, .5, .9), toon(0x3a3a3a), 0, .5, 0, mix);
  const hut = new THREE.Group(); hut.position.set(-90, 0, 56); G.add(hut);
  add(new THREE.BoxGeometry(3.4, 2.4, 2.4), toon(0x5e5246), 0, 1.2, 0, hut); add(new THREE.BoxGeometry(3.8, .15, 2.8), toon(0x2b2b2b), 0, 2.5, 0, hut).rotation.z = .08;
  add(new THREE.PlaneGeometry(.8, .6), new THREE.MeshBasicMaterial({ color: 0xf2cf86 }), -.5, 1.4, 1.21, hut);
  add(new THREE.BoxGeometry(.7, 1.8, .05), toon(0x3a3128), .9, .9, 1.22, hut);
  const braz = new THREE.Group(); braz.position.set(-86.5, 0, 59); G.add(braz);
  add(new THREE.CylinderGeometry(.35, .3, .7, 12, 1, true), toon(0x2a2a2a, { side: THREE.DoubleSide }), 0, .7, 0, braz);
  for (let k = 0; k < 3; k++) add(new THREE.CylinderGeometry(.03, .03, .7), toon(0x2a2a2a), Math.cos(k * 2.1) * .3, .3, Math.sin(k * 2.1) * .3, braz);
  fire = add(new THREE.ConeGeometry(.28, .6, 10), new THREE.MeshBasicMaterial({ color: 0xff8a2a }), 0, 1.25, 0, braz); fire.userData.dyn = true;
  fireLight = new THREE.PointLight(0xff8a3a, 14, 12, 1.4); fireLight.position.set(-86.5, 1.6, 59); scene.add(fireLight);
  bakeVC(G);   // the hoardings, huts, stacks and the crane's tower merged; the jib, fire and warning lamps stay live
  const watch = toonPerson('gent'); watch.g.position.set(-87.6, 0, 60.2); watch.g.rotation.y = 2.4; scene.add(watch.g); guards.push(watch); watch.g.userData.greet = ['g_m3'];
  const gate = canvasTex(256, 64, (c, w, h) => { c.fillStyle = '#efede6'; c.fillRect(0, 0, w, h); c.fillStyle = '#111'; c.font = 'bold 26px Georgia, serif'; c.textAlign = 'center'; c.fillText('SITE ENTRANCE', 128, 28); c.font = '18px Georgia, serif'; c.fillText('hard hats must be worn', 128, 52); });
  const gs = add(new THREE.BoxGeometry(2.2, .55, .05), [toon(0x111111), toon(0x111111), toon(0x111111), toon(0x111111), new THREE.MeshBasicMaterial({ map: gate }), new THREE.MeshBasicMaterial({ map: gate })], X1 + .2, 3.1, (Z0 + Z1) / 2 - 3.6); gs.rotation.y = Math.PI / 2;
}
let craneJib = null, fire = null, fireLight = null;


/* ---------- the Middleman: a rubber-hose punch-up in the Lanes ---------- */
let fight = null;
const fists = new THREE.Group(); camera.add(fists); fists.visible = false;
const fistL = realHand(-1, [[1.7, 1.7, 1.5], [1.7, 1.7, 1.5], [1.7, 1.7, 1.5], [1.7, 1.7, 1.5]], [.4, .3, .9, 1.2, 1.0]), fistR = realHand(1, [[1.7, 1.7, 1.5], [1.7, 1.7, 1.5], [1.7, 1.7, 1.5], [1.7, 1.7, 1.5]], [.4, .3, .9, 1.2, 1.0]);
fistL.scale.setScalar(1.15); fistR.scale.setScalar(1.15); fists.add(fistL, fistR);
// the plank you pick up mid-fight, gripped in the right fist like a club: ink outline so it reads as held
const heldPlank = new THREE.Group(); { const geo = new THREE.BoxGeometry(.075, .95, .03); const w = new THREE.Mesh(geo, toon(0x8a6a44)); const o = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x0d0d0d, side: THREE.BackSide })); o.scale.set(1.25, 1.03, 1.6);
  const grain = new THREE.Mesh(new THREE.BoxGeometry(.012, .8, .032), toon(0x5a3e2a, { detail: 'wood' })); grain.position.x = .015; w.position.y = o.position.y = grain.position.y = .4; heldPlank.add(o, w, grain); }
heldPlank.visible = false; fists.add(heldPlank);
const FIST_BASE = { L: new THREE.Vector3(-.19, -.2, -.6), R: new THREE.Vector3(.19, -.2, -.6) };
// before he swings, the detective gets his questions in: three lines of questioning, then he stands up
function middlemanTalk() {
  const QS = [['m_q1', 'm_a1', 'Ask about the two pints'], ['m_q2', 'm_a2', 'Ask about the green scarf'], ['m_q3', 'm_a3', 'Tell him what happened to the brief']];
  const asked = PUB.asked || (PUB.asked = new Set());
  const show = () => {
    const left = QS.filter(q => !asked.has(q[0]));
    const btn = (q, k) => `<button class="btn" data-q="${q[0]}">${k + 1} · ${q[2]}</button>`;
    openPanel(`<h2>The man in the corner</h2><p style="margin:4px 0 0;color:var(--grey)">Big. Bowler hat. Two empty glasses in front of him.</p>${asked.size ? `<p class="line" style="margin-top:12px">${asked.size === 1 ? 'He keeps his eyes on his pint.' : 'His knuckles are white round the glass.'}</p>` : ''}<div class="choices">${left.map(btn).join('')}<button class="btn" data-q="leave">Leave him to it</button></div>`);
    pc.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { const q = b.dataset.q; closePanel(); if (q === 'leave') return; const Q = QS.find(x => x[0] === q); asked.add(q);
      say([Q[0], Q[1]]).then(() => { if (q === 'm_q3') { PUB.asked = null; startFight(); } else show(); }); });
  };
  show();
}
/* ======================================================================================================================
   THE BRAWL. Both fights run on this: you move freely (WASD, mouse to look), he circles you and guards his front.
   Jab (left click / J), hook (right click / K): jab, jab, hook inside the rhythm is a combo. Block: hold Q or Shift,
   and time it just before he lands to parry and stagger him. Dodge: Space (with a direction). Punching drains stamina,
   so mashing gets you nowhere: he reads it, blocks it and counters. Get round his side, wait out his haymaker, knock
   him into the crates, pick up a plank. When he goes down: slow motion and a comic-strip panel.
   ====================================================================================================================== */
const BRAWL_CFG = {};
// the nearest spot a fighter can stand in: never inside a booth, a settle, a table or the bar
function freeNear(x, z) { if (!blocked(x, z)) return [x, z]; for (let r = .2; r <= 4; r += .2) for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, nx = x + Math.cos(a) * r, nz = z + Math.sin(a) * r; if (!blocked(nx, nz)) return [nx, nz]; } return [x, z]; }
function startFight(cfg) {
  cfg = cfg || {};
  const tg = cfg.at || PUB.manPos || [lanesTarget.x, lanesTarget.z], dx = tg[0] - player.x, dz = tg[1] - player.z, d = Math.hypot(dx, dz) || 1, rr = Math.min(2.8, Math.max(2.1, d - .1));
  let hx = player.x + dx / d * rr, hz = player.z + dz / d * rr; [hx, hz] = freeNear(hx, hz); if (!cfg.at && PUB.man) PUB.man.g.visible = false; if (cfg.hide) cfg.hide.visible = false;
  const h = toonPerson(cfg.key || 'heavy', { seed: cfg.seed ?? 3.3, noProp: true });   // same build, face and clothes as the man at the bar
  h.g.position.set(hx, 0, hz); scene.add(h.g);
  const props = (cfg.props || pubProps)(hx, hz);
  fight = { cfg, h, hp: Math.round((cfg.hp || 14) * .75), maxHp: Math.round((cfg.hp || 14) * .75), you: 8, maxYou: 8, sta: 100, staT: 0, state: 'intro', t: 0, x: hx, z: hz, face: Math.atan2(player.x - hx, player.z - hz),
    act: null, block: false, blockT: -9, iframe: 0, dash: null, combo: [], comboT: 0, recent: [], read: 0, circle: Math.random() < .5 ? 1 : -1, circleT: 2, stun: 0, kb: null, props, plank: 0, slow: 0, flinch: 0, punch: null, ko: 0 };
  MUSIC.before = MUSIC.mode();   // the fight music comes in when the fists do
  S.mode = 'fight'; keys.clear(); prompt.classList.add('hide'); fists.visible = false;   // fists stay down until the talking stops
  $('fighthud').classList.remove('hide'); $('obj').style.visibility = 'hidden'; $('foeName').textContent = cfg.name || 'The Middleman'; fightHud();
  narrate(cfg.intro || ['f_h1', 'f_d1', 'f_h2', 'f_h3']);
  setTimeout(() => { if (fight && fight.state === 'intro') { fight.state = 'idle'; fight.t = 1.2; setMusicMode('fight'); toast('Left click punch · Right click (hold) guard · Space dodge'); } }, cfg.introMs || 9500);
}
// a couple of things in the pub to fall into
function pubProps(hx, hz) {
  const out = [], tries = [[2.2, .8], [-2.1, 1.2], [1.5, -2], [-1.8, -1.6]];
  for (const [ox, oz] of tries) { const x = hx + ox, z = hz + oz; if (blocked(x, z)) continue; out.push(makeBreakable(x, z, out.length % 2 ? 'chair' : 'crate')); if (out.length >= 2) break; }
  return out;
}
function makeBreakable(x, z, kind) {
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g); const wood = toon(kind === 'crate' ? 0x8a6a44 : 0x5a3e2a), parts = [];
  const P = (geo, px, py, pz) => { const m = new THREE.Mesh(geo, wood); m.position.set(px, py, pz); m.castShadow = true; g.add(m); parts.push(m); };
  if (kind === 'crate') { for (const [a, b] of [[0, .3], [0, .9]]) { P(new THREE.BoxGeometry(.7, .55, .7), a, b, 0); } }
  else if (kind === 'barrel') { const m = new THREE.Mesh(new THREE.CylinderGeometry(.32, .36, .9, 12), wood); m.position.y = .45; g.add(m); parts.push(m); }
  else { P(new THREE.BoxGeometry(.45, .05, .45), 0, .46, 0); P(new THREE.BoxGeometry(.45, .5, .05), 0, .72, -.2); for (const [a, b] of [[-.2, -.2], [.2, -.2], [-.2, .2], [.2, .2]]) P(new THREE.BoxGeometry(.05, .46, .05), a, .23, b); }
  return { g, x, z, r: kind === 'barrel' ? .4 : .45, parts, broken: false, kind };
}
function smash(p) {
  if (p.broken) return; p.broken = true; sfxPlay(['crate'], .9); shake = .4;
  p.parts.forEach(m => { const v = [(Math.random() - .5) * 4, 2 + Math.random() * 3, (Math.random() - .5) * 4], sp = [(Math.random() - .5) * 9, (Math.random() - .5) * 9]; const t0 = performance.now();
    m.scale.multiplyScalar(.6); FX.push(() => { const k = (performance.now() - t0) / 1000; if (k > 2.5) { m.visible = false; return; } m.position.x += v[0] * .016; m.position.z += v[2] * .016; v[1] -= 9.8 * .016; m.position.y = Math.max(.05, m.position.y + v[1] * .016); m.rotation.x += sp[0] * .016; m.rotation.z += sp[1] * .016; }); });
}
// sound helpers: play one of several takes, or fall back to a synthesised thump if the takes aren't loaded
function sfxPlay(names, vol = 1, rate = 1) { const ok = names.filter(n => SFX[n]); if (ok.length) return sfx(ok[Math.random() * ok.length | 0], vol, rate * (.94 + Math.random() * .12)); thud(vol > .7); return null; }
function fightHud() { if (!fight) return; $('hpYou').style.width = fight.you / fight.maxYou * 100 + '%'; $('hpHim').style.width = Math.max(0, fight.hp) / fight.maxHp * 100 + '%'; $('staYou').style.width = fight.sta + '%'; $('staYou').style.opacity = fight.sta < 25 ? .5 + Math.sin(performance.now() / 90) * .3 : 1; }
// no comic-book pop-ups: the fight speaks through sound, the camera and his body. Only the few things you need telling come up, as a quiet line of type
const POW_SAY = { 'HE READS YOU': "He's reading you. Mix it up.", 'GUARD BROKEN': 'Your guard breaks.', 'PARRY!': 'Parried.', 'PLANK SNAPS': 'The plank snaps.', 'HE STUMBLES': 'He stumbles.', 'PLANK!': 'A plank. Pick it up.' };
let powEl = null, powT = 0;
function pow(text, x, y, big) { if (text === '!' || text === '!!') { edgeFlash(text === '!!' ? .5 : .32, '200,150,60'); return; }
  const say = POW_SAY[text]; if (!say) return;
  if (!powEl) { powEl = document.createElement('div'); powEl.style.cssText = "position:fixed;left:50%;top:64%;transform:translateX(-50%);z-index:9;font:18px 'Special Elite',monospace;color:#ece6d8;text-shadow:0 2px 0 #000,0 0 12px #000;pointer-events:none;transition:opacity .4s"; document.body.appendChild(powEl); }
  powEl.textContent = say; powEl.style.opacity = 1; clearTimeout(powT); powT = setTimeout(() => powEl.style.opacity = 0, 1400); }
// a soft vignette at the screen edge: red when you're hit, amber as he winds up something big
let edgeEl = null;
function edgeFlash(k = .5, rgb = '150,20,14') { if (!edgeEl) { edgeEl = document.createElement('div'); edgeEl.style.cssText = 'position:fixed;inset:0;z-index:8;pointer-events:none;opacity:0;transition:opacity .45s ease-out'; document.body.appendChild(edgeEl); }
  edgeEl.style.background = `radial-gradient(ellipse at center,#0000 45%,rgba(${rgb},${k}) 100%)`; edgeEl.style.transition = 'none'; edgeEl.style.opacity = 1;
  requestAnimationFrame(() => requestAnimationFrame(() => { edgeEl.style.transition = 'opacity .55s ease-out'; edgeEl.style.opacity = 0; })); }
function thud(heavy) { if (!AC) return; const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain(); o.frequency.setValueAtTime(heavy ? 120 : 170, t); o.frequency.exponentialRampToValueAtTime(45, t + .18); g.gain.setValueAtTime(.5, t); g.gain.exponentialRampToValueAtTime(.001, t + .25); o.connect(g); g.connect(sfxBus || AC.destination); o.start(t); o.stop(t + .3); }
const PUNCH = { jab: { wind: .1, rec: .3, dmg: 1, cost: 14, reach: 1.95 }, hook: { wind: .24, rec: .5, dmg: 2, cost: 26, reach: 1.9 } };
function playerPunch(kind) {
  const f = fight; if (!f || f.state === 'intro' || f.state === 'down' || f.state === 'out' || f.act || f.dash) return;
  if (kind === 'hay') kind = 'hook'; const P = PUNCH[kind], tired = f.sta < P.cost;
  f.sta = Math.max(0, f.sta - P.cost); f.staT = .7;
  // the rhythm: a punch thrown inside the window after the last one carries the combo on
  const now = performance.now() / 1000; if (now - f.comboT > .75) f.combo = []; f.combo.push(kind); f.comboT = now;
  const isCombo = f.combo.length >= 3 && f.combo.slice(-3).join() === 'jab,jab,hook';
  f.recent.push(now); f.recent = f.recent.filter(q => now - q < 1.6);
  const side = kind === 'hook' ? 'R' : (f.lastJab === 'L' ? 'R' : 'L'); if (kind === 'jab') f.lastJab = side;
  f.act = { kind, t: 0, wind: P.wind * (tired ? 1.8 : 1), rec: P.rec * (tired ? 1.5 : 1), hit: false, side, combo: isCombo, tired };
  f.punch = { side, t: 0, kind: kind === 'hook' ? 'hay' : 'jab' };
  sfxPlay(['whoosh1', 'whoosh2', 'whoosh3'], .45, kind === 'hook' ? .85 : 1.1);
}
function landPunch() {
  const f = fight, a = f.act, P = PUNCH[a.kind], dx = f.x - player.x, dz = f.z - player.z, d = Math.hypot(dx, dz);
  const fwd = Math.atan2(-dx, -dz), off = Math.abs(Math.atan2(Math.sin(fwd - yaw), Math.cos(fwd - yaw)));
  if (d > P.reach + (f.plank ? .5 : 0) || off > .7) { pow('WHIFF', 50, 48); return; }
  // which way is he facing compared to where the punch came from? his guard only covers his front
  const fromAng = Math.atan2(player.x - f.x, player.z - f.z), rel = Math.abs(Math.atan2(Math.sin(fromAng - f.face), Math.cos(fromAng - f.face)));
  const open = f.state === 'stagger' || f.state === 'stun' || f.state === 'recover' || f.state === 'charge' || rel > 1.15;
  const now = performance.now() / 1000, mash = f.recent.length >= 4;
  let guardChance = a.kind === 'jab' ? .45 : .3; guardChance += f.read * .1; if (mash) guardChance += .3; if (a.tired) guardChance += .25;
  if (!open && (f.state === 'idle' || f.state === 'circle' || f.state === 'approach') && Math.random() < guardChance) {
    f.read = Math.min(4, f.read + 1); sfxPlay(['block1', 'block2'], .7); pow('BLOCKED', 48, 40); f.flinch = .12;
    if (mash || f.read >= 3) { f.read = 0; pow('HE READS YOU', 50, 26, true); foeAttack('counter'); }
    return; }
  f.read = Math.max(0, f.read - 1);
  let dmg = P.dmg * (a.tired ? .5 : 1) + (f.plank ? 1 : 0) + (rel > 1.15 ? 1 : 0); if (a.combo) dmg += 2; if (f.state === 'stagger') dmg += 1;
  f.hp -= dmg; f.flinch = .3; if (f.state !== 'windup' && f.state !== 'strike' && f.state !== 'down') { playAct(f.h, a.kind === 'hook' ? 'hit_head' : 'hit_chest', { speed: 1, auto: true }); } shake = Math.max(shake, a.kind === 'hook' ? .25 : .12);
  sfxPlay(a.kind === 'hook' || a.combo ? ['punch3', 'punch4'] : ['punch1', 'punch2'], a.kind === 'hook' ? 1 : .8); setTimeout(() => sfxPlay(['grunt1', 'grunt2', 'grunt3'], .7), 60);
  if (f.plank) { f.plank--; sfxPlay(['crate'], .4, 1.4); if (!f.plank) { pow('PLANK SNAPS', 50, 30); } }
  pow(a.combo ? 'COMBO!' : rel > 1.15 ? 'SIDE SHOT!' : ['POW!', 'BIFF!', 'WHAM!', 'SOCK!', 'BAM!'][Math.random() * 5 | 0], 38 + Math.random() * 22, 26 + Math.random() * 18, a.kind === 'hook' || a.combo);
  // a hook or a combo drives him back: into a crate, if there's one behind him
  if (a.kind === 'hook' || a.combo) { const k = a.combo ? 1.4 : .8; f.kb = { vx: dx / (d || 1) * k * 4, vz: dz / (d || 1) * k * 4, t: .22 }; if (f.state === 'windup' || f.state === 'strike') { pow('INTERRUPTED', 50, 20, true); } f.state = a.combo ? 'stagger' : 'recover'; f.t = a.combo ? 1.1 : .45; f.combo = []; }
  fightHud(); if (f.hp <= 0) winFight();
}
// his moves: jab flurry, telegraphed haymaker, the charge, and the quick counter when he's read your mashing
function foeAttack(kind) {
  const f = fight; if (!f) return;
  const M = { flurry: { wind: .6, hits: 2, gap: .38, dmg: 1, reach: 1.9 }, hay: { wind: 1.2, hits: 1, dmg: 1.5, reach: 2.1 }, counter: { wind: .3, hits: 1, dmg: .8, reach: 2.1 }, charge: { wind: .9, hits: 1, dmg: 1.5, reach: 1.4 } }[kind];
  f.atk = { kind, ...M, n: 0 }; f.state = 'windup'; f.t = M.wind; if (kind === 'hay') { pow('!', 50, 30, true); sfxPlay(['grunt3'], .6, .8); } if (kind === 'charge') { pow('!!', 50, 30, true); sfxPlay(['grunt2'], .7, .8); }
}
function foeStrike() {
  const f = fight, a = f.atk, d = Math.hypot(f.x - player.x, f.z - player.z), now = performance.now() / 1000;
  const toP = Math.atan2(player.x - f.x, player.z - f.z), aim = Math.abs(Math.atan2(Math.sin(toP - f.face), Math.cos(toP - f.face)));
  if (f.iframe > 0 || d > a.reach || aim > .8) { pow('MISSED', 50, 50); sfxPlay(['whoosh1', 'whoosh2'], .6, .8); return false; }
  if (f.block) {
    if (now - f.blockT < .2) { pow('PARRY!', 50, 36, true); sfxPlay(['block1', 'block2'], 1, .8); f.state = 'stagger'; f.t = 1.4; f.atk = null; shake = .2; return 'parry'; }
    if (f.sta >= 10) { f.sta -= a.kind === 'hay' ? 30 : 12; f.staT = .7; sfxPlay(['block1', 'block2'], .8); pow('GUARD', 46, 52); if (a.kind === 'hay' || a.kind === 'charge') { f.you -= .5; shake = .2; } fightHud(); return false; }
    pow('GUARD BROKEN', 50, 40, true); }
  f.you -= a.dmg * .75; shake = a.dmg > 1 ? .5 : .3; edgeFlash(a.dmg > 1 ? .75 : .5); sfxPlay(a.dmg > 1 ? ['punch3', 'punch4'] : ['punch1', 'punch2'], 1); setTimeout(() => sfxPlay(['oof1', 'oof2'], .8), 80);
  pow(a.dmg > 1 ? 'KRAK!' : 'OOF!', 42 + Math.random() * 14, 55, a.dmg > 1); fightHud();
  if (f.you <= 0) { f.state = 'out'; narrate([fight.cfg.lose || 'f_lose']); setTimeout(() => iris(true).then(() => { endFight(false); iris(false); }), 2600); }
  return true;
}
function winFight() {
  const f = fight; if (f.state === 'down') return; f.state = 'down'; f.t = 0; f.h.g.rotation.order = 'YXZ'; f.slow = 1.8;
  sfxPlay(['punch4', 'punch3'], 1.2, .7); setTimeout(() => sfxPlay(['bodyfall'], 1), 900);
  f.hip0 = f.h.baseHip;
  setTimeout(() => { if (!fight) return; (f.cfg.onWin || (f.cfg.onEnd ? () => endFight(true) : pubWin))(); }, 3000);
}
function pubWin() {
  say(['f_h4', 'f_h5', 'f_d3']).then(() => { if (!fight) return;
    openPanel(`<h2>He talks. Sort of.</h2><p style="margin:4px 0 0;color:var(--grey)">The Quiet Man · the corner by the window</p><p style="max-width:48ch">No name. Not for love nor a split lip: the designer's too good to share. But the rest came out between breaths. Two pints of bitter at twenty to midnight, a bit of business, and then his man said he was starving and went off for fish and chips. On the pier.</p><div class="row" style="margin-top:18px"><button class="btn" id="ok">Head for the pier</button></div>`);
    $('ok').onclick = () => { closePanel(); endFight(true); }; });
}

// beaten, not dead: he slides down onto the floor of his corner, legs out, back to the panelling, head lolling, nose bleeding
function sitDazed(m) { if (m.dazed) return; m.dazed = true; m.hurt && m.hurt();
  m.hip.position.y = .13; m.baseHip = .13; m.legs.forEach((l, k) => { l.h.rotation.set(-1.45, 0, (k ? -1 : 1) * .18); });
  m.torso.rotation.set(-.22, 0, .08); m.head.rotation.set(.38, .25, .22);
  m.arms.forEach((a, k) => { a.sh.rotation.set(-.35, 0, (k ? -1 : 1) * .45); if (a.e) a.e.rotation.set(-.6, 0, 0); });
  FX.push(t => { if (!PUB.inside) return; m.head.rotation.x = .38 + Math.sin(t * .9) * .06; m.head.rotation.z = .22 + Math.sin(t * .5) * .08; m.torso.scale.y = 1 + Math.sin(t * 1.4) * .015; }); }
function endFight(won) {
  setMusicMode(PUB.inside ? 'pub' : BALL.inside || LOBBY.inside ? 'ballroom' : (MUSIC.before && MUSIC.before !== 'fight' ? MUSIC.before : 'street'));
  const f = fight; fists.visible = false; hands.visible = true; if (DETFP) { DETFP.g.visible = false; stopAct(DETFP); } $('fighthud').classList.add('hide'); $('obj').style.visibility = '';
  if (f) { f.props.forEach(p => { if (!p.keep) scene.remove(p.g); }); }
  if (f && f.cfg.onEnd) { scene.remove(f.h.g); fight = null; S.mode = 'play'; f.cfg.onEnd(won, f); return; }
  if (won) { fightDone = true; if (f) { scene.remove(f.h.g); if (PUB.man) { const m = PUB.man; m.g.visible = true; sitDazed(m); } } fight = null; S.mode = 'play'; S.pub = true; unlock('chips'); if (PIER_CHIPS) GOAL = new THREE.Vector3(PIER_CHIPS.fx, 0, PIER_CHIPS.fz); objectives(); }
  else { if (f) scene.remove(f.h.g); fight = null; S.mode = 'play'; if (PUB.man) PUB.man.g.visible = true; }
}
let fightDone = false, DETFP = null; const OUTL = { t: 0 }, RAIN = { amt: 1, g: null };
// the detective's own rigged body, seen from behind his eyes: it fights, and between fights its right hand holds the torch
function ensureDETFP() { if (DETFP) return DETFP; if (!HUMAN.male) return null;
  DETFP = toonPerson('trench', { seed: 4.2, noProp: true, noHat: true, noGloves: true, coatCol: 0x2a2a2a });
  const bo = DETFP.rig.bones;   // the same charcoal coat as the torch arm
  bo.Head.scale.setScalar(.001); for (const n of ['thigh_l', 'thigh_r']) if (bo[n]) bo[n].scale.setScalar(.001);   // no head in the way, no legs left standing still while he walks
  DETFP.g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.frustumCulled = false; } }); scene.add(DETFP.g);
  DETFP.g.updateMatrixWorld(true); DETFP.eye = bo.Head.getWorldPosition(new THREE.Vector3()).y - DETFP.g.position.y - .06; DETFP.rig.grip = [1, 1];
  // the right hand's own axes, in hand-bone space: s from index to little finger, f from wrist to knuckles, b out of the back of the hand
  // (for the left hand the same three are mirrored, so b is f x s there)
  handBasis(DETFP);
  return DETFP; }
function handBasis(P) { if (P.handMi) return P; const bo = P.rig.bones; P.g.updateMatrixWorld(true); P.handMi = {};
  for (const sd of ['r', 'l']) { const h = bo['hand_' + sd], L = n => h.worldToLocal(bo[n + '_' + sd].getWorldPosition(new THREE.Vector3()));
    const f = L('middle_01').normalize(), sx = L('pinky_01').sub(L('index_01')); sx.addScaledVector(f, -sx.dot(f)).normalize();
    const b = sd === 'r' ? new THREE.Vector3().crossVectors(sx, f) : new THREE.Vector3().crossVectors(f, sx);
    P.handMi[sd] = new THREE.Matrix4().makeBasis(sx, f, b).invert(); } return P; }
// the band's hands go where the instruments are: after the animation pass, each player's hands are placed on keys, valves, slide, neck and sticks
function bandHands(t) { if (!BALL.inside || !BALL.play) return; const up = new THREE.Vector3(0, 1, 0);
  // the waiters carry their trays properly: up on a flat right hand at shoulder height, out to the side, elbow bent under it
  for (const e of BALL.waiters || []) { const p = e.w; if (!p.rig || !p.g.visible) continue; handBasis(p); p.g.updateMatrixWorld(true); const bo = p.rig.bones;
    const sh = bo.upperarm_r.getWorldPosition(new THREE.Vector3()), sp = bo.spine_03.getWorldPosition(new THREE.Vector3()), out = sh.clone().sub(sp).setY(0).normalize(), fw = new THREE.Vector3(Math.sin(p.g.rotation.y), 0, Math.cos(p.g.rotation.y));
    const T = sh.clone().addScaledVector(out, .3).addScaledVector(fw, .3).add(new THREE.Vector3(0, -.02, 0));
    armIK(p, 'r', T, fw, new THREE.Vector3(0, -1, 0), out.clone().multiplyScalar(.6).add(new THREE.Vector3(0, -1, 0)));
    const tw = T.clone().add(new THREE.Vector3(0, .05, 0)); e.tray.position.copy(p.g.worldToLocal(tw)); }
  for (const e of BALL.play) { const p = e.p; if (!p.rig || !p.g.visible) continue; handBasis(p); p.rig.grip = [1, 1]; p.g.updateMatrixWorld(true); const bo = p.rig.bones; let R = null, L = null;
    const o = e.obj, at = (x, y, z) => o.localToWorld(new THREE.Vector3(x, y, z));
    if (e.fixed) { R = e.fixed[0]; L = e.fixed[1]; }
    else if (e.instr === 'sax' && o) { R = at(0, .04, .07); L = at(0, -.2, .07); }
    else if ((e.instr === 'trumpet' || e.instr === 'lenny') && o) { R = at(0, -.035, .17); L = at(-.02, -.05, .27); }
    else if (e.instr === 'trombone' && o) { R = at(0, -.04, .14); L = at(0, -.06, .5 + Math.sin(t * 2.8 + e.ph) * .12); }
    else if (e.instr === 'drums' && e.drums) { R = e.drums[0].clone().add(new THREE.Vector3(0, .08 + Math.max(0, Math.sin(t * 5.6)) * .18, 0)); L = e.drums[1].clone().add(new THREE.Vector3(0, .08 + Math.max(0, Math.sin(t * 5.6 + Math.PI)) * .18, 0)); }
    if (!R || !L) continue;
    const sp = bo.spine_03.getWorldPosition(new THREE.Vector3());
    for (const [sd, T] of [['r', R], ['l', L]]) { const sh = bo['upperarm_' + sd].getWorldPosition(new THREE.Vector3()), f = T.clone().sub(sh).normalize(), out = sh.clone().sub(sp).setY(0).normalize();
      armIK(p, sd, T, f, up, out.multiplyScalar(.7).add(new THREE.Vector3(0, -1, 0))); } } }
// two-bone IK and a hand orientation, straight on the bones after the animation pass: wrist to W, hand frame to (s, f, b)
const FPT = { on: false, v: [0, 1, 2, 3, 4, 5].map(() => new THREE.Vector3()), q: [0, 1, 2].map(() => new THREE.Quaternion()), m: new THREE.Matrix4() };
function aimBone(bone, from, to) { const [q0, q1] = FPT.q, a = FPT.v[4].copy(from).sub(bone.getWorldPosition(FPT.v[5])).normalize(), bb = to.clone().sub(FPT.v[5]).normalize();
  q0.setFromUnitVectors(a, bb); bone.getWorldQuaternion(q1); q0.multiply(q1); bone.parent.getWorldQuaternion(q1).invert(); bone.quaternion.copy(q1.multiply(q0)); bone.updateMatrixWorld(true); }
// put one hand's wrist at T with its knuckles along f and the back of the hand toward b (all world space); the elbow bends toward pole
function armIK(D, sd, T, f, b, pole) {
  const bo = D.rig.bones, up = bo['upperarm_' + sd], lo = bo['lowerarm_' + sd], ha = bo['hand_' + sd];
  const S = up.getWorldPosition(new THREE.Vector3()), E = lo.getWorldPosition(new THREE.Vector3()), W = ha.getWorldPosition(new THREE.Vector3());
  const a = S.distanceTo(E), c = E.distanceTo(W), dv = T.clone().sub(S), d = Math.min(a + c - 1e-3, Math.max(.02, dv.length())); dv.normalize();
  const perp = pole.clone().addScaledVector(dv, -pole.dot(dv)).normalize();
  const ca = (a * a + d * d - c * c) / (2 * a * d), E2 = S.clone().addScaledVector(dv, a * ca).addScaledVector(perp, a * Math.sqrt(Math.max(0, 1 - ca * ca)));
  aimBone(up, E, E2); aimBone(lo, ha.getWorldPosition(new THREE.Vector3()), T);
  const fn = f.clone().normalize(), bn = b.clone().addScaledVector(fn, -b.dot(fn)).normalize(), sv = sd === 'r' ? new THREE.Vector3().crossVectors(fn, bn) : new THREE.Vector3().crossVectors(bn, fn);
  const R = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(sv, fn, bn).multiply(D.handMi[sd]));
  ha.parent.getWorldQuaternion(FPT.q[0]).invert(); ha.quaternion.copy(FPT.q[0].multiply(R)); ha.updateMatrixWorld(true);
}
const camDir = (x, y, z) => new THREE.Vector3(x, y, z).applyQuaternion(camera.getWorldQuaternion(FPT.q[2]));
const camPt = (x, y, z) => camera.localToWorld(new THREE.Vector3(x, y, z));
function fpTorchPose() {
  const D = DETFP, H = ARM.userData.hand; if (!D || !FPT.on) return;
  H.updateWorldMatrix(true, false);
  const T = ARM.userData.wrist.clone().add(FPT.wOff).applyMatrix4(H.matrixWorld);
  const f = new THREE.Vector3(0, 1, 0).transformDirection(H.matrixWorld), b = new THREE.Vector3(0, 0, 1).transformDirection(H.matrixWorld);
  armIK(D, 'r', T, f, b, camDir(.9, -1, .35));
}
// fight poses, camera space: [wrist point, knuckle direction, back-of-hand direction] per hand; mirrored for the left
function fightArm(sd, f, t) { const r = sd === 'r' ? 1 : -1, side = sd === 'r' ? 'R' : 'L';
  let P = [.155 * r, -.2 + Math.sin(t * 6 + r) * .008, -.37], F = [0, .55, -1], Bk = [r, .25, 0];
  if (f.block) { P = [.075 * r, -.03, -.27]; F = [0, 1, -.15]; Bk = [0, .1, -1]; }
  else if (f.act && (f.act.side === side || f.act.side == null)) { const A2 = f.act, k = A2.t < A2.wind ? A2.t / A2.wind : Math.max(0, 1 - (A2.t - A2.wind) / A2.rec), e = Math.sin(Math.min(1, k) * Math.PI / 2);
    if (A2.kind === 'hook') { const sw = Math.min(1, e * 1.3); P = [r * (.155 + .17 * Math.sin(sw * 2.4) - .2 * sw * sw), -.2 + .1 * e, -.37 - .25 * e]; F = [-r * (.2 + e), .3 - .2 * e, -1]; Bk = [0, 1, 0]; }
    else { P = [r * (.155 - .12 * e), -.2 + .1 * e, -.37 - .42 * e]; F = [0, .55 - .45 * e, -1]; Bk = [r * (1 - e), .25 + .8 * e, 0]; } }
  armIK(DETFP, sd, camPt(...P), camDir(...F), camDir(...Bk), camDir(r, -1.2, .3)); }
FPT.wOff = new THREE.Vector3(.05, -.018, .016);   // slide the hand up the barrel towards the lamp and lift it off the barrel, so the barrel sits in the curl of the fingers and the tail shows past the thumb
function fightKey(k, down) {
  const f = fight; if (!f) return;
  if (!down) { keys.delete(k); return; }
  keys.add(k);
  if (f.state === 'intro' || f.state === 'down' || f.state === 'out') return;
  if (k === 'j') playerPunch('jab'); else if (k === 'k') playerPunch('hook');
  else if (k === ' ' && !f.dash && f.sta >= 10) { const fw = (keys.has('w') ? 1 : 0) - (keys.has('s') ? 1 : 0), st = (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0); let dx = -Math.sin(yaw) * fw + Math.cos(yaw) * st, dz = -Math.cos(yaw) * fw - Math.sin(yaw) * st; if (!fw && !st) { dx = Math.sin(yaw); dz = Math.cos(yaw); } const l = Math.hypot(dx, dz);
    f.dash = { vx: dx / l * 7.5, vz: dz / l * 7.5, t: .22 }; f.iframe = .35; f.sta -= 10; f.staT = .6; sfxPlay(['whoosh2', 'whoosh3'], .5, .8); }
  else if (k === 'e') { const p = f.props.find(q => q.kind === 'plank' && !q.taken && Math.hypot(q.x - player.x, q.z - player.z) < 1.6); if (p) { p.taken = true; p.g.visible = false; f.plank = 3; pow('PLANK!', 50, 40, true); sfxPlay(['crate'], .3, 1.6); } }
}
function updateFight(dt, t) {
  if (!fight) return;
  if (BEACON) BEACON.visible = false;
  const f = fight, h = f.h; let sdt = dt; if (f.slow > 0) { f.slow -= dt; sdt = dt * .25; }
  const now = performance.now() / 1000, live = f.state !== 'intro' && f.state !== 'down' && f.state !== 'out';
  // a soft lock-on: the view drifts round to keep him in front of you, so he can never be fighting you from off-screen
  if (f.state !== 'out') { const want = Math.atan2(-(f.x - player.x), -(f.z - player.z)); let dy = want - yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); yaw += dy * Math.min(1, dt * (Math.abs(dy) > .6 ? 6 : 3)); pitch += (-.08 - pitch) * Math.min(1, dt * 2); }
  // and he never stands closer than arm's length
  { const dx = f.x - player.x, dz = f.z - player.z, d = Math.hypot(dx, dz); if (d < .95 && d > 1e-3) { const k = (.95 - d) / d; f.x += dx * k; f.z += dz * k; } }
  // the landlord isn't having it: a shout from behind the bar every so often, and straight away when somebody goes down hard
  if (PUB.inside && !f.cfg.at && live) { const bm = PUB.barman; if (bm) bm.g.rotation.y = Math.atan2(f.x - bm.g.position.x, f.z - bm.g.position.z);
    if ((f.state === 'stun' || f.state === 'stagger') && f.lastSt !== f.state) f.landT = Math.min(f.landT ?? 4, .6); f.lastSt = f.state;
    f.landT = (f.landT ?? 4) - dt;
    if (f.landT < 0 && sub.innerHTML === '') { const L5 = ['l_1', 'l_2', 'l_3', 'l_4', 'l_5'].filter(k => k !== f.landLast); const k = L5[Math.random() * L5.length | 0]; f.landLast = k; narrate([k]); f.landT = 15 + Math.random() * 10; } }
  // and neither of you ends up inside the furniture, however you got shoved there
  if (blocked(f.x, f.z)) [f.x, f.z] = freeNear(f.x, f.z);
  if (blocked(player.x, player.z)) { const [px, pz] = freeNear(player.x, player.z); player.x = px; player.z = pz; }
  // ---- you
  const blk = live && (GUARD.rmb || keys.has('q') || keys.has('shift')) && !f.act && !f.dash; if (blk && !f.block) f.blockT = now; f.block = blk;
  f.staT -= dt; if (f.staT <= 0) f.sta = Math.min(100, f.sta + (f.block ? 14 : 32) * dt); f.iframe = Math.max(0, f.iframe - dt);
  if (live) { const fw = (keys.has('w') || keys.has('arrowup') ? 1 : 0) - (keys.has('s') || keys.has('arrowdown') ? 1 : 0), st = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
    let mx = 0, mz = 0; const sp = (f.block ? 1.8 : 3.4) * dt;
    if (f.dash) { mx = f.dash.vx * dt; mz = f.dash.vz * dt; f.dash.t -= dt; if (f.dash.t <= 0) f.dash = null; }
    else if (fw || st) { const l = Math.hypot(fw, st); mx = (-Math.sin(yaw) * fw + Math.cos(yaw) * st) / l * sp; mz = (-Math.cos(yaw) * fw - Math.sin(yaw) * st) / l * sp; bob += dt * 9; }
    const ok = (x, z) => !blocked(x, z) && Math.hypot(x - f.x, z - f.z) > .95 && !f.props.some(p => !p.broken && p.kind !== 'plank' && Math.hypot(x - p.x, z - p.z) < p.r + .35);
    if (ok(player.x + mx, player.z)) player.x += mx; if (ok(player.x, player.z + mz)) player.z += mz; }
  if (f.act) { const a = f.act; a.t += dt; if (!a.hit && a.t >= a.wind) { a.hit = true; landPunch(); } if (f.act && a.t >= a.wind + a.rec) f.act = null; }
  // ---- him
  const dx = player.x - f.x, dz = player.z - f.z, d = Math.hypot(dx, dz), toP = Math.atan2(dx, dz);
  const turnRate = { idle: 2.6, circle: 2.6, approach: 2.6, windup: 1.3, intro: 3 }[f.state] || 0; { let df = toP - f.face; df = Math.atan2(Math.sin(df), Math.cos(df)); f.face += Math.max(-turnRate * sdt, Math.min(turnRate * sdt, df)); }
  let moved = 0; const step = (vx, vz) => { const nx = f.x + vx, nz = f.z + vz; const hitP = f.props.find(p => !p.broken && p.kind !== 'plank' && Math.hypot(nx - p.x, nz - p.z) < p.r + .45); if (hitP) return hitP; if (!blocked(nx, nz) && Math.hypot(nx - player.x, nz - player.z) > .9) { f.x = nx; f.z = nz; moved = Math.hypot(vx, vz); } return null; };
  if (f.kb) { const p = step(f.kb.vx * sdt, f.kb.vz * sdt); f.kb.t -= sdt; if (p) { smash(p); f.hp -= 2; f.state = 'stun'; f.t = 1.9; pow('CRASH!', 50, 30, true); f.kb = null; fightHud(); if (f.hp <= 0) winFight(); } else if (f.kb.t <= 0) f.kb = null; }
  f.t -= sdt;
  if (f.state === 'idle') { f.state = 'circle'; f.t = .8 + Math.random() * .8; }
  else if (f.state === 'circle') {
    f.circleT -= sdt; if (f.circleT <= 0) { f.circle *= -1; f.circleT = 1.4 + Math.random() * 1.8; }
    const ux = dx / (d || 1), uz = dz / (d || 1); let vx = 0, vz = 0;
    if (d > 2.0) { vx = ux * 2.4; vz = uz * 2.4; } else if (d < 1.45) { vx = -ux * 1.5; vz = -uz * 1.5; } else { vx = -uz * f.circle * 1.3 + ux * .3; vz = ux * f.circle * 1.3 + uz * .3; }
    if (step(vx * sdt, vz * sdt)) f.circle *= -1;
    if (f.t <= 0) { const r = Math.random(), agg = f.cfg.aggro || 1; f.t = (1.1 + Math.random() * 1.1) / agg;
      if (d > 3.0 && r < .55) foeAttack('charge'); else if (d < 2.3) foeAttack(r < .55 ? 'flurry' : 'hay'); }
  }
  else if (f.state === 'windup') { if (f.t <= 0) {
      if (f.atk.kind === 'charge') { const l = d || 1; f.state = 'charge'; f.t = .45; f.chv = [dx / l * 9.5, dz / l * 9.5]; f.chHit = false; sfxPlay(['whoosh1'], .7, .6); }
      else { f.state = 'strike'; f.t = .1; } } }
  else if (f.state === 'strike') { if (f.t <= 0) { const r = foeStrike(); if (r === 'parry' || f.state === 'out') { } else { f.atk.n++; if (f.atk.n < f.atk.hits) { f.state = 'windup'; f.t = f.atk.gap; } else { f.state = 'recover'; f.t = f.atk.kind === 'hay' ? (r ? .6 : 1.0) : .55; f.atk = null; } } } }
  else if (f.state === 'charge') { const p = step(f.chv[0] * sdt, f.chv[1] * sdt); if (!f.chHit && d < 1.25) { f.chHit = true; if (foeStrike()) { f.kbYou = .3; } }
    if (p) { smash(p); f.hp -= 3; f.state = 'stun'; f.t = 2.2; pow('CRASH!', 50, 30, true); fightHud(); if (f.hp <= 0) winFight(); }
    else if (f.t <= 0) { f.state = 'recover'; f.t = f.chHit ? .6 : 1.2; if (!f.chHit) pow('HE STUMBLES', 50, 26); f.atk = null; } }
  else if (f.state === 'recover' || f.state === 'stagger' || f.state === 'stun') { if (f.t <= 0) { f.state = 'circle'; f.t = .6 + Math.random() * .6; } }
  else if (f.state === 'down') { f.ko += sdt; const k = Math.min(1, f.ko * 1.8), e = 1 - (1 - k) * (1 - k); h.baseHip = f.hip0 + (.13 - f.hip0) * e; h.g.position.y = 0; }
  if (f.kbYou > 0) { f.kbYou -= dt; const l = d || 1; const nx = player.x + dx / l * 6 * dt, nz = player.z + dz / l * 6 * dt; if (!blocked(nx, nz)) { player.x = nx; player.z = nz; } }
  h.g.position.x = f.x; h.g.position.z = f.z; h.g.rotation.y = f.face;
  // the animation library for his big moments: the hook as he winds up and throws, the knockback when he's caught
  if (f.state !== f.lastSt) { const st = f.state; f.lastSt = st;
    if (st === 'windup' && f.atk && f.atk.kind !== 'charge') { const nm = f.atk.kind === 'hay' ? 'melee_hook' : f.atk.n % 2 ? 'punch_cross' : 'punch_jab', hitAt = nm === 'melee_hook' ? .47 : .34;
      playAct(h, nm, { speed: hitAt / Math.max(.15, f.t + .08) }); }
    else if (st === 'stagger' || st === 'stun') playAct(h, 'hit_knockback', { speed: .9 });
    else if (st !== 'strike') stopAct(h); }
  // body language
  const bob2 = Math.sin(t * 6) * .04, walk = moved > 0 ? Math.sin(t * 11) : 0;
  h.hip.position.y = h.baseHip + Math.abs(bob2) * (f.state === 'down' ? 0 : 1);
  if (f.state === 'down') { const e = Math.min(1, f.ko * 1.8); h.legs.forEach((l, k) => l.h.rotation.set(-1.45 * e, 0, (k ? -1 : 1) * .18 * e)); }
  else h.legs.forEach((l, k) => l.h.rotation.x = walk * .45 * (k ? 1 : -1) + (f.state === 'charge' ? (k ? -.6 : .6) : 0));
  if (h.rig) h.rig.grip = f.state === 'intro' ? [0, 0] : [1.35, 1.35];   // proper fists once it starts
  h.arms.forEach((a, k) => { const r = k ? 1 : -1; let sx = -1.3, ex = -1.25, sz = r * .35;
    if (f.state === 'intro') { sx = .05; ex = -.18; sz = r * .12; }   // still talking: arms down
    if (f.state === 'windup' && f.atk) { if (f.atk.kind === 'hay' && k === 1) { sx = .5; ex = -1.7; } else if (f.atk.kind === 'charge') { sx = -.6; ex = -.6; sz = r * .9; } else if ((f.atk.n % 2) === k) { sx = -.9; ex = -1.6; } }
    if (f.state === 'strike' && f.atk && (f.atk.kind === 'hay' ? k === 1 : (f.atk.n % 2) === k)) { sx = -1.75; ex = -.15; }
    if (f.state === 'stagger' || f.state === 'stun') { sx = -.3 + Math.sin(t * 7 + k) * .3; ex = -.4; sz = r * .7; }
    if (f.state === 'recover') { sx = -.7; ex = -.6; }
    if (f.state === 'down') { sx = -.35; ex = -.6; sz = r * .45; }
    a.sh.rotation.set(sx, 0, sz); if (a.e) a.e.rotation.set(ex, 0, 0); });
  h.torso.rotation.z = f.state === 'windup' && f.atk && f.atk.kind === 'hay' ? -.25 : f.state === 'stagger' || f.state === 'stun' ? Math.sin(t * 5) * .18 : bob2;
  h.torso.rotation.x = f.state === 'charge' ? .45 : f.flinch > 0 ? -.25 : 0; h.head.rotation.x = f.flinch > 0 ? -.45 : (f.state === 'stun' ? Math.sin(t * 4) * .3 : 0); f.flinch = Math.max(0, f.flinch - dt);
  if (f.state === 'down') { const e = Math.min(1, f.ko * 1.8); h.torso.rotation.set(-.22 * e, 0, .08 * e); h.head.rotation.set(.38 * e + Math.sin(t * .9) * .06 * e, .25 * e, .22 * e + Math.sin(t * .5) * .08 * e); }
  if (f.state === 'stun' && Math.random() < dt * 3) pow('✦', 40 + Math.random() * 20, 18 + Math.random() * 8);
  // your fists: guard bob, jab and hook, and both up at the chin when you block
  for (const [m, side] of [[fistL, 'L'], [fistR, 'R']]) {
    const b = FIST_BASE[side]; m.position.copy(b); m.position.y += Math.sin(t * 6 + (side === 'L' ? 0 : 1)) * .012;
    m.rotation.set(.75, side === 'L' ? .2 : -.2, side === 'L' ? .35 : -.35);
    if (f.block) { m.position.x *= .45; m.position.y += .1; m.position.z += .08; m.rotation.set(1.3, side === 'L' ? .6 : -.6, 0); }
    if (f.act && f.act.side === side) { const a = f.act, span = a.wind + a.rec, k = a.t < a.wind ? a.t / a.wind : Math.max(0, 1 - (a.t - a.wind) / a.rec); const e = Math.sin(Math.min(1, k) * Math.PI / 2);
      if (a.kind === 'hook') { m.position.z -= e * .3; m.position.x += (side === 'L' ? 1 : -1) * e * .22; m.position.y += e * .1; m.rotation.z += (side === 'L' ? -1 : 1) * e * .8; } else { m.position.z -= e * .32; m.position.x += (side === 'L' ? 1 : -1) * e * .1; m.position.y += e * .06; } }
  }
  // the detective's own arms: the same rigged, animated body as everyone else, seen from behind his eyes. His punches are
  // the animation library's hook; between punches he keeps his guard up, and both forearms come up to the chin to block
  ensureDETFP(); FPT.on = false;
  if (f.state === 'intro') { DETFP.g.visible = false; fists.visible = false; hands.visible = true; }
  else { hands.visible = false; const D = DETFP; D.g.visible = true; fists.visible = false; const cp = camera.getWorldPosition(_v1), fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    D.g.position.set(cp.x - fx * .1, cp.y - D.eye, cp.z - fz * .1); D.g.rotation.y = yaw + Math.PI;
    stopAct(D);
    D.arms.forEach(a2 => { const r = a2.sh.position.x > 0 ? 1 : -1, side = r > 0 ? 'L' : 'R';
      if (f.block) { a2.sh.rotation.set(-2.05, 0, r * .75); a2.e.rotation.set(-2.3, 0, 0); return; }
      let sx = -1.6 + Math.sin(t * 6 + r) * .04, sz = r * .3, ex = -1.75;
      if (f.act && (f.act.side === side || f.act.side == null)) { const A2 = f.act, k = A2.t < A2.wind ? A2.t / A2.wind : Math.max(0, 1 - (A2.t - A2.wind) / A2.rec), e = Math.sin(Math.min(1, k) * Math.PI / 2);
        if (A2.kind === 'hook') { sx = -1.6 + e * .05; sz = r * (.3 + e * .9) ; ex = -1.75 + e * .9; }   // the hook swings round from the side, elbow bent
        else { sx = -1.6 + e * .1; sz = r * (.3 - e * .12); ex = -1.75 + e * 1.2; } }   // the jab drives straight out
      a2.sh.rotation.set(sx, 0, sz); a2.e.rotation.set(ex, 0, 0); }); }
  heldPlank.visible = f.plank > 0;
  if (heldPlank.visible) { const swing = f.act && f.act.side === 'R' ? Math.sin(Math.min(1, f.act.t / (f.act.wind + .001)) * Math.PI / 2) * (f.act.t < f.act.wind + f.act.rec ? 1 : 0) : 0;
    heldPlank.position.set(fistR.position.x - .02, fistR.position.y + .03, fistR.position.z - .02); heldPlank.rotation.set(-.35 - swing * 1.1, .1, .45 + swing * .5); }
  fightHud();
}

let dodgeOff = 0, shake = 0;

/* ---------- moon ---------- */
const moon = new THREE.Mesh(new THREE.CircleGeometry(38, 40), new THREE.MeshBasicMaterial({ color: 0xf0ede4, fog: false }));
scene.add(moon);
const moonDir = new THREE.Vector3(-.5, .42, .75).normalize();
// the night sky: stars, a halo round the moon, and slow ragged cloud lit from the moon's side. It rides with the camera,
// and lives on layer 1 so the outline pass never draws a line round a cloud
const SKY = new THREE.Group(); scene.add(SKY);
{ const N = 1400, pos = new Float32Array(N * 3), col = new Float32Array(N * 3); let q = 99;
  const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < N; i++) { const az = rnd() * Math.PI * 2, el = Math.asin(.06 + rnd() * .94), r = 640;
    pos[i * 3] = Math.cos(el) * Math.sin(az) * r; pos[i * 3 + 1] = Math.sin(el) * r; pos[i * 3 + 2] = Math.cos(el) * Math.cos(az) * r;
    const b = .35 + Math.pow(rnd(), 3) * .65, t = rnd(); col[i * 3] = b * (t < .2 ? .85 : 1); col[i * 3 + 1] = b * .97; col[i * 3 + 2] = b * (t > .8 ? .8 : 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const st = new THREE.Points(g, new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, fog: false, depthWrite: false })); st.layers.set(1); st.frustumCulled = false; SKY.add(st);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(128, 128, (x, w, h) => { const gr = x.createRadialGradient(64, 64, 8, 64, 64, 64); gr.addColorStop(0, 'rgba(235,232,220,.55)'); gr.addColorStop(.35, 'rgba(200,205,215,.18)'); gr.addColorStop(1, 'rgba(180,190,210,0)'); x.fillStyle = gr; x.fillRect(0, 0, w, h); }), fog: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending }));
  halo.scale.setScalar(330); halo.position.copy(moonDir).multiplyScalar(690); halo.layers.set(1); SKY.add(halo);
  // clouds: each a soft lumpy texture, darker in the belly, silvered on the side facing the moon
  const cloudTex = k => canvasTex(256, 128, (x, w, h) => { let r = 7 + k * 13; const rn = () => (r = (r * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 46; i++) { const cx = 30 + rn() * 196, cy = 50 + rn() * 46 - Math.abs(cx - 128) * .12, rad = 14 + rn() * 26, gr = x.createRadialGradient(cx, cy - rad * .3, 2, cx, cy, rad);
      gr.addColorStop(0, 'rgba(120,126,140,.55)'); gr.addColorStop(.6, 'rgba(70,75,88,.35)'); gr.addColorStop(1, 'rgba(50,54,64,0)'); x.fillStyle = gr; x.beginPath(); x.arc(cx, cy, rad, 0, 7); x.fill(); } });
  const texs = [0, 1, 2, 3].map(cloudTex); SKY.userData.clouds = [];
  for (let i = 0; i < 16; i++) { const m = new THREE.SpriteMaterial({ map: texs[i % 4], fog: false, depthWrite: false, transparent: true, opacity: .55 + (i % 3) * .12 }); const c = new THREE.Sprite(m);
    const az = i / 16 * Math.PI * 2 + (i % 3) * .3, el = .08 + ((i * 37) % 10) / 10 * .32, r = 560; c.userData = { az, el, r, sp: .002 + (i % 4) * .0008 };
    c.scale.set(260 + (i % 5) * 60, 110 + (i % 3) * 25, 1); c.layers.set(1); SKY.add(c); SKY.userData.clouds.push(c);
    // the moon-facing edge catches light
    const toMoon = Math.cos(az - Math.atan2(moonDir.x, moonDir.z)); m.color.setRGB(.8 + .35 * Math.max(0, toMoon), .82 + .33 * Math.max(0, toMoon), .9 + .3 * Math.max(0, toMoon)); } }

/* ---------- lights ---------- */
const HEMI = new THREE.HemisphereLight(0xbcc3cf, 0x3b3631, 1.15); scene.add(HEMI);
const moonLight = new THREE.DirectionalLight(0xcdd8ff, 1.1);
moonLight.castShadow = true; moonLight.shadow.mapSize.set(QS.shadow, QS.shadow);
Object.assign(moonLight.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 400 });
moonLight.shadow.bias = -.0006; moonLight.shadow.normalBias = .04; moonLight.shadow.autoUpdate = false;
scene.add(moonLight, moonLight.target);
const moonOff = new THREE.Vector3(-90, 160, 120);
const spots = [], points = [];
for (let i = 0; i < 3; i++) {
  const s = new THREE.SpotLight(0xffd48a, 46, 24, 1.15, .55, 1.3);
  s.castShadow = QS.spotShadows; s.shadow.mapSize.set(512, 512); s.shadow.camera.near = .5; s.shadow.camera.far = 24; s.shadow.bias = -.0008;
  s.shadow.autoUpdate = false; s.shadow.needsUpdate = true; scene.add(s, s.target); spots.push(s);
}
for (let i = 0; i < 5; i++) { const l = new THREE.PointLight(0xffd48a, 17, 18, 1.4); scene.add(l); points.push(l); }
window.__setQuality = (l) => setQuality(l);
function setQuality(level, auto) {
  QUALITY.level = level; QS = QSET[level]; try { if (!auto) { localStorage.setItem('briefQuality', level); localStorage.setItem('briefQualityChosen', '1'); } } catch (e) { }
  if (DET.u) DET.u.dOn.value = level === 'low' ? 0 : 1;
  renderer.setPixelRatio(Math.min(devicePixelRatio, QS.pr)); resize();
  OUT_FOG.near = QS.fogNear; OUT_FOG.far = QS.fogFar;
  post.uniforms.useN.value = QS.normals ? 1 : 0; post.uniforms.taps.value = QS.normals ? 8 : 4; post.uniforms.bloomQ.value = QS.normals ? 1 : 0;
  if (moonLight.shadow.mapSize.x !== QS.shadow) { moonLight.shadow.mapSize.set(QS.shadow, QS.shadow); if (moonLight.shadow.map) { moonLight.shadow.map.dispose(); moonLight.shadow.map = null; } moonLight.shadow.needsUpdate = true; }
  spots.forEach(s => { s.castShadow = QS.spotShadows; });
  const b = document.getElementById('bGfx'); if (b) b.textContent = 'Graphics: ' + level[0].toUpperCase() + level.slice(1);
  if (auto) toast('Graphics turned down to keep things smooth. Change it top right.');
}
{ const b = document.getElementById('bGfx'); if (b) { b.textContent = 'Graphics: ' + QUALITY.level[0].toUpperCase() + QUALITY.level.slice(1); b.onclick = () => { QUALITY.chosen = true; setQuality({ low: 'medium', medium: 'high', high: 'low' }[QUALITY.level]); }; } }
function updateLampLights() {
  const p = camera.position;
  const near = lamps.slice().sort((a, b) => a.distanceToSquared(p) - b.distanceToSquared(p));
  spots.forEach((s, i) => { const v = near[i]; if (!v) return; if (!s.position.equals(v)) s.shadow.needsUpdate = true; s.position.copy(v); s.target.position.set(v.x, 0, v.z); });
  points.forEach((l, i) => { const v = near[i + spots.length]; if (v) l.position.copy(v); });
}

/* ---------- audio ---------- */
let AC = null, musicBus, voiceBus, sfxBus, voiceOn = true, musicOn = true;
// footsteps by surface: leather soles on the pavements, hollow boards on the pier and in the pub, crunching on the shingle
let lastStepK = 0;
function surfaceAt(x, z) {
  if (PUB.inside) return 'wood';
  if (LEVEL === 'hi' && SF.pier && pip(x, z, SF.pier)) return 'wood';
  if (LEVEL === 'lo' && SF.edge) { let d = 1e9; for (let i = 1; i < SF.edge.length; i++) { const [ax, az] = SF.edge[i - 1], [bx, bz] = SF.edge[i], ux = bx - ax, uz = bz - az, L2 = ux * ux + uz * uz || 1, t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / L2)); d = Math.min(d, Math.hypot(x - ax - ux * t, z - az - uz * t)); } if (d > 9.6) return 'shingle'; }
  return 'stone';
}
function footstep(vol, rate = 1) { const kind = surfaceAt(player.x, player.z); let k; do k = 1 + (Math.random() * 6 | 0); while (k === lastStepK); lastStepK = k;
  sfx(kind + k, vol * (kind === 'wood' ? 1.1 : kind === 'shingle' ? .9 : 1), rate * (.94 + Math.random() * .12)); }
const SFX = {}, SFX_LIST = ['arcade', 'swell', 'bell', 'engine', 'horn', 'carstart', 'door', 'camera', 'gull1', 'gull2', 'gull3', 'type1', 'type2', 'type3', 'type4', 'type5', 'type6', ...[1, 2, 3, 4, 5, 6].flatMap(k => ['stone' + k, 'wood' + k, 'shingle' + k]), 'bike',
  'punch1', 'punch2', 'punch3', 'punch4', 'whoosh1', 'whoosh2', 'whoosh3', 'block1', 'block2', 'grunt1', 'grunt2', 'grunt3', 'oof1', 'oof2', 'crate', 'bodyfall', 'land', 'horse_snort', 'horse_whinny', 'wall_grind', 'noir_sting', 'lift'];
// location beds: each loops quietly and is faded in or out by where the detective is standing
const AMB_LIST = ['amb_surf', 'amb_waves', 'amb_street', 'amb_pier', 'amb_tunnel', 'amb_height', 'amb_ballroom'], AMB = {};
function distToEdge(x, z) { const E = SF.edge; if (!E) return 1e9; let d = 1e9; for (let i = 1; i < E.length; i++) { const [ax, az] = E[i - 1], [bx, bz] = E[i], ux = bx - ax, uz = bz - az, L2 = ux * ux + uz * uz || 1, t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / L2)); d = Math.min(d, Math.hypot(x - ax - ux * t, z - az - uz * t)); } return d; }
let ambT = 0;
function updateAmbience(dt) {
  if (!AC || !sfxBus) return; ambT -= dt; if (ambT > 0) return; ambT = .25;
  for (const n of AMB_LIST) if (SFX[n] && !AMB[n]) { const h = sfx(n, 0, 1, 0, true); if (h) AMB[n] = h; }
  const inT = TUN.inside, inB = BALL.inside, inPub = PUB.inside && !inT && !inB, out = !PUB.inside;
  const sea = out ? Math.max(0, 1 - distToEdge(player.x, player.z) / 90) : 0;
  const onPier = out && SF.pier && pip(player.x, player.z, SF.pier);
  const high = out && CHASE.active ? Math.min(1, .25 + CHASE.y / 14) : 0;
  let sd = 1e9; if (out && SF.shore) for (let i = 0; i < SF.shore.length; i += 2) { const q = SF.shore[i], d = Math.hypot(q[0] - player.x, q[1] - player.z); if (d < sd) sd = d; }
  const surf = out && !onPier ? Math.max(0, 1 - sd / 70) ** 1.7 : 0;   // the waves breaking on the stones: loud down on the beach, gone a street or two inland
  const want = { amb_surf: surf * .95 * (1 - high * .5), amb_waves: (onPier ? .55 : .7 * sea * sea * (1 - surf * .6)) * (1 - high * .5), amb_street: out ? .28 * (1 - sea * .7) * (1 - high) : inPub ? .05 : 0, amb_pier: onPier ? .45 : 0, amb_tunnel: inT ? .6 : 0, amb_height: high * .75, amb_ballroom: BALL.inside ? .45 : LOBBY.inside ? .12 : 0 };
  const t = AC.currentTime;
  for (const n in AMB) { const g = AMB[n].g.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(want[n] || 0, t + .6); }
}
window.__ambDbg = () => JSON.stringify({ loaded: AMB_LIST.filter(n => SFX[n]).length, fight: ['punch1', 'whoosh1', 'block1', 'grunt1', 'oof1', 'crate', 'bodyfall', 'land'].filter(n => SFX[n]).length, gains: Object.fromEntries(Object.entries(AMB).map(([k, v]) => [k, +v.g.gain.value.toFixed(2)])) });
function sfx(name, vol = 1, rate = 1, pan = 0, loop = false) {
  if (!AC || !SFX[name] || !sfxBus) return null;
  const s = AC.createBufferSource(); s.buffer = SFX[name]; s.loop = loop; s.playbackRate.value = rate;
  const g = AC.createGain(); g.gain.value = vol; const p = AC.createStereoPanner(); p.pan.value = pan;
  s.connect(g).connect(p).connect(sfxBus); s.start(); return { s, g, p };
}
function spatial(x, z) { const dx = x - player.x, dz = z - player.z, d = Math.hypot(dx, dz) || 1; const rx = Math.cos(yaw), rz = -Math.sin(yaw); return { d, pan: Math.max(-1, Math.min(1, (dx * rx + dz * rz) / d)), vol: Math.max(0, 1 - d / 45) ** 1.6 }; }
function sfxAt(name, x, z, vol = 1, rate = 1) { const sp = spatial(x, z); if (sp.vol <= .01) return null; return sfx(name, vol * sp.vol, rate, sp.pan * .8); }
const VOICE = {};
function noiseBuf(sec, fn) { const b = AC.createBuffer(1, AC.sampleRate * sec, AC.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = fn(i); return b; }
function startAudio() {
  if (AC) return;
  try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  const master = AC.createGain(); master.gain.value = .9; master.connect(AC.destination);
  voiceBus = AC.createGain(); voiceBus.gain.value = 1.1; voiceBus.connect(master);
  let last = 0;
  const rain = AC.createBufferSource(); rain.buffer = noiseBuf(3, () => (last = last * .7 + (Math.random() * 2 - 1) * .3)); rain.loop = true;
  const bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1400; bp.Q.value = .5;
  const rg = AC.createGain(); rg.gain.value = 0; rain.connect(bp).connect(rg).connect(master); rain.start(); RAIN.g = rg;
  const cr = AC.createBufferSource(); cr.buffer = noiseBuf(4, () => Math.random() < .0009 ? (Math.random() * 2 - 1) : 0); cr.loop = true;
  const cg = AC.createGain(); cg.gain.value = .12; cr.connect(cg).connect(master); cr.start();
  musicBus = AC.createGain(); musicBus.gain.value = .3;
  const conv = AC.createConvolver(); conv.buffer = (() => { const b = AC.createBuffer(2, AC.sampleRate * 2.2, AC.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2.6); } return b; })();
  const wet = AC.createGain(); wet.gain.value = .35; musicBus.connect(master); musicBus.connect(conv).connect(wet).connect(master);
  const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200; lp.connect(musicBus);
  fetch('music/playlist.json?v=f2').then(r => r.ok ? r.json() : Promise.reject()).then(list => {
    // a list of files, or {street: [...], pub: [...]}: brooding noir outside, a band playing in the Quiet Man
    const lists = Array.isArray(list) ? { street: list, pub: list } : list, idx = { street: 0, pub: 0 };
    const el = new Audio(); el.crossOrigin = 'anonymous'; const src = AC.createMediaElementSource(el); const hp = AC.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 180; const fade = AC.createGain(); src.connect(hp).connect(fade).connect(lp);
    let mode = PUB.inside ? 'pub' : 'street';
    const play = () => { const L = lists[mode] || lists.street; idx[mode] = idx[mode] || 0; el.src = 'music/' + L[idx[mode] % L.length].file; idx[mode]++; el.play().catch(() => { }); };
    el.onended = play; play();
    setMusicMode = m => { if (m === mode || !lists[m]) return; mode = m; const t = AC.currentTime; fade.gain.cancelScheduledValues(t); fade.gain.setValueAtTime(fade.gain.value, t); fade.gain.linearRampToValueAtTime(0, t + .5);
      setTimeout(() => { play(); const t2 = AC.currentTime; fade.gain.setValueAtTime(0, t2); fade.gain.linearRampToValueAtTime(m === 'pub' ? 1.5 : m === 'ballroom' ? (BALL.inside ? 2.6 : 1.1) : m === 'fight' ? .75 : 1, t2 + 1.2); }, 520); };
    MUSIC.mode = () => mode;
  }).catch(() => jazz(lp));
  sfxBus = AC.createGain(); sfxBus.gain.value = .9; sfxBus.connect(master);
  for (const n of [...SFX_LIST, ...AMB_LIST]) fetch('sfx/' + n + '.mp3').then(r => r.arrayBuffer()).then(b => AC.decodeAudioData(b)).then(buf => SFX[n] = buf).catch(() => { });
  ['intro1', 'intro2', 'intro3', 'intro4'].forEach(loadVoice);   // the rest load as they're needed
}
let setMusicMode = () => { }; const MUSIC = { mode: () => 'street', stingT: 50 };
function jazz(out) {
  const bpm = 74, beat = 60 / bpm;
  const prog = [[38, [50, 53, 57, 60]], [34, [46, 50, 53, 57]], [43, [55, 58, 62, 65]], [45, [49, 52, 55, 57]]];
  const f = m => 440 * Math.pow(2, (m - 69) / 12);
  const note = (m, t, dur, type, vol, cut = 2000) => {
    const o = AC.createOscillator(), g = AC.createGain(), fl = AC.createBiquadFilter();
    o.type = type; o.frequency.value = f(m); fl.type = 'lowpass'; fl.frequency.value = cut;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .015); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    o.connect(fl).connect(g).connect(out); o.start(t); o.stop(t + dur + .05);
  };
  const brushB = noiseBuf(.25, () => Math.random() * 2 - 1);
  const brush = (t, v) => { const s = AC.createBufferSource(); s.buffer = brushB; const b = AC.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = 3500; const g = AC.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + .22); s.connect(b).connect(g).connect(out); s.start(t); };
  const horn = [[62, 0, 1.5], [65, 1.5, .5], [64, 2, 1], [62, 3, 1], [60, 4, 2.5], [57, 6.5, 1.5]];
  let bar = 0, next = AC.currentTime + .2;
  const tick = () => {
    while (next < AC.currentTime + 1.2) {
      const [root, ch] = prog[bar % 4], walk = [root, root + 7, root + 12, prog[(bar + 1) % 4][0] + 1];
      for (let b = 0; b < 4; b++) { const t = next + b * beat; note(walk[b], t, beat * .95, 'triangle', .5, 700); if (b % 2) brush(t, .16); brush(t + beat * .66, .06); }
      for (const m of ch) { note(m, next, beat * 1.6, 'sine', .07, 1800); note(m, next + beat * 2.66, beat * .9, 'sine', .05, 1800); }
      if (bar % 8 === 4) for (const [m, at, d] of horn) {
        const t = next + at * beat, o = AC.createOscillator(), g = AC.createGain(), fl = AC.createBiquadFilter(), lfo = AC.createOscillator(), lg = AC.createGain();
        o.type = 'sawtooth'; o.frequency.value = f(m); lfo.frequency.value = 5.5; lg.gain.value = 4; lfo.connect(lg).connect(o.frequency);
        fl.type = 'lowpass'; fl.frequency.value = 1100; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.06, t + .12); g.gain.setTargetAtTime(0, t + d * beat * .8, .12);
        o.connect(fl).connect(g).connect(out); o.start(t); lfo.start(t); o.stop(t + d * beat + .6); lfo.stop(t + d * beat + .6);
      }
      next += 4 * beat; bar++;
    }
  };
  tick(); setInterval(tick, 300);
}

/* ---------- narration (pre-recorded lines) ---------- */
let LINES = {}, curSrc = null, veraTalking = 0;
// voice lines load only when they're about to be spoken, so the game starts without downloading every line
const VOICE_LOAD = {};
function loadVoice(id) { if (VOICE[id]) return Promise.resolve(VOICE[id]); if (!AC) return Promise.resolve(null);
  return VOICE_LOAD[id] || (VOICE_LOAD[id] = fetch('voice/' + id + '.mp3' + (/^g_[0-9e]/.test(id) ? '?v=liam' : /^bl_/.test(id) ? '?v=loud' : '')).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => AC.decodeAudioData(b)).then(buf => (VOICE[id] = buf)).catch(() => null)); }
// a voice comes from where its speaker stands: walk away and it fades, turn and it moves between your ears.
// TALK is set by whatever started the talking (pressing E on someone, a passer-by, a drunk).
let TALK = null, CURV = null;
function talkFrom(x, z, obj) { TALK = { x, z, obj, t: performance.now() }; }
function talkPos() { if (!TALK) return null; if (TALK.obj) { const v = TALK.obj.getWorldPosition(new THREE.Vector3()); return [v.x, v.z]; } return [TALK.x, TALK.z]; }
function updateVoice() {
  if (!CURV || !AC) { sub.style.opacity = ''; return; }
  const p = talkPos(); if (!p) return; const sp = spatial(p[0], p[1]), d = sp.d;
  const vol = d < 3 ? 1 : Math.max(0, 1 - (d - 3) / 13) ** 1.5;
  CURV.g.gain.setTargetAtTime(vol, AC.currentTime, .08); if (CURV.p) CURV.p.pan.setTargetAtTime(sp.pan * .6 * Math.min(1, d / 3), AC.currentTime, .08);
  sub.style.opacity = String(.35 + .65 * vol);
}
async function playLine(id, placed) {
  if (!voiceOn || !AC) return false;
  const buf = VOICE[id] || await Promise.race([loadVoice(id), new Promise(r => setTimeout(() => r(null), 2500))]);
  if (!buf) return false;
  return new Promise(res => {
    try { curSrc && curSrc.stop(); } catch { }
    const s = AC.createBufferSource(); s.buffer = buf;
    if (placed) { const g = AC.createGain(), p = AC.createStereoPanner ? AC.createStereoPanner() : null; s.connect(g); if (p) g.connect(p).connect(voiceBus); else g.connect(voiceBus); CURV = { g, p }; updateVoice(); } else { s.connect(voiceBus); CURV = null; }
    s.onended = () => { if (curSrc === s) CURV = null; res(true); }; s.start(); curSrc = s;
    if (musicBus) { musicBus.gain.setTargetAtTime(.12, AC.currentTime, .2); setTimeout(() => musicOn && musicBus.gain.setTargetAtTime(BALL.inside ? .55 : .3, AC.currentTime, .6), buf.duration * 1000); }
  });
}
const sub = $('sub'); let narrToken = 0;
// narrate, but never wait longer than the lines could reasonably take (a voice that fails to play must not stall the story)
function say(ids) { const est = ids.reduce((a, id) => a + 900 + ((LINES[id] || ['', id])[1].length * 62), 0); if (window.__fast) return new Promise(r => setTimeout(r, 60 * ids.length)); return Promise.race([narrate(ids), new Promise(r => setTimeout(r, est))]); }
async function narrate(ids) {
  const tok = ++narrToken;
  try { curSrc && curSrc.stop(); } catch { }
  ids.forEach(loadVoice);
  // a speaker placed in the world only if the talking started near where they stand; otherwise heard as before
  const tp = TALK && performance.now() - TALK.t < 20000 ? talkPos() : null, placedOK = tp && Math.hypot(tp[0] - player.x, tp[1] - player.z) < 9;
  for (const id of ids) {
    if (tok !== narrToken) return;
    const [who, line] = LINES[id] || ['D', id];
    sub.innerHTML = '<i></i><span></span>'; sub.firstChild.textContent = who === 'V' ? 'Vera' : who === 'H' ? 'The Middleman' : ((LINES[id] || [])[2] || '');
    const span = sub.lastChild; let i = 0;
    if (who === 'V') veraTalking = 1;
    const typing = new Promise(r => { const iv = setInterval(() => { if (tok !== narrToken) { clearInterval(iv); return r(); } span.textContent = line.slice(0, ++i); if (i >= line.length) { clearInterval(iv); r(); } }, 26); });
    sfx('type' + (1 + (Math.random() * 6 | 0)), .18, 1.1);
    const spoke = playLine(id, placedOK && who !== 'D');
    const min = new Promise(r => setTimeout(r, 700 + line.length * (voiceOn && VOICE[id] ? 20 : 45)));
    await Promise.all([typing, spoke, min]);
    veraTalking = 0;
  }
  if (tok === narrToken) setTimeout(() => { if (tok === narrToken) sub.innerHTML = ''; }, 1400);
}
const L = id => (LINES[id] || ['', ''])[1];
const GREET = { trench: ['g_m1', 'g_m2', 'g_m4', 'g_m5'], gent: ['g_m3', 'g_m1', 'g_m2'], lady: ['g_f1', 'g_f2', 'g_f3', 'g_f4', 'g_f5'], scarfgirl: ['g_f1', 'g_f3', 'g_f5', 'g_f2'], newsboy: ['g_b1'], bobby: ['g_p1', 'g_p2'] };
const LABEL = { trench: 'Passer-by', gent: 'Gentleman', lady: 'Passer-by', scarfgirl: 'Young woman', newsboy: 'Newsboy', bobby: 'Constable' };
let greetT = 0;
function greetings(dt) {
  greetT -= dt; if (greetT > 0 || sub.innerHTML !== '' || S.mode !== 'play') return;
  const cands = walkers.map(w => [w.p, w]).concat(guards.map(g => [g, null]));
  for (const [p, w] of cands) {
    const x = p.g.position.x, z = p.g.position.z, d = Math.hypot(x - player.x, z - player.z);
    if (d > 3.4 || p.g.userData.greeted) continue;
    const ids = p.g.userData.greet || GREET[p.key] || ['g_m1']; const id = ids[Math.random() * ids.length | 0];
    if (!LINES[id]) continue;
    LINES[id][2] = LABEL[p.key] || 'Passer-by'; p.g.userData.greeted = true; greetT = 7;
    p.head.rotation.y = Math.max(-.8, Math.min(.8, Math.atan2(player.x - x, player.z - z) - p.g.rotation.y));
    talkFrom(x, z, p.g); narrate([id]); return;
  }
}

/* ---------- overheard: Brighton folk passing remarks as you go by. Local jokes for anyone who knows the town ---------- */
const QUIPS = []; let quipT = 12;
function setupQuips() {
  const nb = re => { for (const [k, v] of namedB) if (re.test(k)) return v; return null; };
  const P = id => (PLACES.find(p => p.id === id) || null);
  const add = (id, at, r, fem) => { if (at && LINES[id]) QUIPS.push({ id, x: at[0], z: at[1], r, fem, done: false }); };
  const wroot = WESTPIER;
  const pp = P('pier'), ch = P('church');
  add('q_west', wroot && [wroot[0], wroot[1] - 8], 30, 1);
  add('q_hove', wroot && [wroot[0] - 70, wroot[1] - 10], 30, 1);
  if (wroot && pp) add('q_shingle', [(wroot[0] + pp.x) / 2, (wroot[1] + pp.z) / 2 - 4], 30, 0);
  add('q_albion', nb(/Royal Albion/), 26, 0);
  add('q_pav', nb(/^Royal Pavilion$/), 45, 0);
  add('q_clock', [14, -10], 16, 0);
  add('q_lanes', GDOOR && [GDOOR.x, GDOOR.z], 30, 1);
  add('q_theatre', LANDMARK.theatre, 16, 1);
  add('q_townhall', LANDMARK.townhall, 22, 0);
  add('q_pier', pp && [pp.x, pp.z + 25], 22, 1);
  add('q_regent', REGENT, 18, 1);
  if (ch) { add('q_church1', [ch.x, ch.z], 26, 1); add('q_church2', [ch.x - 50, 160], 30, 0); add('q_church3', [ch.x, ch.z - 40], 26, 0); }
  // a point on the promenade near a given x: the sea wall, stepped a few metres inland
  const prom = x => { const E = SF.edge; if (!E) return null; let b = null; for (const p of E) if (!b || Math.abs(p[0] - x) < Math.abs(b[0] - x)) b = p; return b && [b[0], b[1] - 6]; };
  add('q_west2', wroot && [wroot[0] + 30, wroot[1] - 8], 28, 0);
  add('q_west3', wroot && [wroot[0] - 30, wroot[1] - 8], 28, 1);
  add('q_hove2', wroot && [wroot[0] - 110, wroot[1] - 10], 34, 1);
  add('q_hove3', wroot && [wroot[0] - 160, wroot[1] - 10], 34, 0);
  add('q_pier2', pp && [pp.x, pp.z + 70], 22, 1);
  add('q_clock2', [-6, 24], 14, 0);
  add('q_lanes2', GDOOR && [GDOOR.x + 25, GDOOR.z + 10], 26, 1);
  { const pv = nb(/^Royal Pavilion$/); add('q_pav2', pv && [pv[0] - 40, pv[1] + 30], 30, 0); }
  if (wroot && pp) add('q_front', prom((wroot[0] * .3 + pp.x * .7)), 26, 0);
  if (pp) add('q_volks', prom(pp.x + 110), 30, 0);
  // remarks that can come from anyone you pass, anywhere; and the newsboys shouting the late edition
  for (const [id, fem] of [['q_g1', 0], ['q_g2', 1], ['q_g3', 1], ['q_g4', 0]]) if (LINES[id]) QUIPS.push({ id, any: true, fem, done: false });
  for (const id of ['n_1', 'n_2']) if (LINES[id]) QUIPS.push({ id, any: true, news: true, done: false });
}

/* ---------- closing time: a drunk or two outside the town's pubs, swaying, hiccuping, saying things they'll regret ---------- */
const DRUNKS = []; let drunkT = 0;
const DRUNK_LINES = [['d_a1', 'd_a2', 'd_a3'], ['d_b1', 'd_b2', 'd_b3'], ['d_c1', 'd_c2', 'd_c3']];
function setupDrunks() {
  const spots = [];
  for (const [k, v] of namedB) if (/^(The Fountain Head|St James Tavern|Camelford Arms|The Marine Tavern|The Barbers Arms|The Hope and Ruin|The Cricketers|The Black Lion)$/.test(k)) spots.push({ name: k, c: v });
  if (QUIET) spots.push({ name: 'The Quiet Man', c: [QUIET.x + QUIET.nx * 1.5, QUIET.z + QUIET.nz * 1.5], quiet: true });
  let n = 0;
  for (const sp of spots) {
    // the nearest open pavement to the pub: walk out from its middle until we're clear of the wall
    let at = null, out = null;
    if (sp.quiet) { at = [sp.c[0] + QUIET.ux * 3.2, sp.c[1] + QUIET.uz * 3.2]; out = [QUIET.nx, QUIET.nz]; }
    else for (let r = 2; r < 40 && !at; r += 1) for (let a = 0; a < 24 && !at; a++) { const ang = a / 24 * Math.PI * 2, x = sp.c[0] + Math.cos(ang) * r, z = sp.c[1] + Math.sin(ang) * r;
      if (!blockedPt(x, z) && blockedPt(sp.c[0] + Math.cos(ang) * (r - 1.6), sp.c[1] + Math.sin(ang) * (r - 1.6)) && !pathNear(x, z, .1)) { at = [x + Math.cos(ang) * .3, z + Math.sin(ang) * .3]; out = [Math.cos(ang), Math.sin(ang)]; } }
    if (!at || blockedPt(at[0], at[1])) continue;
    const key = ['gent', 'trench', 'heavy'][n % 3], p = toonPerson(key === 'heavy' ? 'gent' : key, { seed: 500 + n * 37 }); scene.add(p.g);
    const sit = n % 4 === 3; p.g.position.set(at[0], groundAt(at[0], at[1]), at[1]); p.g.rotation.y = Math.atan2(out[0], out[1]) + (Math.random() - .5) * .8;
    if (sit) { // slumped against the wall on the kerb, legs out, chin on chest
      p.hip.position.y = .13; p.baseHip = .13; p.legs.forEach((l, k) => l.h.rotation.set(-1.45, 0, (k ? -1 : 1) * .25)); p.torso.rotation.set(-.3, 0, .1); p.head.rotation.set(.5, .2, .2);
      p.arms.forEach((a, k) => { a.sh.rotation.set(-.2, 0, (k ? -1 : 1) * .35); if (a.e) a.e.rotation.set(-.4, 0, 0); }); p.g.rotation.y = Math.atan2(out[0], out[1]); }
    circles.push([at[0], at[1], .45]);
    DRUNKS.push({ p, x: at[0], z: at[1], sit, lines: DRUNK_LINES[n % 3].slice(), ph: Math.random() * 6, baseRy: p.g.rotation.y, pub: sp.name }); n++;
  }
}
function updateDrunks(dt, t) {
  drunkT -= dt;
  for (const d of DRUNKS) {
    const p = d.p, dd = Math.hypot(player.x - d.x, player.z - d.z); if (dd > 80) continue;
    if (!d.sit) { // the sway: a slow lean one way, a lurch back, a little stagger on the spot
      const sw = Math.sin(t * .9 + d.ph) * .14 + Math.sin(t * 2.3 + d.ph) * .04; p.g.rotation.z = sw; p.g.rotation.x = Math.sin(t * .6 + d.ph) * .06;
      p.g.position.x = d.x + Math.sin(t * .7 + d.ph) * .12; p.head.rotation.z = -sw * 1.6; p.head.rotation.x = .15 + Math.sin(t * 1.3 + d.ph) * .1;
      p.arms.forEach((a, k) => { a.sh.rotation.x = Math.sin(t * 1.1 + d.ph + k * 2) * .35 - .1; a.sh.rotation.z = (k ? -1 : 1) * (.25 + Math.abs(sw)); });
      if (Math.random() < dt * .25 && dd < 18) sfxAt('grunt' + (1 + (Math.random() * 3 | 0)), d.x, d.z, .25, 1.6);   // a hiccup
    }
    if (dd < 12) { const ang = Math.atan2(player.x - d.x, player.z - d.z) - p.g.rotation.y; p.head.rotation.y = Math.max(-.9, Math.min(.9, Math.atan2(Math.sin(ang), Math.cos(ang)))); }
    if (dd < 4.5 && drunkT <= 0 && d.lines.length && sub.innerHTML === '' && S.mode === 'play') { drunkT = 9; const id = d.lines.shift(); LINES[id][2] = 'Drunk outside ' + d.pub; talkFrom(d.x, d.z, p.g); narrate([id]); }
  }
}
// (FEM is declared with the figures, above)
function quips(dt) {
  quipT -= dt; if (quipT > 0 || sub.innerHTML !== '' || S.mode !== 'play') return;
  for (const q of QUIPS) {
    if (q.done) continue;
    if (q.any) { // only if someone of the right sort is actually passing
      let who = null; for (const w of walkers) { const p = w.p; if (q.news ? p.key !== 'newsboy' : (p.key === 'newsboy' || p.key === 'bobby' || FEM.has(p.key) !== !!q.fem)) continue; if (Math.hypot(p.g.position.x - player.x, p.g.position.z - player.z) < (q.news ? 10 : 6)) { who = p; break; } }
      if (!who || Math.random() < .5) continue;
      q.done = true; quipT = 18; LINES[q.id][2] = q.news ? 'Newsboy' : (LABEL[who.key] || 'Passer-by');
      who.head.rotation.y = Math.max(-.8, Math.min(.8, Math.atan2(player.x - who.g.position.x, player.z - who.g.position.z) - who.g.rotation.y)); talkFrom(0, 0, who.g); narrate([q.id]); return; }
    if (Math.hypot(q.x - player.x, q.z - player.z) > q.r) continue;
    q.done = true; quipT = 18;
    // whoever is nearest and fits the voice turns to say it; if nobody is about it is simply overheard
    let best = null, bd = 14; for (const w of walkers) { const p = w.p; if (FEM.has(p.key) !== !!q.fem) continue; const d = Math.hypot(p.g.position.x - player.x, p.g.position.z - player.z); if (d < bd) { bd = d; best = p; } }
    LINES[q.id][2] = best ? (LABEL[best.key] || 'Passer-by') : 'Overheard';
    if (best) best.head.rotation.y = Math.max(-.8, Math.min(.8, Math.atan2(player.x - best.g.position.x, player.z - best.g.position.z) - best.g.rotation.y));
    narrate([q.id]); return;
  }
}

/* ---------- the objective, shown in the world: a green diamond floating above wherever the case leads next,
   seen through walls so it can always be found, bobbing gently, shrinking as you arrive ---------- */
let BEACON = null;
function goalBeacon(t) {
  if (!BEACON) { const m = new THREE.MeshBasicMaterial({ color: 0x3fd47a, fog: false });
    const e = new THREE.MeshBasicMaterial({ color: 0x0d0d0d, wireframe: true, fog: false });
    BEACON = new THREE.Group(); const d = new THREE.Mesh(new THREE.OctahedronGeometry(.5, 0), m); d.scale.set(.7, 1.15, .7); d.renderOrder = 999; BEACON.add(d);
    const o = new THREE.Mesh(new THREE.OctahedronGeometry(.52, 0), e); o.scale.set(.7, 1.15, .7); o.renderOrder = 1000; BEACON.add(o); scene.add(BEACON); }
  const on = GOAL && !PUB.inside && S.mode === 'play'; BEACON.visible = !!on; if (!on) return;
  const d = Math.hypot(GOAL.x - player.x, GOAL.z - player.z); if (d < 2.5) { BEACON.visible = false; return; }
  BEACON.position.set(GOAL.x, 2.3 + Math.sin(t * 2.2) * .08, GOAL.z); BEACON.scale.setScalar(.38); BEACON.rotation.y = t * 1.4;
}

/* ---------- the way there: a walking graph of every street, lane and footpath, and A* across it, so the minimap
   can draw the actual route to wherever the case leads next instead of a bee-line through buildings ---------- */
const RG = { x: [], z: [], adj: [], grid: new Map() };
function routeGraph(data) {
  const id = new Map(), key = (x, z) => Math.round(x * 2) + ',' + Math.round(z * 2);
  const node = (x, z) => { const k = key(x, z); let i = id.get(k); if (i === undefined) { i = RG.x.length; id.set(k, i); RG.x.push(x); RG.z.push(z); RG.adj.push([]);
      const g = Math.floor(x / 20) + ',' + Math.floor(z / 20); if (!RG.grid.has(g)) RG.grid.set(g, []); RG.grid.get(g).push(i); } return i; };
  for (const [P, t] of data.r) { if (P.length < 2 || /motorway|steps_no/.test(t)) continue;
    let prev = node(P[0][0], P[0][1]);
    for (let k = 1; k < P.length; k++) { const [ax, az] = P[k - 1], [bx, bz] = P[k], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / 15));
      for (let j = 1; j <= n; j++) { const cur = node(ax + (bx - ax) * j / n, az + (bz - az) * j / n); if (cur !== prev) { const d = L / n; RG.adj[prev].push(cur, d); RG.adj[cur].push(prev, d); } prev = cur; } } }
}
function rgNearest(x, z) { let best = -1, bd = 1e9; const cx = Math.floor(x / 20), cz = Math.floor(z / 20);
  for (let r = 0; r < 6 && best < 0; r++) for (let i = cx - r; i <= cx + r; i++) for (let j = cz - r; j <= cz + r; j++) { if (Math.max(Math.abs(i - cx), Math.abs(j - cz)) !== r) continue; const l = RG.grid.get(i + ',' + j); if (l) for (const n of l) { const d = Math.hypot(RG.x[n] - x, RG.z[n] - z); if (d < bd) { bd = d; best = n; } } }
  return best; }
function rgPath(sx, sz, tx, tz) {
  const a = rgNearest(sx, sz), b = rgNearest(tx, tz); if (a < 0 || b < 0) return null; if (a === b) return [[sx, sz], [tx, tz]];
  const N = RG.x.length, g = new Float64Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), done = new Uint8Array(N), H = [];
  const h = n => Math.hypot(RG.x[n] - RG.x[b], RG.z[n] - RG.z[b]);
  const push = (f, n) => { H.push([f, n]); let i = H.length - 1; while (i) { const p = (i - 1) >> 1; if (H[p][0] <= H[i][0]) break; [H[p], H[i]] = [H[i], H[p]]; i = p; } };
  const pop = () => { const top = H[0], last = H.pop(); if (H.length) { H[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < H.length && H[l][0] < H[m][0]) m = l; if (r < H.length && H[r][0] < H[m][0]) m = r; if (m === i) break; [H[m], H[i]] = [H[i], H[m]]; i = m; } } return top; };
  g[a] = 0; push(h(a), a); let it = 0;
  while (H.length && it++ < 60000) { const [, n] = pop(); if (done[n]) continue; done[n] = 1; if (n === b) break;
    const ad = RG.adj[n]; for (let k = 0; k < ad.length; k += 2) { const m = ad[k], ng = g[n] + ad[k + 1]; if (ng < g[m]) { g[m] = ng; from[m] = n; push(ng + h(m), m); } } }
  if (from[b] < 0) return null;
  const out = [[tx, tz]]; for (let n = b; n >= 0; n = from[n]) out.push([RG.x[n], RG.z[n]]); out.push([sx, sz]); return out.reverse();
}
let ROUTE = null, routeAt = null, routeT = 0;
function autoGoal() {
  if (S.mode !== 'play' && S.mode !== 'panel') return null;
  if (!S.clues.brief) { const m = markers.find(q => q.n === 1); return m ? m.g.position : null; }
  if (!S.clues.receipt || !S.noteSolved) { const m = markers.find(q => q.n !== 1 && q.ring.visible); if (m) return m.g.position; }
  if (S.interview !== 'done') return vera.g.position;
  return null;
}
function updateRoute(dt) {
  if (!GOAL && !S.pub && !(S.noteSolved && S.interview === 'done')) { const a = autoGoal(); if (a) GOAL = new THREE.Vector3(a.x, 0, a.z); }
  if (GOAL && !S.pub && !(S.noteSolved && S.interview === 'done')) { const a = autoGoal(); if (a && (Math.abs(a.x - GOAL.x) > .5 || Math.abs(a.z - GOAL.z) > .5)) GOAL = new THREE.Vector3(a.x, 0, a.z); }
  routeT -= dt; if (!GOAL || PUB.inside) { ROUTE = null; return; }
  const moved = !routeAt || Math.hypot(player.x - routeAt[0], player.z - routeAt[1]) > 6 || routeAt[2] !== GOAL.x || routeAt[3] !== GOAL.z;
  if (!moved || routeT > 0) return; routeT = .6; routeAt = [player.x, player.z, GOAL.x, GOAL.z];
  ROUTE = rgPath(player.x, player.z, GOAL.x, GOAL.z);
}

/* ---------- fingerposts on the street corners, black and white with a ball finial, pointing the way to the sights ---------- */
function fingerposts(data) {
  const T = []; const P = id => PLACES.find(p => p.id === id);
  const add = (n, at) => { if (at) T.push([n, at[0], at[1]]); };
  const tw = P('tower'), pr = P('pier'), pv = P('pav'), ch = P('church');
  add('CLOCK TOWER', tw && [tw.x, tw.z]); add('PALACE PIER', pr && [pr.x, pr.z]); add('ROYAL PAVILION', pv && [pv.x, pv.z]); add('CHURCHILL SQ.', ch && [ch.x, ch.z]);
  add('THEATRE ROYAL', LANDMARK.theatre); add('TOWN HALL', LANDMARK.townhall); add('WEST PIER', WESTPIER); add('THE LANES', [lanesTarget.x, lanesTarget.z + 20]);
  const names = T.map(t => t[0]);
  const tex = canvasTex(512, 64 * names.length, (c, w, h) => names.forEach((n, i) => { const y = i * 64; c.fillStyle = '#f2efe6'; c.fillRect(0, y, w, 64); c.strokeStyle = '#111'; c.lineWidth = 4; c.strokeRect(4, y + 4, w - 8, 56);
    c.fillStyle = '#111'; c.font = 'bold 36px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n, w / 2, y + 34, w - 40); }));
  const armM = toon(0xffffff, { map: tex }), blk = toon(0x141414), wht = toon(0xf2efe6);
  // corners where differently named streets meet
  const cnt = new Map(); for (const [Pp, t, nm] of data.r) { if (!nm || Pp.length < 2 || !/primary|secondary|tertiary|residential|unclassified|trunk|pedestrian|living/.test(t)) continue;
    for (const q of [Pp[0], Pp[Pp.length - 1]]) { const k = Math.round(q[0]) + ',' + Math.round(q[1]); if (!cnt.has(k)) cnt.set(k, { x: q[0], z: q[1], n: new Set() }); cnt.get(k).n.add(nm); } }
  const J = [...cnt.values()].filter(j => j.n.size >= 2 && inBound(j.x, j.z) && T.some(t => Math.hypot(t[1] - j.x, t[2] - j.z) < 520));
  J.sort((a, b) => Math.hypot(a.x - 150, a.z - 150) - Math.hypot(b.x - 150, b.z - 150));
  const picked = []; for (const j of J) { if (picked.length >= 22) break; if (picked.some(p => Math.hypot(p.x - j.x, p.z - j.z) < 70)) continue;
    let spot = null; for (let r = 5; r <= 11 && !spot; r += 1.5) for (let a = 0; a < 6.28 && !spot; a += .5) { const x = j.x + Math.cos(a) * r, z = j.z + Math.sin(a) * r; if (!blockedPt(x, z) && !onRoad(x, z, .8) && !blockedPt(x + .7, z) && !blockedPt(x - .7, z) && !blockedPt(x, z + .7) && !blockedPt(x, z - .7) && !occupied.some(([ox, oz, rr]) => Math.hypot(x - ox, z - oz) < rr + .5)) spot = [x, z]; }
    if (spot) picked.push({ x: spot[0], z: spot[1] }); }
  const G = new THREE.Group(); scene.add(G);
  for (const f of picked) { const g = new THREE.Group(); g.position.set(f.x, 0, f.z); G.add(g);
    const A = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
    A(new THREE.CylinderGeometry(.09, .12, 3.4, 10), blk, 0, 1.7, 0); A(new THREE.CylinderGeometry(.17, .2, .35, 10), blk, 0, .17, 0); A(new THREE.SphereGeometry(.12, 10, 8), wht, 0, 3.5, 0);
    for (const yy of [2.1, 3.25]) A(new THREE.CylinderGeometry(.12, .12, .06, 10), wht, 0, yy, 0);
    // up to three arms, each to a different sight, nearest first, spread so they don't overlap
    const tg = T.map((t, i) => ({ i, d: Math.hypot(t[1] - f.x, t[2] - f.z), a: Math.atan2(t[2] - f.z, t[1] - f.x) })).filter(t => t.d > 25).sort((p, q) => p.d - q.d);
    const arms = []; for (const t of tg) { if (arms.length >= 3) break; if (arms.some(o => Math.abs(Math.atan2(Math.sin(o.a - t.a), Math.cos(o.a - t.a))) < .5)) continue; arms.push(t); }
    arms.forEach((t, k) => { const arm = new THREE.Group(); arm.position.set(0, 2.95 - k * .3, 0); arm.rotation.y = -t.a; g.add(arm);
      const bx = new THREE.BoxGeometry(1.35, .24, .05), uv = bx.attributes.uv; const v0 = 1 - (t.i + 1) / names.length + .004, v1 = 1 - t.i / names.length - .004;
      for (let q = 0; q < uv.count; q++) uv.setY(q, uv.getY(q) > .5 ? v1 : v0);
      const m = new THREE.Mesh(bx, [blk, blk, blk, blk, armM, armM]); m.position.set(.78, 0, 0); arm.add(m);
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0, .17, .1, 3), blk); tip.rotation.z = -Math.PI / 2; tip.rotation.y = 0; tip.scale.set(1, .5, 1); tip.position.set(1.5, 0, 0); arm.add(tip); });
    circles.push([f.x, f.z, .22]); }
  window.__posts = picked;
}

/* ---------- case state ---------- */
const S = { mode: 'title', clues: {}, interview: null, score: 0, noteSolved: false, lanes: false, pub: false, knocked: false, teaQuest: false, tea: false, tramp: false, pav: {}, ch2done: false, items: {} };
let GOAL = null;      // where the green arrow points: the pub, then the chip stand
const CLUES = {
  brief: { name: 'The Brief (deceased)', text: 'Forty pages. Every requirement met, every stakeholder delighted, every box ticked. On time, under budget, a day early. Cause of death: somebody killed it.' },
  receipt: { name: 'Pub receipt', text: 'The Quiet Man, West Street. 2 × pint of bitter, saloon bar, 23:41. The suspect stopped for a drink before killing the brief. And stood a round for somebody else.' },
  note: { name: 'Torn note (green ink)', text: '“The brief never stood a chance. Drinks after. The usual place. — G.”' }
};
function objectives() {
  const o = [];
  o.push(['Examine the victim at the Clock Tower', !!S.clues.brief]);
  if (S.clues.brief) {
    o.push(['Search the scene for more evidence', S.clues.receipt && S.noteSolved]);
    o.push(['Question Vera, the flower seller', S.interview === 'done']);
  }
  if (S.noteSolved && S.interview === 'done') o.push(['Find The Quiet Man on West Street', !!S.pub]);
  if (S.pub) o.push(['Find the fish & chip stand on the Palace Pier', S.lanes]);
  if (S.lanes) o.push(['Knock at the green door, Meeting House Lane', S.knocked]);
  if (S.knocked) o.push(['Ask the man in the doorway what he saw', S.tramp]);
  if (S.teaQuest) o.push(['Fetch him a cup of tea from the stall outside the Theatre Royal', S.tea || S.tramp]);
  if (S.tramp) { const n = Object.keys(S.pav).length; o.push([`Search the Pavilion gardens for clues (${n}/3)`, n >= 3]); }
  if (S.ch2done) { const n = CH3.dragons ? CH3.dragons.filter(d => d.state === d.goal).length : 0; o.push([CH3.solved ? 'Turn the dragons to face the stables' : `Turn the dragons to face the stables (${n}/4)`, CH3.solved]); }
  if (CH3.opened) o.push(['Go down the hidden stair', !!S.tunnel]);
  if (S.tunnel) o.push(['Untie the woman in the tunnel', !!S.irisFree]);
  if (S.irisFree) { const n = S.tsearch ? Object.keys(S.tsearch).length : 0; o.push([`Search the room (${n}/3)`, !!S.items.tarot]); }
  if (S.items.tarot) o.push(['Find Madame Zara under the seafront arches', !!S.zara]);
  if (S.zara) o.push(['Look at the drawing on Zara’s wall', !!S.sketch]);
  if (S.sketch) o.push(['Find the man in the sketch at the Regent ballroom', !!S.regent]);
  if (S.regent) o.push(['Find him on the Churchill Square site', !!S.overheard]);
  if (S.overheard) o.push(['Stop Grimsby & Grime', !!S.grimeDone]);
  if (S.grimeDone) o.push(['Chase him up the steel frame', !!S.top]);
  if (S.top) o.push(['Talk to him at the top', !!S.caseClosed]);
  $('obj').innerHTML = "<b>Someone's Killed the Brief</b><ul>" + o.map(([t, d]) => `<li class="${d ? 'done' : ''}">${t}</li>`).join('') + `</ul><div class="cluecount">Clues <span>${Object.keys(S.clues).length} / 3</span></div>`;
  $('clues').textContent = Object.keys(S.clues).length + ' / 3';
}
function addClue(k) { S.clues[k] = true; bookFlash = 3.5; objectives(); markers.forEach(m => { if (m.n === { brief: 1, receipt: 2, note: 3 }[k]) m.ring.visible = false; }); }

const panel = $('panel'), pc = $('pc');
function openPanel(html) { document.body.classList.add('modal'); pc.innerHTML = html; panel.classList.remove('hide'); S.mode = 'panel'; try { document.exitPointerLock(); } catch { } keys.clear(); }
function closePanel() { document.body.classList.remove('modal'); panel.classList.add('hide'); S.mode = 'play'; lockPointer(); }
function evidenceCard(k, extra = '') {
  sfx('camera', .35);
  openPanel(`<h2>${CLUES[k].name}</h2><div class="doc"><span class="stamp">EVIDENCE</span><p>${CLUES[k].text}</p>${extra}</div><div class="row"><button class="btn" id="ok">Back to the streets</button></div>`);
  $('ok').onclick = closePanel; $('ok').focus();
}
interact.push(
  { x: 6.6, z: 10.6, label: 'Examine the victim', use() { if (!S.clues.brief) { addClue('brief'); narrate(['brief1', 'brief2']); } evidenceCard('brief', '<p style="font-size:14px;color:#555">Paper-clipped at the corner. A beer ring on page one. Not a single tracked change.</p>'); } },
  { x: 10.2, z: 9.0, label: 'Pick up the receipt', use() { if (!S.clues.receipt) { addClue('receipt'); narrate(['receipt1', 'receipt2']); } evidenceCard('receipt'); } },
  { x: 3.4, z: 12.2, label: 'Gather the torn scraps', use() { if (S.noteSolved) return evidenceCard('note'); puzzle(); } },
  { x: -8, z: -6, r: 3.2, label: 'Talk to Vera', use() { talk(); } }
);
// the fish and chip man on the pier; the middleman's trail ends here in a later chapter, for now he just serves
interact.push({ get x() { return PIER_CHIPS ? PIER_CHIPS.fx : 1e6; }, get z() { return PIER_CHIPS ? PIER_CHIPS.fz : 1e6; }, r: 3.4, get label() { return S.pub && !S.lanes ? 'Ask the fish and chip man about the green scarf' : 'Talk to the fish and chip man'; },
  use() {
    if (S.pub && !S.lanes) { say(['c_d1', 'c_1', 'c_3', 'c_2', 'f_d2', 'c_d2']).then(() => {
      openPanel(`<div style="text-align:center"><div style="display:inline-block;background:#73956F;color:#1b1b1b;padding:26px 34px;border-radius:6px;transform:rotate(-2deg);box-shadow:8px 10px 0 #000;text-align:left;min-width:min(420px,80vw)">${G_IMG(64, 'black')}<div style="margin-top:6px">Designer · Illustrator · Builder of Things</div><div style="margin-top:14px;font-size:14px">“I don't kill briefs. I just do them properly.”</div><div style="margin-top:10px;font-size:13px">The green door, Meeting House Lane. Knock twice.</div></div><p style="margin:22px 0 0">Left on the counter between the salt and the vinegar. The Middleman had kept his mouth shut. The fryer hadn't: back to his studio, up the Lanes, Meeting House Lane, the green door.</p><div class="row" style="justify-content:center;margin-top:16px"><button class="btn" id="ok">Pocket the card</button></div></div>`);
      $('ok').onclick = () => { closePanel(); setTimeout(endCard, 200); }; }); return; }
    openPanel(`<h2>Fish &amp; Chips</h2><p style="margin:4px 0 0;color:var(--grey)">Palace Pier, the stand by the wheel</p><p class="who">Fryer</p><p class="line">“Cod and chips, guv? Fryer's hot and the vinegar's free. You look like a man who's not eaten since Tuesday.”</p><div class="row" style="margin-top:20px"><button class="btn" id="ok">Not now</button></div>`); $('ok').onclick = closePanel; $('ok').focus(); } });
// the pub: in through the front door, the barman, the man in the corner, and out again
interact.push(
  { get x() { return QUIET ? QUIET.door[0] : 1e6; }, get z() { return QUIET ? QUIET.door[1] : 1e6; }, r: 3, label: 'Go into The Quiet Man', use() { enterPub(); } },
  { x: PUB_IN.x, z: PUB_IN.z + PUB_IN.D / 2 - .6, r: 2.4, label: 'Step back out onto West Street', use() { leavePub(); } },
  { x: PUB_IN.x + 2.2, z: PUB_IN.z - 1.6, r: 2.6, label: 'Talk to the barman', use() {
    const lead = S.noteSolved && S.interview === 'done';
    const line = S.pub ? '“You put him on my floor. He’ll sit there till closing, I expect. Mind the step on your way out.”' : lead ? '“Two pints at twenty to twelve? Bitter, saloon bar. That was him in the corner, and a tall fella in a green scarf with a sketchbook. Don’t start anything in here, detective.”' : '“What’ll it be? Bitter’s good tonight. Fire’s lit.”';
    narrate([S.pub ? 'b_3' : lead ? 'b_2' : 'b_1']);
    openPanel(`<h2>The barman</h2><p style="margin:4px 0 0;color:var(--grey)">The Quiet Man, West Street</p><p class="line">${line}</p><div class="row" style="margin-top:20px"><button class="btn" id="ok">Right</button></div>`); $('ok').onclick = closePanel; $('ok').focus(); } },
  { get x() { return PUB.manPos && !S.pub && !fight ? PUB.manPos[0] : 1e6; }, get z() { return PUB.manPos ? PUB.manPos[1] : 1e6; }, r: 3, get label() { return S.noteSolved && S.interview === 'done' ? 'Have a word with the man in the corner' : 'The man in the corner'; }, use() {
    if (!(S.noteSolved && S.interview === 'done')) { toast('He doesn’t look up from his pint. You’ve got nothing on him. Yet.'); return; }
    if (!fight) middlemanTalk(); } }
);
function puzzle() {
  const lines = ['The brief never', 'stood a chance.', 'Drinks after.', 'The usual place. — ' + G_IMG(26)];
  let order = [2, 0, 3, 1], sel = null;
  const draw = () => {
    openPanel(`<h2>Four scraps of paper</h2><p style="margin:8px 0 0">Click two strips to swap them until the note reads right.</p><div class="strips">${order.map((k, i) => `<button class="strip${sel === i ? ' sel' : ''}" data-i="${i}">${lines[k]}</button>`).join('')}</div><div class="row"><button class="btn ghost" id="ok">Leave it for now</button></div>`);
    pc.querySelectorAll('.strip').forEach(b => b.onclick = () => {
      const i = +b.dataset.i;
      if (sel === null) sel = i; else { [order[sel], order[i]] = [order[i], order[sel]]; sel = null; }
      if (order.join() === '0,1,2,3') { S.noteSolved = true; addClue('note'); evidenceCard('note', '<p style="font-family:Caveat,cursive;font-size:30px;color:#1d7f45;margin:8px 0 0">— ' + G_IMG(40) + '</p>'); narrate(['note1']); checkLead(); }
      else draw();
    });
    $('ok').onclick = closePanel;
  };
  draw();
}
const Q = [
  { q: 'q1', a: 'a1', right: 'truth', ok: ['q1ok', 'q1okv'], bad: 'q1bad' },
  { q: 'q2', a: 'a2', right: 'lie', ev: 'receipt', ok: ['q2ok', 'q2okv'], bad: 'q2bad' },
  { q: 'q3', a: 'a3', right: 'doubt', ok: ['q3ok', 'q3okv'], bad: 'q3bad' }
];
function talk() {
  if (S.interview === 'done') return narrate(['vdone1', 'vdone2']);
  if (!S.clues.brief) return narrate(['vwait']);
  S.interview = 0; S.score = 0; ask();
}
function ask() {
  const q = Q[S.interview];
  openPanel(`<h2>Questioning Vera Pike</h2><p style="margin:4px 0 0;color:var(--grey)">Flower seller, Clock Tower pitch, 31 years</p><p class="who">You</p><p class="line">“${L(q.q)}”</p><p class="who">Vera</p><p class="line">“${L(q.a)}”</p><p style="margin:16px 0 0;color:var(--grey)">Is she telling the truth?</p><div class="choices"><button class="btn" data-c="truth">1 · Truth</button><button class="btn" data-c="doubt">2 · Doubt</button><button class="btn" data-c="lie">3 · Lie</button></div>`);
  narrate([q.q, q.a]);
  pc.querySelectorAll('[data-c]').forEach(b => b.onclick = () => choose(b.dataset.c));
}
function choose(c) {
  const q = Q[S.interview];
  if (c === 'lie') {
    const have = Object.keys(S.clues);
    pc.querySelector('.choices').outerHTML = `<p style="margin:16px 0 0">Prove it. Pick the evidence:</p><div class="ev">${have.map(k => `<button class="btn ghost" data-e="${k}">${CLUES[k].name}</button>`).join('')}<button class="btn ghost" data-e="none">Never mind</button></div>`;
    pc.querySelectorAll('[data-e]').forEach(b => b.onclick = () => b.dataset.e === 'none' ? ask() : result(q.right === 'lie' && b.dataset.e === q.ev));
    return;
  }
  result(c === q.right);
}
function result(good) {
  const q = Q[S.interview]; if (good) S.score++;
  openPanel(`<h2>${good ? 'Got her.' : 'She clams up.'}</h2>${good ? `<p class="who">You</p><p class="line">“${L(q.ok[0])}”</p><p class="who">Vera</p><p class="line">“${L(q.ok[1])}”</p>` : `<p class="who">Vera</p><p class="line">“${L(q.bad)}”</p>`}<div class="row" style="margin-top:20px"><button class="btn" id="ok">${S.interview < 2 ? 'Next question' : 'Close the notebook'}</button></div>`);
  narrate(good ? q.ok : [q.bad]);
  $('ok').onclick = () => { if (S.interview < 2) { S.interview++; ask(); } else { S.interview = 'done'; closePanel(); objectives(); checkLead(); } };
  $('ok').focus();
}
function checkLead() { objectives(); if (S.noteSolved && S.interview === 'done') { narrate(['lead1', 'lead2']); unlock('pub'); if (QUIET) GOAL = new THREE.Vector3(QUIET.door[0], 0, QUIET.door[1]); } }
/* ---------- the detective's pockets: every piece of evidence as a card, Tab to open, click one to look at it properly ---------- */
const ICONS = {};
function invIcon(k) {
  if (ICONS[k]) return ICONS[k]; const c = document.createElement('canvas'); c.width = c.height = 160; const g = c.getContext('2d');
  g.fillStyle = '#e8e1cf'; g.fillRect(0, 0, 160, 160); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#1d1d1d'; g.lineWidth = 4;
  const paper = (x, y, w, h, r = 0) => { g.save(); g.translate(x + w / 2, y + h / 2); g.rotate(r); g.fillStyle = '#f6f1e4'; g.fillRect(-w / 2, -h / 2, w, h); g.strokeRect(-w / 2, -h / 2, w, h); g.restore(); };
  const lines = (x, y, w, n, gap = 10) => { g.lineWidth = 2; g.beginPath(); for (let i = 0; i < n; i++) { g.moveTo(x, y + i * gap); g.lineTo(x + w * (i % 3 === 2 ? .6 : 1), y + i * gap); } g.stroke(); g.lineWidth = 4; };
  if (k === 'brief') { paper(38, 30, 80, 104, -.08); paper(44, 26, 80, 104, .04); lines(56, 52, 54, 6); g.strokeStyle = '#b3261e'; g.lineWidth = 7; g.beginPath(); g.moveTo(60, 60); g.lineTo(108, 118); g.moveTo(108, 60); g.lineTo(60, 118); g.stroke(); }
  else if (k === 'receipt') { paper(58, 20, 44, 120, .05); lines(66, 40, 28, 8); g.fillStyle = '#1d1d1d'; g.font = 'bold 12px Georgia'; g.fillText('2 × BITTER', 62, 132); }
  else if (k === 'note') { paper(34, 46, 92, 64, -.1); g.strokeStyle = '#1d7f45'; g.lineWidth = 3; g.beginPath(); g.moveTo(46, 70); g.bezierCurveTo(70, 60, 90, 84, 114, 66); g.moveTo(46, 86); g.bezierCurveTo(68, 80, 86, 98, 104, 86); g.stroke(); g.font = 'italic bold 22px Georgia'; g.fillStyle = '#1d7f45'; g.fillText('— G.', 80, 104); }
  else if (k === 'sketch') { paper(32, 28, 96, 108, .06); g.lineWidth = 3; g.beginPath(); for (const [cx, r] of [[80, 26], [50, 14], [110, 14]]) { g.moveTo(cx - r, 108); g.quadraticCurveTo(cx - r, 108 - r * 2, cx, 108 - r * 2.6); g.quadraticCurveTo(cx + r, 108 - r * 2, cx + r, 108); } g.stroke(); }
  else if (k === 'charcoal') { g.save(); g.translate(80, 80); g.rotate(-.6); g.fillStyle = '#151515'; g.fillRect(-46, -8, 40, 16); g.fillRect(4, -8, 44, 16); g.restore(); g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(80, 110, 40, 8, 0, 0, 7); g.fill(); }
  else if (k === 'wool') { g.strokeStyle = '#2f7a46'; g.lineWidth = 5; g.beginPath(); g.moveTo(30, 120); g.bezierCurveTo(60, 20, 90, 150, 110, 60); g.bezierCurveTo(120, 30, 140, 60, 132, 90); g.stroke(); }
  else if (k === 'tea') { g.fillStyle = '#f2efe6'; g.fillRect(52, 56, 52, 64); g.strokeRect(52, 56, 52, 64); g.strokeStyle = '#1f3a5c'; g.beginPath(); g.moveTo(50, 56); g.lineTo(106, 56); g.stroke(); g.strokeStyle = '#1d1d1d'; g.beginPath(); g.arc(110, 86, 14, -1.2, 1.2); g.stroke(); g.strokeStyle = 'rgba(80,80,80,.6)'; g.lineWidth = 3; g.beginPath(); for (const x0 of [64, 80, 94]) { g.moveTo(x0, 48); g.bezierCurveTo(x0 - 8, 36, x0 + 8, 28, x0, 16); } g.stroke(); }
  else if (k === 'tarot') { g.fillStyle = '#2a0f2e'; g.fillRect(48, 20, 64, 120); g.strokeStyle = '#d9b44a'; g.lineWidth = 4; g.strokeRect(52, 24, 56, 112); g.fillStyle = '#f2d45a'; g.font = '40px Georgia'; g.textAlign = 'center'; g.fillText('✦', 80, 92); g.font = 'bold 11px Georgia'; g.fillText('THE STAR', 80, 128); }
  else if (k === 'reading') { for (const [x, r] of [[34, -.2], [64, 0], [94, .2]]) { g.save(); g.translate(x + 16, 84); g.rotate(r); g.fillStyle = '#f2ead6'; g.fillRect(-16, -32, 32, 64); g.strokeStyle = '#2a0f2e'; g.strokeRect(-16, -32, 32, 64); g.restore(); } }
  ICONS[k] = c.toDataURL(); return ICONS[k];
}
function invItems() {
  const out = [];
  for (const k of Object.keys(S.clues)) out.push({ k, name: CLUES[k].name, text: CLUES[k].text });
  for (const c of PAVCLUES) if (S.pav[c.k]) out.push({ k: c.k, name: c.name, text: c.text });
  if (S.tea && !S.tramp) out.push({ k: 'tea', name: 'A mug of tea', text: 'From the stall outside the Theatre Royal. Tuppence. Hot enough to strip paint. For the old man in Meeting House Lane.' });
  if (S.items.tarot) out.push({ k: 'tarot', name: 'A tarot card', text: 'The Star. Hand-painted, dog-eared. On the back, in purple ink: Madame Zara, Arch Seven, under the King’s Road.' });
  if (S.items.reading) out.push({ k: 'reading', name: 'Madame Zara’s reading', text: 'Death, the Hermit, the Tower. A brief killed beautifully; a man hiding from offers; a tower not yet built. Churchill Square.' });
  return out;
}
function notebook() {
  const it = invItems(); let sel = 0;
  const notes = [S.interview === 'done' ? `Vera Pike: tall man, green scarf, sketchbook. Went down West Street with a big fella in a bowler hat. (Read her right ${S.score}/3)` : '',
    S.tramp ? 'The old man in Meeting House Lane: the designer went to draw the Pavilion by moonlight.' : '', S.irisFree ? 'Iris Dove (double agent): Grimsby & Grime’s men held him in the Pavilion tunnel. He picked the lock with charcoal.' : ''].filter(Boolean);
  const render = () => { const c = it[sel];
    openPanel(`<h2>Evidence</h2><div class="nb" style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.2fr);gap:18px;align-items:start">
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:10px">${it.length ? it.map((c2, i) => `<button data-i="${i}" style="padding:6px;border:3px solid ${i === sel ? 'var(--green)' : '#000'};background:#e8e1cf;border-radius:6px;cursor:pointer;box-shadow:3px 4px 0 #000;text-align:center;font:600 12px/1.2 Georgia,serif;color:#1d1d1d"><img src="${invIcon(c2.k)}" style="width:100%;display:block;border-radius:3px"><div style="margin-top:5px">${c2.name}</div></button>`).join('') : '<p>No evidence yet.</p>'}</div>
      <div>${c ? `<div class="doc" style="margin-top:0"><span class="stamp">EVIDENCE</span><img src="${invIcon(c.k)}" style="width:140px;float:right;margin:0 0 8px 12px;border:2px solid #000"><p><b>${c.name}.</b></p><p>${c.text}</p></div>` : ''}
      ${notes.length ? `<div class="doc" style="transform:rotate(.6deg)"><span class="stamp">NOTES</span><ul>${notes.map(n => `<li class="g">${n}</li>`).join('')}</ul></div>` : ''}</div></div>
      <div class="row"><button class="btn" id="ok">Back to the streets</button></div>`);
    pc.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { sel = +b.dataset.i; sfx('type2', .3); render(); });
    $('ok').onclick = closePanel; };
  render();
}

function endCard() {
  // no card: the trail simply carries on. The compass swings to the green door and the next objective appears
  S.lanes = true; unlock('door'); if (GDOOR) GOAL = new THREE.Vector3(GDOOR.dx, 0, GDOOR.dz); objectives();
  narrate(['end1', 'end2']);
  toast('New lead: the green door, Meeting House Lane');
}

/* ---------- Chapter Two: the green door in Meeting House Lane, the old man in its doorway, a cup of tea from the stall outside the Theatre Royal,
   and whatever the designer left behind in the Pavilion gardens ---------- */
function laneWall(name, nearX, nearZ, minLen = 4, reach = 3.5) {
  let best = null;
  for (const s of solids) { const P = s.P; if (!P || P.length < 4 || s.lvl) continue; const ccw = area(P) > 0;
    for (let k = 0; k < P.length; k++) { const a = P[k], b = P[(k + 1) % P.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < minLen) continue;
      const ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len; let nx = uz, nz = -ux; if (!ccw) { nx = -nx; nz = -nz; }
      const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; if (streetName(mx + nx * reach, mz + nz * reach) !== name || blockedPt(mx + nx * 1.4, mz + nz * 1.4)) continue;
      if (occupied.some(([ox, oz, r]) => Math.hypot(mx - ox, mz - oz) < r + 1)) continue;
      const sc = Math.hypot(mx - nearX, mz - nearZ) - Math.min(len, 10) * .4; if (!best || sc < best.sc) best = { sc, mx, mz, nx, nz, ux: -nz, uz: nx, len }; } }
  return best;
}
function chapterTwo() {
  // ---- the green door: a narrow Georgian door, deep bottle green, a brass knocker, a fanlight, one step up
  const w = laneWall('Meeting House Lane', lanesTarget.x, lanesTarget.z + 30, 4, 2.6);
  if (w) {
    const ry = Math.atan2(w.nx, w.nz), F = new THREE.Group(); F.position.set(w.mx + w.nx * .02, 0, w.mz + w.nz * .02); F.rotation.y = ry; scene.add(F);
    const add = (geo, m, x, y, z, par = F) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; par.add(o); return o; };
    const green = toon(0x2f5a3c), cream = toon(0xe6e0d2), brass = toon(0xc9a24a), dark = toon(0x1a1a1a);
    add(new THREE.BoxGeometry(1.5, 2.75, .14), cream, 0, 1.38, .02);                       // the painted surround
    add(new THREE.BoxGeometry(1.1, 2.25, .08), green, 0, 1.28, .1);                        // the door
    for (const [y, h] of [[.62, .7], [1.72, .82]]) for (const x of [-.24, .24]) add(new THREE.BoxGeometry(.36, h, .03), toon(0x285034), x, y, .155);   // panels
    const kn = add(new THREE.TorusGeometry(.07, .016, 8, 16), brass, 0, 1.55, .17); add(new THREE.SphereGeometry(.03, 8, 6), brass, 0, 1.63, .16);
    add(new THREE.SphereGeometry(.03, 8, 6), brass, .4, 1.15, .17);                         // knob
    add(new THREE.BoxGeometry(.25, .05, .02), brass, 0, .95, .15);                          // letterbox
    const fan = add(new THREE.CylinderGeometry(.55, .55, .05, 20, 1, false, -Math.PI / 2, Math.PI), new THREE.MeshBasicMaterial({ color: 0x3a3a30 }), 0, 2.42, .1); fan.rotation.x = Math.PI / 2;
    add(new THREE.BoxGeometry(1.7, .16, .55), toon(0x8c8a84), 0, .08, .28);                // the step
    const num = canvasTex(64, 64, (c) => { c.fillStyle = '#2f5a3c'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#c9a24a'; c.font = 'bold 44px Georgia'; c.textAlign = 'center'; c.fillText('7', 32, 48); });
    const nm = new THREE.Mesh(new THREE.PlaneGeometry(.14, .14), new THREE.MeshBasicMaterial({ map: num })); nm.position.set(0, 2.0, .16); F.add(nm);
    // a lamp over it, the only light in the lane
    add(new THREE.BoxGeometry(.2, .3, .2), new THREE.MeshBasicMaterial({ color: 0xffe2a8 }), 0, 3.05, .3); add(new THREE.BoxGeometry(.05, .05, .35), dark, 0, 3.25, .15);
    const L = new THREE.PointLight(0xffd59a, 3, 7, 1.6); L.position.set(w.mx + w.nx * .8, 2.9, w.mz + w.nz * .8); scene.add(L);
    // the rest of the house: a narrow painted front three storeys high, the studio's big window lit behind the blind,
    // sash windows above, window boxes, a brass plate by the door, milk on the step and a bicycle against the wall
    { const rend = toon(0xd9d2c2), trim = toon(0xf0ebdf), glassD = toon(0x26292c), warm = new THREE.MeshBasicMaterial({ color: 0xf2cf86 });
      add(new THREE.BoxGeometry(6.4, 9.6, .06), rend, .3, 4.8, -.02);
      add(new THREE.BoxGeometry(6.6, .22, .3), trim, .3, 3.3, .1); add(new THREE.BoxGeometry(6.6, .35, .4), trim, .3, 9.5, .15);
      for (const sx of [-1, 1]) add(new THREE.BoxGeometry(.3, 9.6, .14), trim, .3 + sx * 3.2, 4.8, .05);
      // studio window: wide, many-paned, a blind half down and a drawing board leaning in the light
      add(new THREE.BoxGeometry(2.6, 2.2, .18), trim, 2.15, 1.65, .08); add(new THREE.PlaneGeometry(2.3, 1.9), warm, 2.15, 1.65, .18);
      for (let k = 1; k < 4; k++) add(new THREE.BoxGeometry(.04, 1.9, .05), trim, 2.15 - 1.15 + k * .575, 1.65, .2);
      add(new THREE.BoxGeometry(2.3, .04, .05), trim, 2.15, 1.95, .2);
      add(new THREE.PlaneGeometry(2.3, .7), toon(0xb8ab8c), 2.15, 2.25, .19);
      { const bd = add(new THREE.BoxGeometry(1.1, .8, .03), toon(0x3a3a3a), 2.4, 1.2, .1); bd.rotation.x = -.35; const leg = add(new THREE.BoxGeometry(.04, 1.4, .04), toon(0x3a3a3a), 1.7, .9, .12); leg.rotation.z = .25; }
      add(new THREE.BoxGeometry(2.8, .1, .35), trim, 2.15, .52, .2);
      // sash windows on the two floors above, one lit
      for (const [y, on] of [[5.0, true], [7.8, false]]) for (const x of [-1.6, 2.1]) { add(new THREE.BoxGeometry(1.25, 1.9, .12), trim, x, y, .06); add(new THREE.PlaneGeometry(1.0, 1.65), on && x > 0 ? warm : glassD, x, y, .13); add(new THREE.BoxGeometry(1.0, .05, .05), trim, x, y, .15); add(new THREE.BoxGeometry(.04, 1.65, .05), trim, x, y, .15);
        if (y < 6) { add(new THREE.BoxGeometry(1.2, .25, .3), toon(0x5a3e2c), x, y - 1.05, .25); for (let k = 0; k < 6; k++) add(new THREE.SphereGeometry(.08, 6, 5), toon(k % 2 ? 0xb3261e : 0x6a8a4a), x - .5 + k * .2, y - .87, .28); } }
      // brass plate by the door
      const plate = canvasTex(256, 128, (c, w, h) => { c.fillStyle = '#c9a24a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#7a5a20'; c.lineWidth = 6; c.strokeRect(6, 6, w - 12, h - 12); c.fillStyle = '#3a2a10'; c.textAlign = 'center'; c.font = 'bold 34px Georgia, serif'; c.fillText('G.', w / 2, 50); c.font = 'italic 20px Georgia, serif'; c.fillText('Design & Illustration', w / 2, 82); c.font = '16px Georgia, serif'; c.fillText('first floor · ring twice', w / 2, 108); });
      add(new THREE.PlaneGeometry(.42, .21), new THREE.MeshBasicMaterial({ map: plate, color: 0xdddddd }), -.95, 1.45, .17);
      // milk bottles and a boot scraper on the step; a bicycle leaning on the wall
      for (const x of [.45, .58]) { add(new THREE.CylinderGeometry(.045, .05, .22, 10), toon(0xeeeeea), x, .27, .42); add(new THREE.CylinderGeometry(.03, .03, .03, 8), toon(0xc9a24a), x, .39, .42); }
      add(new THREE.BoxGeometry(.3, .02, .06), toon(0x1a1a1a), -.6, .22, .5);
      { const bk = new THREE.Group(); bk.position.set(4.1, 0, .35); bk.rotation.z = .08; F.add(bk); for (const x of [-.55, .55]) { const wh = new THREE.Mesh(new THREE.TorusGeometry(.33, .025, 6, 20), toon(0x1a1a1a)); wh.position.set(x, .35, 0); bk.add(wh); }
        const fr = (ax, ay, bx, by) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, Math.hypot(bx - ax, by - ay)), toon(0x2f4a3c)); m.position.set((ax + bx) / 2, (ay + by) / 2, 0); m.rotation.z = Math.atan2(ax - bx, by - ay); bk.add(m); };
        fr(-.55, .35, -.05, .35); fr(-.05, .35, .35, .8); fr(-.55, .35, -.15, .85); fr(-.15, .85, .4, .8); fr(.4, .8, .55, .35); fr(-.05, .35, -.2, .9); fr(.35, .8, .38, 1.0);
        const sad = new THREE.Mesh(new THREE.BoxGeometry(.22, .05, .1), toon(0x3a2a20)); sad.position.set(-.2, .93, 0); bk.add(sad); const bar = new THREE.Mesh(new THREE.BoxGeometry(.04, .04, .45), toon(0x9a9a9a)); bar.position.set(.38, 1.02, 0); bk.add(bar); }
    }
    bakeStatic(F);
    GDOOR = { x: w.mx, z: w.mz, nx: w.nx, nz: w.nz, dx: w.mx + w.nx * 1.1, dz: w.mz + w.nz * 1.1 };
    occupied.push([w.mx, w.mz, 2.5]); circles.push([w.mx + w.nx * .3, w.mz + w.nz * .3, .7]);
    // ---- the old man in the next doorway along: sat on a folded sack, blanket over his knees, a tin mug by his boot
    const sx = w.mx + w.ux * 1.7 + w.nx * .5, sz = w.mz + w.uz * 1.7 + w.nz * .5;
    const t = toonPerson('trench', { seed: 4.4, noProp: true }); t.g.position.set(sx, 0, sz); t.g.rotation.y = ry; scene.add(t.g);
    t.hip.position.y = .14; t.baseHip = .14; t.legs.forEach((l, k) => l.h.rotation.set(-1.35, 0, (k ? -1 : 1) * .12));
    t.torso.rotation.set(-.12, 0, 0); t.head.rotation.set(.3, 0, 0); t.arms.forEach((a, k) => { a.sh.rotation.set(-.7, 0, (k ? -1 : 1) * .25); a.e.rotation.set(-.9, 0, 0); });
    const bl = new THREE.Mesh(new THREE.BoxGeometry(.75, .1, .8), toon(0x5c5348)); bl.position.set(0, .2, .38); t.g.add(bl);
    const sack = new THREE.Mesh(new THREE.BoxGeometry(.8, .08, .6), toon(0x8a7a5c)); sack.position.set(0, .04, 0); t.g.add(sack);
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(.05, .045, .1, 10), toon(0x9a9a9a)); mug.position.set(.45, .05, .75); t.g.add(mug);
    circles.push([sx + w.nx * .3, sz + w.nz * .3, .65]);
    FX.push(tt => { t.head.rotation.x = .3 + Math.sin(tt * .7) * .08; t.torso.scale.y = 1 + Math.sin(tt * 1.3) * .015; if (S.tea && !S.tramp) { t.arms[1].sh.rotation.x = -1.1; } });
    // a stub of candle in a jam jar beside him: the only light in the doorway, so he can be spotted from the lane
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, .14, 8), new THREE.MeshBasicMaterial({ color: 0xffd58a })); jar.position.set(-.45, .07, .55); t.g.add(jar);
    const cl = new THREE.PointLight(0xffb85a, 2.2, 5, 1.8); cl.position.set(sx + w.nx * .6, .5, sz + w.nz * .6); scene.add(cl); FX.push(tt => { cl.intensity = 2 + Math.sin(tt * 13) * .25 + Math.sin(tt * 7.3) * .2; });
    GDOOR.tx = sx + w.nx * .9; GDOOR.tz = sz + w.nz * .9; GDOOR.tramp = t;
  }
  // ---- the tea stall outside the Theatre Royal on New Road, catching the crowd from the gallery queue:
  // a green handcart with an urn, a tilt and a chalked price
  const tf = LANDMARK.theatreFront, ns = tf ? [tf.mx + tf.nx * 5 + tf.ux * (Math.min(tf.len, 44) / 2 + 3), tf.mz + tf.nz * 5 + tf.uz * (Math.min(tf.len, 44) / 2 + 3)] : roadPt.get('North Street');
  if (ns) { let spot = null;
    for (let r = 0; r < 16 && !spot; r += 1) for (let a = 0; a < 6.28 && !spot; a += .3) { const x = ns[0] + Math.cos(a) * r, z = ns[1] + Math.sin(a) * r;
      if (!blockedPt(x, z) && !onRoad(x, z, 1.2) && onRoad(x + Math.cos(a) * 3, z + Math.sin(a) * 3, 0) === false && !blockedPt(x + 1.2, z) && !blockedPt(x - 1.2, z) && !blockedPt(x, z + 1.2) && !blockedPt(x, z - 1.2)) spot = [x, z]; }
    if (!spot) spot = findFree(ns[0], ns[1]);
    const [x, z] = spot; let rd = 0, best = 1e9; for (let a = 0; a < 6.28; a += .2) { let d = 0; while (d < 15 && !onRoad(x + Math.cos(a) * d, z + Math.sin(a) * d, 0)) d += .5; if (d < best) { best = d; rd = a; } }
    const ry = Math.atan2(Math.cos(rd), Math.sin(rd)), G = new THREE.Group(); G.position.set(x, 0, z); G.rotation.y = ry; scene.add(G);
    const add = (geo, m, px, py, pz) => { const o = new THREE.Mesh(geo, m); o.position.set(px, py, pz); o.castShadow = true; G.add(o); return o; };
    const grn = toon(0x2f4a3a), wood = toon(0x6b5440), chrome = toon(0xc7c9cc);
    add(new THREE.BoxGeometry(1.6, .9, .8), grn, 0, .75, 0); add(new THREE.BoxGeometry(1.7, .06, .9), wood, 0, 1.22, 0);
    for (const sx of [-.6, .6]) { const wh = add(new THREE.TorusGeometry(.28, .05, 6, 16), toon(0x1a1a1a), sx, .3, .42); }
    add(new THREE.CylinderGeometry(.18, .2, .5, 14), chrome, -.4, 1.5, -.1); add(new THREE.SphereGeometry(.18, 12, 8), chrome, -.4, 1.75, -.1).scale.y = .5;
    for (let i = 0; i < 4; i++) add(new THREE.CylinderGeometry(.045, .04, .09, 10), toon(0xeeeae0), .1 + i * .13, 1.3, .2);
    for (const sx of [-.8, .8]) add(new THREE.CylinderGeometry(.025, .025, 1.3), wood, sx, 1.85, -.35);
    const tilt = canvasTex(256, 64, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#2f4a3a' : '#e8e2d2'; c.fillRect(i * 32, 0, 32, h); } });
    const tl = add(new THREE.PlaneGeometry(1.9, .9), toon(0xffffff, { map: tilt, side: THREE.DoubleSide }), 0, 2.45, -.05); tl.rotation.x = -1.2;
    const sign = canvasTex(256, 96, (c, w, h) => { c.fillStyle = '#1c1c1c'; c.fillRect(0, 0, w, h); c.fillStyle = '#efe9da'; c.font = 'bold 40px Georgia'; c.textAlign = 'center'; c.fillText('HOT TEA  2d', w / 2, 44); c.font = 'italic 24px Georgia'; c.fillText('& a warm', w / 2, 80); });
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(1.1, .42), new THREE.MeshBasicMaterial({ map: sign, color: 0xcccccc })); sg.position.set(0, .8, .41); G.add(sg);
    const v = toonPerson('lady', { seed: 31, noProp: true }); v.g.position.set(0, 0, -.85); G.add(v.g);
    FX.push(tt => { v.head.rotation.y = Math.sin(tt * .5) * .4; });
    circles.push([x, z, 1.1]);
    const fx = Math.sin(ry), fz = Math.cos(ry); TEA = { x, z, fx: x + fx * 1.4, fz: z + fz * 1.4 };
  }
  // ---- the Pavilion gardens: three things the designer left behind
  const rp = namedB.get('Royal Pavilion');
  if (rp) { const base = [rp[0] - 55, rp[1] - 70];
    const spots = [[0, 0], [9, 6], [-8, 9]].map(([dx, dz]) => findFree(base[0] + dx, base[1] + dz));
    const kinds = [
      ['sketch', 'A torn sketchbook page', 'Charcoal on cartridge paper: the domes of the Pavilion, drawn fast, from about here. Signed with a single G. The corner is torn away, as if he left in a hurry.'],
      ['charcoal', 'A stub of charcoal', 'Willow charcoal, snapped in two and trodden into the gravel. Somebody was drawing until they weren’t.'],
      ['wool', 'A thread of green wool', 'Caught on the bench arm. Green wool, the same as the scarf Vera described. Fresh: the rain hasn’t had it yet.']];
    spots.forEach(([x, z], i) => { const [k, name, text] = kinds[i]; const G = new THREE.Group(); G.position.set(x, 0, z); scene.add(G);
      if (k === 'sketch') { const tx = canvasTex(256, 320, (c, w, h) => { c.fillStyle = '#ece6d6'; c.fillRect(0, 0, w, h); c.strokeStyle = '#2a2a2a'; c.lineWidth = 3; c.beginPath(); for (const [cx, r] of [[128, 60], [60, 34], [196, 34]]) { c.moveTo(cx - r, 200); c.quadraticCurveTo(cx - r, 200 - r * 1.6, cx, 200 - r * 2.2); c.quadraticCurveTo(cx + r, 200 - r * 1.6, cx + r, 200); } c.moveTo(10, 200); c.lineTo(246, 200); c.stroke(); for (let k2 = 0; k2 < 9; k2++) { c.beginPath(); c.moveTo(20 + k2 * 26, 200); c.lineTo(20 + k2 * 26, 260); c.stroke(); } c.font = 'italic 28px Georgia'; c.fillStyle = '#2a2a2a'; c.fillText('G.', 200, 300); c.fillStyle = '#1b1b1b'; c.beginPath(); c.moveTo(w, 0); c.lineTo(w - 60, 0); c.lineTo(w, 50); c.fill(); });
        // his sketchbook, dropped open on the grass, and the torn-out pages blown about it
        const cover = new THREE.Mesh(new THREE.BoxGeometry(.62, .03, .44), toon(0x2a2624)); cover.position.y = .1; cover.rotation.y = .4; G.add(cover);
        for (const sd of [-1, 1]) { const pgL = new THREE.Mesh(new THREE.BoxGeometry(.29, .02, .41), toon(0xefe9dc)); pgL.position.set(Math.cos(.4) * sd * .15, .125, -Math.sin(.4) * sd * .15); pgL.rotation.set(0, .4, sd * -.06); G.add(pgL); }
        const pg = new THREE.Mesh(new THREE.PlaneGeometry(.42, .52), toon(0xffffff, { map: tx, side: THREE.DoubleSide })); pg.rotation.set(-Math.PI / 2, 0, -.5); pg.position.set(.75, .09, .35); G.add(pg);
        for (const [px, pz, r] of [[-.8, .5, 1.2], [.3, -.85, 2.2], [1.4, -.3, .7]]) { const tp = new THREE.Mesh(new THREE.PlaneGeometry(.3, .38), toon(0xefe9dc, { side: THREE.DoubleSide })); tp.rotation.set(-Math.PI / 2 + .12, 0, r); tp.position.set(px, .09, pz); G.add(tp); } }
      else if (k === 'charcoal') { for (const [a2, b2, r] of [[0, 0, .5], [.16, .1, 2.1]]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, .16, 8), toon(0x111111)); c.rotation.set(Math.PI / 2, 0, r); c.position.set(a2, .11, b2); G.add(c); }
        const sm = new THREE.Mesh(new THREE.CircleGeometry(.35, 16), new THREE.MeshBasicMaterial({ color: 0x151515, transparent: true, opacity: .55, depthWrite: false })); sm.rotation.x = -Math.PI / 2; sm.position.y = .085; sm.scale.set(1.4, .7, 1); G.add(sm);
        for (let q = 0; q < 6; q++) { const d2 = new THREE.Mesh(new THREE.PlaneGeometry(.06, .24), new THREE.MeshBasicMaterial({ color: 0x151515, transparent: true, opacity: .6, depthWrite: false })); d2.rotation.set(-Math.PI / 2, 0, q * 1.1); d2.position.set(Math.cos(q * 1.1) * .45, .086, Math.sin(q * 1.1) * .45); G.add(d2); } }
      else { const bn = bench(); G.add(bn); const wool = toon(0x2f8a4a);
        const th = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(.8, .52, .05), new THREE.Vector3(.9, .4, .12), new THREE.Vector3(.86, .25, .08), new THREE.Vector3(.95, .1, .2), new THREE.Vector3(1.2, .09, .5), new THREE.Vector3(1.5, .09, .45)]), 24, .02, 6), wool); G.add(th);
        const scrap = new THREE.Mesh(new THREE.BoxGeometry(.28, .025, .14), wool); scrap.position.set(.86, .55, .02); scrap.rotation.set(.3, .2, -.5); G.add(scrap); circles.push([x, z, .9]); }
      const ring = new THREE.Mesh(new THREE.RingGeometry(.45, .55, 32), new THREE.MeshBasicMaterial({ color: 0x73956f, transparent: true, opacity: .8, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = .1; ring.visible = false; G.add(ring); ring.scale.setScalar(1.6);
      FX.push(tt => { ring.visible = S.tramp && !S.pav[k]; ring.scale.setScalar(1.6 + Math.sin(tt * 3) * .1); });
      PAVCLUES.push({ k, name, text, x, z }); });
  }
}
function trampTalk() {
  if (S.tramp) { openPanel(`<h2>The old man</h2><p class="line">“Go on, then. Before the tea goes cold. Pavilion. Domes. Moonlight.”</p><div class="row" style="margin-top:20px"><button class="btn" id="ok">Right</button></div>`); $('ok').onclick = closePanel; $('ok').focus(); return; }
  if (S.tea) { say(['t_3', 't_4']).then(() => { S.tramp = true; S.tea = false; GOAL = new THREE.Vector3(PAVCLUES[0] ? PAVCLUES[0].x : 0, 0, PAVCLUES[0] ? PAVCLUES[0].z : 0); objectives(); toast('New lead: the Royal Pavilion gardens'); }); return; }
  const first = !S.met; S.met = true;
  (first ? say(['t_1']) : Promise.resolve()).then(() => {
    openPanel(`<h2>The old man</h2><p style="margin:4px 0 0;color:var(--grey)">Sat in a doorway in Meeting House Lane, a blanket over his knees</p>${S.teaQuest ? '<p class="line">“Tea, guv. The stall by the Theatre Royal. I’m not going anywhere.”</p>' : ''}<div class="choices">${S.teaQuest ? '' : '<button class="btn" data-q="ask">Seen a man in a green scarf? Sketchbook.</button>'}<button class="btn" data-q="leave">Leave him be</button></div>`);
    pc.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { closePanel(); if (b.dataset.q === 'ask') say(['t_2']).then(() => { S.teaQuest = true; unlock('tea'); if (TEA) GOAL = new THREE.Vector3(TEA.fx, 0, TEA.fz); objectives(); toast('Fetch a cup of tea from the stall outside the Theatre Royal, New Road'); }); });
  });
}
function pavilionClue(c) {
  S.pav[c.k] = true; bookFlash = 3.5; objectives();
  const n = Object.keys(S.pav).length, last = n >= 3;
  openPanel(`<h2>${c.name}</h2><p class="line">${c.text}</p><div class="row" style="margin-top:20px"><button class="btn" id="ok">${last ? 'Put it together' : 'Keep looking'}</button></div>`);
  $('ok').onclick = () => { closePanel(); if (!last) { const nx = PAVCLUES.find(q => !S.pav[q.k]); if (nx) GOAL = new THREE.Vector3(nx.x, 0, nx.z); return; }
    GOAL = null; say(['pv_1', 'pv_2']).then(() => { S.ch2done = true; if (CH3.wall) { const w = CH3.wall; GOAL = new THREE.Vector3(w.mx + w.nx * 4.6, 0, w.mz + w.nz * 4.6); } objectives(); toast('New lead: the drag marks round the north side of the Pavilion'); }); };
}
interact.push(
  { get x() { return GDOOR && S.lanes ? GDOOR.dx : 1e6; }, get z() { return GDOOR ? GDOOR.dz : 1e6; }, r: 2.4, get label() { return S.knocked ? 'Knock again' : 'Knock twice on the green door'; },
    use() { thud(true); setTimeout(() => thud(true), 330); setTimeout(() => { if (!S.knocked) { say(['k_1']).then(() => { S.knocked = true; if (GDOOR) GOAL = new THREE.Vector3(GDOOR.tx, 0, GDOOR.tz); objectives(); }); } else toast('Still nothing. The old man in the next doorway is watching you.'); }, 900); } },
  { get x() { return GDOOR && S.lanes ? GDOOR.tx : 1e6; }, get z() { return GDOOR ? GDOOR.tz : 1e6; }, r: 2.2, get label() { return S.tea ? 'Give the old man his tea' : 'Talk to the old man in the doorway'; },
    use() { if (!S.knocked) { toast('He pulls the blanket up and watches the green door. Knock first.'); return; } trampTalk(); } },
  { get x() { return TEA ? TEA.fx : 1e6; }, get z() { return TEA ? TEA.fz : 1e6; }, r: 2.6, get label() { return S.teaQuest && !S.tea && !S.tramp ? 'Buy a cup of tea (2d)' : 'The tea stall'; },
    use() { if (S.teaQuest && !S.tea && !S.tramp) { say(['s_1']).then(() => { S.tea = true; if (GDOOR) GOAL = new THREE.Vector3(GDOOR.tx, 0, GDOOR.tz); objectives(); toast('A mug of tea, steaming. Back to Meeting House Lane.'); }); }
      else toast('“Tea’s tuppence, love.” Not now, thanks.'); } },
  ...[0, 1, 2].map(i => ({ get x() { const c = PAVCLUES[i]; return c && S.tramp && !S.pav[c.k] ? c.x : 1e6; }, get z() { const c = PAVCLUES[i]; return c ? c.z : 1e6; }, r: 1.8, get label() { return 'Examine ' + (PAVCLUES[i] ? PAVCLUES[i].name.toLowerCase() : ''); }, use() { pavilionClue(PAVCLUES[i]); } })));

/* ======================================================================================================================
   CHAPTER THREE · THE DRAGONS' GAZE. Drag marks lead round the Pavilion to a blind arch watched by four bronze dragons.
   Turn them all to face the Dome (the Prince's stables) and the wall spins round, ridiculously, onto the old tunnel.
   Down in the tunnel: Miss Iris Dove, tied to a chair. The designer escaped and left her there (he had her down as
   a double agent; she was). She hands over the tarot card he dropped.
   CHAPTER FOUR · THE CARDS. Madame Zara, in her arch under the King's Road, reads your fortune and points you on.
   CHAPTER FIVE · THE MAN WHO KILLED THE BRIEF. The designer, sketching on the Churchill Square site at midnight.
   ====================================================================================================================== */
const CH3 = { ok: false, solved: false, opened: false, drag: [], room: null, iris: null, zara: null, g: null };
const TUN = { inside: false, X: 1700, Z: 1500, lights: [] };
function fanfare() { if (!AC) return; const t0 = AC.currentTime; [[523, 0], [659, .14], [784, .28], [1047, .42], [784, .66], [1047, .8]].forEach(([f, dt], i) => {
  const o = AC.createOscillator(), g = AC.createGain(); o.type = 'square'; o.frequency.value = f; g.gain.setValueAtTime(0, t0 + dt); g.gain.linearRampToValueAtTime(.08, t0 + dt + .02); g.gain.exponentialRampToValueAtTime(.001, t0 + dt + (i === 5 ? .9 : .22)); o.connect(g); g.connect(AC.destination); o.start(t0 + dt); o.stop(t0 + dt + 1); }); }
function rumble(sec) { if (!AC) return; const t0 = AC.currentTime, b = AC.createBuffer(1, AC.sampleRate * sec, AC.sampleRate), d = b.getChannelData(0); let v = 0; for (let i = 0; i < d.length; i++) { v = v * .98 + (Math.random() - .5) * .2; d[i] = v; }
  const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); f.type = 'lowpass'; f.frequency.value = 160; g.gain.setValueAtTime(.9, t0); g.gain.linearRampToValueAtTime(0, t0 + sec); s.buffer = b; s.connect(f); f.connect(g); g.connect(AC.destination); s.start(); }
function makeDragon() {
  const g = new THREE.Group(), stone = toon(0xddd6c6), bronze = toon(0x4f6b4a), gold = new THREE.MeshBasicMaterial({ color: 0xf2d45a });
  const A = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  A(new THREE.BoxGeometry(1, .9, 1), stone, 0, .45, 0); A(new THREE.BoxGeometry(1.15, .14, 1.15), stone, 0, .95, 0);
  const top = new THREE.Group(); top.position.y = 1.02; g.add(top); const T = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; top.add(o); return o; };
  const body = T(new THREE.SphereGeometry(.3, 14, 10), bronze, 0, .32, -.05); body.scale.set(.85, .8, 1.35);
  const neck = T(new THREE.CylinderGeometry(.1, .15, .5, 10), bronze, 0, .62, .28); neck.rotation.x = .6;
  const head = T(new THREE.BoxGeometry(.26, .24, .34), bronze, 0, .86, .45); T(new THREE.BoxGeometry(.18, .13, .24), bronze, 0, .8, .68);
  for (const s of [-1, 1]) { T(new THREE.SphereGeometry(.035, 8, 6), gold, s * .09, .93, .6); const h = T(new THREE.ConeGeometry(.04, .2, 6), bronze, s * .08, 1.05, .36); h.rotation.x = -.7;
    const w = T(new THREE.ConeGeometry(.22, .5, 3), bronze, s * .3, .55, -.1); w.rotation.z = s * -1.1; w.scale.z = .2; }
  for (const [x, z] of [[-.17, .2], [.17, .2], [-.17, -.28], [.17, -.28]]) T(new THREE.CylinderGeometry(.05, .06, .22, 6), bronze, x, .1, z);
  const tail = T(new THREE.TorusGeometry(.2, .05, 6, 14, Math.PI * 1.4), bronze, 0, .25, -.45); tail.rotation.y = Math.PI / 2;
  return { g, top, gold };
}

/* the Prince's stables (the Dome): stable doors along the wall that faces the gardens, a horse looking out, so the
   dragons have something you can actually see to point at */
const STABLE = { horse: null, at: null };
function buildStables(pc) {
  let poly = null; for (const [k, v] of namedPoly) if (/Corn Exchange|Brighton Dome/.test(k)) { poly = v; break; } if (!poly) return;
  const ccw = area(poly) > 0; let best = null;
  for (let k = 0; k < poly.length; k++) { const a = poly[k], b = poly[(k + 1) % poly.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 9) continue;
    const ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len; let nx = uz, nz = -ux; if (!ccw) { nx = -nx; nz = -nz; }
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; let clear = 0; for (const sx of [-3.5, 0, 3.5]) if (!blockedPt(mx + nx * 2.5 + ux * sx, mz + nz * 2.5 + uz * sx)) clear++;
    if (clear < 3) continue; const tp = Math.hypot(pc[0] - mx, pc[1] - mz) || 1, face = (nx * (pc[0] - mx) + nz * (pc[1] - mz)) / tp; const sc = face + Math.min(len, 20) * .01;
    if (!best || sc > best.sc) best = { sc, mx, mz, nx, nz, ux, uz }; }
  if (!best) return; const w = best;
  const G = new THREE.Group(); G.position.set(w.mx + w.nx * .06, 0, w.mz + w.nz * .06); G.rotation.y = Math.atan2(w.nx, w.nz); scene.add(G); STABLE.at = [w.mx + w.nx * 2.2, w.mz + w.nz * 2.2];
  const A = (geo, m, x, y, z, p = G) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; };
  const oak = toon(0x4a3322), door = toon(0x2f4a35), dark = new THREE.MeshBasicMaterial({ color: 0x050505 }), straw = toon(0xd8b65a), iron = toon(0x2a2a2a);
  for (const bx of [-3.2, 0, 3.2]) {
    A(new THREE.BoxGeometry(1.5, 2.3, .06), dark, bx, 1.15, .02);                       // the dark stall behind
    for (const s of [-1, 1]) A(new THREE.BoxGeometry(.16, 2.5, .16), oak, bx + s * .8, 1.25, .08);
    A(new THREE.BoxGeometry(1.76, .18, .18), oak, bx, 2.5, .08);                       // lintel
    if (bx !== 0) A(new THREE.BoxGeometry(1.44, .9, .05), door, bx, 1.83, .1);          // upper leaf shut on the empty stalls
    A(new THREE.BoxGeometry(1.44, 1.2, .07), door, bx, .62, .12);                       // the half-door
    const br = A(new THREE.BoxGeometry(.09, 1.6, .03), oak, bx, .62, .17); br.rotation.z = .78;
    A(new THREE.BoxGeometry(1.5, .08, .1), oak, bx, 1.24, .15);                         // the top rail you lean on
    A(new THREE.BoxGeometry(.12, .05, .05), iron, bx + .58, .75, .18);                  // bolt
  }
  // the sign board
  const tex = canvasTex(1024, 160, (c, cw, ch) => { c.fillStyle = '#1f3326'; c.fillRect(0, 0, cw, ch); c.strokeStyle = '#d9c48a'; c.lineWidth = 8; c.strokeRect(10, 10, cw - 20, ch - 20);
    c.fillStyle = '#efe2b8'; c.textAlign = 'center'; c.font = 'bold 66px Georgia, serif'; c.fillText('THE PRINCE’S STABLES', cw / 2, 100); c.font = 'italic 26px Georgia, serif'; c.fillText('Royal Mews · est. 1808', cw / 2, 140); });
  A(new THREE.BoxGeometry(6.4, 1.0, .08), new THREE.MeshToonMaterial({ map: tex, gradientMap: grad }), 0, 3.1, .1);
  // lantern on a bracket
  A(new THREE.BoxGeometry(.06, .06, .5), iron, 1.6, 2.75, .3); const lb = A(new THREE.BoxGeometry(.22, .3, .22), new THREE.MeshBasicMaterial({ color: 0xffd98a }), 1.6, 2.55, .5); A(new THREE.ConeGeometry(.18, .14, 4), iron, 1.6, 2.77, .5).rotation.y = Math.PI / 4;
  // hay, a trough, a bucket
  for (const [x, z, r] of [[-5.3, .9, .1], [-4.9, 1.9, -.25]]) { const b = A(new THREE.BoxGeometry(1.1, .5, .6), straw, x, .25, z); b.rotation.y = r; A(new THREE.BoxGeometry(1.12, .04, .62), toon(0x8a6a2a), x, .3, z).rotation.y = r; circles.push(localToWorld(G, x, z).concat(.7)); }
  A(new THREE.BoxGeometry(1.8, .45, .55), oak, 4.9, .23, .7); A(new THREE.BoxGeometry(1.6, .04, .4), toon(0x34484f), 4.9, .43, .7); circles.push(localToWorld(G, 4.4, .7).concat(.5), localToWorld(G, 5.4, .7).concat(.5));
  A(new THREE.CylinderGeometry(.18, .15, .32, 10), toon(0x5d5d5d), 3.7, .16, .9);
  // the horse: a chestnut with a white blaze, neck out over the half-door
  const H = new THREE.Group(); H.position.set(0, 1.3, .1); G.add(H); const coat = toon(0x6b3f24), mane = toon(0x1e1510), white = toon(0xeeeae0), eye = new THREE.MeshBasicMaterial({ color: 0x0a0a0a });
  const neck = A(new THREE.BoxGeometry(.42, .5, .9), coat, 0, .25, .2, H); neck.rotation.x = -.5;
  const head = new THREE.Group(); head.position.set(0, .55, .62); H.add(head);
  A(new THREE.BoxGeometry(.36, .42, .5), coat, 0, 0, 0, head); const muzzle = A(new THREE.BoxGeometry(.3, .3, .42), coat, 0, -.12, .38, head); muzzle.rotation.x = .25;
  A(new THREE.BoxGeometry(.12, .3, .02), white, 0, .02, .26, head).rotation.x = .25;  // blaze
  A(new THREE.BoxGeometry(.24, .08, .06), toon(0x3a2418), 0, -.24, .57, head);       // nose
  for (const s of [-1, 1]) { A(new THREE.SphereGeometry(.04, 8, 6), eye, s * .185, .06, .08, head); const ear = A(new THREE.ConeGeometry(.06, .2, 4), coat, s * .11, .3, -.12, head); ear.rotation.z = -s * .2; }
  A(new THREE.BoxGeometry(.08, .2, .6), mane, 0, .3, -.1, head); A(new THREE.BoxGeometry(.1, .14, .7), mane, 0, .5, .05, H).rotation.x = -.5;
  STABLE.horse = { H, head, G, snortT: 4 };
  FX.push(t => { const h = STABLE.horse; if (!h || PUB.inside) return; const wp = localToWorld(G, 0, .9), dx = player.x - wp[0], dz = player.z - wp[1], d = Math.hypot(dx, dz);
    let want = Math.sin(t * .4) * .25; if (d < 12) { const ang = Math.atan2(dx, dz) - G.rotation.y; want = Math.max(-.7, Math.min(.7, Math.atan2(Math.sin(ang), Math.cos(ang)))); }
    h.head.rotation.y += (want - h.head.rotation.y) * .05; h.head.rotation.x = Math.sin(t * .9) * .08 + (Math.sin(t * .23) > .92 ? .35 : 0); h.H.rotation.y = h.head.rotation.y * .4;
    h.snortT -= .016; if (h.snortT <= 0) { h.snortT = 6 + Math.random() * 8; if (d < 25) { sfxAt(Math.random() < .3 ? 'horse_whinny' : 'horse_snort', wp[0], wp[1], .7); h.head.rotation.x -= .3; } } });
}
function localToWorld(G, x, z) { const c = Math.cos(G.rotation.y), s = Math.sin(G.rotation.y); return [G.position.x + x * c + z * s, G.position.z - x * s + z * c]; }
function chapterThree() {
  // ---- the blind arch: the Pavilion wall that looks toward the Dome
  const pav = namedPoly.get('Royal Pavilion'), pc = namedB.get('Royal Pavilion'); if (!pav || !pc) return;
  let dome = null; for (const [k, v] of namedB) if (/Corn Exchange|Brighton Dome/.test(k)) { dome = v; break; } if (!dome) dome = [pc[0] - 80, pc[1] - 120];
  buildStables(pc);
  let tx = dome[0] - pc[0], tz = dome[1] - pc[1]; const tl = Math.hypot(tx, tz); tx /= tl; tz /= tl;
  const ccw = area(pav) > 0; let best = null;
  for (let k = 0; k < pav.length; k++) { const a = pav[k], b = pav[(k + 1) % pav.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 5) continue;
    const ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len; let nx = uz, nz = -ux; if (!ccw) { nx = -nx; nz = -nz; }
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; let clear = true; for (let r = 3; r < 16 && clear; r += .6) for (const s of [-4, -2, 0, 2, 4]) if (blockedPt(mx + nx * r + ux * s, mz + nz * r + uz * s) || pathNear(mx + nx * r + ux * s, mz + nz * r + uz * s, .2)) clear = false;
    if (!clear) continue; const sc = nx * tx + nz * tz + Math.min(len, 14) * .01; if (!best || sc > best.sc) best = { sc, mx, mz, nx, nz, ux, uz }; }
  if (!best) return; const w = { ...best, mx: best.mx + best.nx * 7.5, mz: best.mz + best.nz * 7.5 }, ry = Math.atan2(w.nx, w.nz);
  CH3.wall = w; CH3.ry = ry; CH3.domeDir = Math.atan2(tx, tz); CH3.pavDir = Math.atan2(pc[0] - w.mx, pc[1] - w.mz);
  const G = new THREE.Group(); G.position.set(w.mx + w.nx * .02, 0, w.mz + w.nz * .02); G.rotation.y = ry; scene.add(G);
  const cream = toon(0xece5d2), shade = toon(0xd2c9b3), A = (geo, m, x, y, z, p = G) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; };
  // frame: two piers and an ogee head
  for (const s of [-1, 1]) A(new THREE.BoxGeometry(.6, 4.4, .5), cream, s * 1.9, 2.2, .25);
  const og = new THREE.Shape(); og.moveTo(-2.2, 0); og.lineTo(2.2, 0); og.lineTo(2.2, 1.8); og.lineTo(-2.2, 1.8); og.lineTo(-2.2, 0);
  const hole = new THREE.Path(); hole.moveTo(-1.6, 0); hole.bezierCurveTo(-1.6, .9, -.3, .9, 0, 1.5); hole.bezierCurveTo(.3, .9, 1.6, .9, 1.6, 0); hole.lineTo(-1.6, 0); og.holes.push(hole);
  A(new THREE.ExtrudeGeometry(og, { depth: .5, bevelEnabled: false }), cream, 0, 3.4, 0);
  A(new THREE.ConeGeometry(.12, .7, 6), toon(0x8a7a50), 0, 5.5, .25);
  A(new THREE.BoxGeometry(5.2, 5.2, 3.4), cream, 0, 2.6, -1.7); A(new THREE.BoxGeometry(5.6, .3, 3.8), shade, 0, 5.3, -1.7);
  for (const sx2 of [-1, 1]) for (const sz2 of [-1, 1]) { A(new THREE.CylinderGeometry(.2, .2, .9, 8), cream, sx2 * 2.45, 5.8, -1.7 + sz2 * 1.5); A(new THREE.SphereGeometry(.28, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), cream, sx2 * 2.45, 6.25, -1.7 + sz2 * 1.5); }
  A(new THREE.CylinderGeometry(1.25, 1.35, .9, 16), cream, 0, 5.9, -1.7);
  A(new THREE.LatheGeometry([[0, 0], [1.2, 0], [1.55, .55], [1.45, 1.1], [.95, 1.75], [.3, 2.3], [0, 2.6]].map(([r2, y2]) => new THREE.Vector2(r2, y2)), 20), cream, 0, 6.35, -1.7);
  A(new THREE.ConeGeometry(.07, .9, 6), toon(0x8a7a50), 0, 9.3, -1.7);
  { const fx = w.mx, fz = w.mz, c = [[-2.7, -3.5], [2.7, -3.5], [2.7, .05], [-2.7, .05]].map(([a2, b2]) => [fx + w.ux * a2 + w.nx * b2, fz + w.uz * a2 + w.nz * b2]); addSolid(area(c) < 0 ? c.reverse() : c); }
  // behind the panel: a black void and the top of a stair going down
  A(new THREE.BoxGeometry(3.2, 4.9, .05), new THREE.MeshBasicMaterial({ color: 0x050505 }), 0, 2.45, .03);
  for (let k = 0; k < 4; k++) A(new THREE.BoxGeometry(2.6, .12, .28), toon(0x6a6660), 0, .3 - k * .14 + .3, .2 - k * .28 + .3).visible = true;
  // the panel itself, painted with a dragon, on a pivot down its middle
  const pan = new THREE.Group(); pan.position.set(0, 0, .3); G.add(pan); CH3.panel = pan;
  const pTex = canvasTex(256, 384, (c, w2, h) => { c.fillStyle = '#c9bea4'; c.fillRect(0, 0, w2, h); c.strokeStyle = '#8a7a5a'; c.lineWidth = 6; c.strokeRect(14, 14, w2 - 28, h - 28);
    c.strokeStyle = '#3f5a3c'; c.lineWidth = 7; c.beginPath(); c.moveTo(60, 300); c.bezierCurveTo(30, 200, 200, 230, 180, 140); c.bezierCurveTo(165, 80, 100, 90, 110, 60); c.stroke();
    c.fillStyle = '#3f5a3c'; c.beginPath(); c.moveTo(110, 60); c.lineTo(150, 40); c.lineTo(132, 72); c.fill(); c.fillStyle = '#d9b44a'; c.beginPath(); c.arc(128, 56, 5, 0, 7); c.fill();
    c.font = 'bold 20px Georgia, serif'; c.fillStyle = '#5a4a2a'; c.textAlign = 'center'; c.fillText('G. P. R.', w2 / 2, h - 30); });
  A(new THREE.BoxGeometry(3.2, 4.9, .14), [shade, shade, shade, shade, toon(0xffffff, { map: pTex }), toon(0xffffff, { map: pTex })], 0, 2.45, 0, pan);
  // the plaque
  const plq = canvasTex(768, 256, (c, w2, h) => { c.fillStyle = '#3b2a16'; c.fillRect(0, 0, w2, h); c.strokeStyle = '#ffd970'; c.lineWidth = 8; c.strokeRect(10, 10, w2 - 20, h - 20); c.lineWidth = 2; c.strokeRect(24, 24, w2 - 48, h - 48);
    c.fillStyle = '#ffe08a'; c.textAlign = 'center'; c.font = 'italic bold 46px Georgia, serif'; c.fillText('Where the Prince’s horses slept,', w2 / 2, 112); c.fillText('there my dragons keep their watch.', w2 / 2, 176); c.font = 'bold 26px Georgia, serif'; c.fillText('G. P. R.', w2 / 2, 222); });
  { const lec = new THREE.Group(); lec.position.set(0, 0, 6.2); lec.rotation.y = 0; G.add(lec);
    A(new THREE.BoxGeometry(.5, 1.0, .4), cream, 0, .5, 0, lec); const top = A(new THREE.BoxGeometry(1.5, .08, .6), shade, 0, 1.05, 0, lec); top.rotation.x = .5;
    const pl = A(new THREE.PlaneGeometry(1.35, .45), new THREE.MeshBasicMaterial({ map: plq }), 0, 1.095, .025, lec); pl.rotation.x = -(Math.PI / 2 - .5); }
  const L2W = (lx, lz) => [w.mx + w.nz * lx + w.nx * lz, w.mz - w.nx * lx + w.nz * lz];   // the folly's own frame: local x is (nz, -nx)
  CH3.plaque = L2W(0, 7.3); circles.push([...L2W(0, 6.2), .45]);
  // four dragons on plinths in an arc in front of the arch, each starting off looking the wrong way
  const goal = Math.round((CH3.domeDir - ry) / (Math.PI / 2));
  CH3.dragons = [-1.5, -.5, .5, 1.5].map((s, i) => { const d = makeDragon(); const x = w.mx + w.nx * (3.4 + Math.abs(s) * -.5) + w.ux * s * 2.4, z = w.mz + w.nz * (3.4 + Math.abs(s) * -.5) + w.uz * s * 2.4;
    d.g.position.set(x, 0, z); d.g.rotation.y = ry; scene.add(d.g); addSolid([[x - .55, z - .55], [x + .55, z - .55], [x + .55, z + .55], [x - .55, z + .55]]);
    const st = ((goal + [1, 2, 3, 1][i]) % 4 + 4) % 4; d.state = st; d.goal = ((goal % 4) + 4) % 4; d.cur = st * Math.PI / 2; d.x = x; d.z = z; d.top.rotation.y = d.cur;
    FX.push((t, dt) => { const target = d.state * Math.PI / 2; d.cur += (target - d.cur) * Math.min(1, (dt || .016) * 7); d.top.rotation.y = d.cur; d.gold.color.setHex(d.state === d.goal ? 0x3fd47a : 0xf2d45a); }); return d; });
  // spotlight-ish lamp on the arch so it reads at night
  const L = new THREE.PointLight(0xffd8a0, 6, 14, 1.5); L.position.set(w.mx + w.nx * 4, 4.5, w.mz + w.nz * 4); scene.add(L);
  // the door you step through, once open
  CH3.door = [w.mx + w.nx * 1.4, w.mz + w.nz * 1.4];
  // drag marks across the gravel, from the clue spot towards the arch
  // two heel-lines scuffed through the gravel, from the bench where the wool caught to the folly's door
  { const from = PAVCLUES.find(q => q.k === 'wool') || PAVCLUES[PAVCLUES.length - 1], tx2 = w.mx + w.nx * 2, tz2 = w.mz + w.nz * 2;
    if (from) { let path = rgPath(from.x, from.z, tx2, tz2); if (!path || path.length < 2) path = [[from.x, from.z], [tx2, tz2]];
      const DM = new THREE.Group(); scene.add(DM); const mm = new THREE.MeshBasicMaterial({ color: 0x1c1612, transparent: true, opacity: .55, depthWrite: false }), gm = new THREE.PlaneGeometry(.07, .62);
      for (let k = 1; k < path.length; k++) { const [ax, az] = path[k - 1], [bx, bz] = path[k], L = Math.hypot(bx - ax, bz - az); if (L < .2) continue; const dx = (bx - ax) / L, dz = (bz - az) / L;
        for (let t = 0; t < L; t += .7) { const x = ax + dx * t, z = az + dz * t; if (blockedPt(x, z)) continue; const wob = Math.sin((x + z) * 1.7) * .08;
          for (const sd of [-.19, .19]) { const m = new THREE.Mesh(gm, mm); m.rotation.set(-Math.PI / 2, 0, -Math.atan2(dx, dz) + wob); m.position.set(x - dz * sd, .07, z + dx * sd); DM.add(m); } } }
      DM.visible = false; FX.push(() => { DM.visible = !!S.tramp; }); CH3.drag = path; } }
  CH3.ok = true;
  buildTunnel(); zaraArch(); buildBallroom(); siteFinale(); streetStalls();
}
const lookingAt = (d) => { const h = CH3.ry + d.state * Math.PI / 2, df = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  if (df(h, CH3.domeDir) < Math.PI / 4 + .01) return 'towards the Dome, the Prince\u2019s old stables'; if (df(h, CH3.pavDir) < Math.PI / 4) return 'at the Pavilion';
  if (df(h, 0) < Math.PI / 4) return 'down towards the sea'; return 'off ' + compassName(h) + ', at nothing much'; };
const compassName = a => ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][((Math.round((Math.PI - a) / (Math.PI / 4)) % 8) + 8) % 8];
function turnDragon(d) {
  if (CH3.solved) return; d.state = (d.state + 1) % 4; sfx('stone' + (1 + (Math.random() * 6 | 0)), .9, .6); shake = .15; if (d.state === d.goal) setTimeout(() => sfx('bell', .25, 1.6), 250);
  if (CH3.dragons.every(q => q.state === q.goal)) { CH3.solved = true; setTimeout(openWall, 700); }
}
function openWall() {
  // stone grinding on an old pivot, dust everywhere, the whole wall turning, and a low brass sting as it settles
  if (SFX.wall_grind) sfx('wall_grind', 1); else rumble(2.6); shake = 1.2; setTimeout(() => sfx('noir_sting', .8), 2300);
  const P = CH3.panel, t0 = performance.now(), dust = [];
  const dT = canvasTex(64, 64, (c, w, h) => { const g = c.createRadialGradient(32, 32, 2, 32, 32, 30); g.addColorStop(0, 'rgba(220,210,190,.8)'); g.addColorStop(1, 'rgba(220,210,190,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
  const w = CH3.wall; for (let i = 0; i < 26; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: dT, transparent: true, depthWrite: false })); m.position.set(w.mx + w.nx * 1 + w.ux * (Math.random() - .5) * 4, Math.random() * 4, w.mz + w.nz * 1 + w.uz * (Math.random() - .5) * 4); m.userData.v = [w.nx * (1 + Math.random() * 2) + (Math.random() - .5), Math.random() * .6, w.nz * (1 + Math.random() * 2) + (Math.random() - .5)]; scene.add(m); dust.push(m); }
  FX.push(() => { const k = Math.min(1, (performance.now() - t0) / 2600); const e = k < 1 ? 1 - Math.pow(1 - k, 3) : 1; P.rotation.y = e * (Math.PI * 4.5);
    dust.forEach(m => { m.position.x += m.userData.v[0] * .016; m.position.y += m.userData.v[1] * .016; m.position.z += m.userData.v[2] * .016; m.scale.setScalar(1 + k * 3); m.material.opacity = Math.max(0, .9 - k); }); });
  setTimeout(() => { CH3.opened = true; GOAL = new THREE.Vector3(CH3.door[0], 0, CH3.door[1]); objectives(); say(['ch3_d2']); }, 2800);
}
/* the tunnel to the stables, under the gardens, and the little room at the end of it */
function buildTunnel() {
  const X = TUN.X, Z = TUN.Z, brick = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#5a3a2c'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) for (let x = ((y / 16) % 2) * 16; x < w + 32; x += 32) { const v = 70 + ((x * 7 + y * 3) % 30); c.fillStyle = `rgb(${v + 30},${v},${v - 15})`; c.fillRect(x - 15, y + 1, 30, 14); } });
  brick.wrapS = brick.wrapT = THREE.RepeatWrapping; brick.repeat.set(4, 2); const bm = toon(0xffffff, { map: brick, side: THREE.DoubleSide }), floorM = toon(0x4a4640), dark = toon(0x222222);
  const G = new THREE.Group(); G.position.set(X, 0, Z); scene.add(G); const A = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); G.add(o); return o; };
  const sol = (x0, z0, x1, z1) => { addSolid([[X + x0, Z + z0], [X + x1, Z + z0], [X + x1, Z + z1], [X + x0, Z + z1]]); solids[solids.length - 1].lvl = 'in'; };
  // the whole underground sits inside a dark shell, so no gap anywhere can ever show the sky
  { const sh = A(new THREE.BoxGeometry(10.4, 4.6, 34), new THREE.MeshBasicMaterial({ color: 0x0b0806, side: THREE.BackSide }), 0, 2.2, -1.6); sh.userData.noOutline = true; }
  // corridor 3.2 wide from z=+14 to z=-10, barrel vault; the room 8 x 7 beyond
  A(new THREE.PlaneGeometry(3.2, 24), floorM, 0, .01, 2).rotation.x = -Math.PI / 2;
  for (const s of [-1, 1]) A(new THREE.PlaneGeometry(24, 2.2), bm, s * 1.6, 1.1, 2).rotation.y = Math.PI / 2;
  const vg = new THREE.CylinderGeometry(1.6, 1.6, 24, 16, 1, true, -Math.PI / 2, Math.PI); vg.rotateX(-Math.PI / 2); A(vg, bm.clone(), 0, 2.2, 2).material.side = THREE.DoubleSide;
  A(new THREE.PlaneGeometry(3.2, 4), bm, 0, 2, 14).rotation.y = Math.PI;   // the end you came in by, with the stair: faces back down the tunnel
  // the vault is closed at both ends: a spandrel of brick between the arch and the room's taller ceiling, so no sky shows past the vault
  { const sp = new THREE.Shape(); sp.moveTo(-1.6, 0); sp.lineTo(-1.6, 1.8); sp.lineTo(1.6, 1.8); sp.lineTo(1.6, 0); sp.absarc(0, 0, 1.6, 0, Math.PI, false);
    const sg = new THREE.ShapeGeometry(sp, 16), sm = bm.clone(); sm.side = THREE.DoubleSide; A(sg, sm, 0, 2.2, -10); A(new THREE.CircleGeometry(1.62, 16, 0, Math.PI), sm, 0, 2.2, 13.98); }
  for (let k = 0; k < 6; k++) { const hgt = .22 * (6 - k); A(new THREE.BoxGeometry(2.8, hgt, .4), toon(0x6a6660), 0, hgt / 2, 13.6 - k * .4); }
  sol(-3, -10, -1.6, 14.5); sol(1.6, -10, 3, 14.5); sol(-3, 14, 3, 16);
  // the room
  A(new THREE.PlaneGeometry(8, 7), floorM, 0, .01, -13.5).rotation.x = -Math.PI / 2; A(new THREE.PlaneGeometry(8, 7), dark, 0, 4.0, -13.5).rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) { A(new THREE.PlaneGeometry(7, 4.0), bm, s * 4, 2.0, -13.5).rotation.y = Math.PI / 2; A(new THREE.PlaneGeometry(2.4, 4.0), bm, s * 2.8, 2.0, -10); }
  A(new THREE.PlaneGeometry(8, 4.0), bm, 0, 2.0, -17);
  sol(-5, -17.5, -4, -10); sol(4, -17.5, 5, -10); sol(-5, -18, 5, -17); sol(-4, -10.2, -1.6, -9.8); sol(1.6, -10.2, 4, -9.8);
  // gas lamps along the corridor and one in the room
  for (const z of [10, 2, -6]) { A(new THREE.SphereGeometry(.12, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd08a }), 1.45, 2.1, z); const l = new THREE.PointLight(0xffb86a, 0, 9, 1.6); l.position.set(X + 1.2, 2.1, Z + z); scene.add(l); TUN.lights.push(l); }
  { const l = new THREE.PointLight(0xffc27a, 0, 12, 1.4); l.position.set(X, 2.6, Z - 13); scene.add(l); TUN.lights.push(l); }
  // furniture: a table with a lamp, crates, and two chairs: one with Iris tied to it, one with cut ropes where he sat
  A(new THREE.BoxGeometry(1.4, .08, .8), toon(0x5a3e2a, { detail: 'wood' }), 2.2, .78, -15.8); for (const [x, z] of [[1.6, -15.5], [2.8, -15.5], [1.6, -16.1], [2.8, -16.1]]) A(new THREE.BoxGeometry(.06, .78, .06), toon(0x4a3220), x, .39, z);
  A(new THREE.CylinderGeometry(.1, .14, .3, 8), new THREE.MeshBasicMaterial({ color: 0xffd08a }), 2.4, .97, -15.8);
  for (const [x, z, r] of [[-3.2, -16.2, .3], [-2.4, -16.4, -.2], [-3.3, -15.4, .1]]) { const c = A(new THREE.BoxGeometry(.7, .6, .6), toon(0x8a6a44), x, .3, z); c.rotation.y = r; }
  sol(1.4, -16.3, 3, -15.3); sol(-3.7, -16.8, -2, -15);
  const chair = (x, z, ry) => { const c = new THREE.Group(); c.position.set(X + x, 0, Z + z); c.rotation.y = ry; scene.add(c); const wd = toon(0x5a3e2a, { detail: 'wood' });
    const B = (geo, px, py, pz) => { const o = new THREE.Mesh(geo, wd); o.position.set(px, py, pz); c.add(o); }; B(new THREE.BoxGeometry(.5, .05, .5), 0, .48, 0); B(new THREE.BoxGeometry(.5, .6, .05), 0, .8, -.23);
    for (const [a, b] of [[-.22, -.22], [.22, -.22], [-.22, .22], [.22, .22]]) B(new THREE.BoxGeometry(.05, .48, .05), a, .24, b); return c; };
  chair(-1.2, -14.6, 0); const empty = chair(1.6, -13.4, -.5);
  for (let k = 0; k < 3; k++) { const r = new THREE.Mesh(new THREE.TorusGeometry(.12, .02, 5, 10, Math.PI * 1.3), toon(0xb8a27a)); r.position.set(.1 * k - .1, .02, .35); r.rotation.x = -Math.PI / 2; empty.add(r); }
  { const stick = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, .08, 6), toon(0x111111)); stick.position.set(X + 1.9, .02, Z - 13); stick.rotation.z = Math.PI / 2; scene.add(stick); }
  // Iris Dove: tied to the chair, ropes round her middle
  const iris = toonPerson('scarfgirl', { seed: 21, noProp: true }); iris.g.position.set(X - 1.2, 0, Z - 14.55); scene.add(iris.g); CH3.iris = iris;
  iris.hip.position.y = .5; iris.baseHip = .5; iris.legs.forEach((l, k) => { l.h.rotation.set(-1.5, 0, (k ? -1 : 1) * .05); l.k.rotation.x = 1.5; }); iris.arms.forEach((a, k) => { a.sh.rotation.set(.35, 0, (k ? -1 : 1) * .15); if (a.e) a.e.rotation.set(-.2, 0, 0); });
  const ropes = []; for (const y of [.75, .95]) { const r = new THREE.Mesh(new THREE.TorusGeometry(.27, .025, 5, 18), toon(0xb8a27a)); r.rotation.x = Math.PI / 2; r.position.set(0, y, 0); iris.g.add(r); ropes.push(r); } CH3.ropes = ropes;
  FX.push(t => { if (!TUN.inside) return; if (!S.irisFree) { iris.head.rotation.y = Math.sin(t * 2.3) * .25; iris.torso.rotation.z = Math.sin(t * 3.1) * .05; } });
  circles.push([X - 1.2, Z - 14.6, .55, 'in']);
  TUN.enter = [X, Z + 10.4]; TUN.exit = [X, Z + 11.6]; TUN.iris = [X - 1.2, Z - 13.6];
  // the tarot card, face down on the flagstones by his chair, catching the lamp
  const card = new THREE.Mesh(new THREE.PlaneGeometry(.16, .26), toon(0x3d1742)); card.rotation.set(-Math.PI / 2, 0, .6); card.position.set(X + .7, .02, Z - 12.4); scene.add(card); CH3.card = card;
  const glint = new THREE.Mesh(new THREE.PlaneGeometry(.1, .16), new THREE.MeshBasicMaterial({ color: 0xd9b44a })); glint.rotation.set(-Math.PI / 2, 0, .6); glint.position.set(X + .7, .021, Z - 12.4); scene.add(glint); FX.push(t => { glint.visible = card.visible; glint.scale.setScalar(.8 + Math.sin(t * 4) * .2); });
  TUN.spots = { ropes: [X + 1.6, Z - 12.4], charcoal: [X + 1.9, Z - 12.2], card: [X + .7, Z - 11.6] };
}
function enterTunnel() {
  if (PUB.inside) return;
  iris(true).then(() => {
    PUB.inside = true; TUN.inside = true; LEVEL = 'in'; outsideAtmos = { fog: scene.fog, bg: scene.background, hs: HEMI.color.getHex(), hg: HEMI.groundColor.getHex(), hi: HEMI.intensity, ml: moonLight.intensity };
    scene.fog = new THREE.Fog(0x050302, 3, 16); scene.background = new THREE.Color(0x0a0705); HEMI.color.setHex(0x8a6a4a); HEMI.groundColor.setHex(0x20140c); HEMI.intensity = .05; moonLight.intensity = 0;
    TUN.lights.forEach((l, k) => l.intensity = k === TUN.lights.length - 1 ? 3.2 : 1.6); player.set(TUN.enter[0], 0, TUN.enter[1]); yaw = 0; pitch = -.05; gy = 0; jumpY = 0; vy = 0; lastStreet = 'The Prince’s tunnel'; $('street').textContent = lastStreet;
    GOAL = S.irisFree ? new THREE.Vector3(TUN.exit[0], 0, TUN.exit[1]) : new THREE.Vector3(TUN.iris[0], 0, TUN.iris[1]); iris(false); if (!S.tunnel) { S.tunnel = true; objectives(); say(['ch3_d3']); } });
}
function leaveTunnel() {
  iris(true).then(() => { PUB.inside = false; TUN.inside = false; LEVEL = 'hi'; const o = outsideAtmos; scene.fog = o.fog; scene.background = o.bg; HEMI.color.setHex(o.hs); HEMI.groundColor.setHex(o.hg); HEMI.intensity = o.hi; moonLight.intensity = o.ml;
    TUN.lights.forEach(l => l.intensity = 0); const w = CH3.wall; player.set(w.mx + w.nx * 2.2, 0, w.mz + w.nz * 2.2); yaw = Math.atan2(-w.nx, -w.nz) + Math.PI; gy = 0; lastStreet = '';
    if (S.irisFree && CH3.zara) GOAL = new THREE.Vector3(CH3.zara.fx, 0, CH3.zara.fz); iris(false); });
}
/* Madame Zara's arch on the lower promenade: a bead curtain, a crystal ball, a sign in gold on purple */
function zaraSite() { if (SF.zsite !== undefined) return SF.zsite; const W = SF.wall; let best = null;
  for (const e of W || []) { if (e[0] < 120 || e[0] > 360 || e[2] < 14) continue; if (SF.stairs.some(s => Math.hypot(s.x - e[0], s.z - e[1]) < 14)) continue; const sc = -Math.abs(e[0] - 260); if (!best || sc > best.sc) best = { sc, e }; }
  return SF.zsite = best ? best.e : null; }
// Madame Zara's parlour is one of the King's Road arches itself: the sea wall is left open there and the vault runs back under the road
function zaraArch() {
  const e = zaraSite(); if (!e) return; const sx = -e[5], sz = -e[6], x = e[0] + sx * .05, z = e[1] + sz * .05, LOW = SF.LOW;
  const G = new THREE.Group(); G.position.set(x, LOW, z); G.rotation.y = Math.atan2(sx, sz); scene.add(G); G.userData.noDrop = true;
  const A = (geo, m, px, py, pz) => { const o = new THREE.Mesh(geo, m); o.position.set(px, py, pz); o.castShadow = true; G.add(o); return o; };
  const H = -LOW, cream = toon(0xd9d3c4, { detail: 'plaster' }), mould = toon(0x9a9284, { detail: 'stone' }), brick = toon(0x8a5a44, { detail: 'stone' }), wood = toon(0x3a2416, { detail: 'wood' }), woodD = toon(0x24160e, { detail: 'wood' });
  const gold = toon(0xc9a04a, { emissive: 0x3a2808, emissiveIntensity: .5 }), velvet = toon(0x7a1420), redCloth = toon(0x8a1a24), warmGlow = new THREE.MeshBasicMaterial({ color: 0xffc070 });
  // the sea wall across the gap, with the arch opening cut through it, and a stone moulding round the arch like its neighbours
  const OW = 3.0, SP = 2.5, GW = 8.6;
  { const sh = new THREE.Shape([[-GW / 2, 0], [GW / 2, 0], [GW / 2, H], [-GW / 2, H]].map(([a, b]) => new THREE.Vector2(a, b))), hole = new THREE.Path(); hole.moveTo(-OW / 2, 0); hole.lineTo(-OW / 2, SP); hole.absarc(0, SP, OW / 2, Math.PI, 0, true); hole.lineTo(OW / 2, 0); hole.lineTo(-OW / 2, 0); sh.holes.push(hole);
    const m = A(new THREE.ShapeGeometry(sh, 16), cream, 0, 0, 0); m.material = toon(0xd9d3c4, { side: THREE.DoubleSide, detail: 'plaster' });
    A(new THREE.TorusGeometry(OW / 2 + .12, .12, 6, 20, Math.PI), mould, 0, SP, .05); for (const s2 of [-1, 1]) A(new THREE.BoxGeometry(.24, SP, .12), mould, s2 * (OW / 2 + .12), SP / 2, .05);
    A(new THREE.BoxGeometry(GW, .3, .3), mould, 0, H - .15, .1); }
  // the vault behind it, running back under the road: brick sides, a barrel ceiling, boards on the floor, panelling at the back
  const DV = 4.6;
  for (const s2 of [-1, 1]) A(new THREE.BoxGeometry(.2, SP, DV), brick, s2 * (OW / 2 + .1), SP / 2, -DV / 2);
  { const v = A(new THREE.CylinderGeometry(OW / 2 + .2, OW / 2 + .2, DV, 18, 1, true, -Math.PI / 2, Math.PI), brick, 0, SP, -DV / 2); v.rotation.x = -Math.PI / 2; v.material = toon(0x7a4c38, { side: THREE.BackSide, detail: 'stone' }); }
  A(new THREE.BoxGeometry(OW + .4, .05, DV), toon(0x2e1a10, { detail: 'wood' }), 0, .03, -DV / 2); A(new THREE.BoxGeometry(OW + .4, SP + OW / 2 + .2, .12), wood, 0, (SP + OW / 2 + .2) / 2, -DV);
  { const rug = canvasTex(128, 96, (c, w, h) => { c.fillStyle = '#6a1a1c'; c.fillRect(0, 0, w, h); c.strokeStyle = '#c9a04a'; c.lineWidth = 4; c.strokeRect(8, 8, w - 16, h - 16); c.strokeStyle = '#2a3a5a'; c.lineWidth = 3; c.strokeRect(20, 20, w - 40, h - 40); c.fillStyle = '#c9a04a'; c.beginPath(); c.ellipse(w / 2, h / 2, 20, 12, 0, 0, 7); c.fill(); });
    A(new THREE.PlaneGeometry(2.4, 2.2), toon(0xffffff, { map: rug }), 0, .06, -2.1).rotation.x = -Math.PI / 2; }
  // shelves of bottles and dried herbs, a palmistry chart and a zodiac wheel on the back wall
  for (const y of [1.7, 2.25]) { A(new THREE.BoxGeometry(1.1, .04, .26), woodD, .8, y, -DV + .2); for (let q = 0; q < 5; q++) A(new THREE.CylinderGeometry(.035 + (q % 3) * .01, .04, .16 + (q % 2) * .08, 8), new THREE.MeshBasicMaterial({ color: [0x6a2a5a, 0x2a5a4a, 0x8a5a1a, 0x3a3a6a][q % 4], transparent: true, opacity: .85 }), .4 + q * .2, y + .1 + (q % 2) * .04, -DV + .2); }
  for (let q = 0; q < 4; q++) A(new THREE.ConeGeometry(.05, .22, 6), toon(0x5a6a3a), .4 + q * .25, 2.75, -DV + .2).rotation.x = Math.PI;
  { const chart = canvasTex(160, 220, (c, w, h) => { c.fillStyle = '#e6d6b0'; c.fillRect(0, 0, w, h); c.strokeStyle = '#4a3420'; c.lineWidth = 3; c.strokeRect(6, 6, w - 12, h - 12); c.fillStyle = '#4a3420'; c.font = 'bold 18px Georgia'; c.textAlign = 'center'; c.fillText('PALMISTRY', w / 2, 30);
      c.lineWidth = 2.5; c.beginPath(); c.moveTo(50, 200); c.lineTo(46, 110); c.lineTo(58, 60); c.moveTo(64, 108); c.lineTo(70, 50); c.moveTo(84, 108); c.lineTo(86, 44); c.moveTo(102, 110); c.lineTo(104, 54); c.moveTo(118, 118); c.lineTo(124, 76); c.moveTo(110, 200); c.lineTo(132, 140); c.stroke();
      c.strokeStyle = '#8a2a2a'; c.beginPath(); c.arc(70, 160, 30, 3.6, 5.5); c.stroke(); c.beginPath(); c.moveTo(52, 130); c.quadraticCurveTo(90, 120, 118, 132); c.stroke(); });
    A(new THREE.PlaneGeometry(.62, .86), toon(0xffffff, { map: chart }), -.75, 1.9, -DV + .08);
    const zod = canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#e6d6b0'; c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill(); c.strokeStyle = '#4a3420'; c.lineWidth = 2; for (const r of [60, 44, 20]) { c.beginPath(); c.arc(64, 64, r, 0, 7); c.stroke(); } for (let q = 0; q < 12; q++) { const a = q / 12 * 6.283; c.beginPath(); c.moveTo(64 + Math.cos(a) * 20, 64 + Math.sin(a) * 20); c.lineTo(64 + Math.cos(a) * 60, 64 + Math.sin(a) * 60); c.stroke(); } });
    A(new THREE.CircleGeometry(.3, 24), toon(0xffffff, { map: zod }), 0, 3.15, -DV + .08); }
  // the table just inside the arch: a red cloth with a gold fringe, the crystal ball, cards, a brass oil lamp, a carved wooden palm
  const TZ = -1.5;
  A(new THREE.CylinderGeometry(.6, .6, .05, 20), redCloth, 0, .78, TZ); A(new THREE.CylinderGeometry(.61, .64, .3, 20, 1, true), redCloth, 0, .62, TZ); A(new THREE.TorusGeometry(.64, .02, 4, 28), gold, 0, .47, TZ).rotation.x = Math.PI / 2;
  A(new THREE.CylinderGeometry(.06, .06, .5, 8), woodD, 0, .25, TZ);
  A(new THREE.CylinderGeometry(.09, .11, .06, 12), gold, 0, .83, TZ - .1); const ball = A(new THREE.SphereGeometry(.15, 18, 14), new THREE.MeshBasicMaterial({ color: 0xcfeaff, transparent: true, opacity: .8 }), 0, .99, TZ - .1);
  const cardT = canvasTex(32, 48, (c, w, h) => { c.fillStyle = '#efe6d0'; c.fillRect(0, 0, w, h); c.strokeStyle = '#8a1a24'; c.lineWidth = 2; c.strokeRect(3, 3, w - 6, h - 6); c.fillStyle = '#c9a04a'; c.beginPath(); c.arc(16, 22, 7, 0, 7); c.fill(); });
  for (let q = 0; q < 5; q++) { const cd = A(new THREE.PlaneGeometry(.07, .11), toon(0xffffff, { map: cardT }), -.32 + q * .1, .81, TZ + .3 - Math.abs(q - 2) * .02); cd.rotation.set(-Math.PI / 2, 0, (q - 2) * .12); }
  A(new THREE.CylinderGeometry(.05, .07, .1, 10), gold, .38, .86, TZ - .15); A(new THREE.SphereGeometry(.06, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff0c8, transparent: true, opacity: .55 }), .38, .97, TZ - .15);
  const flame = A(new THREE.ConeGeometry(.018, .06, 6), warmGlow, .38, .97, TZ - .15);
  { const palm = new THREE.Group(); palm.position.set(-.36, .81, TZ - .15); G.add(palm); const pm = toon(0xc49a60, { detail: 'wood' });
    const pa = new THREE.Mesh(new THREE.BoxGeometry(.08, .1, .025), pm); pa.position.y = .07; palm.add(pa); for (let q = 0; q < 4; q++) { const f = new THREE.Mesh(new THREE.CapsuleGeometry(.009, .05, 3, 6), pm); f.position.set(-.03 + q * .02, .15, 0); palm.add(f); }
    const th = new THREE.Mesh(new THREE.CapsuleGeometry(.01, .04, 3, 6), pm); th.position.set(-.055, .09, 0); th.rotation.z = .7; palm.add(th); palm.add(new THREE.Mesh(new THREE.CylinderGeometry(.05, .06, .03, 10), woodD)); }
  // the carved wooden shopfront set inside the arch mouth: posts with gold capitals, the gold-lettered fascia under the curve, velvet with tassels, a beaded curtain
  const FZ = -.25;
  for (const s2 of [-1, 1]) { A(new THREE.BoxGeometry(.18, SP, .2), wood, s2 * (OW / 2 - .12), SP / 2, FZ); A(new THREE.BoxGeometry(.26, .12, .26), gold, s2 * (OW / 2 - .12), SP, FZ); A(new THREE.BoxGeometry(.26, .1, .26), gold, s2 * (OW / 2 - .12), .05, FZ);
    const cur = A(new THREE.CylinderGeometry(.14, .26, 2.2, 10, 1, true), velvet, s2 * (OW / 2 - .38), 1.2, FZ - .05); cur.scale.z = .45;
    A(new THREE.SphereGeometry(.05, 8, 6), gold, s2 * (OW / 2 - .44), 1.0, FZ + .06); A(new THREE.ConeGeometry(.045, .18, 8), gold, s2 * (OW / 2 - .44), .86, FZ + .06); }
  const sg = canvasTex(512, 200, (c, w, h) => { c.fillStyle = '#16120e'; c.fillRect(0, 0, w, h); c.strokeStyle = '#c9a04a'; c.lineWidth = 5; c.strokeRect(10, 10, w - 20, h - 20); c.lineWidth = 2; c.strokeRect(20, 20, w - 40, h - 40);
    c.fillStyle = '#e8c56a'; c.textAlign = 'center'; c.font = 'bold 50px Georgia, serif'; c.fillText('MADAME ZARA', w / 2, 112); c.font = 'italic 19px Georgia, serif'; c.fillText('Fortune Teller · Palmistry · Clairvoyant', w / 2, 152); });
  { const sh = new THREE.Shape(); sh.moveTo(-OW / 2 + .02, SP + .05); sh.lineTo(OW / 2 - .02, SP + .05); sh.absarc(0, SP + .05, OW / 2 - .02, 0, Math.PI, false); const g2 = new THREE.ShapeGeometry(sh, 16), uv = g2.attributes.uv, ps = g2.attributes.position;
    for (let q = 0; q < uv.count; q++) uv.setXY(q, (ps.getX(q) + OW / 2) / OW, (ps.getY(q) - SP) / (OW / 2) * .9 + .05); A(g2, new THREE.MeshBasicMaterial({ map: sg }), 0, 0, FZ + .02); }
  A(new THREE.BoxGeometry(OW - .1, .1, .24), gold, 0, SP + .02, FZ);
  { A(new THREE.BoxGeometry(OW - .4, .26, .08), velvet, 0, SP - .16, FZ - .02); for (let q = 0; q < 11; q++) A(new THREE.ConeGeometry(.025, .09, 6), gold, -1.15 + q * .23, SP - .32, FZ + .02).rotation.x = Math.PI; }
  const beads = []; for (let q = 0; q < 12; q++) { const s3 = new THREE.Group(); s3.position.set(-.95 + q * .17, SP - .3, FZ - .08); G.add(s3); for (let j2 = 0; j2 < 11; j2++) { const b = new THREE.Mesh(new THREE.SphereGeometry(.026, 6, 4), new THREE.MeshBasicMaterial({ color: [0xc9a04a, 0x8a1a24, 0xe8dcc0][j2 % 3] })); b.position.y = -j2 * .2; s3.add(b); } if (q > 2 && q < 9) s3.visible = false; beads.push(s3); }
  FX.push(t => { beads.forEach((b, q) => { b.rotation.z = Math.sin(t * 1.3 + q) * .04; }); flame.scale.y = 1 + Math.sin(t * 17) * .15; ball.material.opacity = .72 + Math.sin(t * 2) * .08; });
  // Zara, sat behind the cards in a headscarf
  const zara = toonPerson('lady', { seed: 77, noProp: true, coatCol: 0x3a1a3a }); zara.g.position.set(0, 0, TZ - .75); G.add(zara.g); zara.hip.position.y = .5; zara.baseHip = .5; zara.legs.forEach(l => { l.h.rotation.set(-1.5, 0, 0); l.k.rotation.x = 1.5; });
  const scarf = new THREE.Mesh(new THREE.SphereGeometry(.24, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), toon(0x8a1a24)); scarf.position.y = 1.62; scarf.scale.set(1, .6, 1); zara.g.add(scarf);
  zara.torso.rotation.x = .18;   // leaning in over the ball, both hands cupped either side of it
  FX.push(t => { zara.head.rotation.y = Math.sin(t * .5) * .15; zara.head.rotation.x = .2; zara.arms.forEach((a, q) => { const sd = a.sh.position.x > 0 ? 1 : -1; a.sh.rotation.set(-.95 + Math.sin(t * 1.2 + q) * .04, 0, sd * .12); a.e.rotation.set(-.75, 0, 0); }); });
  // warm lamplight in the vault, a lantern hanging from the crown, iron lanterns on the wall either side, the price board on the right
  const L = new THREE.PointLight(0xffb060, 6, 7, 1.6); L.position.set(x - sx * 1.8, LOW + 2.2, z - sz * 1.8); scene.add(L);
  const LB = new THREE.PointLight(0xffc070, 3, 4, 1.6); LB.position.set(x + sx * .6, LOW + 1.6, z + sz * .6); scene.add(LB);
  A(new THREE.CylinderGeometry(.006, .006, .7, 4), woodD, 0, SP + 1.2, -2.2); A(new THREE.SphereGeometry(.12, 12, 8), warmGlow, 0, SP + .75, -2.2); A(new THREE.CylinderGeometry(.05, .16, .14, 10, 1, true), gold, 0, SP + .87, -2.2);
  for (const s2 of [-1, 1]) { const lan = new THREE.Group(); lan.position.set(s2 * (OW / 2 + .75), SP + .6, 0); G.add(lan); const iron = toon(0x1c1c1c);
    for (const [geo, y] of [[new THREE.BoxGeometry(.04, .04, .35), 0], [new THREE.CylinderGeometry(.13, .1, .3, 6), -.25], [new THREE.ConeGeometry(.16, .14, 6), -.03]]) { const m = new THREE.Mesh(geo, iron); m.position.set(0, y, .3); lan.add(m); }
    const g2 = new THREE.Mesh(new THREE.CylinderGeometry(.1, .08, .24, 6), warmGlow); g2.position.set(0, -.25, .3); lan.add(g2); }
  { const bd = canvasTex(128, 192, (c, w, h) => { c.fillStyle = '#16120e'; c.fillRect(0, 0, w, h); c.strokeStyle = '#c9a04a'; c.lineWidth = 3; c.strokeRect(6, 6, w - 12, h - 12); c.fillStyle = '#e8c56a'; c.textAlign = 'center'; c.font = 'bold 20px Georgia'; c.fillText('PALMISTRY', w / 2, 46); c.fillText('&', w / 2, 74); c.fillText('TAROT', w / 2, 102); c.font = 'italic 16px Georgia'; c.fillText('readings', w / 2, 130); c.fillText('1 shilling', w / 2, 158); });
    A(new THREE.PlaneGeometry(.55, .82), new THREE.MeshBasicMaterial({ map: bd }), OW / 2 + .75, 1.5, .03); }
  { const pin = A(new THREE.PlaneGeometry(.9, .68), new THREE.MeshBasicMaterial({ map: regentSketchTex() }), -(OW / 2 + .75), 1.6, .03); pin.rotation.z = .05; }
  for (let i = circles.length - 1; i >= 0; i--) { const c2 = circles[i]; if (c2[3] === 'lo' && Math.hypot(c2[0] - (x + sx * 1.8), c2[1] - (z + sz * 1.8)) < 1.6) circles.splice(i, 1); }
  const cR = Math.cos(G.rotation.y), sR = Math.sin(G.rotation.y);
  CH3.zara = { ax: x, az: z, fx: x + sx * 1.8, fz: z + sz * 1.8, sx: x + cR * -(OW / 2 + .75) + sx * 1.4, sz: z - sR * -(OW / 2 + .75) + sz * 1.4 };
}

/* street stalls from the concept: a newspaper stand by the Clock Tower under a striped awning, and a whelk stall down on the lower prom */
function streetStalls() {
  const stall = (x, z, ry, y0, o) => { const G = new THREE.Group(); G.position.set(x, y0, z); G.rotation.y = ry; scene.add(G); const A = (geo, m, px, py, pz) => { const q = new THREE.Mesh(geo, m); q.position.set(px, py, pz); q.castShadow = true; G.add(q); return q; };
    const wood = toon(o.wood, { detail: 'wood' }), canvasM = toon(0xffffff, { map: o.awn, side: THREE.DoubleSide });
    A(new THREE.BoxGeometry(1.6, .95, .7), wood, 0, .48, 0); A(new THREE.BoxGeometry(1.7, .05, .8), toon(0x2a1a10), 0, .97, 0);
    for (const sx of [-.78, .78]) A(new THREE.BoxGeometry(.06, 2.2, .06), toon(0x2a2a2a), sx, 1.1, -.32);
    const aw = A(new THREE.PlaneGeometry(1.9, 1.1), canvasM, 0, 2.25, .1); aw.rotation.x = -1.05;
    const sg = A(new THREE.PlaneGeometry(1.5, .4), new THREE.MeshBasicMaterial({ map: o.sign }), 0, .62, .36);
    o.dress(A); const v = toonPerson(o.who, { seed: o.seed, noProp: true }); v.g.position.set(x - Math.sin(ry) * .75, y0, z - Math.cos(ry) * .75); v.g.rotation.y = ry; scene.add(v.g);
    circles.push([x, z, 1.0, o.lvl], [v.g.position.x, v.g.position.z, .4, o.lvl]); occupied.push([x, z, 2]); return G; };
  const stripes = (a, b) => canvasTex(128, 64, (c, w, h) => { for (let k = 0; k < 8; k++) { c.fillStyle = k % 2 ? a : b; c.fillRect(k * 16, 0, 16, h); } c.fillStyle = 'rgba(0,0,0,.15)'; c.fillRect(0, h - 6, w, 6); });
  // the newspaper stand: somewhere clear on the pavement round the Clock Tower
  let spot = null; for (let r = 11; r < 20 && !spot; r += 1.5) for (let a = 0; a < 6.28 && !spot; a += .35) { const x = Math.cos(a) * r, z = Math.sin(a) * r; if (roadAt(x, z) < .1 && !blockedPt(x, z) && !blockedPt(x + 1, z) && !blockedPt(x - 1, z) && !occupied.some(([ox, oz, rr]) => Math.hypot(x - ox, z - oz) < rr + 1.5)) spot = [x, z, Math.atan2(-x, -z)]; }
  if (spot) stall(spot[0], spot[1], spot[2], 0, { wood: 0x3a2a1a, lvl: undefined, who: 'newsboy', seed: 51, awn: stripes('#2c5a3a', '#e8e0cc'),
    sign: canvasTex(256, 64, (c, w, h) => { c.fillStyle = '#f2ead4'; c.fillRect(0, 0, w, h); c.fillStyle = '#111'; c.font = 'bold 26px Georgia'; c.textAlign = 'center'; c.fillText('EVENING ARGUS', w / 2, 28); c.fillStyle = '#8e231b'; c.font = 'bold 18px Arial'; c.fillText('BRIGHTON STORM LATEST', w / 2, 52); }),
    dress: A => { for (let k = 0; k < 4; k++) A(new THREE.BoxGeometry(.38, .06 + k * .01, .28), toon(0xe8e2d2), -.55 + k * .37, 1.02 + k * .005, 0); const bd = A(new THREE.BoxGeometry(.5, .75, .04), toon(0xf2ead4), .95, .45, .45); bd.rotation.x = -.15; } });
  // the whelk stall on the lower prom, a little way along from Zara's arch
  const e = zaraSite && zaraSite(); if (e) { const sx = -e[5], sz = -e[6], ux = -sz, uz = sx, x = e[0] + sx * 3.2 + ux * 9, z = e[1] + sz * 3.2 + uz * 9;
    stall(x, z, Math.atan2(sx, sz), SF.LOW, { wood: 0xe8e2d2, lvl: 'lo', who: 'gent', seed: 57, awn: stripes('#e8e8e8', '#1d3a5f'),
      sign: canvasTex(256, 64, (c, w, h) => { c.fillStyle = '#1d3a5f'; c.fillRect(0, 0, w, h); c.fillStyle = '#f2ead4'; c.font = 'bold 22px Georgia'; c.textAlign = 'center'; c.fillText('WHELKS · COCKLES', w / 2, 28); c.font = 'italic 18px Georgia'; c.fillText('jellied eels · 2d a cup', w / 2, 52); }),
      dress: A => { for (let k = 0; k < 5; k++) { A(new THREE.CylinderGeometry(.09, .06, .07, 12), toon(0xf4f2ea), -.6 + k * .3, 1.03, .05); A(new THREE.SphereGeometry(.07, 8, 6), toon(0x8a7a5a), -.6 + k * .3, 1.07, .05).scale.y = .4; } A(new THREE.CylinderGeometry(.04, .04, .2, 8), toon(0x9a6a2a), .7, 1.1, -.15); } }); }
}
/* the designer, at midnight on the Churchill Square site, sat on a stack of girders under a work lamp, drawing */

interact.push(
  ...[0, 1, 2, 3].map(i => ({ get x() { const d = CH3.dragons && CH3.dragons[i]; return d && S.ch2done && !CH3.solved ? d.x + CH3.wall.nx * 1.1 : 1e6; }, get z() { const d = CH3.dragons && CH3.dragons[i]; return d ? d.z + CH3.wall.nz * 1.1 : 1e6; }, r: 1.6,
    get label() { const d = CH3.dragons[i]; return `Turn the dragon (it's looking ${lookingAt(d)})`; }, use() { turnDragon(CH3.dragons[i]); objectives(); } })),
  { get x() { return CH3.plaque && S.ch2done && !CH3.opened ? CH3.plaque[0] : 1e6; }, get z() { return CH3.plaque ? CH3.plaque[1] : 1e6; }, r: 1.8, label: 'Read the brass plaque',
    use() { openPanel(`<h2>A brass plaque</h2><div class="doc"><p style="font-family:Georgia,serif;font-style:italic;font-size:22px;text-align:center">Where the Prince’s horses slept,<br>there my dragons keep their watch.</p><p style="text-align:right">G. P. R.</p></div><p class="line">The Prince kept his horses in the great stables across the gardens. These days they call it the Dome.</p><div class="row"><button class="btn" id="ok">Right</button></div>`); $('ok').onclick = closePanel; if (!S.plaque) { S.plaque = true; say(['ch3_d1']); } } },
  { get x() { return CH3.opened && !PUB.inside ? CH3.door[0] : 1e6; }, get z() { return CH3.door ? CH3.door[1] : 1e6; }, r: 2.2, label: 'Go down the hidden stair', use() { enterTunnel(); } },
  { get x() { return TUN.inside ? TUN.exit[0] : 1e6; }, get z() { return TUN.exit ? TUN.exit[1] : 1e6; }, r: 2, label: 'Climb back up to the gardens', use() { leaveTunnel(); } },
  { get x() { return TUN.inside ? TUN.iris[0] : 1e6; }, get z() { return TUN.iris ? TUN.iris[1] : 1e6; }, r: 1.8, get label() { return S.irisFree ? 'Talk to Iris Dove' : 'Untie the woman'; }, use() { freeIris(); } },
  { get x() { return CH3.zara && S.items.tarot && gy < -2 ? CH3.zara.fx : 1e6; }, get z() { return CH3.zara ? CH3.zara.fz : 1e6; }, r: 2.4, get label() { return S.zara ? 'Madame Zara' : 'Sit down with Madame Zara'; }, use() { zaraReading(); } },
  ...['ropes', 'charcoal', 'card'].map(k => ({ get x() { return TUN.inside && S.irisFree && !(S.tsearch && S.tsearch[k]) && (k !== 'card' || CH3.card.visible) ? TUN.spots[k][0] : 1e6; }, get z() { return TUN.spots ? TUN.spots[k][1] : 1e6; }, r: 1.7,
    label: { ropes: 'Look at the empty chair', charcoal: 'Look at the black stub by the chair', card: 'Pick up the card on the floor' }[k], use() { inspectTunnel(k); } })),
  { get x() { return CH3.zara && S.zara && gy < -2 ? CH3.zara.sx : 1e6; }, get z() { return CH3.zara ? CH3.zara.sz : 1e6; }, r: 2, label: 'Look at the drawing pinned by the curtain', use() { lookSketch(); } },
  { get x() { return REGENT && S.sketch && !PUB.inside ? REGENT[0] : 1e6; }, get z() { return REGENT ? REGENT[1] : 1e6; }, r: 3, label: 'Go into the Regent', use() { enterLobby(); } },
  { get x() { return LOBBY.inside ? LOBBY.lift[0] : 1e6; }, get z() { return LOBBY.lift ? LOBBY.lift[1] : 1e6; }, r: 2, label: 'Take the lift up to the ballroom', use() { liftRide(true); } },
  { get x() { return LOBBY.inside ? LOBBY.door[0] : 1e6; }, get z() { return LOBBY.door ? LOBBY.door[1] : 1e6; }, r: 2, label: 'Back out to Queen’s Road', use() { leaveLobby(); } },
  { get x() { return BALL.inside ? BALL.lennyAt[0] : 1e6; }, get z() { return BALL.lennyAt ? BALL.lennyAt[1] : 1e6; }, r: 2.2, get label() { return S.regent ? 'Sid, the head waiter' : 'Talk to the head waiter'; }, use() { talkLenny(); } },
  { get x() { return BALL.inside ? BALL.exit[0] : 1e6; }, get z() { return BALL.exit ? BALL.exit[1] : 1e6; }, r: 2, label: 'Take the lift back down', use() { liftRide(false); } },
  { get x() { return CH3.site && S.regent && !S.grimeDone && !fight ? CH3.grimsby.g.position.x : 1e6; }, get z() { return CH3.grimsby ? CH3.grimsby.g.position.z : 1e6; }, r: 3, get label() { return S.steppedIn ? 'Step in again' : 'Step in'; }, use() { stepIn(); } });

function freeIris() {
  if (S.irisFree) { if (S.items.tarot) toast('“Go on then, detective. Arch Seven. Mind the gulls.”'); else toast('“Don’t look at me. Have a look round, if you must.”'); return; }
  say(['w_1']).then(() => { CH3.ropes.forEach(r => r.visible = false); S.irisFree = true; const ir = CH3.iris; ir.arms.forEach((a, k) => a.sh.rotation.set(-.3, 0, (k ? -1 : 1) * .35));
    return say(['w_2', 'w_3', 'ch3_d4', 'w_4']); }).then(() => { objectives(); toast('Search the room'); });
}
// the room, searched: the chair he sat in, the charcoal he picked the lock with, and a card on the floor
function inspectTunnel(k) {
  S.tsearch = S.tsearch || {};
  if (k === 'ropes') { S.tsearch.ropes = true; openPanel(`<h2>The empty chair</h2><div class="doc"><span class="stamp">EVIDENCE</span><p>Same rope as hers. Not cut: the knots have been worked loose, patiently, with something thin and black. There's charcoal dust all over them.</p></div><div class="row"><button class="btn" id="ok">Right</button></div>`); $('ok').onclick = () => { closePanel(); objectives(); }; return; }
  if (k === 'charcoal') { S.tsearch.charcoal = true; openPanel(`<h2>A stub of charcoal</h2><div class="doc"><span class="stamp">EVIDENCE</span><p>Willow charcoal, whittled to a point, the tip snapped off in the lock. Same as the stub in the Pavilion gardens. He picked his way out with his drawing kit.</p></div><div class="row"><button class="btn" id="ok">Right</button></div>`); $('ok').onclick = () => { closePanel(); objectives(); }; return; }
  if (k === 'card') { CH3.card.visible = false; S.tsearch.card = true;
    say(['w_5', 'ch3_d5', 'w_6', 'ch3_d6', 'w_7']).then(() => { S.items.tarot = true; bookFlash = 3.5; objectives(); sfx('camera', .35);
      openPanel(`<h2>A tarot card</h2><div class="doc"><span class="stamp">EVIDENCE</span><p><b>The Star.</b> Hand-painted, dog-eared, smelling faintly of incense and chips. On the back, in green ink, the same neat hand as the note at the Clock Tower:</p><p style="font-family:Caveat,cursive;font-size:24px;color:#1d7f45">Madame Zara · Arch Seven · under the King's Road</p></div><div class="row"><button class="btn" id="ok">Back up the tunnel</button></div>`);
      $('ok').onclick = () => { closePanel(); GOAL = new THREE.Vector3(TUN.exit[0], 0, TUN.exit[1]); toast('New lead: Madame Zara, under the seafront arches'); }; }); }
}
/* Madame Zara: the reading is for fun. The lead is the drawing he paid her with, pinned up by the curtain */
function regentSketchTex() {
  if (CH3.rsk) return CH3.rsk;
  CH3.rsk = canvasTex(512, 384, (c, w, h) => { c.fillStyle = '#efe9dc'; c.fillRect(0, 0, w, h); c.strokeStyle = '#1c1c1c'; c.lineCap = c.lineJoin = 'round';
    const L = (pts, lw = 2.5) => { c.lineWidth = lw; c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); };
    // a rooftop ballroom drawn fast in charcoal: parapet, dance floor in perspective, the band under a striped canopy, palms, the sign
    L([[20, 250], [492, 250]], 3); for (let x = 20; x < 492; x += 18) L([[x, 250], [x, 226]], 1.5); L([[20, 226], [492, 226]], 2);
    for (let k = 0; k < 9; k++) L([[60 + k * 50, 384], [200 + k * 14, 262]], 1.2); for (let k = 0; k < 5; k++) L([[40 - k * 6, 270 + k * 24], [472 + k * 6, 270 + k * 24]], 1.2);
    L([[180, 226], [180, 150], [332, 150], [332, 226]], 2.5); for (let k = 0; k < 8; k++) L([[180 + k * 19, 150], [190 + k * 19, 130]], 2); L([[170, 130], [342, 130]], 3);
    for (const x of [205, 250, 300]) { c.beginPath(); c.arc(x, 196, 9, 0, 7); c.stroke(); L([[x, 205], [x, 226]], 3); }
    L([[262, 196], [285, 186]], 3); for (const x of [70, 440]) { L([[x, 226], [x, 150]], 3); for (let k = 0; k < 6; k++) L([[x, 150], [x + Math.cos(k) * 40, 150 + Math.sin(k) * 18 - 10]], 2); }
    c.font = 'bold 34px Georgia, serif'; c.fillStyle = '#1c1c1c'; c.textAlign = 'center'; c.fillText('THE REGENT', 256, 70); c.font = 'italic 18px Georgia, serif'; c.fillText('the ballroom on the roof · tonight', 256, 100);
    c.font = 'italic bold 30px Georgia, serif'; c.fillStyle = '#1d7f45'; c.fillText('— G.', 440, 360); });
  return CH3.rsk;
}
function zaraReading() {
  if (S.zara) { toast(S.sketch ? '“The cards don’t repeat themselves, love.”' : '“His drawing’s on the wall there. Go on, have a look.”'); return; }
  say(['z_1']).then(() => {
    const CARDS = [['Past', 'DEATH', '☠', 'Don’t look so pale. Death means an ending. A brief, finished. Killed, beautifully. Forty pages and every box ticked.'],
      ['Present', 'THE HERMIT', '☾', 'A man in hiding. Not from the law, from offers. Every agency in Brighton wants him in a cupboard.'],
      ['Future', 'THE TOWER', '♜', 'A tower. Steel, and very high up. Where? I read cards, love, not maps.']];
    let n = 0;
    openPanel(`<h2>Madame Zara</h2><p style="margin:4px 0 0;color:var(--grey)">Arch Seven, under the King's Road. Turn the cards.</p><div style="display:flex;gap:14px;justify-content:center;margin:20px 0">${CARDS.map((c, i) => `<button class="tarot" data-t="${i}" style="width:150px;height:240px;border:3px solid #d9b44a;border-radius:10px;background:repeating-linear-gradient(45deg,#2a0f2e,#2a0f2e 10px,#3d1742 10px,#3d1742 20px);color:#f2d45a;font-family:Limelight,serif;cursor:pointer;transition:transform .4s"><div style="font-size:14px;opacity:.8">${c[0]}</div><div style="font-size:44px">✦</div></button>`).join('')}</div><p class="line" id="zr" style="min-height:3.5em">“Go on. Turn them over. Left to right, like a sensible person.”</p><div class="row"><button class="btn hide" id="ok">Thank her</button></div>`);
    pc.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { const i = +b.dataset.t; if (b.dataset.done) return; if (i !== n) { $('zr').textContent = '“Left to right, I said. The cards have feelings.”'; return; }
      b.dataset.done = 1; n++; sfx('type3', .4); b.style.transform = 'rotateY(180deg)'; setTimeout(() => { b.style.transform = ''; b.style.background = '#f2ead6'; b.style.color = '#2a0f2e'; b.innerHTML = `<div style="font-size:13px">${CARDS[i][0]}</div><div style="font-size:54px;line-height:1.3">${CARDS[i][2]}</div><div style="font-size:18px">${CARDS[i][1]}</div>`; $('zr').textContent = '“' + CARDS[i][3] + '”'; if (n === 3) $('ok').classList.remove('hide'); }, 200); });
    $('ok').onclick = () => { closePanel(); S.zara = true; S.items.reading = true; objectives(); say(['z_2']).then(() => { if (CH3.zara) GOAL = new THREE.Vector3(CH3.zara.sx, 0, CH3.zara.sz); }); };
  });
}
function lookSketch() {
  openPanel(`<h2>His drawing</h2><p style="margin:4px 0 0;color:var(--grey)">Pinned by the bead curtain. Charcoal, still smudgy.</p><div style="text-align:center;margin:14px 0"><img src="${regentSketchTex().image.toDataURL()}" style="width:min(520px,100%);border:3px solid #000;box-shadow:6px 8px 0 #000;transform:rotate(-1.5deg)"></div><div class="row"><button class="btn" id="ok">The Regent, then</button></div>`);
  $('ok').onclick = () => { closePanel(); if (S.sketch) return; S.sketch = true; S.items.sketch2 = true; objectives(); say(['ch4_d1']).then(() => { if (REGENT) GOAL = new THREE.Vector3(REGENT[0], 0, REGENT[1]); toast('New lead: the rooftop ballroom at the Regent'); }); };
}
/* ---------- the Regent: through the doors on Queen's Road into the foyer, up in the lift, and into the dance hall
   on the roof. In life it was a ballroom under a great arched glass roof on top of the cinema, with one of the best sprung
   floors in the country and the big dance bands playing. Tonight it's packed. ---------- */
const BALL = { inside: false, X: 1900, Z: 1500, lights: [], dancers: [], band: [] };
const LOBBY = { inside: false, X: 2100, Z: 1500, lights: [] };
function regentLobby() {
  const X = LOBBY.X, Z = LOBBY.Z, W = 16, D = 12, H = 4.6, G = new THREE.Group(); G.position.set(X, 0, Z); scene.add(G);
  const A = (geo, m, x, y, z, ry = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = o.receiveShadow = true; G.add(o); return o; };
  const sol = (x0, z0, x1, z1) => { addSolid([[X + x0, Z + z0], [X + x1, Z + z0], [X + x1, Z + z1], [X + x0, Z + z1]]); solids[solids.length - 1].lvl = 'in'; };
  // marble floor in black and cream, a red runner from the doors to the lift
  const marb = canvasTex(512, 512, (c, w, h) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { c.fillStyle = (i + j) % 2 ? '#1e1c1a' : '#e8e1d0'; c.fillRect(i * 64, j * 64, 64, 64); } }); marb.wrapS = marb.wrapT = THREE.RepeatWrapping; marb.repeat.set(3, 2.25);
  A(new THREE.PlaneGeometry(W, D), toon(0xffffff, { map: marb }), 0, .01, 0).rotation.x = -Math.PI / 2;
  A(new THREE.PlaneGeometry(2.2, D - 1), toon(0x7a1a1a), 0, .02, .3).rotation.x = -Math.PI / 2;
  const cream = toon(0xe8dfc8), gold = toon(0xc9a24a), dark = toon(0x2a2018);
  for (const [x, z, w, d] of [[0, -D / 2, W, .3], [0, D / 2, W, .3], [-W / 2, 0, .3, D], [W / 2, 0, .3, D]]) A(new THREE.BoxGeometry(w, H, d), cream, x, H / 2, z);
  A(new THREE.BoxGeometry(W, .3, D), toon(0xd8cdb2), 0, H + .15, 0);
  sol(-W / 2 - .5, -D / 2 - .5, W / 2 + .5, -D / 2 + .2); sol(-W / 2 - .5, D / 2 - .2, W / 2 + .5, D / 2 + .5); sol(-W / 2 - .5, -D / 2, -W / 2 + .2, D / 2); sol(W / 2 - .2, -D / 2, W / 2 + .5, D / 2);
  // gilded pilasters and a frieze
  for (const z of [-D / 2 + .2, D / 2 - .2]) for (let x = -W / 2 + 2; x < W / 2; x += 3) A(new THREE.BoxGeometry(.4, H, .14), gold, x, H / 2, z);
  for (const z of [-D / 2 + .18, D / 2 - .18]) A(new THREE.BoxGeometry(W, .3, .12), gold, 0, H - .35, z);
  // the doors back to the street, glazed, with the night showing through
  for (const x of [-1.6, -.5, .6, 1.7]) { A(new THREE.BoxGeometry(1.0, 2.6, .1), dark, x - .05, 1.3, D / 2 - .2); A(new THREE.PlaneGeometry(.75, 1.4), new THREE.MeshBasicMaterial({ color: 0x1c2436 }), x - .05, 1.6, D / 2 - .26).rotation.y = Math.PI; }
  // the pay box: mahogany, brass grille, a lamp and the cashier behind the glass
  A(new THREE.BoxGeometry(2.6, 1.1, 1.4), toon(0x4a2a1a, { detail: 'wood' }), -5.2, .55, -1); A(new THREE.BoxGeometry(2.7, .08, 1.5), gold, -5.2, 1.14, -1);
  for (let k = 0; k < 7; k++) A(new THREE.BoxGeometry(.03, .9, .03), gold, -6.4 + k * .4, 1.6, -.32);
  A(new THREE.BoxGeometry(2.7, .1, 1.5), toon(0x4a2a1a, { detail: 'wood' }), -5.2, 2.1, -1); sol(-6.6, -1.8, -3.8, -.2);
  const cash = toonPerson('lady', { seed: 31, noProp: true, noHat: true }); cash.g.position.set(X - 5.2, 0, Z - 2.15); scene.add(cash.g); circles.push([X - 5.2, Z - 2.15, .4, 'in']);
  const pb = canvasTex(256, 64, (c, w, h) => { c.fillStyle = '#1c1c20'; c.fillRect(0, 0, w, h); c.fillStyle = '#f6d690'; c.font = 'bold 30px Georgia, serif'; c.textAlign = 'center'; c.fillText('PAY HERE', w / 2, 44); });
  A(new THREE.PlaneGeometry(1.6, .4), new THREE.MeshBasicMaterial({ map: pb }), -5.2, 2.45, -.24);
  // posters on the walls: the films downstairs, the band upstairs
  const post = (t1, t2, t3, x, z, ry) => { const tx = canvasTex(256, 380, (c, w, h) => { c.fillStyle = '#1b1b1f'; c.fillRect(0, 0, w, h); c.fillStyle = '#d9b45a'; c.fillRect(10, 10, w - 20, h - 20); c.fillStyle = '#1b1b1f'; c.fillRect(18, 18, w - 36, h - 36);
      c.fillStyle = '#f2ead4'; c.textAlign = 'center'; c.font = 'bold 26px Georgia'; c.fillText(t1, w / 2, 80); c.font = 'bold 38px Arial Black, Arial'; t2.split('\n').forEach((l, k) => c.fillText(l, w / 2, 160 + k * 46)); c.font = 'italic 22px Georgia'; c.fillText(t3, w / 2, h - 50); });
    A(new THREE.BoxGeometry(1.1, 1.6, .06), gold, x, 1.8, z, ry); const p = A(new THREE.PlaneGeometry(.98, 1.46), toon(0xffffff, { map: tx, emissive: 0x2a2010 }), x + Math.sin(ry) * .04, 1.8, z + Math.cos(ry) * .04, ry); };
  post('TONIGHT · UPSTAIRS', 'DANCING\nTILL\nMIDNIGHT', 'Lenny Lane & his Band', 4.5, -D / 2 + .3, 0); post('NOW SHOWING', 'THE\nMALTESE\nBRIEF', 'every box ticked', -2.5, -D / 2 + .3, 0);
  post('COMING SOON', 'TOP\nHAT', 'they dance!', W / 2 - .3, 2.5, -Math.PI / 2); post('ALSO', 'NIGHT\nMUST\nFALL', 'a thriller', W / 2 - .3, -1.5, -Math.PI / 2);
  // the lift: a brass cage in a marble frame, the trellis gate, the dial over the door that says where it is
  const LX = 0, LZ = -D / 2 + .25;
  A(new THREE.BoxGeometry(3.2, 3.4, .3), toon(0x3a3632), LX, 1.7, LZ); A(new THREE.BoxGeometry(2.2, 2.6, .1), toon(0x14110e), LX, 1.3, LZ + .12);
  for (let k = 0; k < 9; k++) { const b = A(new THREE.BoxGeometry(.04, 2.5, .03), gold, LX - 1 + k * .25, 1.3, LZ + .2); }
  for (let k = 0; k < 8; k++) { const b = A(new THREE.BoxGeometry(.04, 1.3, .03), gold, LX - 1 + k * .28 + .14, 1.3, LZ + .22); b.rotation.z = (k % 2 ? 1 : -1) * .55; }
  A(new THREE.CylinderGeometry(.42, .42, .06, 24, 1, false, 0, Math.PI), gold, LX, 3.1, LZ + .2).rotation.set(Math.PI / 2, 0, 0);
  const needle = A(new THREE.BoxGeometry(.03, .34, .02), dark, LX, 3.1, LZ + .26); LOBBY.needle = needle;
  const lb = canvasTex(256, 48, (c, w, h) => { c.fillStyle = '#14110e'; c.fillRect(0, 0, w, h); c.fillStyle = '#e9cf8a'; c.font = 'bold 26px Georgia, serif'; c.textAlign = 'center'; c.fillText('BALLROOM ↑', w / 2, 34); });
  A(new THREE.PlaneGeometry(1.4, .26), new THREE.MeshBasicMaterial({ map: lb }), LX, 3.62, LZ + .17);
  const att = toonPerson('newsboy', { seed: 44, noProp: true }); att.g.position.set(X + LX + 1.8, 0, Z + LZ + .9); att.g.rotation.y = -.5; scene.add(att.g); circles.push([X + LX + 1.8, Z + LZ + .9, .4, 'in']);
  // palms in brass pots, a settee, and a few people waiting for the lift
  for (const [x, z] of [[-W / 2 + .9, -D / 2 + .9], [W / 2 - .9, -D / 2 + .9], [-W / 2 + .9, D / 2 - 1.2], [W / 2 - .9, D / 2 - 1.2]]) { const pp = pottedPalm(x * 7.1 + z); pp.position.set(x, 0, z); G.add(pp); sol(x - .4, z - .4, x + .4, z + .4); }
  A(new THREE.BoxGeometry(2.4, .45, .8), toon(0x6a1e22), 5.2, .35, 3); A(new THREE.BoxGeometry(2.4, .7, .2), toon(0x6a1e22), 5.2, .7, 3.35); sol(4, 2.5, 6.4, 3.5);
  const wait = [['gent', 2.4, -3.8, 2.6], ['lady', 1.9, -3.3, 2.9], ['gent', 5.6, 2.5, Math.PI]].map(([k, x, z, r], i) => { const p = toonPerson(k, { seed: 60 + i, noProp: true, noHat: k === 'gent' }); p.g.position.set(X + x, 0, Z + z); p.g.rotation.y = r; scene.add(p.g); circles.push([X + x, Z + z, .4, 'in']); return p; });
  { const p = wait[2]; p.hip.position.y = .5; p.baseHip = .5; p.legs.forEach(l => { l.h.rotation.set(-1.45, 0, 0); l.k.rotation.x = 1.45; }); p.arms.forEach(a => { a.sh.rotation.set(-.45, 0, Math.sign(a.sh.position.x) * .12); a.e.rotation.set(-.85, 0, 0); }); p.g.position.z = Z + 2.85; }
  FX.push(t => { if (!LOBBY.inside) return; cash.head.rotation.y = Math.sin(t * .5) * .3; att.head.rotation.y = Math.sin(t * .3) * .4; wait[0].head.rotation.y = Math.sin(t * .7) * .3; wait[1].head.rotation.y = -.4 + Math.sin(t * .9) * .2;
    needle.rotation.z = Math.sin(t * .4) * .9; });
  // a chandelier and the lamps on the pay box
  const ch = new THREE.Group(); ch.position.set(X, H - .9, Z); scene.add(ch); const bulb = new THREE.MeshBasicMaterial({ color: 0xffe3a6 });
  for (let k = 0; k < 10; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(.08, 8, 6), bulb); b.position.set(Math.cos(k / 10 * 6.28) * .6, -.1, Math.sin(k / 10 * 6.28) * .6); ch.add(b); }
  ch.add(new THREE.Mesh(new THREE.TorusGeometry(.6, .03, 6, 24), gold)).rotation.x = Math.PI / 2;
  for (const [x, y, z, i] of [[0, H - 1, 0, 10], [-5.2, 2.4, -1, 4], [0, 3, -D / 2 + 1.5, 5]]) { const L = new THREE.PointLight(0xffd59a, 0, 16, 1.3); L.position.set(X + x, y, Z + z); L.userData.base = i; scene.add(L); LOBBY.lights.push(L); }
  bakeVC(G); lightsOn(LOBBY.lights, false);
  LOBBY.door = [X, Z + D / 2 - 1]; LOBBY.lift = [X + LX, Z + LZ + 1.3]; LOBBY.enter = [X, Z + D / 2 - 1.6];
}
function buildBallroom() {
  regentLobby();
  const X = BALL.X, Z = BALL.Z, W = 30, D = 22, HW = 5.2, G = new THREE.Group(); G.position.set(X, 0, Z); scene.add(G);
  const A = (geo, m, x, y, z, ry = 0, p = G) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  const sol = (x0, z0, x1, z1) => { addSolid([[X + x0, Z + z0], [X + x1, Z + z0], [X + x1, Z + z1], [X + x0, Z + z1]]); solids[solids.length - 1].lvl = 'in'; };
  // the sprung maple floor, laid in long boards
  const fl = canvasTex(512, 512, (c, w, h) => { for (let j = 0; j < 16; j++) for (let i = 0; i < 4; i++) { const off = (j % 2) * 64; c.fillStyle = ['#b98a55', '#c69863', '#b07f4c', '#c08f5a'][(i + j * 3) % 4]; c.fillRect(i * 128 + off - 128, j * 32, 127, 31); c.fillRect(i * 128 + off, j * 32, 127, 31); } c.fillStyle = 'rgba(40,20,5,.5)'; for (let j = 0; j < 16; j++) c.fillRect(0, j * 32 + 31, w, 1); });
  fl.wrapS = fl.wrapT = THREE.RepeatWrapping; fl.repeat.set(5, 4); A(new THREE.PlaneGeometry(W, D), toon(0x6a4a36, { map: fl, detail: 'wood' }), 0, .01, 0).rotation.x = -Math.PI / 2;
  const cream = toon(0x3a1c1a, { detail: 'plaster' }), gold = toon(0xa88438), night = new THREE.MeshBasicMaterial({ color: 0x141c30 });
  // walls with tall arched windows on the long sides, the town's lights out there in the dark
  for (const [x, z, w, d] of [[0, -D / 2, W, .4], [0, D / 2, W, .4], [-W / 2, 0, .4, D], [W / 2, 0, .4, D]]) A(new THREE.BoxGeometry(w, HW, d), cream, x, HW / 2, z);
  sol(-W / 2 - .5, -D / 2 - .5, W / 2 + .5, -D / 2 + .25); sol(-W / 2 - .5, D / 2 - .25, W / 2 + .5, D / 2 + .5); sol(-W / 2 - .5, -D / 2, -W / 2 + .25, D / 2); sol(W / 2 - .25, -D / 2, W / 2 + .5, D / 2);
  const win = new THREE.Shape(); win.moveTo(-.8, 0); win.lineTo(-.8, 2.2); win.absarc(0, 2.2, .8, Math.PI, 0, true); win.lineTo(.8, 0); win.lineTo(-.8, 0);
  const winG = new THREE.ShapeGeometry(win, 12), townT = canvasTex(64, 128, (c, w, h) => { c.fillStyle = '#141c30'; c.fillRect(0, 0, w, h); c.fillStyle = '#f2c46a'; for (let k = 0; k < 14; k++) c.fillRect((k * 23) % 60, 70 + (k * 37) % 56, 3, 3); }), winM = new THREE.MeshBasicMaterial({ map: townT });
  for (const zs of [-1, 1]) for (let x = -11; x <= 11; x += 3.6) { const m = new THREE.Mesh(winG, winM); m.position.set(X + x, 1.3, Z + zs * (D / 2 - .22)); m.rotation.y = zs > 0 ? Math.PI : 0; scene.add(m); A(new THREE.BoxGeometry(.3, HW, .2), gold, x + 1.8, HW / 2, zs * (D / 2 - .25)); }
  A(new THREE.BoxGeometry(W, .35, .3), gold, 0, HW - .2, -D / 2 + .25); A(new THREE.BoxGeometry(W, .35, .3), gold, 0, HW - .2, D / 2 - .25);
  // the great arched glass roof: iron ribs over the dark, from wall to wall along the length of the hall
  { const vault = new THREE.Mesh(new THREE.CylinderGeometry(D / 2, D / 2, W, 28, 1, true, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0x0b0d14, side: THREE.BackSide })); vault.rotation.z = Math.PI / 2; vault.scale.set(.55, 1, 1); vault.position.set(X, HW, Z);
    // close both ends of the glass roof with a fan light: dark glass in a half-round frame, iron bars radiating from a little half-circle at the foot
    { const RZ = D / 2, RY = D / 2 * .55, iron2 = toon(0x2a2a2e), endGlass = new THREE.MeshBasicMaterial({ color: 0x0d1018, side: THREE.DoubleSide }), sh = new THREE.Shape(); sh.moveTo(RZ, 0); for (let k = 1; k <= 32; k++) { const a = k / 32 * Math.PI; sh.lineTo(Math.cos(a) * RZ, Math.sin(a) * RY); } sh.lineTo(RZ, 0);
      for (const xs of [-1, 1]) { const E = new THREE.Group(); E.position.set(X + xs * (W / 2 - .05), HW, Z); E.rotation.y = Math.PI / 2; scene.add(E); E.add(new THREE.Mesh(new THREE.ShapeGeometry(sh), endGlass));
        const bar = (x0, y0, x1, y1, w = .09) => { const L = Math.hypot(x1 - x0, y1 - y0), m = new THREE.Mesh(new THREE.BoxGeometry(L, w, .08), iron2); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, xs * .03); m.rotation.z = Math.atan2(y1 - y0, x1 - x0); E.add(m); };
        const r0 = 1.8, ry0 = 1.8 * .8; for (let k = 0; k <= 6; k++) { const a = k / 6 * Math.PI; bar(Math.cos(a) * r0, Math.sin(a) * ry0, Math.cos(a) * RZ, Math.sin(a) * RY); }
        for (let k = 0; k < 16; k++) { const a0 = k / 16 * Math.PI, a1 = (k + 1) / 16 * Math.PI; bar(Math.cos(a0) * r0, Math.sin(a0) * ry0, Math.cos(a1) * r0, Math.sin(a1) * ry0, .1); bar(Math.cos(a0) * RZ, Math.sin(a0) * RY, Math.cos(a1) * RZ, Math.sin(a1) * RY, .14); }
        bar(-RZ, .05, RZ, .05, .16); } } scene.add(vault);
    const iron = toon(0x2a2a2e); for (let x = -W / 2 + 1.5; x <= W / 2 - 1.5; x += 2.5) { const r = new THREE.Mesh(new THREE.TorusGeometry(D / 2 - .1, .07, 4, 28, Math.PI), iron); r.rotation.y = Math.PI / 2; r.scale.set(1, .55, 1); r.position.set(X + x, HW, Z); scene.add(r); }
    for (let k = 1; k < 6; k++) { const a = k / 6 * Math.PI, y = HW + Math.sin(a) * (D / 2 - .1) * .55, z = Math.cos(a) * (D / 2 - .1); const p = new THREE.Mesh(new THREE.BoxGeometry(W - 3, .06, .06), iron); p.position.set(X, y, Z + z); scene.add(p); }
  }
  { const pts = []; for (let i = 0; i < 90; i++) { const a = .25 + ((i * 1.7) % 2.6), x = ((i * 37) % 27) - 13.5; pts.push(X + x, HW + Math.sin(a) * (D / 2 - .4) * .55, Z + Math.cos(a) * (D / 2 - .4)); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xe8e6ff, size: .09, fog: false }))); }
  // the bandstand: a raised stage, a gilded shell behind, the band's music stands with the leader's initials on
  const SX = -W / 2 + 3.6;
  A(new THREE.BoxGeometry(7, .6, 13), toon(0x4a2a1a, { detail: 'wood' }), SX, .3, 0); A(new THREE.BoxGeometry(.2, .62, 13.2), gold, SX + 3.5, .31, 0); sol(-W / 2, -6.6, SX + 3.5, 6.6);
  A(new THREE.BoxGeometry(2.4, .3, 9), toon(0x4a2a1a, { detail: 'wood' }), SX - 1.8, .75, 0);
  for (let k = 0; k < 6; k++) { const r = new THREE.Mesh(new THREE.TorusGeometry(2.2 + k * .9, .12, 6, 28, Math.PI), k % 2 ? cream : gold); r.rotation.y = Math.PI / 2; r.position.set(SX - 3.3, .6, 0); G.add(r); }
  const stand = canvasTex(128, 96, (c, w, h) => { c.fillStyle = '#1c1c20'; c.fillRect(0, 0, w, h); c.strokeStyle = '#d9b45a'; c.lineWidth = 6; c.strokeRect(6, 6, w - 12, h - 12); c.fillStyle = '#d9b45a'; c.textAlign = 'center'; c.font = 'bold 20px Georgia, serif'; c.fillText('LENNY LANE', w / 2, 46); c.font = 'italic 13px Georgia, serif'; c.fillText('and his Band', w / 2, 68); });
  const standM = toon(0xffffff, { map: stand });
  for (const z of [-2.6, -.9, .9, 2.6]) { A(new THREE.BoxGeometry(.06, .7, .9), standM, SX + 1.4, .95, z); }
  // the band
  const play = []; BALL.play = play;
  const sax = () => { const g = new THREE.Group(), m = toon(0xd9b44a); const b = new THREE.Mesh(new THREE.CylinderGeometry(.05, .03, .55, 10), m); b.position.y = -.1; g.add(b); const bell = new THREE.Mesh(new THREE.CylinderGeometry(.09, .05, .14, 12), m); bell.position.set(0, -.42, .06); bell.rotation.x = -.6; g.add(bell); return g; };
  const horn = (len = .5, bellR = .1) => { const g = new THREE.Group(), m = toon(0xd9b44a); const b = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, len, 8), m); b.rotation.x = Math.PI / 2; b.position.z = len / 2; g.add(b); const bl = new THREE.Mesh(new THREE.CylinderGeometry(bellR, .03, .16, 12, 1, true), toon(0xd9b44a, { side: THREE.DoubleSide })); bl.rotation.x = Math.PI / 2; bl.position.z = len + .06; g.add(bl); return g; };
  const musician = (key, seed, x, z, seated, instr) => { const p = toonPerson(key, { seed, noProp: true, noHat: true }), y0 = x < SX - .6 ? .9 : .6; p.g.position.set(X + x, y0, Z + z); p.g.rotation.y = Math.PI / 2; scene.add(p.g);
    if (seated) { p.hip.position.y = .45; p.baseHip = .45; p.legs.forEach(l => { l.h.rotation.set(-1.45, 0, 0); l.k.rotation.x = 1.45; }); const ch = new THREE.Mesh(new THREE.BoxGeometry(.45, .05, .45), toon(0x2a1a10)); ch.position.set(X + x - .05, y0 + .42, Z + z); scene.add(ch); }
    if (instr === 'sax') { const s = sax(); s.position.set(0, .2, .2); p.torso.add(s); p.instObj = s; p.arms.forEach(a => { a.sh.rotation.set(-.55, 0, a.sh.position.x > 0 ? .25 : -.25); a.e.rotation.set(-1.2, 0, 0); }); }
    if (instr === 'trumpet' || instr === 'trombone') { const h = horn(instr === 'trombone' ? .9 : .45, instr === 'trombone' ? .13 : .09); h.position.set(0, .32, .08); h.rotation.x = -.15; p.head.parent.add(h); h.position.copy(p.head.position).add(new THREE.Vector3(0, -.06, .12)); p.arms.forEach(a => { a.sh.rotation.set(-1.25, 0, a.sh.position.x > 0 ? .35 : -.35); a.e.rotation.set(-.8, 0, 0); }); p.horn = h; }
    circles.push([X + x, Z + z, .4, 'in']); const ent = { p, instr, ph: Math.random() * 6, obj: p.instObj || p.horn }; play.push(ent); p.ent = ent; return p; };
  musician('trench', 11, SX + .5, -2.6, true, 'sax'); musician('gent', 12, SX + .5, -.9, true, 'sax'); musician('trench', 13, SX + .5, .9, true, 'sax'); musician('gent', 14, SX + .5, 2.6, true, 'sax');
  musician('gent', 15, SX - 1.8, -1.6, false, 'trumpet'); musician('trench', 16, SX - 1.8, .2, false, 'trumpet'); musician('gent', 17, SX - 1.8, 2.2, false, 'trombone');
  // drums, double bass, piano
  { const dk = toon(0xefe6d0), rim = toon(0xb3261e); A(new THREE.CylinderGeometry(.38, .38, .45, 16), dk, SX - 1.6, 1.3, -4.2).rotation.z = Math.PI / 2; A(new THREE.CylinderGeometry(.2, .2, .18, 14), rim, SX - 1.1, 1.5, -3.7); A(new THREE.CylinderGeometry(.3, .3, .02, 16), gold, SX - 1.2, 1.95, -4.8);
    const dr = musician('heavy', 18, SX - 2.4, -4.2, true, 'drums'); dr.ent.drums = [new THREE.Vector3(X + SX - 1.15, 1.6, Z - 3.75), new THREE.Vector3(X + SX - 1.3, 1.95, Z - 4.7)]; }
  { const bs = musician('trench', 19, SX - 2.2, 4.4, false, 'bass'); const body = new THREE.Mesh(new THREE.SphereGeometry(.35, 14, 10), toon(0x5a2e16)); body.scale.set(.55, 1.4, .3); body.position.set(X + SX - 1.8, 1.5, Z + 4.2); scene.add(body); const nk = new THREE.Mesh(new THREE.BoxGeometry(.06, 1.1, .05), toon(0x1a1a1a)); nk.position.set(X + SX - 1.8, 2.5, Z + 4.2); scene.add(nk); bs.ent.fixed = [new THREE.Vector3(X + SX - 1.7, 1.45, Z + 4.28), new THREE.Vector3(X + SX - 1.8, 2.3, Z + 4.15)]; }
  { A(new THREE.BoxGeometry(1.6, 1.0, .7), toon(0x0e0e0e), SX + 1.2, 1.1, -5.4); A(new THREE.BoxGeometry(1.6, .05, .9), toon(0x0e0e0e), SX + 1.2, 1.7, -5.5).rotation.x = -.6; const pn = musician('gent', 20, SX + 1.2, -4.6, true, 'piano'); pn.g.rotation.y = Math.PI; }
  // Lenny out front with his trumpet, leading
  const lenny = toonPerson('gent', { seed: 8.1, noProp: true, noHat: true }); lenny.g.position.set(X + SX + 3, .6, Z + 1.6); lenny.g.rotation.y = Math.PI / 2; scene.add(lenny.g); BALL.lenny = lenny;
  { const h = horn(.45, .09); lenny.head.parent.add(h); h.position.copy(lenny.head.position).add(new THREE.Vector3(0, -.06, .12)); lenny.horn = h; play.push({ p: lenny, instr: 'lenny', ph: 0, obj: h }); }
  circles.push([X + SX + 3, Z + 1.6, .45, 'in']);
  // a mirror ball over the floor, and its light thrown round the room
  const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(.55, 2), new THREE.MeshToonMaterial({ color: 0xdfe3ea, gradientMap: grad, flatShading: true, emissive: 0x30343c })); ball.position.set(X + 2, 7.8, Z); scene.add(ball); BALL.ball = ball;
  const flecks = new THREE.Group(); flecks.position.set(X + 2, 0, Z); scene.add(flecks); BALL.flecks = flecks; const fm = new THREE.MeshBasicMaterial({ color: 0xfff0d0, transparent: true, opacity: .28, depthWrite: false });
  for (let i = 0; i < 70; i++) { const a = i * 2.39996, r = 2 + (i * 7 % 11); const q = new THREE.Mesh(new THREE.PlaneGeometry(.07, .07), fm); q.position.set(Math.cos(a) * r, .03, Math.sin(a) * r); q.rotation.x = -Math.PI / 2; q.layers.set(1); flecks.add(q); }
  // the dancers: couples going round the floor anticlockwise, turning as they go
  const pal = [0x2c2c34, 0x3d2a30, 0x2b3542, 0x46413a, 0x342c3e, 0x2e3b34];
  for (let i = 0; i < 6; i++) { const cg = new THREE.Group(); scene.add(cg);
    const m = toonPerson(i % 2 ? 'gent' : 'trench', { seed: 200 + i, noProp: true, noHat: true }), w = toonPerson(i % 3 ? 'lady' : 'scarfgirl', { seed: 300 + i, noProp: true, noHat: true, coatCol: [0x8e8e94, 0x6e5a66, 0xb7b1a6, 0x4a5a6e, 0x8a6a6a, 0xc9c3b6][i % 6] });
    m.g.position.set(0, 0, -.24); w.g.position.set(0, 0, .24); w.g.rotation.y = Math.PI; cg.add(m.g, w.g);
    for (const [p, side] of [[m, 1], [w, -1]]) { p.arms[0].sh.rotation.set(-1.1, 0, -.5); p.arms[0].e.rotation.set(-.4, 0, 0); p.arms[1].sh.rotation.set(-.9, 0, .7); p.arms[1].e.rotation.set(-1.1, 0, 0); }
    BALL.dancers.push({ cg, m, w, ph: i / 6 * Math.PI * 2, rx: 6.6 + (i % 3) * .8, rz: 4.6 + (i % 2) * .7, spin: .9 + (i % 4) * .15 }); }
  // tables round the edge with people at them; a bar along the far wall
  const tbl = (x, z, n, seed) => { A(new THREE.CylinderGeometry(.55, .55, .05, 16), toon(0xf2efe6), x, .76, z); A(new THREE.CylinderGeometry(.06, .06, .76, 8), toon(0x2a2a2a), x, .38, z); sol(x - .5, z - .5, x + .5, z + .5);
    A(new THREE.CylinderGeometry(.04, .03, .14, 8), toon(0xd8c890), x + .15, .86, z - .1); A(new THREE.CylinderGeometry(.05, .05, .02, 8), toon(0xe8e8e8), x - .2, .8, z + .1);
    for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2 + .4, px = x + Math.cos(a) * .9, pz = z + Math.sin(a) * .9; const p = toonPerson(['gent', 'lady', 'trench', 'scarfgirl'][(seed + k) % 4], { seed: seed * 10 + k, noProp: true, noHat: true }); p.g.position.set(X + px, 0, Z + pz); p.g.rotation.y = Math.atan2(x - px, z - pz); scene.add(p.g);
      p.hip.position.y = .46; p.baseHip = .46; p.legs.forEach(l => { l.h.rotation.set(-1.45, 0, 0); l.k.rotation.x = 1.45; }); p.arms[k % 2].sh.rotation.set(-.6, 0, 0); p.arms[k % 2].e.rotation.set(-1.2, 0, 0);
      const ch = new THREE.Mesh(new THREE.BoxGeometry(.42, .05, .42), toon(0x5a3e2a, { detail: 'wood' })); ch.position.set(X + px, .44, Z + pz); scene.add(ch); play.push({ p, instr: 'table', ph: k + seed }); } };
  for (const [x, z, n, sd] of [[-4.5, -9, 3, 1], [-.5, -9.2, 2, 2], [3.5, -9, 3, 3], [7.5, -9.2, 2, 4], [-4.5, 9, 2, 5], [-.5, 9.2, 3, 6]]) tbl(x, z, n, sd);
  { const bar = toon(0x3a1e12, { detail: 'wood' }); A(new THREE.BoxGeometry(6, 1.1, .8), bar, 9.5, .55, 9.6); A(new THREE.BoxGeometry(6.2, .08, 1), gold, 9.5, 1.12, 9.6); sol(6.5, 9.1, 12.5, 10.4);
    for (let k = 0; k < 9; k++) A(new THREE.CylinderGeometry(.05, .06, .3, 8), toon([0x3a5a3a, 0x7a3a1a, 0xd8c890][k % 3]), 7 + k * .6, 2.2, 10.8);
    A(new THREE.BoxGeometry(6, .06, .3), toon(0x3a1e12, { detail: 'wood' }), 9.5, 2.02, 10.8);
    const bm = toonPerson('trench', { seed: 71, noProp: true, noHat: true }); bm.g.position.set(X + 9.5, 0, Z + 10.4); bm.g.rotation.y = Math.PI; scene.add(bm.g); play.push({ p: bm, instr: 'barman', ph: 1 });
    for (const [x, k, sd] of [[8, 'gent', 81], [10.5, 'lady', 82], [11.5, 'trench', 83]]) { const p = toonPerson(k, { seed: sd, noProp: true, noHat: true }); p.g.position.set(X + x, 0, Z + 8.7); scene.add(p.g); circles.push([X + x, Z + 8.7, .4, 'in']); playAct(p, sd % 2 ? 'consume' : 'idle_talking_loop', { loop: true, off: (sd * .31) % 1, speed: sd % 2 ? .45 : 1 }); } }
  // the lift doors you came up by, on the end wall
  A(new THREE.BoxGeometry(.3, 3.2, 3), toon(0x3a3632), W / 2 - .3, 1.6, 0); A(new THREE.BoxGeometry(.1, 2.6, 2.2), toon(0x14110e), W / 2 - .45, 1.3, 0);
  for (let k = 0; k < 9; k++) A(new THREE.BoxGeometry(.03, 2.5, .04), gold, W / 2 - .52, 1.3, -1 + k * .25);
  // lights: a warm wash, the band's footlights, and three coloured spots sweeping the floor
  for (const [x, y, z, i, c, d] of [[0, 7, 0, 1.2, 0xffc890, 30], [SX + 1, 3.5, 0, 10, 0xffb060, 10], [-1, 1.4, -9, 3.2, 0xffa850, 6], [-1, 1.4, 9, 3.2, 0xffa850, 6], [9.5, 2.2, 9.4, 3.5, 0xffb060, 6], [-5.6, 2.6, -10.6, 2, 0xffb060, 4], [5.2, 2.6, -10.6, 2, 0xffb060, 4], [-5.6, 2.6, 10.6, 2, 0xffb060, 4], [1.6, 2.6, 10.6, 2, 0xffb060, 4]]) { const L = new THREE.PointLight(c, 0, d, 1.2); L.position.set(X + x, y, Z + z); L.userData.base = i; scene.add(L); BALL.lights.push(L); }
  BALL.spots = [0xffd59a, 0xffc880, 0xffe2b0].map((c, i) => { const s = new THREE.SpotLight(c, 0, 30, i < 2 ? .16 : .2, .5, 1.2); if (i < 2) s.position.set(X + SX + 6.5, 6.8, Z + (i ? 2.5 : -3)); else s.position.set(X + 2, 9.5, Z); s.userData.base = 40; scene.add(s, s.target); BALL.lights.push(s); return s; });
  // ---- a night out: lamps on the tables, glasses and bottles, ashtrays with cigarettes burning, smoke hanging in the beams
  const lampShade = new THREE.MeshBasicMaterial({ color: 0xffc77a }), brassM = toon(0xb8923a), glassM = new THREE.MeshBasicMaterial({ color: 0xd8e4e8, transparent: true, opacity: .35, depthWrite: false }),
    drinkM = [new THREE.MeshBasicMaterial({ color: 0xe0a040 }), new THREE.MeshBasicMaterial({ color: 0x8a1a2a }), new THREE.MeshBasicMaterial({ color: 0xf2e6b0 })], bottleM = toon(0x1e3a22), foilM = toon(0xd8c070), ashM = toon(0x2a2a2a);
  const TIPS = [], WISPS = [];
  const smokeT = canvasTex(64, 64, (c, w, h) => { const g = c.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(.5, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
  const tableDress = (x, z, k) => {
    A(new THREE.CylinderGeometry(.04, .06, .22, 8), brassM, x, .9, z); const sh = new THREE.Mesh(new THREE.CylinderGeometry(.07, .12, .12, 12, 1, true), lampShade); sh.position.set(X + x, 1.06, Z + z); scene.add(sh);
    for (let g2 = 0; g2 < 3; g2++) { const a = g2 * 2.1 + k, gx = x + Math.cos(a) * .32, gz = z + Math.sin(a) * .32;
      A(new THREE.CylinderGeometry(.006, .006, .07, 5), glassM, gx, .825, gz); const bowl = new THREE.Mesh(new THREE.ConeGeometry(.045, .055, 10, 1, true), glassM); bowl.rotation.x = Math.PI; bowl.position.set(X + gx, .885, Z + gz); scene.add(bowl);
      const d = new THREE.Mesh(new THREE.ConeGeometry(.036, .04, 10), drinkM[(g2 + k) % 3]); d.rotation.x = Math.PI; d.position.set(X + gx, .88, Z + gz); scene.add(d); }
    if (k % 2 === 0) { A(new THREE.CylinderGeometry(.09, .08, .2, 12), brassM, x - .3, .89, z + .2); A(new THREE.CylinderGeometry(.035, .04, .28, 10), bottleM, x - .3, 1.02, z + .2); A(new THREE.CylinderGeometry(.018, .03, .08, 8), foilM, x - .3, 1.18, z + .2); }
    A(new THREE.CylinderGeometry(.06, .05, .02, 12), ashM, x + .25, .79, z - .25);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(.009, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff6a20 })); tip.position.set(X + x + .3, .81, Z + z - .25); scene.add(tip); TIPS.push(tip);
    for (let w = 0; w < 4; w++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeT, color: 0xb8b0a8, transparent: true, opacity: 0, depthWrite: false })); sp.position.set(X + x + .3, .85, Z + z - .25); sp.userData = { x: X + x + .3, z: Z + z - .25, ph: w / 4 + k * .13 }; scene.add(sp); WISPS.push(sp); } };
  [[-4.5, -9], [-.5, -9.2], [3.5, -9], [7.5, -9.2], [-4.5, 9], [-.5, 9.2]].forEach(([x, z], k) => tableDress(x, z, k));
  // the haze: soft smoke drifting at head height and gathering under the roof, lit by whatever's near it
  const HAZE = []; for (let i = 0; i < 34; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeT, color: 0x5e524a, transparent: true, opacity: .035 + (i % 5) * .01, depthWrite: false, fog: false }));
    const x = -12 + ((i * 7.3) % 25), z = -9 + ((i * 5.1) % 18), y = 2.2 + (i % 4) * 1.1; sp.position.set(X + x, y, Z + z); sp.scale.setScalar(4 + (i % 3) * 2.2); sp.userData = { x, y, z, ph: i * .7 }; sp.renderOrder = 3; scene.add(sp); HAZE.push(sp); }
  // beams you can see through the smoke, under each coloured spot
  const beamCone = new THREE.ConeGeometry(1.6, 1, 24, 1, true); beamCone.translate(0, -.5, 0);
  BALL.beams = BALL.spots.map(sp => { const m = new THREE.Mesh(beamCone, new THREE.MeshBasicMaterial({ color: sp.color, transparent: true, opacity: .035, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide })); m.layers.set(1); scene.add(m); return m; });
  if (BALL.beams[2]) BALL.beams[2].visible = false;   // the roaming spot over the floor shows only as its pool of light
  // Sid, the head waiter: black tails, a white napkin over his arm, by the door where nothing gets past him
  const sid = toonPerson('gent', { seed: 91.3, noProp: true, noHat: true, coatCol: 0x141416 }); sid.g.position.set(X + W / 2 - 3.6, 0, Z - 2.8); sid.g.rotation.y = -Math.PI / 2; scene.add(sid.g); BALL.sid = sid;
  { const nap = new THREE.Mesh(new THREE.BoxGeometry(.05, .32, .14), toon(0xf4f2ea)); nap.position.set(0, -.18, .03); const arm = sid.arms[0]; arm.e.add(nap); arm.sh.rotation.set(-.3, 0, -.15); arm.e.rotation.set(-1.5, 0, 0); }
  circles.push([X + W / 2 - 3.6, Z - 2.8, .45, 'in']);
  // waiters doing the rounds with trays
  const WAIT = [0, 1].map(i => { const w = toonPerson('gent', { seed: 95 + i, noProp: true, noHat: true, coatCol: 0xe8e4da }); scene.add(w.g); const tray = new THREE.Group(); tray.add(new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, .015, 16), brassM));
    for (let g2 = 0; g2 < 3; g2++) { const gl = new THREE.Mesh(new THREE.CylinderGeometry(.025, .02, .1, 8), drinkM[g2]); gl.position.set(Math.cos(g2 * 2.1) * .1, .055, Math.sin(g2 * 2.1) * .1); tray.add(gl); }
    tray.position.set(0, 1.42, .25); w.g.add(tray); return { w, ph: i * Math.PI, tray }; }); BALL.waiters = WAIT;
  // louder in here: the band right in front of you, and the room talking over it
  BALL.loud = () => { if (typeof musicBus !== 'undefined' && musicBus && AC) musicBus.gain.setTargetAtTime(.55, AC.currentTime, .4); };
  FX.push((t, dt) => { if (!BALL.inside) return;
    for (const [i, tp] of TIPS.entries()) tp.material.color.setRGB(1, .3 + Math.max(0, Math.sin(t * 1.3 + i * 2.1)) * .35, .08);
    for (const sp of WISPS) { const f = (t * .18 + sp.userData.ph) % 1; sp.position.set(sp.userData.x + Math.sin(t * .7 + sp.userData.ph * 9) * .06 * f * 3, .85 + f * 1.6, sp.userData.z + Math.cos(t * .5 + sp.userData.ph * 7) * .05 * f * 3); sp.scale.setScalar(.08 + f * .55); sp.material.opacity = Math.sin(f * Math.PI) * .22; }
    for (const sp of HAZE) { const u = sp.userData; sp.position.set(X + u.x + Math.sin(t * .05 + u.ph) * 1.2, u.y + Math.sin(t * .07 + u.ph) * .3, Z + u.z + Math.cos(t * .04 + u.ph) * 1.2); }
    BALL.spots.forEach((s, i) => { const b = BALL.beams[i], tp = s.target.position, d = new THREE.Vector3().subVectors(tp, s.position), L = d.length(); b.position.copy(s.position); b.scale.set(L * Math.tan(s.angle) / 1.6, L, L * Math.tan(s.angle) / 1.6); b.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.normalize()); });
    // the head waiter keeps an eye on you
    sid.head.rotation.y = Math.max(-.7, Math.min(.7, Math.atan2(player.x - sid.g.position.x, player.z - sid.g.position.z) - sid.g.rotation.y)); sid.torso.rotation.z = Math.sin(t * 2.1) * .015;
    // waiters weave between the tables and the floor's edge
    for (const { w, ph } of WAIT) { const a = t * .09 + ph, x = X + 2.2 + Math.cos(a) * 8.4, z = Z + Math.sin(a) * 7.4; w.g.position.set(x, 0, z); w.g.rotation.y = Math.atan2(-Math.sin(a) * 8.4, Math.cos(a) * 7.4); rubberWalk(w, t * 6 + ph, true); w.arms[1].sh.rotation.set(-1.3, 0, .2); w.arms[1].e.rotation.set(-1.2, 0, 0); } });

  // ---- the room from the concept: red velvet curtains behind the band, a singer at the microphone, curved red booths, brass sconces
  { const velvet = canvasTex(512, 256, (c, w, h) => { for (let x = 0; x < w; x++) { const f = .55 + .45 * Math.pow(Math.abs(Math.sin(x / w * Math.PI * 18)), .7); c.fillStyle = `rgb(${(92 * f) | 0},${(14 * f) | 0},${(20 * f) | 0})`; c.fillRect(x, 0, 1, h); } });
    const vM = toon(0xffffff, { map: velvet, side: THREE.DoubleSide }); vM.emissive && vM.emissive.setHex(0x120204);
    const cur = A(new THREE.PlaneGeometry(13, 5.2), vM, -W / 2 + .45, 2.6, 0, Math.PI / 2); cur.castShadow = false;
    for (const zs of [-1, 1]) { const sw = A(new THREE.PlaneGeometry(2.4, 5.2), vM, -W / 2 + 2.6, 2.6, zs * 6.4, Math.PI / 2 - zs * .5); sw.castShadow = false; }
    A(new THREE.BoxGeometry(.3, .7, 13.4), vM, -W / 2 + .6, 4.85, 0); A(new THREE.BoxGeometry(.32, .08, 13.4), gold, -W / 2 + .62, 4.48, 0);
    // the singer, in a long gown, at a chrome microphone at the front of the stage
    const sg = toonPerson('lady', { seed: 412, noProp: true, noHat: true, coatCol: 0x7a1a26 }); sg.g.position.set(X + SX + 2.6, .6, Z - 1.2); sg.g.rotation.y = Math.PI / 2; scene.add(sg.g); BALL.singer = sg; circles.push([X + SX + 2.6, Z - 1.2, .4, 'in']);
    const chrome = toon(0xc8ccd2); A(new THREE.CylinderGeometry(.18, .2, .03, 16), chrome, SX + 3.05, .62, -1.2); A(new THREE.CylinderGeometry(.012, .012, 1.42, 8), chrome, SX + 3.05, 1.32, -1.2);
    A(new THREE.CapsuleGeometry(.035, .07, 4, 10), chrome, SX + 3.0, 2.06, -1.2).rotation.z = 1.2;
    sg.arms[0].sh.rotation.set(-.55, 0, -.2); sg.arms[0].e.rotation.set(-1.4, 0, 0);
    FX.push(t => { if (!BALL.inside) return; const b = t * 1.47; sg.torso.rotation.z = Math.sin(b * .5) * .05; sg.head.rotation.x = -.08 + Math.sin(b) * .04; sg.head.rotation.y = Math.sin(b * .25) * .25;
      sg.arms[1].sh.rotation.set(-.35 - Math.max(0, Math.sin(b * .25)) * .5, 0, .25 + Math.max(0, Math.sin(b * .25)) * .4); sg.arms[1].e.rotation.set(-.6, 0, 0); });
    // curved red leather booths round the tables at the edge of the floor
    const leather = toon(0x6a1618, { detail: 'grain' }), seatP = [[.98, 0], [1.38, 0], [1.38, .46], [.98, .46], [.98, 0]].map(([r, y]) => new THREE.Vector2(r, y)), backP = [[1.3, .44], [1.5, .44], [1.5, 1.15], [1.42, 1.2], [1.3, 1.15], [1.3, .44]].map(([r, y]) => new THREE.Vector2(r, y));
    for (const [x, z] of [[-4.5, -9], [-.5, -9.2], [3.5, -9], [7.5, -9.2], [-4.5, 9], [-.5, 9.2]]) { const ps = z < 0 ? Math.PI - 1.25 : -1.25;
      for (const pr of [seatP, backP]) { const m = new THREE.Mesh(new THREE.LatheGeometry(pr, 18, ps, 2.5), leather); m.position.set(x, 0, z); m.castShadow = m.receiveShadow = true; G.add(m); } }
    // brass sconces with little silk shades by the walls' lamps
    const shade = new THREE.MeshBasicMaterial({ color: 0xffbf70 });
    for (const [x, z, ry] of [[-5.6, -10.75, 0], [5.2, -10.75, 0], [-5.6, 10.75, Math.PI], [1.6, 10.75, Math.PI]]) { A(new THREE.BoxGeometry(.06, .3, .22), gold, x, 2.5, z, ry); const sh = new THREE.Mesh(new THREE.CylinderGeometry(.07, .13, .18, 12, 1, true), shade); sh.position.set(X + x, 2.68, Z + z + (ry ? -.2 : .2)); scene.add(sh); }
  }
  bakeVC(G); lightsOn(BALL.lights, false);
  BALL.enter = [X + W / 2 - 2, Z]; BALL.exit = [X + W / 2 - 1.2, Z]; BALL.lennyAt = [X + W / 2 - 4.6, Z - 2.8];   // the head waiter, not the band: you don't stop a bandleader mid-number
  FX.push((t, dt) => { if (!BALL.inside) return;
    const beat = t * 2.8;   // a slow foxtrot, about 84 to the minute
    for (const { p, instr, ph } of play) {
      if (instr === 'sax') { p.torso.rotation.x = Math.sin(beat * .5 + ph) * .08; p.torso.rotation.z = Math.sin(beat * .25 + ph) * .06; p.head.rotation.x = Math.sin(beat + ph) * .05; }
      else if (instr === 'trumpet' || instr === 'trombone') { p.torso.rotation.x = -.08 + Math.sin(beat * .5 + ph) * .07; p.g.rotation.y = Math.PI / 2 + Math.sin(beat * .125 + ph) * .2; if (p.horn) p.horn.rotation.x = -.15 + Math.sin(beat * .5 + ph) * .06; }
      else if (instr === 'drums') { p.arms[0].sh.rotation.x = -.8 + Math.max(0, Math.sin(beat * 2)) * .5; p.arms[1].sh.rotation.x = -.8 + Math.max(0, Math.sin(beat * 2 + Math.PI)) * .5; p.head.rotation.x = Math.abs(Math.sin(beat)) * .12; }
      else if (instr === 'bass') { p.arms[1].sh.rotation.x = -.6 + Math.sin(beat * 2) * .15; p.torso.rotation.z = Math.sin(beat * .5) * .05; p.head.rotation.x = Math.abs(Math.sin(beat)) * .1; }
      else if (instr === 'piano') { p.arms.forEach((a, k) => { a.sh.rotation.x = -.9 + Math.sin(beat * 2 + k * 1.3) * .12; a.e.rotation.x = -.7; }); p.head.rotation.z = Math.sin(beat * .5) * .08; }
      else if (instr === 'table' || instr === 'drinker') { p.head.rotation.y = Math.sin(t * .8 + ph) * .4; p.torso.rotation.z = Math.sin(beat * .5 + ph) * .04; if (instr === 'drinker') p.hip.position.y = p.baseHip + Math.abs(Math.sin(beat * .5 + ph)) * .02; }
      else if (instr === 'barman') { p.arms[1].sh.rotation.x = -.8 + Math.sin(t * 3) * .3; p.head.rotation.y = Math.sin(t * .6) * .5; } }
    lenny.torso.rotation.x = -.1 + Math.sin(beat * .5) * .08; lenny.g.rotation.y = Math.PI / 2 + Math.sin(beat * .125) * .35; lenny.arms.forEach(a => { a.sh.rotation.set(-1.25, 0, a.sh.position.x > 0 ? .35 : -.35); a.e.rotation.set(-.8, 0, 0); }); lenny.hip.position.y = lenny.baseHip + Math.abs(Math.sin(beat * .5)) * .03;
    for (const d of BALL.dancers) {   // a slow foxtrot: the couple drifts round the room, box-stepping, turning a quarter at a time, close in hold
      const a = d.ph + t * .035, bp = ((t * .3 + d.ph * .7) % 1) * 4, k = Math.floor(bp), u = bp - k, e = u * u * (3 - 2 * u), C = [[0, 0], [.24, 0], [.24, .24], [0, .24]], c0 = C[k], c1 = C[(k + 1) % 4];
      const turn = -a + Math.PI / 2 + Math.floor((t * .3 + d.ph * .7)) * Math.PI / 2 * .5 + e * Math.PI / 4 * (k === 3 ? 1 : 0), lx = c0[0] + (c1[0] - c0[0]) * e, lz = c0[1] + (c1[1] - c0[1]) * e;
      d.cg.position.set(X + 2 + Math.cos(a) * d.rx + lx * Math.cos(turn) + lz * Math.sin(turn), 0, Z + Math.sin(a) * d.rz - lx * Math.sin(turn) + lz * Math.cos(turn)); d.cg.rotation.y = turn;
      d.cg.rotation.z = Math.sin(bp * Math.PI * .5) * .02;
      d.m.g.position.z = -.17; d.w.g.position.z = .17; const st = bp * Math.PI * .5 + d.ph; rubberWalk(d.m, st, true); rubberWalk(d.w, st + Math.PI, true);
      for (const [p, sgn] of [[d.m, 1], [d.w, -1]]) { const [hold, wrap] = p.arms[0].sh.position.x * sgn > 0 ? [p.arms[0], p.arms[1]] : [p.arms[1], p.arms[0]];
        hold.sh.rotation.set(-1.05, 0, Math.sign(hold.sh.position.x) * .85); hold.e.rotation.set(-.75, 0, 0);       // joined hands raised out to the side
        wrap.sh.rotation.set(-.85, 0, -Math.sign(wrap.sh.position.x) * .7); wrap.e.rotation.set(-1.55, 0, 0);        // the other arm round the partner's back
        p.torso.rotation.x = -.04 + Math.sin(st) * .015; p.head.rotation.y = sgn * .5; } }
    ball.rotation.y += dt * .5; flecks.rotation.y += dt * .5;
    BALL.spots.forEach((s, i) => { if (i === 0) s.target.position.set(X + SX + 2.6, .6, Z - 1.2); else if (i === 1) s.target.position.set(X + SX - .6, .6, Z + .6); else s.target.position.set(X + 2 + Math.cos(t * .11) * 6, 0, Z + Math.sin(t * .09) * 4.5); }); });
}
function setIndoorAtmos(fog, bg, hs, hg, hi) { if (!PUB.inside) outsideAtmos = { fog: scene.fog, bg: scene.background, hs: HEMI.color.getHex(), hg: HEMI.groundColor.getHex(), hi: HEMI.intensity, ml: moonLight.intensity };
  scene.fog = fog; scene.background = bg; HEMI.color.setHex(hs); HEMI.groundColor.setHex(hg); HEMI.intensity = hi; moonLight.intensity = 0; }
function lightsOn(list, on) { list.forEach(l => { l.visible = on; l.intensity = on ? (l.userData.base || 8) : 0; }); }   // hidden lights cost nothing; switched while the screen is dark
function enterLobby() {
  if (PUB.inside) return;
  iris(true).then(() => { setIndoorAtmos(new THREE.Fog(0x1a120c, 14, 40), new THREE.Color(0x120c08), 0xffe0b0, 0x4a3020, .9); PUB.inside = true; LOBBY.inside = true; LEVEL = 'in';
    lightsOn(LOBBY.lights, true); setMusicMode('ballroom'); player.set(LOBBY.enter[0], 0, LOBBY.enter[1]); yaw = 0; pitch = 0; gy = 0; jumpY = 0; vy = 0; lastStreet = 'The Regent · the foyer'; $('street').textContent = lastStreet;
    GOAL = S.regent ? new THREE.Vector3(LOBBY.door[0], 0, LOBBY.door[1]) : new THREE.Vector3(LOBBY.lift[0], 0, LOBBY.lift[1]); iris(false);
    if (!LOBBY.seen) { LOBBY.seen = true; toast('The band’s going full tilt upstairs. You can feel it through the floor.'); } });
}
function leaveLobby() {
  iris(true).then(() => { PUB.inside = false; LOBBY.inside = false; LEVEL = 'hi'; const o = outsideAtmos; scene.fog = o.fog; scene.background = o.bg; HEMI.color.setHex(o.hs); HEMI.groundColor.setHex(o.hg); HEMI.intensity = o.hi; moonLight.intensity = o.ml;
    lightsOn(LOBBY.lights, false); setMusicMode('street'); player.set(REGENT[0], 0, REGENT[1]); yaw = REGENT[2] + Math.PI; gy = 0; lastStreet = '';
    GOAL = S.regent && CH3.site ? new THREE.Vector3(CH3.site.gate[0], 0, CH3.site.gate[1]) : null; iris(false); objectives(); });
}
function liftRide(up) {
  sfx('lift', .9);
  iris(true).then(() => new Promise(r => setTimeout(r, 1700))).then(() => {
    if (up) { lightsOn(LOBBY.lights, false); LOBBY.inside = false; BALL.inside = true; setIndoorAtmos(new THREE.Fog(0x0c0907, 4, 30), new THREE.Color(0x060506), 0xc8a070, 0x160c08, .16); if (BALL.loud) BALL.loud();
      lightsOn(BALL.lights, true); player.set(BALL.enter[0], 0, BALL.enter[1]); yaw = Math.PI / 2; lastStreet = 'The Regent · the ballroom';
      GOAL = S.regent ? new THREE.Vector3(BALL.exit[0], 0, BALL.exit[1]) : new THREE.Vector3(BALL.lennyAt[0], 0, BALL.lennyAt[1]); if (!S.ballroom) { S.ballroom = true; objectives(); } }
    else { lightsOn(BALL.lights, false); BALL.inside = false; if (musicBus && AC) musicBus.gain.setTargetAtTime(.3, AC.currentTime, .4); LOBBY.inside = true; setIndoorAtmos(new THREE.Fog(0x1a120c, 14, 40), new THREE.Color(0x120c08), 0xffe0b0, 0x4a3020, .9);
      lightsOn(LOBBY.lights, true); player.set(LOBBY.lift[0], 0, LOBBY.lift[1] + .4); yaw = Math.PI; lastStreet = 'The Regent · the foyer'; GOAL = new THREE.Vector3(LOBBY.door[0], 0, LOBBY.door[1]); }
    pitch = 0; gy = 0; jumpY = 0; vy = 0; $('street').textContent = lastStreet; iris(false); });
}
function talkLenny() {
  if (BALL.sid) talkFrom(BALL.sid.g.position.x, BALL.sid.g.position.z, BALL.sid.g);
  if (S.regent) { toast('“Mind how you go, detective.”'); return; }
  say(['bl_1', 'ch4_d2', 'bl_2', 'bl_3', 'ch4_d3', 'bl_4']).then(() => { S.regent = true; objectives(); GOAL = new THREE.Vector3(BALL.exit[0], 0, BALL.exit[1]); toast('New lead: the Churchill Square building site'); });
}

/* ---------- CHAPTER FIVE · Churchill Square at midnight: Grimsby & Grime, the fight, the climb, the top ---------- */
const CHASE = { active: false, segs: [], plats: [], y: 0, vy: 0, ground: true, ckpt: null, maxY: 0, route: null, sTop: 0 };
function siteFinale() {
  const [X0, X1, Z0, Z1] = [-214, -80, 46, 152], mz = (Z0 + Z1) / 2;
  const free = (x, z, r) => { for (let a = 0; a < 6.28; a += .5) for (let q = 0; q <= r; q += 1) if (blocked(x + Math.cos(a) * q, z + Math.sin(a) * q)) return false; return true; };
  // the meeting, under a work lamp just inside the gate; the steel frame he runs up, further in
  let meet = null; for (let r = 0; r < 30 && !meet; r += 1.5) for (let a = 0; a < 6.28 && !meet; a += .4) { const x = X1 - 14 + Math.cos(a) * r, z = mz + Math.sin(a) * r; if (x < X1 - 6 && x > X0 + 8 && free(x, z, 5)) meet = [x, z]; }
  let tower = null; for (let r = 0; r < 50 && !tower; r += 2) for (let a = 0; a < 6.28 && !tower; a += .3) { const x = (meet ? meet[0] : X1 - 30) - 16 + Math.cos(a) * r, z = mz + Math.sin(a) * r; if (x > X0 + 8 && x < X1 - 8 && z > Z0 + 8 && z < Z1 - 8 && free(x, z, 7) && (!meet || Math.hypot(x - meet[0], z - meet[1]) > 11)) tower = [x, z]; }
  if (!meet || !tower) return;
  const [mx, mzz] = meet; CH3.site = { meet, tower, gate: [X1 + 4, mz] };
  // the three of them: Grimsby with his contract and carnation, Grime cracking his knuckles, the designer backed against the girders
  const g = makeGreener(); g.g.position.set(mx - 1.6, 0, mzz + 1.2); scene.add(g.g); CH3.gp = g;
  const bk = new THREE.Mesh(new THREE.BoxGeometry(.3, .22, .03), toon(0x2a2624)); bk.position.set(.05, -.3, .3); g.arms[0].sh.add(bk);
  const gr = toonPerson('gent', { seed: 6.6, noProp: true }); gr.g.position.set(mx + .6, 0, mzz + 1.8); scene.add(gr.g); CH3.grimsby = gr;
  const ct = new THREE.Mesh(new THREE.PlaneGeometry(.22, .3), toon(0xf2efe6, { side: THREE.DoubleSide })); ct.position.set(0, -.55, .25); gr.arms[1].sh.add(ct);
  const cig = new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, .14, 6), toon(0x5a3a24)); cig.rotation.z = Math.PI / 2; cig.position.set(.06, -.06, .16); gr.head.add(cig);
  const carn = new THREE.Mesh(new THREE.SphereGeometry(.05, 8, 6), toon(0xd9364a)); carn.position.set(-.12, .35, .2); gr.torso.add(carn);
  const gm = toonPerson('heavy', { seed: 2.2, noProp: true }); gm.g.position.set(mx + 1.4, 0, mzz - .4); scene.add(gm.g); CH3.grime = gm;
  [g, gr, gm].forEach(p => p.g.lookAt(mx, 0, mzz + 6)); g.g.lookAt(gr.g.position.x, 0, gr.g.position.z); gr.g.lookAt(g.g.position.x, 0, g.g.position.z);
  FX.push(t => { const on = !!S.regent && !S.top; [g, gr, gm].forEach(p => { if (!p.moving) p.g.visible = on && !p.gone && !(fight && fight.cfg && fight.cfg.hide === p.g); });
    if (!on) return; gr.arms[1].sh.rotation.x = -1.1 + Math.sin(t * 1.7) * .15; gm.arms.forEach((a, k) => a.sh.rotation.x = -1.2 + Math.sin(t * 3 + k) * .08); if (!g.moving) g.head.rotation.y = Math.sin(t * .8) * .35; });
  // the work lamp
  const st = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 2.4, 6), toon(0x1a1a1a)); st.position.set(mx - 3, 1.2, mzz - 1); scene.add(st);
  const lm = new THREE.Mesh(new THREE.SphereGeometry(.16, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe2a8 })); lm.position.set(mx - 3, 2.45, mzz - 1); scene.add(lm);
  const L = new THREE.PointLight(0xffd8a0, 8, 14, 1.4); L.position.set(mx - 2.6, 2.4, mzz - .6); scene.add(L);
  circles.push([mx - 3, mzz - 1, .3]);
  // ---- the frame: a three-storey steel skeleton, the size of the shops it'll become. Columns on a grid, girders at each
  // floor, and the builders' plank ramps that take you up a floor at a time. Ramps on one side, open girders with gaps on the next
  const [tx, tz] = tower, HS = 5, FL = 3.6, LEVELS = 3, steel = toon(0x6a2e22), plate = toon(0x4a4440), rivet = toon(0x2a1a14), board = toon(0x8a6a44);
  const corners = [[-HS, -HS], [HS, -HS], [HS, HS], [-HS, HS]].map(([a, b]) => [tx + a, tz + b]);
  const SIDE = 2 * HS, NS = LEVELS * 2, sTop = SIDE * NS;
  // side k: even sides are a ramp up one floor, odd sides are the open girder at that floor
  const routeAt = s => { s = Math.max(0, Math.min(sTop, s)); const k = Math.min(NS - 1, Math.floor(s / SIDE)), u = (s - k * SIDE) / SIDE, a = corners[k % 4], b = corners[(k + 1) % 4];
    const base = Math.floor(k / 2) * FL, y = k % 2 === 0 ? base + u * FL : base + FL; return [a[0] + (b[0] - a[0]) * u, y, a[1] + (b[1] - a[1]) * u]; };
  CHASE.route = routeAt; CHASE.sTop = sTop;
  const F = new THREE.Group(); scene.add(F); const topY = LEVELS * FL;
  const box = (w, h, d, m, x, y, z, ry = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = true; F.add(o); return o; };
  // columns on a 3 x 3 grid, outside the walkway so they don't trip you; a stub above the roof for the next storey
  for (const fx of [-1, 0, 1]) for (const fz of [-1, 0, 1]) { if (!fx && !fz) continue; const x = tx + fx * (HS + .55), z = tz + fz * (HS + .55); box(.32, topY + 1.4, .32, steel, x, (topY + 1.4) / 2, z);
    addSolid([[x - .2, z - .2], [x + .2, z - .2], [x + .2, z + .2], [x - .2, z + .2]]); }
  { const x = tx, z = tz; box(.32, topY + 1.4, .32, steel, x, (topY + 1.4) / 2, z); }
  // ring girders and cross girders at every floor, just outside and across the walkway, so the frame reads as a building
  for (let L = 1; L <= LEVELS; L++) { const y = L * FL - .2, o = HS + .55;
    for (const [ax, az, bx, bz] of [[-o, -o, o, -o], [o, -o, o, o], [o, o, -o, o], [-o, o, -o, -o], [-o, 0, o, 0], [0, -o, 0, o]]) { const len = Math.hypot(bx - ax, bz - az); box(.22, .34, len, steel, tx + (ax + bx) / 2, y, tz + (az + bz) / 2, Math.atan2(bx - ax, bz - az)); } }
  // diagonal wind bracing on two faces
  for (let L = 0; L < LEVELS; L++) for (const fz of [-1, 1]) { const y0 = L * FL, o = HS + .55, len = Math.hypot(o, FL); const b = box(.08, len, .08, steel, tx - o / 2, y0 + FL / 2, tz + fz * o); b.rotation.z = Math.atan2(o, FL); }
  const seg = (A, B, w) => CHASE.segs.push({ ax: A[0], az: A[2], ay: A[1], bx: B[0], bz: B[2], by: B[1], w });
  const beam = (s0, s1) => { const A = routeAt(s0), B = routeAt(s1), len = Math.hypot(B[0] - A[0], B[2] - A[2]), m = box(.5, .26, len, steel, (A[0] + B[0]) / 2, A[1] - .13, (A[2] + B[2]) / 2, Math.atan2(B[0] - A[0], B[2] - A[2]));
    for (let q = .3; q < len; q += .6) { const k = q / len, rv = new THREE.Mesh(new THREE.SphereGeometry(.03, 5, 4), rivet); rv.position.set(A[0] + (B[0] - A[0]) * k + Math.cos(m.rotation.y) * .18, A[1] + .005, A[2] + (B[2] - A[2]) * k - Math.sin(m.rotation.y) * .18); F.add(rv); }
    seg(A, B, .38); };
  const ramp = (s0, s1) => { const A = routeAt(s0), B = routeAt(s1), run = Math.hypot(B[0] - A[0], B[2] - A[2]), m = new THREE.Mesh(new THREE.BoxGeometry(.9, .07, Math.hypot(run, B[1] - A[1])), board);
    m.position.set((A[0] + B[0]) / 2, (A[1] + B[1]) / 2 - .04, (A[2] + B[2]) / 2); m.rotation.order = 'YXZ'; m.rotation.y = Math.atan2(B[0] - A[0], B[2] - A[2]); m.rotation.x = -Math.atan2(B[1] - A[1], run); m.castShadow = true; F.add(m);
    for (let q = .4; q < run; q += .45) { const k = q / run, c = new THREE.Mesh(new THREE.BoxGeometry(.9, .04, .05), toon(0x5e4630)); c.position.set(A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k + .01, A[2] + (B[2] - A[2]) * k); c.rotation.copy(m.rotation); F.add(c); }   // cleats to grip
    seg(A, B, .5); };
  const landing = (s, big) => { const P = routeAt(s), hw = big ? 1.9 : .8; box(hw * 2, .16, hw * 2, plate, P[0], P[1] - .08, P[2]); CHASE.plats.push({ x: P[0], z: P[2], y: P[1], hw, s }); };
  // ground: the foot of the first ramp
  { const P = routeAt(0), d = [(corners[1][0] - corners[0][0]) / SIDE, (corners[1][1] - corners[0][1]) / SIDE]; CHASE.start = [P[0] - d[0] * 1.2, P[2] - d[1] * 1.2]; }
  landing(0);
  for (let k = 0; k < NS; k++) { const s = k * SIDE;
    if (k % 2 === 0) ramp(s + .8, s + SIDE - .8);
    else { const gaps = k === 1 ? [.5] : k === 3 ? [.33, .67] : [.25, .5, .75], gw = k === 1 ? 1.0 : k === 3 ? 1.3 : 1.5; let a = s + .8;   // gaps get wider the higher you go
      for (const g2 of gaps) { const c = s + SIDE * g2; beam(a, c - gw / 2); (CHASE.gaps = CHASE.gaps || []).push([c - gw / 2, c + gw / 2]); a = c + gw / 2; } beam(a, s + SIDE - .8); }
    landing(s + SIDE, k === NS - 1); }
  // the roof deck: boards over the last bay, a lamp and a flag, so the top reads from the street
  { const P = routeAt(sTop); for (let q = -3; q <= 3; q++) box(.5, .06, 4.4, board, tx + q * .55, topY - .02, tz + (P[2] > tz ? HS - 2.2 : -HS + 2.2));
    const lamp = new THREE.PointLight(0xffd8a0, 6, 16, 1.4); lamp.position.set(P[0], P[1] + 2.5, P[2]); scene.add(lamp); const bulb = new THREE.Mesh(new THREE.SphereGeometry(.18, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe2a8 })); bulb.position.set(P[0], P[1] + 2.4, P[2]); F.add(bulb);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.2, .7), new THREE.MeshBasicMaterial({ color: 0x8e231b, side: THREE.DoubleSide })); flag.position.set(P[0] + .6, P[1] + 3.4, P[2]); flag.userData.dyn = true; F.add(flag); const fp = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 3.6, 5), steel); fp.position.set(P[0], P[1] + 1.8, P[2]); F.add(fp); FX.push(t => flag.rotation.y = Math.sin(t * 2.4) * .3); }
  bakeVC(F);
  CHASE.topAt = routeAt(sTop);
}
// what's underfoot while you're up in the steel
function chaseGround(x, z, y) {
  let best = -1e9;
  for (const s of CHASE.segs) { const dx = s.bx - s.ax, dz = s.bz - s.az, L2 = dx * dx + dz * dz, t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / L2)); const px = s.ax + dx * t, pz = s.az + dz * t;
    if (Math.hypot(x - px, z - pz) > s.w) continue; if (t <= 0 || t >= 1) { const e = t <= 0 ? [s.ax, s.az] : [s.bx, s.bz]; if (Math.hypot(x - e[0], z - e[1]) > .25) continue; } const top = s.ay + (s.by - s.ay) * t; if (top <= y + .5 && top > best) best = top; }
  for (const p of CHASE.plats) if (Math.abs(x - p.x) <= p.hw && Math.abs(z - p.z) <= p.hw && p.y <= y + .5 && p.y > best) { best = p.y; if (p.y > (CHASE.ckpt ? CHASE.ckpt.y : -1) && !CHASE.ending) CHASE.ckpt = p; }
  if (y < .6 && !blocked(x, z)) best = Math.max(best, 0);
  return best;
}
function chaseStep(dt, fwd, str, running) {
  const C = CHASE; let moved = false;
  if (fwd || str) { const l = Math.hypot(fwd, str), sp = (running ? 6.2 : 4.2) * dt; player.x += (-Math.sin(yaw) * fwd + Math.cos(yaw) * str) / l * sp; player.z += (-Math.cos(yaw) * fwd - Math.sin(yaw) * str) / l * sp; moved = true; }
  const gnd = chaseGround(player.x, player.z, C.y);
  C.vy -= 15 * dt; C.y += C.vy * dt;
  if (C.y <= gnd) { if (!C.ground && C.vy < -4) { if (C.y > .6) sfxPlay(['land'], .7); else footstep(.6, .8); } C.y = gnd; C.vy = 0; C.ground = true; } else C.ground = C.y - gnd < .05;
  C.maxY = Math.max(C.maxY, C.y); gy = C.y; jumpY = 0;
  // fell: back to the last landing you reached
  if (C.y <= .01 && C.maxY > 2 && !C.falling) { C.falling = true; sfxPlay(['bodyfall'], .9); shake = .6;
    iris(true).then(() => { const k = C.ckpt || C.plats[0]; player.set(k.x, 0, k.z); C.y = k.y; C.vy = 0; C.maxY = k.y; iris(false); C.falling = false; toast(['Again.', 'Steady.', 'Eyes on the beam.', 'Don’t look down.'][Math.random() * 4 | 0]); }); }
  if (C.y < -30) { C.y = 0; }
  return moved;
}
function chaseJump() { if (CHASE.ground) { CHASE.vy = 5.8; CHASE.ground = false; } }
// the designer, a few beams ahead, all the way up
function designerChase(dt) {
  const g = CH3.gp, C = CHASE; if (!g || !C.route) return; g.g.visible = true;
  const tnow = performance.now() / 1000; let run = false, air = 0;
  // first he legs it across the yard to the foot of the frame
  if (!g.phase) g.phase = 'yard';
  if (g.phase === 'yard') { const dx = C.start[0] - g.g.position.x, dz = C.start[1] - g.g.position.z, d = Math.hypot(dx, dz);
    if (d < .35) { g.phase = 'climb'; g.s = 0; } else { const v = Math.min(d, dt * 5.4); g.g.position.x += dx / d * v; g.g.position.z += dz / d * v; g.g.position.y = 0; g.g.rotation.y = Math.atan2(dx, dz); run = true; } }
  if (g.phase === 'climb') {
    // then up the ramps and along the girders, jumping the gaps himself, keeping a few beams ahead; if you fall behind he waits and looks back
    let ps = 0; if (C.active) { let bd = 1e9; for (let s = 0; s <= C.sTop; s += .5) { const P = C.route(s); const d = Math.hypot(P[0] - player.x, P[2] - player.z) + Math.abs(P[1] - C.y) * 2; if (d < bd) { bd = d; ps = s; } } }
    const cap = Math.min(C.sTop, C.active ? ps + 9 : 7), ns = Math.min(cap, (g.s || 0) + dt * 4.6); run = ns > (g.s || 0) + 1e-4; g.s = Math.max(g.s || 0, ns);
    const P = C.route(g.s), N = C.route(Math.min(C.sTop, g.s + .5));
    for (const [a0, b0] of C.gaps || []) { const a = a0 - .5, b = b0 + .5; if (g.s > a && g.s < b) air = Math.sin((g.s - a) / (b - a) * Math.PI) * .8; }
    g.g.position.set(P[0], P[1] + air, P[2]);
    if (run) g.g.rotation.y = Math.atan2(N[0] - P[0], N[2] - P[2]); else { const want = Math.atan2(player.x - P[0], player.z - P[2]); let d = want - g.g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); g.g.rotation.y += d * Math.min(1, dt * 4); } }
  // the body: tucked in the air, pumping arms when he runs, catching his breath and glancing back when he waits
  const ph = tnow * 11;
  g.legs.forEach((l, k) => { if (air > .05) { l.h.rotation.x = k ? -.9 : -.3; if (l.k) l.k.rotation.x = k ? 1.3 : .6; } else if (run) { l.h.rotation.x = Math.sin(ph + k * Math.PI) * .8; if (l.k) l.k.rotation.x = Math.max(0, Math.sin(ph + k * Math.PI + 1.2)) * 1.1; } else { l.h.rotation.x = 0; if (l.k) l.k.rotation.x = 0; } });
  g.arms.forEach((a, k) => { a.sh.rotation.x = air > .05 ? -1.4 : run ? Math.sin(ph + k * Math.PI + Math.PI) * .7 : -.15 + Math.sin(tnow * 3 + k) * .05; if (a.e) a.e.rotation.x = run || air > .05 ? -1.1 : -.3; });
  if (g.torso) g.torso.rotation.x = run ? .22 : air > .05 ? .35 : Math.sin(tnow * 3) * .03;
  if (!run && air < .05) g.head.rotation.y = Math.sin(tnow * 1.3) * .25; else g.head.rotation.y *= .8;
}
function overhear() {
  if (!S.regent || S.overheard || !CH3.site || PUB.inside) return; const [mx, mz] = CH3.site.meet; if (Math.hypot(player.x - mx, player.z - mz) > 22) return;
  S.overheard = true; GOAL = new THREE.Vector3(CH3.grimsby.g.position.x, 0, CH3.grimsby.g.position.z); setMusicMode && setMusicMode('street');
  say(['gr_1', 'g_5', 'gr_2', 'f5_d1']).then(() => objectives());
}
function stepIn() {
  if (S.grimeDone) return;
  const intro = S.steppedIn ? ['gm_1b'] : ['gr_3', 'gm_1', 'f5_d2']; S.steppedIn = true;
  say(intro).then(() => { const gm = CH3.grime;
    startFight({ at: [gm.g.position.x, gm.g.position.z], key: 'heavy', seed: 2.2, name: 'Mr Grime', hp: 20, aggro: 1.3, intro: [], introMs: 1800, hide: gm.g, koCaption: 'Lights out, Mr Grime.', props: siteProps,
      onEnd: (won, f) => { if (!won) { gm.g.visible = true; toast('Get your breath back, then step in again.'); return; }
        S.grimeDone = true; gm.gone = true; const down = toonPerson('heavy', { seed: 2.2, noProp: true }); down.g.position.set(f.x, 0, f.z); down.g.rotation.y = f.face; scene.add(down.g); sitDazed(down);
        say(['gm_2', 'gr_4', 'f5_d3']).then(() => { const gr = CH3.grimsby; gr.moving = true; const t0 = performance.now(), sx = gr.g.position.x, sz = gr.g.position.z, gx = CH3.site.gate[0] + 10, gz = CH3.site.gate[1];
          FX.push(() => { const k = Math.min(1, (performance.now() - t0) / 5000); gr.g.position.set(sx + (gx - sx) * k, 0, sz + (gz - sz) * k); gr.g.lookAt(gx, 0, gz); gr.legs.forEach((l, q) => l.h.rotation.x = Math.sin(performance.now() / 80 + q * 3) * .6); if (k >= 1) gr.g.visible = false; });
          return say(['g_6']); }).then(() => { const g = CH3.gp; g.moving = true; g.s = 0; CHASE.armed = true; GOAL = new THREE.Vector3(CHASE.start[0], 0, CHASE.start[1]); objectives(); toast('He’s running for the steel. After him: Space to jump.'); }); } }); });
}
function siteProps(hx, hz) {
  const out = []; const spots = [[2.6, 1], [-2.4, 1.6], [1.8, -2.6], [-2, -2.2], [3.2, -1.2]];
  spots.forEach(([ox, oz], i) => { const x = hx + ox, z = hz + oz; if (blocked(x, z)) return; out.push(makeBreakable(x, z, ['crate', 'barrel', 'crate', 'plank', 'crate'][i])); });
  out.filter(p => p.kind === 'plank').forEach(p => { p.parts.forEach(m => p.g.remove(m)); const m = new THREE.Mesh(new THREE.BoxGeometry(.12, .06, 1.6), toon(0x8a6a44)); m.position.y = .04; m.rotation.y = .7; p.g.add(m); p.r = 0; });
  return out;
}
function updateChase(dt) {
  const C = CHASE; if (!C.armed || S.top) return;
  if (!C.active && Math.hypot(player.x - C.start[0], player.z - C.start[1]) < 1.6) { C.active = true; C.y = 0; C.vy = 0; C.maxY = 0; C.ckpt = C.plats[0]; GOAL = new THREE.Vector3(C.topAt[0], 0, C.topAt[2]); objectives(); }
  designerChase(dt);
  if (C.active && C.y > C.topAt[1] - .3 && Math.hypot(player.x - C.topAt[0], player.z - C.topAt[2]) < 1.9 && !C.ending) { C.ending = true; S.top = true; topOfTheWorld(); }
}
function topOfTheWorld() {
  GOAL = null; objectives(); const g = CH3.gp; g.moving = true; g.legs.forEach(l => l.h.rotation.x = 0); g.g.lookAt(player.x, g.g.position.y, player.z);
  say(['g_7', 'ch5_d1']).then(() => {
    const opts = [['receipt', 'The pub receipt', '“Two pints of bitter. Half of Brighton drinks bitter, detective.”', 'g_e1'], ['tarot', 'The tarot card', '“Zara gives those to everyone. She’s got a quota.”', 'g_e2'],
      ['charcoal', 'The stub of charcoal', '“Every art student south of Croydon has a box of that.”', 'g_e3'], ['note', 'The torn note in green ink', null]];
    const avail = opts.filter(([k]) => k === 'note' || S.clues[k] || S.pav[k] || S.items[k]);
    openPanel(`<h2>The man who killed the brief</h2><p style="margin:4px 0 0;color:var(--grey)">Fifteen metres up, the wind in the girders. Prove it's him: show him something only he could have left behind.</p><div class="choices">${avail.map(([k, nm]) => `<button class="btn ghost" data-e="${k}">${nm}</button>`).join('')}</div><p class="line" id="gr"></p>`);
    pc.querySelectorAll('[data-e]').forEach(b => b.onclick = () => { const o = avail.find(a => a[0] === b.dataset.e); if (o[2]) { $('gr').textContent = o[2]; b.disabled = true; if (o[3]) say([o[3]]); return; } closePanel(); closing(); });
  });
  const closing = () => { dawn(); say(['g_2', 'g_3', 'ch5_d2', 'ch5_d3', 'g_4', 'ch5_d4', 'ch5_d5', 'ch5_d6']).then(() => { S.caseClosed = true; objectives();
    openPanel(`<div style="text-align:center"><p style="margin:0;color:var(--grey)">Churchill Square · Brighton · first light</p><h2 style="font-size:clamp(36px,6vw,60px);margin:8px 0 14px">Case Closed</h2>
      <p style="max-width:48ch;margin:0 auto 12px">Nobody murdered the brief. It was killed: answered so completely that every agency in Brighton tried to lock away the man who did it. They hid him in a pub, a palace, a tunnel and a ballroom. A detective found him at the top of the town, and let him walk free, sketchbook first.</p>
      <div style="border-top:2px solid var(--paper);border-bottom:2px solid var(--paper);padding:12px 8px 16px;margin:14px auto 12px;max-width:560px">
        <img src="brand/greener-g-green.svg" alt="" style="width:36px;height:36px;display:block;margin:0 auto 8px">
        <p style="margin:0 0 14px;font-family:Limelight,serif;font-size:clamp(20px,2.6vw,26px);line-height:1.2">Do you want to hire yourself a designer who will build your brief?</p>
        <a class="btn" id="hire" href="../work-with-me/" target="_blank" rel="noopener" style="text-decoration:none;display:inline-grid;place-items:center;background:var(--green)">Work with me</a></div>
      <p style="max-width:48ch;margin:0 auto 10px;color:var(--grey);font-size:14px">Who Killed the Brief? &nbsp;·&nbsp; designed and built by Harrison Greener</p>
      <div class="row" style="justify-content:center"><button class="btn ghost" id="ok">Climb down and keep walking</button></div></div>`);
    $('ok').onclick = () => { closePanel(); iris(true).then(() => { CHASE.active = false; CHASE.armed = false; player.set(CH3.site.meet[0], 0, CH3.site.meet[1]); gy = 0; iris(false); }); }; }); };
}

// ---- the last card: case closed, and the pitch. The man in the green scarf is the one who made this game
const HIRE = { site: 'https://harrisongreener.co.uk', mail: '',linkedin: 'https://www.linkedin.com/in/harrison-greener-521341231' };
function creditsHTML() {
  const sec = (h, rows) => `<h3 style="font-family:Limelight,serif;font-weight:400;font-size:20px;margin:18px 0 4px;color:var(--green)">${h}</h3>` + rows.map(r => `<p style="margin:2px 0">${r}</p>`).join('');
  return `<div style="text-align:center;max-height:min(70vh,640px);overflow:auto;padding:0 8px"><p style="margin:0;color:var(--grey)">Who Killed the Brief?</p><h2 style="margin:6px 0 4px">Credits</h2>
    ${sec('Written, designed and built by', ['Harrison Greener'])}
    ${sec('People and animation', ['Quaternius: Universal Base Characters, Universal Animation Library 1 &amp; 2, Modular Character Outfits (CC0)'])}
    ${sec('Surfaces', ['Poly Haven scanned textures (CC0)'])}
    ${sec('Voices and sound', ['Voices, the ballroom foxtrot and the wave sound made with ElevenLabs', 'Sound effects: OpenGameArt.org contributors (CC0)'])}
    ${sec('Music', ['“Trouble Makers” Matthew Pablo (CC-BY 3.0)', '“Moil” Ruskerdax (CC0)', '“Coffee Black” GrimFrenzy (CC-BY 3.0)', 'Shane Ivers, silvermansound.com (CC BY 4.0)'])}
    ${sec('Brighton', ['Map data © OpenStreetMap contributors', 'Engine: three.js'])}
    <div class="row" style="justify-content:center;margin-top:20px"><button class="btn" id="credBack">Back</button></div></div>`;
}
function hireCard() {
  const a = (href, label, ghost) => `<a class="btn${ghost ? ' ghost' : ''}" href="${href}" target="_blank" rel="noopener" style="text-decoration:none;display:inline-grid;place-items:center">${label}</a>`;
  openPanel(`<div style="text-align:center"><p style="margin:0;color:var(--grey)">Churchill Square · Brighton · first light</p><h2 style="font-size:clamp(36px,6vw,60px);margin:8px 0 12px">Case Closed</h2>
    <p style="max-width:48ch;margin:0 auto 18px">Nobody murdered the brief. It was killed: answered so completely that every agency in Brighton tried to lock away the man who did it. You found him at the top of the town.</p>
    <div style="border-top:2px solid var(--paper);border-bottom:2px solid var(--paper);padding:16px 8px;margin:0 auto 18px;max-width:520px">
      <img src="brand/greener-g-green.svg" alt="" style="width:54px;height:54px;display:block;margin:0 auto 8px">
      <p style="margin:0;font-family:Limelight,serif;font-size:clamp(24px,3.6vw,34px);line-height:1.15">You found him.<br><span style="color:var(--green)">Now hire him to kill your brief.</span></p>
      <p style="margin:10px 0 0;color:var(--grey)">Harrison Greener · designer and developer · branding, websites, apps, print, and games like this one</p></div>
    <div class="row" style="justify-content:center;flex-wrap:wrap;gap:10px">${a(HIRE.site, 'See his portfolio')}${HIRE.mail ? a('mailto:' + HIRE.mail + '?subject=' + encodeURIComponent('I have a brief that needs killing'), 'Email him') : ''}${a(HIRE.linkedin, 'LinkedIn', true)}</div>
    <div class="row" style="justify-content:center;gap:10px;margin-top:12px"><button class="btn ghost" id="cred">Credits</button><button class="btn ghost" id="ok">Climb down and keep walking</button></div></div>`);
  $('cred').onclick = () => { const ok = $('ok').onclick; pc.innerHTML = creditsHTML(); $('credBack').onclick = () => { hireCard(); $('ok').onclick = ok; }; };
}
// first light over the sea while they talk
function dawn() { const bg0 = scene.background.clone(), f0 = scene.fog.color.clone(), h0 = HEMI.intensity, t0 = performance.now(), sky = new THREE.Color(0x6a7a9a), fogc = new THREE.Color(0x8a8aa0);
  FX.push(() => { const k = Math.min(1, (performance.now() - t0) / 40000); scene.background.copy(bg0).lerp(sky, k); scene.fog.color.copy(f0).lerp(fogc, k); HEMI.intensity = h0 + k * .5; }); }

/* ---------- the Regent picture house, corner of North Street and Queen's Road: a canopy edged in chasing bulbs,
   a tall blade sign, the evening's double bill and a lit pay box ---------- */
let REGENT = null;
function regentCinema() {
  const q = roadPt.get("Queen's Road"); if (!q) return;
  const w = laneWall('North Street', q[0], q[1], 9, 7) || laneWall("Queen's Road", q[0], q[1], 9, 7); if (!w) return;
  const ry = Math.atan2(w.nx, w.nz), F = new THREE.Group(); F.position.set(w.mx + w.nx * .03, 0, w.mz + w.nz * .03); F.rotation.y = ry; scene.add(F);
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; F.add(o); return o; };
  const W = Math.min(w.len - 1, 10), cream = toon(0xe8e0cc), dark = toon(0x1c1c20), lit = new THREE.MeshBasicMaterial({ color: 0xf6d690 });
  // the faience front: cream tiles, black plinth, glazed doors
  add(new THREE.BoxGeometry(W, 9, .12), cream, 0, 4.5, .06); add(new THREE.BoxGeometry(W, .6, .2), dark, 0, .3, .1);
  for (const x of [-1.4, 0, 1.4]) { add(new THREE.BoxGeometry(1.25, 2.6, .1), toon(0x2a201a, { detail: 'wood' }), x, 1.6, .14); add(new THREE.PlaneGeometry(.95, 1.2), lit, x, 2.1, .2); }   // three doors in the middle, posters either side, nothing overlapping
  // canopy over the pavement with the bill on its face
  add(new THREE.BoxGeometry(W - .4, .7, 3), dark, 0, 3.75, 1.5);
  const bill = canvasTex(1024, 96, (c, ww, h) => { c.fillStyle = '#f2ead4'; c.fillRect(0, 0, ww, h); c.fillStyle = '#121212'; c.font = 'bold 54px Arial Black, Arial'; c.textAlign = 'center'; c.fillText('NOW SHOWING: THE 39 STEPS  ·  THE MALTESE BRIEF', ww / 2, 68, ww - 40); });
  add(new THREE.PlaneGeometry(W - .8, .55), new THREE.MeshBasicMaterial({ map: bill }), 0, 3.75, 3.01);
  const bulbs = [], bg = new THREE.SphereGeometry(.06, 6, 5);
  for (let x = -(W - .4) / 2; x <= (W - .4) / 2; x += .3) for (const y of [3.45, 4.05]) bulbs.push([x, y, 3.03]);
  for (let z = 0; z <= 3; z += .3) for (const sx of [-1, 1]) bulbs.push([sx * (W - .4) / 2 + sx * .02, 4.05, z]);
  // the blade sign standing out from the wall above the canopy
  add(new THREE.BoxGeometry(.4, 6.5, 1.6), dark, -W / 2 + 1.2, 8, .95);
  const blade = canvasTex(128, 512, (c, ww, h) => { c.fillStyle = '#1c1c20'; c.fillRect(0, 0, ww, h); c.fillStyle = '#f6d690'; c.font = 'bold 72px Georgia, serif'; c.textAlign = 'center'; 'REGENT'.split('').forEach((ch, k) => c.fillText(ch, ww / 2, 80 + k * 76)); });
  for (const sx of [-1, 1]) { const pl = add(new THREE.PlaneGeometry(1.4, 6.2), new THREE.MeshBasicMaterial({ map: blade }), -W / 2 + 1.2 + sx * .21, 8, .95); pl.rotation.y = sx * Math.PI / 2; }
  for (let y = 4.9; y <= 11.1; y += .3) for (const sz of [.15, 1.75]) bulbs.push([-W / 2 + 1.2, y, sz]);
  const bm = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: false }), im = new THREE.InstancedMesh(bg, new THREE.MeshBasicMaterial({ color: 0xffe2a0 }), bulbs.length), M = new THREE.Matrix4();
  bulbs.forEach(([x, y, z], i) => { M.makeTranslation(x, y, z); im.setMatrixAt(i, M); im.setColorAt(i, new THREE.Color(0xffe2a0)); }); F.add(im);
  const on = new THREE.Color(0xffe2a0), off = new THREE.Color(0x4a4030);
  FX.push(t => { const k = Math.floor(t * 8); for (let i = 0; i < bulbs.length; i++) im.setColorAt(i, (i + k) % 4 === 0 ? off : on); im.instanceColor.needsUpdate = true; });
  // posters in frames, and the pay box
  const pst = (a, b, c2) => canvasTex(256, 380, (c, ww, h) => { c.fillStyle = '#1b1b1f'; c.fillRect(0, 0, ww, h); c.fillStyle = '#d9b45a'; c.fillRect(12, 12, ww - 24, h - 24); c.fillStyle = '#1b1b1f'; c.fillRect(20, 20, ww - 40, h - 40); c.fillStyle = '#f2ead4'; c.textAlign = 'center'; c.font = 'bold 30px Georgia'; c.fillText(a, ww / 2, 90); c.font = 'bold 40px Arial Black, Arial'; b.split('\n').forEach((l, k) => c.fillText(l, ww / 2, 180 + k * 46)); c.font = 'italic 20px Georgia'; c.fillText(c2, ww / 2, 330); });
  [['NOW SHOWING', 'THE\n39\nSTEPS', 'Hitchcock'], ['ALSO', 'THE\nMALTESE\nBRIEF', 'every box ticked'], ['COMING SOON', 'TOP\nHAT', 'they dance!'], ['NEXT WEEK', 'NIGHT\nMUST\nFALL', 'a thriller']].forEach(([a, b, c2], i) => { const x = (i % 2 ? -1 : 1) * (2.75 + (i >> 1) * 1.2); if (Math.abs(x) > W / 2 - .6) return; add(new THREE.BoxGeometry(1.0, 1.45, .08), toon(0xc9a24a), x, 1.75, .14); add(new THREE.PlaneGeometry(.88, 1.3), toon(0xffffff, { map: pst(a, b, c2), emissive: 0x2a2010 }), x, 1.75, .19); });
  const L = new THREE.PointLight(0xffd59a, 10, 16, 1.5); L.position.set(w.mx + w.nx * 2.5, 3, w.mz + w.nz * 2.5); scene.add(L);
  bakeStatic(F); occupied.push([w.mx, w.mz, W / 2 + 2]); circles.push([w.mx + w.nx * .4, w.mz + w.nz * .4, .4]);
  REGENT = [+(w.mx + w.nx * 2.2).toFixed(1), +(w.mz + w.nz * 2.2).toFixed(1), +ry.toFixed(2)];
}

/* ---------- The Quiet Man, West Street: a green-tiled Victorian pub, and the warm saloon bar inside it ---------- */
function quietMan() {
  // find the frontage: a long wall on West Street, about halfway down from the Clock Tower to the sea
  let best = null;
  for (const s of solids) { const P = s.P; if (P.length < 4 || s.lvl) continue; const ccw = area(P) > 0;
    for (let k = 0; k < P.length; k++) { const a = P[k], b = P[(k + 1) % P.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 12) continue;
      const ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len; let nx = uz, nz = -ux; if (!ccw) { nx = -nx; nz = -nz; }
      const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; if (streetName(mx + nx * 7, mz + nz * 7) !== 'West Street') continue;
      const sc = Math.hypot(mx + 36, mz - 194) - len * .3; if (!best || sc < best.sc) best = { sc, mx, mz, nx, nz, ux: -nz, uz: nx, len }; } }
  if (!best) return;
  const { mx, mz, nx, nz, ux, uz } = best, W = Math.min(best.len - 1.5, 12.5), ry = Math.atan2(nx, nz);
  const F = new THREE.Group(); F.position.set(mx + nx * .03, 0, mz + nz * .03); F.rotation.y = ry; scene.add(F); F.updateMatrixWorld(true);
  const add = (geo, m, x, y, z, par = F) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; par.add(o); return o; };
  const W2 = v => new THREE.Vector3(v[0], 0, v[1]).applyMatrix4(F.matrixWorld);
  const tileT = canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#1e4a35'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 64) { const g = c.createLinearGradient(x, y, x + 64, y + 32); g.addColorStop(0, '#2c6448'); g.addColorStop(1, '#173a29'); c.fillStyle = g; c.fillRect(x + 2, y + 2, 60, 28); } });
  tileT.wrapS = tileT.wrapT = THREE.RepeatWrapping; tileT.repeat.set(W / 1.2, 4.4 / 1.2);
  const tile = toon(0xffffff, { map: tileT }), cream = toon(0xe6dcc4), gold = toon(0xc9a24a, { emissive: 0x3a2808, emissiveIntensity: .4 }), ink = toon(0x141414), granite = toon(0x2a2a2a), warmLamp = new THREE.MeshBasicMaterial({ color: 0xffd08a });
  add(new THREE.BoxGeometry(W, 4.4, .4), tile, 0, 2.2, .2); add(new THREE.BoxGeometry(W + .2, .55, .5), granite, 0, .27, .25);
  // etched saloon windows, warm behind the glass
  const etch = (label) => canvasTex(256, 256, (c, w, h) => { const g = c.createRadialGradient(w / 2, h * .6, 10, w / 2, h * .6, 190); g.addColorStop(0, '#ffd98f'); g.addColorStop(1, '#c27a2c'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,244,220,.55)'; c.fillRect(0, h * .52, w, h * .48); c.strokeStyle = 'rgba(120,70,20,.55)'; c.lineWidth = 3;
    for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(w / 2, h * .76, 20 + i * 18, Math.PI, 0); c.stroke(); } c.strokeRect(12, h * .52 + 10, w - 24, h * .48 - 22);
    c.fillStyle = 'rgba(70,40,12,.8)'; c.font = 'italic bold 30px Georgia'; c.textAlign = 'center'; c.fillText(label, w / 2, h * .5 - 14);
    c.fillStyle = 'rgba(40,24,8,.35)'; for (const [x, y, r] of [[60, 80, 22], [170, 70, 26], [120, 96, 18]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } });
  const ww = W / 2 - 2.1, wcx = 1.2 + ww / 2;
  for (const [sx, lab] of [[-1, 'Saloon Bar'], [1, 'Public Bar']]) { add(new THREE.PlaneGeometry(ww, 2.5), new THREE.MeshBasicMaterial({ map: etch(lab) }), sx * wcx, 2.05, .41);
    for (const y of [.78, 3.32]) add(new THREE.BoxGeometry(ww + .2, .12, .12), ink, sx * wcx, y, .45); for (const dx of [-ww / 2, 0, ww / 2]) add(new THREE.BoxGeometry(.1, 2.6, .12), ink, sx * wcx + dx, 2.05, .45); }
  for (const x of [-W / 2 + .3, -1.15, 1.15, W / 2 - .3]) { add(new THREE.BoxGeometry(.45, 3.7, .55), cream, x, 2.1, .3); add(new THREE.BoxGeometry(.6, .28, .65), gold, x, 3.98, .32); add(new THREE.BoxGeometry(.6, .3, .65), granite, x, .4, .32); }
  // the door: two leaves with lit glass, a fanlight over them, a stone step
  const dg = canvasTex(128, 256, (c, w, h) => { c.fillStyle = '#3a2412'; c.fillRect(0, 0, w, h); c.fillStyle = '#f6c977'; c.fillRect(14, 14, w - 28, h * .5); c.strokeStyle = '#3a2412'; c.lineWidth = 5; c.beginPath(); c.moveTo(w / 2, 14); c.lineTo(w / 2, h * .5 + 14); c.moveTo(14, h * .28); c.lineTo(w - 14, h * .28); c.stroke(); c.strokeStyle = '#5a3a1c'; c.strokeRect(20, h * .62, w - 40, h * .3); });
  add(new THREE.PlaneGeometry(1.8, 2.7), new THREE.MeshBasicMaterial({ map: dg }), 0, 1.35 + .1, .44);
  const fan = canvasTex(256, 64, (c, w, h) => { c.fillStyle = '#f6c977'; c.fillRect(0, 0, w, h); c.fillStyle = '#5a3412'; c.font = 'bold 26px Georgia'; c.textAlign = 'center'; c.fillText('ALES · STOUT', w / 2, 42); });
  add(new THREE.PlaneGeometry(1.8, .45), new THREE.MeshBasicMaterial({ map: fan }), 0, 3.15, .44); add(new THREE.BoxGeometry(2.2, .14, .7), granite, 0, .07, .75);
  // fascia with gold lettering, a cornice, and swan-neck lamps over it
  const nm = canvasTex(1024, 96, (c, w, h) => { c.fillStyle = '#101410'; c.fillRect(0, 0, w, h); c.strokeStyle = '#c9a24a'; c.lineWidth = 4; c.strokeRect(8, 8, w - 16, h - 16); c.fillStyle = '#e2bd62'; c.font = 'bold 60px Georgia'; c.textAlign = 'center'; c.fillText('THE  QUIET  MAN', w / 2, 68); });
  add(new THREE.BoxGeometry(W + .3, 1, .22), ink, 0, 4.55, .6); add(new THREE.PlaneGeometry(W + .1, .9), new THREE.MeshBasicMaterial({ map: nm }), 0, 4.55, .72); add(new THREE.BoxGeometry(W + .6, .22, .85), gold, 0, 5.16, .45);
  for (const x of [-W / 3, 0, W / 3]) { add(new THREE.BoxGeometry(.05, .05, .8), ink, x, 5.35, .95); add(new THREE.SphereGeometry(.13, 10, 8), warmLamp, x, 5.25, 1.3); }
  // lanterns by the door
  for (const sx of [-1, 1]) { add(new THREE.BoxGeometry(.3, .45, .3), ink, sx * 1.15, 3.6, .75); add(new THREE.SphereGeometry(.12, 10, 8), warmLamp, sx * 1.15, 3.6, .75); }
  // the hanging sign on its iron bracket, out over the pavement
  { const bx = W / 2 - .35; add(new THREE.BoxGeometry(.07, .07, 1.7), ink, bx, 5.9, 1.2); add(new THREE.BoxGeometry(.06, .9, .06), ink, bx, 5.45, .4);
    const art = canvasTex(256, 320, (c, w, h) => { c.fillStyle = '#101410'; c.fillRect(0, 0, w, h); c.strokeStyle = '#c9a24a'; c.lineWidth = 8; c.strokeRect(8, 8, w - 16, h - 16); c.fillStyle = '#2c6448'; c.beginPath(); c.ellipse(w / 2, 140, 90, 104, 0, 0, 7); c.fill();
      c.fillStyle = '#e8dcc0'; c.beginPath(); c.arc(w / 2, 120, 34, 0, 7); c.fill(); c.fillRect(w / 2 - 60, 158, 120, 80); c.fillStyle = '#101410'; c.fillRect(w / 2 - 52, 76, 104, 14); c.fillRect(w / 2 - 32, 48, 64, 32);
      c.fillStyle = '#101410'; c.fillRect(w / 2 - 3, 112, 6, 30); c.fillStyle = '#e2bd62'; c.font = 'bold 30px Georgia'; c.textAlign = 'center'; c.fillText('THE QUIET', w / 2, 272); c.fillText('MAN', w / 2, 302); });
    const sg = new THREE.Group(); sg.position.set(bx, 4.85, 1.55); F.add(sg); for (const r of [Math.PI / 2, -Math.PI / 2]) { const p = add(new THREE.PlaneGeometry(.95, 1.2), new THREE.MeshBasicMaterial({ map: art }), r > 0 ? .03 : -.03, 0, 0, sg); p.rotation.y = r; }
    add(new THREE.BoxGeometry(.06, 1.28, 1.03), ink, 0, 0, 0, sg); FX.push(t => { sg.rotation.x = Math.sin(t * 1.1) * .05; }); }
  // outside: a barrel, an A-board, two regulars having a smoke
  add(new THREE.CylinderGeometry(.38, .38, .95, 14), toon(0x6b4423), W / 2 - 1.2, .48, 1.1); for (const y of [.18, .78]) add(new THREE.CylinderGeometry(.4, .4, .06, 14), ink, W / 2 - 1.2, y, 1.1);
  { const ab = new THREE.Group(); ab.position.set(-W / 2 + 1.1, 0, 1.4); ab.rotation.y = .3; F.add(ab); const bt = canvasTex(128, 192, (c, w, h) => { c.fillStyle = '#1d1d1d'; c.fillRect(0, 0, w, h); c.fillStyle = '#efe9dc'; c.font = 'bold 20px Georgia'; c.textAlign = 'center'; ['FIRE LIT', '~', 'BITTER 6d', 'STOUT 7d', '~', 'SNUG', 'TO THE', 'REAR'].forEach((t, k) => c.fillText(t, w / 2, 26 + k * 21)); });
    for (const sz of [-1, 1]) { const p = add(new THREE.BoxGeometry(.7, 1.05, .04), toon(0x6b5440), 0, .5, sz * .16, ab); p.rotation.x = -sz * .16; const f = add(new THREE.PlaneGeometry(.6, .9), new THREE.MeshBasicMaterial({ map: bt }), 0, .52, sz * .19, ab); f.rotation.x = -sz * .16; if (sz < 0) f.rotation.y = Math.PI; } }
  for (const [x, k, r] of [[W / 2 - 2.6, 'trench', -1.2], [W / 2 - 3.4, 'gent', 1.9]]) { const p = toonPerson(k, { seed: x * 9, noProp: true }); p.g.position.set(x, 0, 1.5); p.g.rotation.y = r; F.add(p.g); const ph = x; FX.push(t => { p.head.rotation.y = Math.sin(t * .4 + ph) * .3; }); }
  const pl = new THREE.PointLight(0xffb866, 14, 14, 1.5); pl.position.set(0, 2.8, 2.2); F.add(pl);
  // collision and bookkeeping
  const corners = [[-W / 2, 0], [W / 2, 0], [W / 2, .8], [-W / 2, .8]].map(p => { const v = W2(p); return [v.x, v.z]; }); addSolid(area(corners) < 0 ? corners.reverse() : corners);
  for (const p of [[W / 2 - 1.2, 1.1], [-W / 2 + 1.1, 1.4], [W / 2 - 2.6, 1.5], [W / 2 - 3.4, 1.5]]) { const v = W2(p); circles.push([v.x, v.z, .5]); }
  for (let t = -W / 2; t <= W / 2; t += 2) { const v = W2([t, 0]); occupied.push([v.x, v.z, 2.5]); }
  const door = W2([0, 1.6]);
  QUIET = { x: mx, z: mz, nx, nz, ux, uz, W, door: [door.x, door.z] };
  pubInterior();
}
function pubInterior() {
  const { x: X, z: Z, W, D, H } = PUB_IN, G = new THREE.Group(); G.position.set(X, 0, Z); scene.add(G);
  const add = (geo, m, x, y, z, par = G) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = false; o.receiveShadow = true; par.add(o); return o; };
  const solid = (cx, cz, hw, hd) => { addSolid([[X + cx - hw, Z + cz - hd], [X + cx + hw, Z + cz - hd], [X + cx + hw, Z + cz + hd], [X + cx - hw, Z + cz + hd]]); solids[solids.length - 1].lvl = 'in'; };
  const circ = (cx, cz, r) => circles.push([X + cx, Z + cz, r, 'in']);
  // warm materials: polished boards, mahogany, oxblood flock, a nicotine ceiling, brass
  const boards = canvasTex(256, 256, (c, w, h) => { for (let y = 0; y < h; y += 32) { c.fillStyle = ['#7a4524', '#6c3b1d', '#83502a', '#734221'][(y / 32) % 4]; c.fillRect(0, y, w, 30); c.fillStyle = '#3a1e0c'; c.fillRect(0, y + 30, w, 2); c.fillRect(((y * 37) % w), y, 2, 30); } });
  boards.wrapS = boards.wrapT = THREE.RepeatWrapping; boards.repeat.set(W / 3, D / 3);
  const flock = canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#7e6238'; c.fillRect(0, 0, w, h); c.fillStyle = '#8a6c3e'; for (const [x, y] of [[32, 32], [96, 96], [96, 32], [32, 96]]) { c.beginPath(); c.ellipse(x, y, 12, 22, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(x, y, 22, 8, 0, 0, 7); c.fill(); } c.fillStyle = '#c9963c'; for (const [x, y] of [[32, 32], [96, 96], [96, 32], [32, 96]]) { c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill(); } });
  flock.wrapS = flock.wrapT = THREE.RepeatWrapping; flock.repeat.set(W / 1.2, 2.2);
  const panel = canvasTex(256, 128, (c, w, h) => { c.fillStyle = '#4a2210'; c.fillRect(0, 0, w, h); c.strokeStyle = '#2a1206'; c.lineWidth = 6; for (let x = 8; x < w; x += 64) c.strokeRect(x, 16, 52, h - 32); c.strokeStyle = '#6a3518'; c.lineWidth = 2; for (let x = 8; x < w; x += 64) c.strokeRect(x + 6, 22, 40, h - 44); });
  panel.wrapS = THREE.RepeatWrapping; panel.repeat.set(W / 2.5, 1);
  const carpetT = canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#6e1a14'; c.fillRect(0, 0, w, h); c.strokeStyle = '#c9963c'; c.lineWidth = 3; c.beginPath(); c.moveTo(64, 10); c.lineTo(118, 64); c.lineTo(64, 118); c.lineTo(10, 64); c.closePath(); c.stroke(); c.fillStyle = '#1f3a2c'; c.beginPath(); c.arc(64, 64, 14, 0, 7); c.fill(); });
  carpetT.wrapS = carpetT.wrapT = THREE.RepeatWrapping; carpetT.repeat.set(4, 3);
  const M = { floor: toon(0xffffff, { map: boards, detail: 'wood' }), flock: toon(0xffffff, { map: flock, side: THREE.DoubleSide }), panel: toon(0xffffff, { map: panel, side: THREE.DoubleSide }), ceil: toon(0xb8935a, { side: THREE.DoubleSide, detail: 'plaster' }), beam: toon(0x3c1d0c, { detail: 'wood' }), mahog: toon(0x5a2a12, { detail: 'wood' }), top: toon(0x2e1408, { detail: 'wood' }), brass: toon(0xd4a640, { emissive: 0x5a3a08, emissiveIntensity: .5 }), carpet: toon(0xffffff, { map: carpetT }), glow: new THREE.MeshBasicMaterial({ color: 0xffcf86 }), beer: toon(0xc8782a, { emissive: 0x6a3008, emissiveIntensity: .5 }), foam: toon(0xf4ead4), cream: toon(0xeadcc0) };
  const floor = add(new THREE.PlaneGeometry(W, D), M.floor, 0, .01, 0); floor.rotation.x = -Math.PI / 2;
  const cp = add(new THREE.PlaneGeometry(6.5, 4.6), M.carpet, -3.6, .02, 1.6); cp.rotation.x = -Math.PI / 2;
  const ceil = add(new THREE.PlaneGeometry(W, D), M.ceil, 0, H, 0); ceil.rotation.x = Math.PI / 2;
  for (let x = -W / 2 + 2; x < W / 2; x += 2.6) add(new THREE.BoxGeometry(.3, .28, D), M.beam, x, H - .14, 0);
  // walls: panelled dado, flock above, a picture rail; the front wall has the door and two frosted windows
  const wall = (len, cx, cz, ry, gaps = []) => { const g = new THREE.Group(); g.position.set(cx, 0, cz); g.rotation.y = ry; G.add(g); const segs = []; let s = -len / 2; for (const [a, b] of gaps) { segs.push([s, a]); s = b; } segs.push([s, len / 2]);
    for (const [a, b] of segs) { const L = b - a, m = (a + b) / 2; if (L <= 0) continue; add(new THREE.PlaneGeometry(L, 1.15), M.panel, m, .575, 0, g); add(new THREE.PlaneGeometry(L, H - 1.15), M.flock, m, 1.15 + (H - 1.15) / 2, 0, g); add(new THREE.BoxGeometry(L, .08, .08), M.mahog, m, 1.17, .04, g); add(new THREE.BoxGeometry(L, .06, .06), M.brass, m, 2.75, .03, g); }
    for (const [a, b] of gaps) { add(new THREE.PlaneGeometry(b - a, H - 2.7), M.flock, (a + b) / 2, 2.7 + (H - 2.7) / 2, 0, g); } return g; };
  wall(W, 0, -D / 2, 0); wall(D, -W / 2, 0, Math.PI / 2); wall(D, W / 2, 0, -Math.PI / 2);
  const fw = wall(W, 0, D / 2, Math.PI, [[-.95, .95]]);
  const frost = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#2b3550'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(220,210,190,.35)'; c.fillRect(0, h * .45, w, h * .55); c.strokeStyle = 'rgba(240,220,180,.5)'; c.lineWidth = 3; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(w / 2, h * .8, 20 + i * 18, Math.PI, 0); c.stroke(); } c.fillStyle = 'rgba(240,220,180,.6)'; c.font = 'italic bold 28px Georgia'; c.textAlign = 'center'; c.fillText('Saloon Bar', w / 2, h * .4); });
  for (const x of [-4.2, 4.2]) { add(new THREE.PlaneGeometry(3.4, 2), new THREE.MeshBasicMaterial({ map: frost }), x, 1.95, .02, fw); add(new THREE.BoxGeometry(3.6, .1, .14), M.mahog, x, .92, .05, fw); add(new THREE.BoxGeometry(3.6, .1, .14), M.mahog, x, 2.98, .05, fw); }
  { const dr = canvasTex(128, 256, (c, w, h) => { c.fillStyle = '#3a2412'; c.fillRect(0, 0, w, h); c.fillStyle = '#2b3550'; c.fillRect(14, 14, w - 28, h * .5); c.strokeStyle = '#3a2412'; c.lineWidth = 5; c.beginPath(); c.moveTo(w / 2, 14); c.lineTo(w / 2, h * .5 + 14); c.stroke(); });
    add(new THREE.PlaneGeometry(1.9, 2.7), new THREE.MeshBasicMaterial({ map: dr }), 0, 1.35, D / 2 - .01).rotation.y = Math.PI; }
  solid(0, -D / 2 - .1, W / 2, .15); solid(0, D / 2 + .1, W / 2, .15); solid(-W / 2 - .1, 0, .15, D / 2); solid(W / 2 + .1, 0, .15, D / 2);
  // the bar: a long mahogany counter with a brass rail, five pumps, and a mirrored back bar full of bottles
  { const bx = 2.2, bz = -2.3, bl = 7.4; add(new THREE.BoxGeometry(bl, 1.08, .75), M.mahog, bx, .54, bz); add(new THREE.BoxGeometry(bl + .2, .07, .95), M.top, bx, 1.11, bz);
    const fr = canvasTex(256, 64, (c, w, h) => { c.fillStyle = '#5a2a12'; c.fillRect(0, 0, w, h); c.strokeStyle = '#2a1206'; c.lineWidth = 4; for (let x = 4; x < w; x += 42) c.strokeRect(x, 8, 36, h - 16); }); fr.wrapS = THREE.RepeatWrapping; fr.repeat.set(bl / 1.6, 1);
    add(new THREE.PlaneGeometry(bl, 1.0), toon(0xffffff, { map: fr }), bx, .55, bz + .38);
    const rail = add(new THREE.CylinderGeometry(.03, .03, bl, 8), M.brass, bx, .22, bz + .52); rail.rotation.z = Math.PI / 2;
    { // hand pumps, as in an old English pub: a brass collar on the bar top, a tall turned handle (polished wood, a brass ferrule, a ceramic pull with the brewery's badge), a swan-neck spout and a drip tray
      const hw = toon(0x4a2412, { detail: 'wood' }), cer = toon(0xf1e8d4), badgeT = canvasTex(128, 64, (c, w, h) => { ['#8e231b', '#1d3a5f', '#2c5a3a', '#6a4a1a', '#1c1c1c'].forEach((col, k) => { c.fillStyle = col; c.fillRect(k * 25.6, 0, 25.6, h); c.fillStyle = '#e8c46a'; c.beginPath(); c.arc(k * 25.6 + 12.8, 32, 8, 0, 7); c.fill(); }); });
      add(new THREE.BoxGeometry(4.6, .03, .32), M.brass, bx - .2, 1.15, bz + .1);   // the brass drip tray along the front of the pumps
      for (let k = 0; k < 5; k++) { const px = bx - 2 + k * .9, P = new THREE.Group(); P.position.set(px, 1.15, bz + .1); P.rotation.x = -.08; G.add(P);
        add(new THREE.CylinderGeometry(.065, .085, .06, 16), M.brass, 0, .03, 0, P); add(new THREE.CylinderGeometry(.04, .05, .12, 12), M.brass, 0, .12, 0, P);
        add(new THREE.CylinderGeometry(.022, .03, .06, 10), M.brass, 0, .2, 0, P);
        add(new THREE.LatheGeometry([[.012, 0], [.024, .02], [.02, .1], [.03, .18], [.032, .27], [.026, .33], [.018, .36]].map(([r, y]) => new THREE.Vector2(r, y)), 14), hw, 0, .23, 0, P);
        add(new THREE.CylinderGeometry(.03, .03, .02, 12), M.brass, 0, .59, 0, P);
        const top = add(new THREE.CylinderGeometry(.03, .026, .09, 12), cer, 0, .645, 0, P); add(new THREE.SphereGeometry(.03, 12, 8), cer, 0, .69, 0, P);
        const bd = add(new THREE.PlaneGeometry(.05, .06), toon(0xffffff, { map: badgeT }), 0, .64, .032, P); const uv = bd.geometry.attributes.uv; for (let q = 0; q < uv.count; q++) uv.setX(q, (k + uv.getX(q)) / 5);
        const sp = add(new THREE.TorusGeometry(.05, .01, 6, 10, Math.PI), M.brass, 0, .1, .05, P); sp.rotation.y = Math.PI / 2; } }
    solid(bx, bz, bl / 2 + .1, .5);
    // back bar
    const by = -D / 2 + .35; add(new THREE.BoxGeometry(bl, .95, .6), M.mahog, bx, .48, by); add(new THREE.BoxGeometry(bl, .05, .65), M.top, bx, .97, by);
    add(new THREE.PlaneGeometry(bl - .4, 1.5), toon(0xb59060, { emissive: 0x4a3010, emissiveIntensity: .6 }), bx, 1.95, -D / 2 + .03);
    for (const y of [1.35, 1.85, 2.35]) add(new THREE.BoxGeometry(bl - .3, .04, .28), M.mahog, bx, y, -D / 2 + .16);
    for (let k = -1; k <= 1; k++) add(new THREE.BoxGeometry(.18, 1.7, .3), M.mahog, bx + k * (bl / 2 - .15) * (k ? 1 : 0), 1.95, -D / 2 + .15);
    const bottles = [], cols = [0x7a4a10, 0x2f5a2a, 0xa83a1a, 0xd8c890, 0x4a2a10, 0x1e4030];
    for (const y of [1.37, 1.87, 2.37]) for (let x = bx - bl / 2 + .4; x < bx + bl / 2 - .4; x += .17) bottles.push([x, y, cols[(Math.round(x * 13 + y * 7)) % cols.length]]);
    const bg = new THREE.CylinderGeometry(.04, .045, .28, 8); bg.translate(0, .14, 0); const im = new THREE.InstancedMesh(bg, toon(0xffffff, { emissive: 0x2a1404, emissiveIntensity: .4 }), bottles.length), m4 = new THREE.Matrix4(), col = new THREE.Color();
    bottles.forEach(([x, y, c], i) => { m4.makeTranslation(x, y, -D / 2 + .16); im.setMatrixAt(i, m4); im.setColorAt(i, col.setHex(c)); }); G.add(im);
    const bs = canvasTex(1024, 96, (c, w, h) => { c.fillStyle = '#101410'; c.fillRect(0, 0, w, h); c.fillStyle = '#e2bd62'; c.font = 'bold 56px Georgia'; c.textAlign = 'center'; c.fillText('ALES  ·  PORTER  ·  STOUT  ·  SPIRITS', w / 2, 66); });
    add(new THREE.PlaneGeometry(bl - .4, .55), new THREE.MeshBasicMaterial({ map: bs }), bx, 3.05, -D / 2 + .04);
    solid(bx, -D / 2 + .35, bl / 2, .35);
    // pints and a cloth on the bar
    for (const px of [bx - 2.9, bx - 1.2, bx + 1.6, bx + 2.7]) pint(px, 1.15, bz + .2); }
  function pint(x, y, z, par = G) { add(new THREE.CylinderGeometry(.045, .038, .15, 10), M.beer, x, y + .075, z, par); add(new THREE.CylinderGeometry(.046, .046, .025, 10), M.foam, x, y + .16, z, par); }
  // the fireplace on the left wall: a cast-iron grate with a real fire, a mantel with a clock, a gilt mirror
  const fire = { x: -W / 2 + .45, z: -1.5 }; { add(new THREE.BoxGeometry(.6, H, 2.4), M.mahog, fire.x - .05, H / 2, fire.z); add(new THREE.BoxGeometry(.1, 1.1, 1.2), toon(0x111111), fire.x + .27, .55, fire.z);
    add(new THREE.BoxGeometry(.5, .1, 2.6), M.top, fire.x + .1, 1.3, fire.z); add(new THREE.BoxGeometry(.06, 1.1, 1.5), M.brass, fire.x + .28, 2.1, fire.z); add(new THREE.PlaneGeometry(1.3, .95), toon(0xb59060, { emissive: 0x4a3010, emissiveIntensity: .6 }), fire.x + .32, 2.1, fire.z).rotation.y = Math.PI / 2;
    add(new THREE.BoxGeometry(.2, .3, .25), toon(0x2a1408), fire.x + .1, 1.5, fire.z); add(new THREE.CircleGeometry(.08, 16), toon(0xf4efe2), fire.x + .21, 1.53, fire.z).rotation.y = Math.PI / 2;
    // the fire: a bed of glowing coals in the grate, tongues of flame drawn as soft sprites that lick and shrink, sparks drifting up the chimney
    const flameT = canvasTex(64, 128, (c, w, h) => { const g = c.createRadialGradient(32, 100, 2, 32, 90, 60); g.addColorStop(0, 'rgba(255,250,210,1)'); g.addColorStop(.25, 'rgba(255,200,90,.95)'); g.addColorStop(.6, 'rgba(255,110,30,.6)'); g.addColorStop(1, 'rgba(180,40,10,0)'); c.fillStyle = g;
      c.beginPath(); c.moveTo(32, 4); c.bezierCurveTo(44, 40, 60, 70, 52, 104); c.quadraticCurveTo(32, 126, 12, 104); c.bezierCurveTo(4, 70, 20, 40, 32, 4); c.fill(); });
    for (let k = 0; k < 9; k++) { const coal = add(new THREE.DodecahedronGeometry(.07 + (k % 3) * .02, 0), new THREE.MeshBasicMaterial({ color: k % 3 ? 0x7a1a08 : 0xff6a1a }), fire.x + .25 + (k % 3) * .06, .12 + (k % 2) * .04, fire.z - .35 + k * .09); coal.rotation.set(k, k * 2, 0); }
    const flames = []; for (let k = 0; k < 7; k++) { const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameT, color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); f.position.set(X + fire.x + .3, .32, Z + fire.z - .36 + k * .12); f.scale.set(.2, .42, 1); f.userData.ph = k * 1.9; scene.add(f); flames.push(f); }
    const sparks = []; for (let k = 0; k < 10; k++) { const sp = new THREE.Mesh(new THREE.SphereGeometry(.008, 4, 3), new THREE.MeshBasicMaterial({ color: 0xffb060 })); sp.userData.ph = k / 10; scene.add(sp); sparks.push(sp); }
    FX.push(t => { if (!PUB.inside) return; for (const sp of sparks) { const f = (t * .35 + sp.userData.ph) % 1; sp.position.set(X + fire.x + .3 + Math.sin(t * 3 + sp.userData.ph * 20) * .05, .3 + f * 1.1, Z + fire.z - .3 + sp.userData.ph * .6); sp.visible = f < .85; } });
    const fl = new THREE.PointLight(0xff8a30, 0, 9, 1.4); fl.position.set(fire.x + 1, .8, fire.z); G.add(fl); PUB.lights.push(fl);
    FX.push(t => { if (!PUB.inside) return; flames.forEach((f, k) => { const ph = f.userData.ph, a = .75 + Math.sin(t * 9 + ph) * .18 + Math.sin(t * 21 + ph * 2) * .1; f.scale.set(.18 + Math.sin(t * 7 + ph) * .03, .42 * a, 1); f.position.y = .2 + .21 * a; f.material.opacity = .65 + Math.sin(t * 13 + ph) * .25; }); fl.intensity = 9 + Math.sin(t * 13) * 1.5 + Math.sin(t * 7.3) * 1.2; });
    solid(fire.x, fire.z, .4, 1.3); }
  // pendant lamps
  for (const [x, z] of [[-4.5, 1.5], [-1, 2.5], [2.2, -1.5], [-4.5, -2.6], [5.2, 2.6]]) { add(new THREE.CylinderGeometry(.01, .01, .9, 4), toon(0x1d1d1d), x, H - .45, z); add(new THREE.SphereGeometry(.2, 14, 10), M.glow, x, H - 1, z); add(new THREE.CylinderGeometry(.07, .3, .24, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xf6e2b8, side: THREE.DoubleSide }), x, H - .86, z); add(new THREE.TorusGeometry(.3, .012, 6, 24), M.brass, x, H - .98, z).rotation.x = Math.PI / 2;
    const l = new THREE.PointLight(0xffb060, 0, 10, 1.3); l.position.set(x, H - 1.1, z); G.add(l); PUB.lights.push(l); }
  // tables with stools, pints on them
  const table = (x, z) => { add(new THREE.CylinderGeometry(.42, .42, .05, 16), M.top, x, .74, z); add(new THREE.CylinderGeometry(.05, .07, .72, 8), M.mahog, x, .36, z); add(new THREE.CylinderGeometry(.25, .3, .04, 12), toon(0x1d1d1d), x, .02, z);
    for (let k = 0; k < 3; k++) { const a = k * 2.09 + x; add(new THREE.CylinderGeometry(.19, .19, .07, 12), toon(0x8a2a1c), x + Math.cos(a) * .8, .47, z + Math.sin(a) * .8); for (const q of [0, 2.1, 4.2]) add(new THREE.CylinderGeometry(.02, .02, .45, 4), M.mahog, x + Math.cos(a) * .8 + Math.cos(q) * .12, .23, z + Math.sin(a) * .8 + Math.sin(q) * .12); }
    pint(x + .12, .77, z - .05); pint(x - .15, .77, z + .1); circ(x, z, .9); };
  // booths from the concept: red buttoned leather, high mahogany backs topped with etched glass
  const etched = canvasTex(256, 96, (c, w, h) => { c.fillStyle = 'rgba(210,220,215,.28)'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 2;
    for (let k = 0; k < 3; k++) { c.beginPath(); const cx = w / 2, cy = h / 2; for (let a = 0; a < 6.3; a += .05) { const r = 16 + k * 12 + Math.sin(a * 4) * 6; c.lineTo(cx + Math.cos(a) * r * 2.2, cy + Math.sin(a) * r * .8); } c.stroke(); }
    c.strokeRect(6, 6, w - 12, h - 12); for (const x of [30, w - 30]) { c.beginPath(); c.arc(x, h / 2, 14, 0, 6.3); c.stroke(); } });
  const glassM = new THREE.MeshPhongMaterial({ map: etched, transparent: true, depthWrite: false, side: THREE.DoubleSide, shininess: 120, specular: 0x9a8a70, color: 0xffffff }), leather = toon(0x7a1a16, { detail: 'grain' });
  const booth = (x, z, rot = false) => { const P = new THREE.Group(); P.position.set(x, 0, z); if (rot) P.rotation.y = Math.PI / 2; G.add(P); const bx0 = x, bz0 = z; { const x = 0, z = 0;
    add(new THREE.BoxGeometry(1.2, .05, .7), M.top, x, .74, z, P); add(new THREE.BoxGeometry(.1, .72, .1), M.mahog, x, .37, z, P); }
    for (const s2 of [-1, 1]) { const bz = s2 * .78; add(new THREE.BoxGeometry(1.5, .12, .5), leather, 0, .45, bz, P); add(new THREE.BoxGeometry(1.5, .45, .45), M.mahog, 0, .2, bz, P);
      add(new THREE.BoxGeometry(1.5, .75, .12), leather, 0, .85, bz + s2 * .22, P); add(new THREE.BoxGeometry(1.56, .12, .16), M.mahog, 0, 1.27, bz + s2 * .24, P);
      add(new THREE.PlaneGeometry(1.5, .55), glassM, 0, 1.6, bz + s2 * .24, P); add(new THREE.BoxGeometry(1.56, .05, .06), M.mahog, 0, 1.9, bz + s2 * .24, P); }
    // collision, in room space
    const hx = rot ? 1.1 : .78, hz = rot ? .78 : 1.1; solid(bx0, bz0, hx, hz);
    const wp = (a, b) => rot ? [bx0 + b, bz0 - a] : [bx0 + a, bz0 + b]; pint(...[wp(.25, -.1)].map(([px, pz]) => [px, .77, pz])[0]); pint(...[wp(-.3, .12)].map(([px, pz]) => [px, .77, pz])[0]); };
  // tucked against the walls: one end-on to the left wall between the fire and the piano, one end-on to the back wall in the corner
  booth(-W / 2 + .8, 1.9); table(-2, 3); booth(-4.4, -D / 2 + .8, true); table(-1.2, .6); table(-4.2, -1.0);
  // the corner by the far window: a high settle and a standing table. That's where he drinks.
  { add(new THREE.BoxGeometry(.4, 1.6, 2.6), M.mahog, W / 2 - .3, .8, 2.9); add(new THREE.BoxGeometry(.5, .45, 2.6), toon(0x8a2a1c), W / 2 - .65, .45, 2.9);
    add(new THREE.CylinderGeometry(.35, .35, .05, 14), M.top, W / 2 - 1.9, 1.05, 2.7); add(new THREE.CylinderGeometry(.05, .05, 1.03, 8), M.mahog, W / 2 - 1.9, .52, 2.7); pint(W / 2 - 1.8, 1.08, 2.6); pint(W / 2 - 2, 1.08, 2.8);
    solid(W / 2 - .45, 2.9, .5, 1.3); circ(W / 2 - 1.9, 2.7, .5);
    const man = toonPerson('heavy', { seed: 3.3 }); man.g.position.set(X + W / 2 - 1.25, 0, Z + 2.0); man.g.rotation.y = -2.2; scene.add(man.g); PUB.man = man; PUB.manPos = [X + W / 2 - 1.25, Z + 2.0]; circ(W / 2 - 1.25, 2.0, .55); }
  // the chalkboard, mirrors lettered for the brewery, red-topped bar stools, gas lamps on the walls, and pipe smoke under the ceiling
  { const cb = canvasTex(256, 320, (c, w, h) => { c.fillStyle = '#4a2a14'; c.fillRect(0, 0, w, h); c.fillStyle = '#1c201e'; c.fillRect(12, 12, w - 24, h - 24); c.fillStyle = '#ece6d4'; c.textAlign = 'center';
      c.font = 'bold 40px Georgia'; c.fillText('PIE &', w / 2, 70); c.fillText('MASH', w / 2, 112); c.font = '26px Georgia'; c.fillText('· Bitter 4d ·', w / 2, 170); c.fillText('· Stout 5d ·', w / 2, 210); c.fillText('· Whelks ·', w / 2, 250); });
    add(new THREE.PlaneGeometry(.75, .95), toon(0xffffff, { map: cb }), W / 2 - .03, 1.9, -1.0).rotation.y = -Math.PI / 2;
    for (const [lab, x] of [['BRIGHTON\nSTOUT', 6.75]]) { const mt = canvasTex(192, 192, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#5a5048'); g.addColorStop(.5, '#8a8076'); g.addColorStop(1, '#4a4038'); c.fillStyle = g; c.fillRect(0, 0, w, h);
        c.strokeStyle = '#d9b45a'; c.lineWidth = 6; c.strokeRect(6, 6, w - 12, h - 12); c.fillStyle = '#e8c870'; c.font = 'bold 30px Georgia'; c.textAlign = 'center'; lab.split('\n').forEach((l, k) => c.fillText(l, w / 2, 86 + k * 40)); });
      add(new THREE.PlaneGeometry(.9, .9), toon(0xffffff, { map: mt, emissive: 0x1a1006 }), x, 2.0, -D / 2 + .05); }
    for (const x of [-.6, .5, 1.6, 3.4, 4.5]) { add(new THREE.CylinderGeometry(.19, .19, .08, 14), toon(0x8a1c18), x, .78, -1.3); add(new THREE.CylinderGeometry(.03, .04, .74, 8), M.brass, x, .37, -1.3); add(new THREE.TorusGeometry(.14, .012, 6, 16), M.brass, x, .3, -1.3).rotation.x = Math.PI / 2; }
    const gasM = new THREE.MeshBasicMaterial({ color: 0xffd090 });
    for (const [x, z, ry] of [[-W / 2 + .12, .35, Math.PI / 2], [W / 2 - .12, -1.85, -Math.PI / 2], [-1.6, D / 2 - .12, Math.PI], [1.6, D / 2 - .12, Math.PI]]) { const gl = new THREE.Group(); gl.position.set(x, 2.15, z); gl.rotation.y = ry; G.add(gl);
      add(new THREE.BoxGeometry(.04, .04, .22), M.brass, 0, 0, .11, gl); add(new THREE.SphereGeometry(.09, 12, 8), gasM, 0, .1, .24, gl); add(new THREE.CylinderGeometry(.11, .06, .08, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xf6e2b8, side: THREE.DoubleSide }), 0, .18, .24, gl);
      const l = new THREE.PointLight(0xffb870, 0, 5, 1.6); l.position.set(X + x + Math.sin(ry) * .3, 2.3, Z + z + Math.cos(ry) * .3); scene.add(l); l.userData.gas = 1; PUB.lights.push(l); }
    const smoke = canvasTex(64, 64, (c, w, h) => { const g = c.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
    const HZ = []; for (let i = 0; i < 16; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smoke, color: 0x8a7a66, transparent: true, opacity: .05 + (i % 4) * .012, depthWrite: false })); const x = -W / 2 + 1 + ((i * 5.3) % (W - 2)), z = -D / 2 + 1 + ((i * 3.7) % (D - 2));
      sp.position.set(X + x, H - .7 - (i % 3) * .35, Z + z); sp.scale.setScalar(2.4 + (i % 3)); sp.userData = { x, z, ph: i }; scene.add(sp); HZ.push(sp); }
    FX.push(t => { if (!PUB.inside) return; for (const sp of HZ) { const u = sp.userData; sp.position.x = X + u.x + Math.sin(t * .06 + u.ph) * .6; sp.position.z = Z + u.z + Math.cos(t * .05 + u.ph) * .6; } }); }
  // a dartboard and some old prints of the seafront
  { const db = canvasTex(128, 128, (c, w, h) => { const cols = ['#111', '#e8dcc0']; for (let r = 60; r > 4; r -= 9) { for (let k = 0; k < 20; k++) { c.fillStyle = (k + r) % 2 ? (r % 18 ? '#b3261e' : '#2c6448') : cols[k % 2]; c.beginPath(); c.moveTo(64, 64); c.arc(64, 64, r, k / 20 * 6.283, (k + 1) / 20 * 6.283); c.fill(); } } });
    add(new THREE.CircleGeometry(.24, 24), new THREE.MeshBasicMaterial({ map: db }), W / 2 - .02, 1.75, -2.6).rotation.y = -Math.PI / 2;
    const pr = (lab) => canvasTex(128, 96, (c, w, h) => { c.fillStyle = '#c9a24a'; c.fillRect(0, 0, w, h); c.fillStyle = '#d8c49a'; c.fillRect(8, 8, w - 16, h - 16); c.fillStyle = '#6b5440'; c.fillRect(8, 56, w - 16, 32); c.fillRect(30, 30, 60, 26); c.fillStyle = '#3a2e22'; c.font = 'bold 11px Georgia'; c.textAlign = 'center'; c.fillText(lab, w / 2, 22); });
    [['CHAIN PIER 1896', -2.4, -D / 2 + .02, 0], ['WEST PIER', 1, -D / 2 + .02, 0], ['THE LANES', -W / 2 + .02, 2.4, Math.PI / 2], ['REGATTA', W / 2 - .02, .4, -Math.PI / 2]].forEach(([l, x, z, r]) => { if (Math.abs(x - 2.2) < 3.8 && z < 0) return; add(new THREE.PlaneGeometry(.9, .68), new THREE.MeshBasicMaterial({ map: pr(l) }), x, 2.05, z).rotation.y = r; }); }
  // the regulars and the man behind the bar
  { const bm = toonPerson('gent', { seed: 7, noProp: true }); bm.g.position.set(X + 2.2, 0, Z - 3.5); bm.g.rotation.y = 0; scene.add(bm.g); PUB.barman = bm; FX.push(t => { if (PUB.inside) bm.head.rotation.y = Math.sin(t * .5) * .4; });
    for (const [x, z, k, r] of [[-4.6, 2.75, 'lady', Math.PI], [-3.8, 1.2, 'trench', -2.2], [-.4, -1.4, 'gent', Math.PI * .9], [-5.6, -1.6, 'bobbyoff', Math.PI / 2]].map(r => r[2] === 'bobbyoff' ? [r[0], r[1], 'trench', r[3]] : r)) { const p = toonPerson(k, { seed: x * 17 + z, noProp: true }); p.g.position.set(X + x, 0, Z + z); p.g.rotation.y = r; scene.add(p.g); circ(x, z, .45); const ph = x * 3; FX.push(t => { if (!PUB.inside) return; p.head.rotation.y = Math.sin(t * .6 + ph) * .45; p.torso.rotation.z = Math.sin(t * 3.1 + ph) * .05; p.hip.position.y = p.baseHip + Math.abs(Math.sin(t * 3.1 + ph)) * .02; p.arms[1].sh.rotation.x = -.5 + Math.sin(t * 3.1 + ph) * .15; }); } }
  // life in the room: a couple dancing on the boards by the door, a man at the piano, the regulars swaying, one wandering to the bar and back
  { const piano = new THREE.Group(); piano.position.set(X - W / 2 + 1.4, 0, Z + D / 2 - .45); G.add(piano);
    add(new THREE.BoxGeometry(1.5, 1.25, .55), M.mahog, 0, .62, 0, piano); add(new THREE.BoxGeometry(1.4, .06, .3), toon(0xf1ead8), 0, .76, -.42, piano); add(new THREE.BoxGeometry(1.4, .04, .12), toon(0x111111), 0, .8, -.42, piano);
    add(new THREE.BoxGeometry(1.5, .1, .7), M.top, 0, 1.3, 0, piano); add(new THREE.BoxGeometry(.6, .45, .32), M.mahog, 0, .22, -.9, piano);
    solid(-W / 2 + 1.4, D / 2 - .45, .8, .4);
    const pl = toonPerson('gent', { seed: 77, noProp: true }); pl.g.position.set(X - W / 2 + 1.4, 0, Z + D / 2 - 1.3); pl.g.rotation.y = Math.PI; scene.add(pl.g); circ(-W / 2 + 1.4, D / 2 - 1.3, .45);
    FX.push(t => { if (!PUB.inside) return; pl.arms.forEach((a, k) => { a.sh.rotation.x = -1.0 + Math.sin(t * 9 + k * 1.7) * .12; a.e.rotation.x = -.7 + Math.sin(t * 11 + k) * .15; }); pl.torso.rotation.z = Math.sin(t * 2.2) * .06; pl.head.rotation.y = Math.sin(t * 1.1) * .25; }); }
  { const cx = X + 2.3, cz = Z + 2.6, A = toonPerson('lady', { seed: 5, noProp: true }), B = toonPerson('trench', { seed: 9, noProp: true }); scene.add(A.g, B.g); circ(2.3, 2.6, 1.0);
    FX.push(t => { if (!PUB.inside) return; const a = t * 1.3;
      [[A, 0], [B, Math.PI]].forEach(([p, o]) => { const x = cx + Math.cos(a + o) * .42, z = cz + Math.sin(a + o) * .42; p.g.position.set(x, Math.abs(Math.sin(t * 6.3 + o)) * .05, z); p.g.rotation.y = Math.atan2(cx - x, cz - z);
        p.arms[0].sh.rotation.set(-1.2, 0, -.5); p.arms[0].e.rotation.set(-.6, 0, 0); p.arms[1].sh.rotation.set(-.6 + Math.sin(t * 6.3) * .2, 0, .4); p.arms[1].e.rotation.set(-1.1, 0, 0);
        p.legs.forEach((l, k) => { l.h.rotation.x = Math.sin(t * 6.3 + k * Math.PI + o) * .35; }); p.torso.rotation.z = Math.sin(t * 3.15 + o) * .08; }); }); }
  { const w = toonPerson('lady', { seed: 23, noProp: true }); scene.add(w.g); const path = [[-1.2, -1.2], [1.6, -1.5], [1.6, -1.5], [-2.6, 1.8], [-2.6, 1.8], [-1.2, -1.2]]; let seg = 0, u = 0;
    FX.push((t, dt) => { if (!PUB.inside) return; dt = Math.min(dt || .016, .05); const [x0, z0] = path[seg], [x1, z1] = path[(seg + 1) % path.length], L = Math.hypot(x1 - x0, z1 - z0);
      if (L < .01) { u += dt; w.legs.forEach(l => l.h.rotation.x = 0); if (u > 3) { u = 0; seg = (seg + 1) % path.length; } return; }
      u += dt * 1.1 / L; if (u >= 1) { u = 0; seg = (seg + 1) % path.length; return; } const x = x0 + (x1 - x0) * u, z = z0 + (z1 - z0) * u; w.g.position.set(X + x, 0, Z + z); w.g.rotation.y = Math.atan2(x1 - x0, z1 - z0);
      w.legs.forEach((l, k) => { l.h.rotation.x = Math.sin(t * 7 + k * Math.PI) * .4; }); w.arms.forEach((a, k) => { a.sh.rotation.x = -Math.sin(t * 7 + k * Math.PI) * .3; }); }); }
  PUB.lights.forEach(l => { l.visible = false; });
}
// stepping in and out: warm light and a warm fog inside, the night outside put back when you leave
const PUB_ATMOS = { fog: new THREE.Fog(0x170c06, 5, 20), bg: new THREE.Color(0x0c0603) };
let outsideAtmos = null;
function enterPub() {
  if (PUB.inside || !QUIET) return;
  iris(true).then(() => {
    PUB.inside = true; LEVEL = 'in'; outsideAtmos = { fog: scene.fog, bg: scene.background, hs: HEMI.color.getHex(), hg: HEMI.groundColor.getHex(), hi: HEMI.intensity, ml: moonLight.intensity };
    scene.fog = PUB_ATMOS.fog; scene.background = PUB_ATMOS.bg; HEMI.color.setHex(0xd0a070); HEMI.groundColor.setHex(0x120804); HEMI.intensity = .07; moonLight.intensity = 0;
    PUB.lights.forEach(l => { l.visible = true; l.intensity = l.userData.gas ? 1.8 : (l.intensity || 3.0); }); setMusicMode('pub');
    player.set(PUB_IN.x, 0, PUB_IN.z + PUB_IN.D / 2 - 1.2); yaw = 0; pitch = -.05; gy = 0; jumpY = 0; vy = 0; lastStreet = 'The Quiet Man'; $('street').textContent = 'The Quiet Man';
    iris(false); if (!PUB.seen) { PUB.seen = true; toast('The Quiet Man. Warm, loud, and nobody looks up.'); } });
}
function pubReset() {
  if (!PUB.inside) return; PUB.inside = false; LEVEL = 'hi'; const o = outsideAtmos; scene.fog = o.fog; scene.background = o.bg; HEMI.color.setHex(o.hs); HEMI.groundColor.setHex(o.hg); HEMI.intensity = o.hi; moonLight.intensity = o.ml;
  PUB.lights.forEach(l => { l.visible = false; }); setMusicMode("street");
  if (LOBBY.inside || BALL.inside) { lightsOn(LOBBY.lights, false); lightsOn(BALL.lights, false); LOBBY.inside = BALL.inside = false; if (musicBus && AC) musicBus.gain.setTargetAtTime(.3, AC.currentTime, .4); }
  if (TUN.inside) { TUN.inside = false; TUN.lights && TUN.lights.forEach(l => l.intensity = 0); }
}
function leavePub() {
  if (!PUB.inside) return;
  iris(true).then(() => {
    pubReset();
    const [dx, dz] = QUIET.door; player.set(dx + QUIET.nx * .8, 0, dz + QUIET.nz * .8); yaw = Math.atan2(-QUIET.nx, -QUIET.nz); gy = 0; lastStreet = '';
    iris(false); });
}

/* ---------- taxi (fast travel) ---------- */
const PLACES = [];
function findFree(x, z, onPier) {
  for (let r = 0; r < 60; r += 1.5) for (let a = 0; a < 6.28; a += .5) {
    const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
    if (!blocked(px, pz)) return [px, pz];
  }
  return [x, z];
}
function setupPlaces() {
  const add = (id, name, x, z, yawTo, locked) => { const [fx, fz] = findFree(x, z); PLACES.push({ id, name, x: fx, z: fz, look: yawTo, locked }); };
  add('tower', 'Jubilee Clock Tower', 14, -10, [0, 0]);
  add('church', 'Churchill Square (building site)', -74, 99, [-120, 99]);
  const rp = namedB.get('Royal Pavilion') || [305, 200]; add('pav', 'Royal Pavilion', rp[0] - 62, rp[1] + 6, rp);
  const pier = piers[0]; if (pier) { const top = pier.reduce((m, p) => p[1] < m[1] ? p : m, pier[0]); add('pier', 'Palace Pier', top[0] + 1, top[1] - 11, [top[0], top[1] + 60]); }
  if (QUIET) add('pub', 'The Quiet Man, West Street', QUIET.door[0] + QUIET.nx * 2, QUIET.door[1] + QUIET.nz * 2, QUIET.door, true);
  if (GDOOR) add('door', 'The green door, Meeting House Lane', GDOOR.dx + GDOOR.nx * 2, GDOOR.dz + GDOOR.nz * 2, [GDOOR.x, GDOOR.z], true);
  if (TEA) add('tea', 'Tea stall, Theatre Royal', TEA.fx, TEA.fz, [TEA.x, TEA.z], true);
  if (PIER_CHIPS) add('chips', 'Fish & chip stand, Palace Pier', PIER_CHIPS.fx, PIER_CHIPS.fz, [PIER_CHIPS.x, PIER_CHIPS.z], true);
}
function unlock(id) { const p = PLACES.find(p => p.id === id); if (p) p.locked = false; }
function iris(close) {
  return new Promise(res => {
    const el = $('iris'), t0 = performance.now(), D = 650;
    el.classList.remove('hide');
    const step = now => {
      const k = Math.min(1, (now - t0) / D), e = close ? 1 - k : k, r = e * 120;
      el.style.background = `radial-gradient(circle at 50% 50%, transparent ${r}vmax, #000 ${r + .3}vmax)`;
      if (k < 1) requestAnimationFrame(step); else { if (!close) el.classList.add('hide'); res(); }
    };
    requestAnimationFrame(step);
  });
}
function cityMap() {
  openPanel(`<h2>Hail a taxi</h2><p style="margin:6px 0 12px;color:var(--grey)">Click a pin and a cab will pull up nearby. You are the white dot.</p><div class="mapwrap"><canvas id="bigmap"></canvas></div><div class="row" style="margin-top:14px"><button class="btn ghost" id="ok">Walk instead</button></div>`);
  const cv = $('bigmap'), wrap = cv.parentElement, W = wrap.clientWidth, H = Math.round(W * .87), pr = devicePixelRatio || 1;
  cv.width = W * pr; cv.height = H * pr; cv.style.height = H + 'px';
  const g = cv.getContext('2d'); g.scale(pr, pr);
  const minx = -290, maxx = 560, minz = -130, maxz = 610, sc = Math.min(W / (maxx - minx), H / (maxz - minz));
  const X = x => (x - minx) * sc, Z = z => (z - minz) * sc;
  g.fillStyle = '#3d3d3d'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#e8e5dd'; g.beginPath(); land.forEach(([x, z], i) => i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))); g.fill();
  g.fillStyle = '#c9c5bb'; for (const p of piers) { g.beginPath(); p.forEach(([x, z], i) => i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))); g.fill(); }
  g.fillStyle = '#262626';
  for (const s of solids) { if (s.maxx < minx || s.minx > maxx || s.maxz < minz || s.minz > maxz) continue; g.beginPath(); s.P.forEach(([x, z], i) => i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))); g.fill(); }
  g.fillStyle = 'rgba(13,13,13,.55)'; g.beginPath(); g.rect(0, 0, W, H); BOUND.forEach(([x, z], i) => i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))); g.closePath(); g.fill('evenodd');
  g.setLineDash([6, 5]); g.strokeStyle = '#0d0d0d'; g.lineWidth = 2; g.beginPath(); BOUND.forEach(([x, z], i) => i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))); g.closePath(); g.stroke(); g.setLineDash([]);
  g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 3; g.beginPath(); g.arc(X(player.x), Z(player.z), 6, 0, 7); g.stroke(); g.fill();
  const pins = PLACES.map(p => ({ p, x: X(p.x), y: Z(p.z) }));
  g.font = '15px "Special Elite", monospace'; g.textAlign = 'center';
  for (const { p, x, y } of pins) {
    g.fillStyle = p.locked ? '#8b8b8b' : '#3fd47a'; g.strokeStyle = '#0d0d0d'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x - 9, y - 16); g.arc(x, y - 19, 9, Math.PI * .8, Math.PI * .2); g.closePath(); g.fill(); g.stroke();
    const label = p.locked ? '???' : p.name, tw = g.measureText(label).width + 14;
    const ly = Math.max(24, y - 36), lx = p.locked ? x - tw / 2 - 10 : x; g.fillStyle = '#0d0d0d'; g.fillRect(lx - tw / 2, ly - 16, tw, 22); g.fillStyle = '#ecebe6'; g.fillText(label, lx, ly);
  }
  cv.onclick = e => {
    const r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
    const hit = pins.find(q => Math.hypot(q.x - mx, q.y - 19 - my) < 26);
    if (hit && !hit.p.locked) { if (taxi) { scene.remove(taxi.ent.obj); traffic.splice(traffic.indexOf(taxi.ent), 1); taxi = null; } summonTaxi(hit.p); }
  };
  $('ok').onclick = closePanel;
}
async function ride(p, fromTaxi) {
  panel.classList.add('hide'); document.body.classList.remove('modal'); S.mode = 'ride';
  if (!fromTaxi) narrate(['taxi']);
  await iris(true);
  $('taxicard').textContent = 'Riding to ' + p.name; $('taxicard').classList.remove('hide');
  await new Promise(r => setTimeout(r, 1400));
  const hadBike = riding || (bike.g.visible && Math.hypot(bike.g.position.x - player.x, bike.g.position.z - player.z) < 25);
  if (riding) { riding = false; fpBike.visible = false; hands.visible = true; }
  player.set(p.x, 0, p.z);
  if (hadBike) { const [bx, bz] = findFree(p.x + 1.6, p.z + 1.2); parkBike(bx, bz, yaw); }
  if (p.look) yaw = Math.atan2(-(p.look[0] - p.x), -(p.look[1] - p.z));
  pitch = -.05; updateLampLights(); renderer.shadowMap.needsUpdate = true;
  // the cab pulls away from the kerb as you arrive
  const nr = nearestRoad(p.x, p.z);
  if (nr && nr.d < 30) { const car = makeVehicle('taxi'); scene.add(car); traffic.push({ obj: car, P: nr.w.P, len: nr.w.len, s: nr.s, v: 10, off: Math.min(2.2, nr.w.w * .25), cur: 0 }); }
  $('taxicard').classList.add('hide');
  S.mode = 'play'; lockPointer();
  await iris(false);
}

/* ---------- minimap ---------- */
const mm = $('mini'), mg = mm.getContext('2d');
// each look gets its own map: chalk on slate, an inked map on notebook paper, a printed black-and-white plan, or the original ink
const MINI_LOOKS = {
  ink: { shape: 'circle', sea: '#3d3d3d', land: '#e8e5dd', pier: '#c9c5bb', bld: '#262626', bldLine: null, car: '#8b8b8b', line: '#0d0d0d', me: '#fff', rimIn: '#0d0d0d', rimOut: '#ecebe6', nBg: '#0d0d0d', nFg: '#ecebe6', font: '13px Limelight, serif', green: '#3fd47a', bike: '#f2efe6' },
  chalk: { shape: 'circle', sea: '#151815', land: '#272b26', pier: '#30352f', bld: 'rgba(242,242,238,.13)', bldLine: 'rgba(242,242,238,.75)', car: '#9a9d97', line: '#151815', me: '#f2f2ee', rimIn: '#151815', rimOut: '#f2f2ee', chalky: true, nBg: '#151815', nFg: '#f2f2ee', font: '15px Schoolbell, cursive', green: '#3fd47a', bike: '#f2f2ee' },
  scrap: { shape: 'square', sea: '#c9d3d2', land: '#f6f1e3', pier: '#e2d8bd', bld: '#d8ccaa', bldLine: '#2a2622', car: '#6d675d', line: '#1b1a18', me: '#1b1a18', rimIn: '#1b1a18', rimOut: '#f6f1e3', tape: true, nBg: '#1b1a18', nFg: '#f6f1e3', font: '15px "Gochi Hand", cursive', green: '#1f9d55', bike: '#f6f1e3' },
  type: { shape: 'square', sea: '#d9d7d1', land: '#f6f5f1', pier: '#e7e5df', bld: '#0d0d0d', bldLine: null, car: '#6c6a66', line: '#0d0d0d', me: '#f6f5f1', rimIn: '#0d0d0d', rimOut: '#f6f5f1', ruled: true, nBg: '#0d0d0d', nFg: '#f6f5f1', font: '13px "Special Elite", monospace', green: '#1f9d55', bike: '#f6f5f1' }
};
const miniLook = () => { const c = document.body.classList; return MINI_LOOKS[c.contains('t-chalk') ? 'chalk' : c.contains('t-scrap') ? 'scrap' : c.contains('t-type') ? 'type' : 'ink']; };
function drawMini() {
  const K = miniLook(), SQ = K.shape === 'square';
  const pr = devicePixelRatio || 1, D = mm.clientWidth; if (!D) return;
  if (mm.width !== D * pr) { mm.width = mm.height = D * pr; }
  const R = D / 2, sc = 1.15;
  mg.setTransform(pr, 0, 0, pr, 0, 0); mg.clearRect(0, 0, D, D);
  mg.save(); mg.beginPath(); if (SQ) mg.rect(6, 6, D - 12, D - 12); else mg.arc(R, R, R - 3, 0, 7); mg.clip();
  mg.fillStyle = K.sea; mg.fillRect(0, 0, D, D);
  if (K.ruled) { mg.strokeStyle = 'rgba(13,13,13,.25)'; mg.lineWidth = 1; mg.beginPath(); for (let y = 4; y < D; y += 5) { mg.moveTo(0, y); mg.lineTo(D, y); } mg.stroke(); }
  mg.translate(R, R); mg.rotate(yaw); mg.scale(sc, sc); mg.translate(-player.x, -player.z);
  mg.fillStyle = K.land; mg.beginPath(); land.forEach(([x, z], i) => i ? mg.lineTo(x, z) : mg.moveTo(x, z)); mg.fill();
  mg.fillStyle = K.pier; for (const p of piers) { mg.beginPath(); p.forEach(([x, z], i) => i ? mg.lineTo(x, z) : mg.moveTo(x, z)); mg.fill(); }
  const rad = R / sc + 10, seen = new Set();
  mg.fillStyle = K.bld; if (K.bldLine) { mg.strokeStyle = K.bldLine; mg.lineWidth = (K.chalky ? 1.3 : 1) / sc; mg.lineJoin = 'round'; }
  for (let cx = Math.floor((player.x - rad) / CELL); cx <= Math.floor((player.x + rad) / CELL); cx++)
    for (let cz = Math.floor((player.z - rad) / CELL); cz <= Math.floor((player.z + rad) / CELL); cz++) {
      const l = grid.get(cx + ',' + cz); if (!l) continue;
      for (const s of l) { if (seen.has(s)) continue; seen.add(s); mg.beginPath(); if (K.chalky) { const j = (x, z) => ((Math.sin(x * 3.1 + z * 1.7) * 43758) % 1) * .35; s.P.forEach(([x, z], i) => i ? mg.lineTo(x + j(x, z), z + j(z, x)) : mg.moveTo(x, z)); mg.closePath(); } else { s.P.forEach(([x, z], i) => i ? mg.lineTo(x, z) : mg.moveTo(x, z)); mg.closePath(); } mg.fill(); if (K.bldLine) mg.stroke(); }
    }
  mg.fillStyle = K.chalky ? '#f2f2ee' : K.line; mg.beginPath(); mg.arc(0, 0, 3.2, 0, 7); mg.fill(); // tower
  mg.fillStyle = 'rgba(13,13,13,.5)'; mg.beginPath(); mg.rect(player.x - 400, player.z - 400, 800, 800); BOUND.forEach(([x, z], i) => i ? mg.lineTo(x, z) : mg.moveTo(x, z)); mg.closePath(); mg.fill('evenodd');
  for (const c of traffic) { mg.save(); mg.translate(c.obj.position.x, c.obj.position.z); mg.rotate(-c.obj.rotation.y); mg.fillStyle = taxi && taxi.ent === c ? K.green : K.car; mg.fillRect(-1, -2.2, 2, 4.4); mg.restore(); }
  const dot = (x, z, c, r = 3) => { mg.fillStyle = c; mg.strokeStyle = K.line; mg.lineWidth = 1.2; mg.beginPath(); mg.arc(x, z, r, 0, 7); mg.fill(); mg.stroke(); };
  for (const m of markers) if (m.ring.visible) dot(m.g.position.x, m.g.position.z, '#f2c230');
  if (S.interview !== 'done') dot(-8, -6, S.clues.brief ? K.green : '#bdbdbd', 3.4);
  if (!riding) { // your bicycle, where you left it
    const bx = bike.g.position.x, bz = bike.g.position.z;
    mg.save(); mg.translate(bx, bz); mg.rotate(-yaw); mg.lineCap = 'round';
    for (const [w, c] of [[4.2, K.line], [1.8, K.bike]]) { mg.strokeStyle = c; mg.lineWidth = w; mg.beginPath(); mg.arc(-3.2, 1.2, 2.2, 0, 7); mg.moveTo(5.4, 1.2); mg.arc(3.2, 1.2, 2.2, 0, 7); mg.moveTo(-3.2, 1.2); mg.lineTo(-.6, -1.8); mg.lineTo(2.2, -1.8); mg.lineTo(3.2, 1.2); mg.moveTo(-.6, -1.8); mg.lineTo(0, 1.2); mg.lineTo(-3.2, 1.2); mg.moveTo(2.2, -1.8); mg.lineTo(1.8, -3.2); mg.stroke(); }
    mg.restore();
  }
  if (ROUTE && GOAL && !PUB.inside) { mg.lineJoin = mg.lineCap = 'round';
    if (K.chalky || K.tape) mg.setLineDash([5 / sc, 3 / sc]);
    for (const [w, c] of [[6 / sc, K.line], [3.2 / sc, K.green]]) { mg.strokeStyle = c; mg.lineWidth = w; mg.beginPath(); ROUTE.forEach(([x, z], i) => i ? mg.lineTo(x, z) : mg.moveTo(x, z)); mg.stroke(); }
    mg.setLineDash([]); mg.fillStyle = K.green; mg.strokeStyle = K.line; mg.lineWidth = 2 / sc; mg.beginPath(); mg.arc(GOAL.x, GOAL.z, 5 / sc, 0, 7); mg.fill(); mg.stroke(); }
  mg.restore();
  // objective arrow on the rim
  if (GOAL && !PUB.inside) {
    const dx = GOAL.x - player.x, dz = GOAL.z - player.z, d = Math.hypot(dx, dz);
    const a = Math.atan2(dz, dx) + yaw, ca = Math.cos(a), sa = Math.sin(a);
    // on a square map the arrow runs out to the edge of the square, not a circle
    const lim = SQ ? (R - 16) / Math.max(Math.abs(ca), Math.abs(sa)) : R - 12, rr = Math.min(lim, d * sc);
    mg.fillStyle = K.green; mg.strokeStyle = K.line; mg.lineWidth = 2;
    mg.save(); mg.translate(R + ca * rr, R + sa * rr); mg.rotate(a); mg.beginPath(); mg.moveTo(8, 0); mg.lineTo(-6, -6); mg.lineTo(-6, 6); mg.closePath(); mg.fill(); mg.stroke(); mg.restore();
  }
  // player arrow (always faces up)
  mg.fillStyle = K.me; mg.strokeStyle = K.line; mg.lineWidth = 2.5;
  mg.beginPath(); mg.moveTo(R, R - 9); mg.lineTo(R + 7, R + 7); mg.lineTo(R, R + 3); mg.lineTo(R - 7, R + 7); mg.closePath(); mg.stroke(); mg.fill();
  // the frame
  if (SQ) {
    mg.lineWidth = 6; mg.strokeStyle = K.rimOut; mg.strokeRect(4, 4, D - 8, D - 8);
    mg.lineWidth = K.ruled ? 1.5 : 2; mg.strokeStyle = K.rimIn; mg.strokeRect(6.5, 6.5, D - 13, D - 13); if (K.ruled) mg.strokeRect(1.5, 1.5, D - 3, D - 3);
    if (K.tape) { mg.fillStyle = 'rgba(226,212,160,.85)'; for (const [x, y, r] of [[R - 22, 2, -.06], [D - 30, D - 12, .5]]) { mg.save(); mg.translate(x + 22, y + 6); mg.rotate(r); mg.fillRect(-22, -7, 44, 14); mg.restore(); } }
  } else if (K.chalky) {
    mg.lineWidth = 6; mg.strokeStyle = K.rimIn; mg.beginPath(); mg.arc(R, R, R - 4, 0, 7); mg.stroke();
    mg.strokeStyle = K.rimOut; mg.lineCap = 'round';
    for (const [w, o, a0] of [[2.2, 2, .1], [1.2, 3.4, 2.3]]) { mg.lineWidth = w; mg.beginPath(); for (let t = 0; t <= 6.5; t += .1) { const rr = R - o + Math.sin(t * 7 + a0) * .7; const x = R + Math.cos(t + a0) * rr, y = R + Math.sin(t + a0) * rr; t ? mg.lineTo(x, y) : mg.moveTo(x, y); } mg.stroke(); }
  } else {
    mg.lineWidth = 5; mg.strokeStyle = K.rimIn; mg.beginPath(); mg.arc(R, R, R - 4, 0, 7); mg.stroke();
    mg.lineWidth = 2.5; mg.strokeStyle = K.rimOut; mg.beginPath(); mg.arc(R, R, R - 2, 0, 7); mg.stroke();
  }
  // north tick
  const na = -Math.PI / 2 + yaw, nr = SQ ? (R - 18) / Math.max(Math.abs(Math.cos(na)), Math.abs(Math.sin(na))) : R - 14, nX = R + Math.cos(na) * nr, nY = R + Math.sin(na) * nr;
  mg.font = K.font; mg.textAlign = 'center'; mg.textBaseline = 'middle';
  mg.fillStyle = K.nBg; mg.beginPath(); if (SQ) mg.rect(nX - 8, nY - 8, 16, 16); else mg.arc(nX, nY, 9, 0, 7); mg.fill();
  if (K.chalky) { mg.strokeStyle = K.rimOut; mg.lineWidth = 1.2; mg.stroke(); }
  mg.fillStyle = K.nFg; mg.fillText('N', nX, nY + 1);
  bikeTip();
}

// a reminder that the bicycle is there to be ridden: at the start, and whenever you're on foot near it
let tipT0 = 0, tipOn = null;
function bikeTip() {
  const el = $('biketip'); if (!el) return; const now = performance.now();
  if (S.mode === 'play' && !tipT0) tipT0 = now;
  const near = !riding && bike.g.visible && Math.hypot(bike.g.position.x - player.x, bike.g.position.z - player.z) < 14;
  const on = S.mode === 'play' && !riding && !PUB.inside && (near || (tipT0 && now - tipT0 < 25000));
  if (on !== tipOn) { tipOn = on; el.classList.toggle('on', on); }
}

/* ---------- controls ---------- */
const keys = new Set();
let yaw = Math.atan2(18, -26), pitch = -.05;
const player = new THREE.Vector3(18, 0, -26);
let locked = false, dragging = false;
function lockPointer() { if (isTouch) return; try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => { }); } catch { } }
document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === canvas; });
canvas.addEventListener('click', () => { if (S.mode === 'play' && !locked) lockPointer(); });
// fighting, kept simple: left click punches (left, right, and every third one a hook), hold right click to guard, Space to dodge
const GUARD = { rmb: false };
canvas.addEventListener('mousedown', e => { if (S.mode !== 'fight') return; e.preventDefault(); if (e.button === 2) { GUARD.rmb = true; return; } if (e.button !== 0) return;
  const f = fight, now = performance.now() / 1000, run = f && now - f.comboT < .75 ? f.combo.length : 0; playerPunch(run % 3 === 2 ? 'hook' : 'jab'); });
addEventListener('mouseup', e => { if (e.button === 2) GUARD.rmb = false; });
canvas.addEventListener('contextmenu', e => { if (S.mode === 'fight') e.preventDefault(); });
canvas.addEventListener('contextmenu', e => { if (S.mode === 'fight') e.preventDefault(); });
canvas.addEventListener('mousedown', () => dragging = true); addEventListener('mouseup', () => dragging = false);
addEventListener('mousemove', e => {
  if ((S.mode !== 'play' && S.mode !== 'fight') || !(locked || dragging)) return;
  yaw -= e.movementX * .0024; pitch = Math.max(-1.3, Math.min(1.2, pitch - e.movementY * .0024));
});
function toggleMusic() { musicOn = !musicOn; if (musicBus) musicBus.gain.value = musicOn ? .3 : 0; $('bMusic').textContent = 'Music ' + (musicOn ? 'on' : 'off'); }
function toggleVoice() { voiceOn = !voiceOn; try { curSrc && curSrc.stop(); } catch { } $('bVoice').textContent = 'Voice ' + (voiceOn ? 'on' : 'off'); }
$('bMusic').onclick = toggleMusic; $('bVoice').onclick = toggleVoice; 
/* ---------- testing: jump between the landmarks (T, or the Travel button) ---------- */
let TRAVEL = null;
function buildTravel() {
  const nb = n => namedB.get(n), face = (x, z, tx, tz) => Math.atan2(-(tx - x), -(tz - z));
  const wallNear = x => SF.wall.reduce((b, e) => !b || Math.abs(e[0] - x) < Math.abs(b[0] - x) ? e : b, null);
  const up = (x) => { const e = wallNear(x); return e ? [e[0] + e[5] * 5, e[1] + e[6] * 5, e] : null; };            // upper prom, 5 m back from the rail
  const lowAt = (x, f) => { const e = wallNear(x); return e ? [e[3] + e[5] * (e[2] - f), e[4] + e[6] * (e[2] - f), e] : null; }; // f metres seaward of the wall
  const L = [];
  const add = (group, name, x, z, yaw, low = false) => { if (x == null || !isFinite(x)) return; L.push({ group, name, x, z, yaw, low }); };
  add('Town', 'Clock Tower: the crime scene', -2, 24, face(-2, 24, 6, 10));
  add('Town', 'Churchill Square building site', -66, 80, face(-66, 80, -140, 80));
  if (QUIET) { add('Town', 'The Quiet Man, West Street', QUIET.door[0] + QUIET.nx * 4, QUIET.door[1] + QUIET.nz * 4, Math.atan2(QUIET.nx, QUIET.nz)); L.push({ group: 'Town', name: 'Inside the Quiet Man', pub: true, x: 0, z: 0, yaw: 0 }); }
  add('Town', 'The Lanes (Meeting House Lane)', lanesTarget.x, lanesTarget.z + 3, 0);
  { const p = roadPt.get('North Street'); if (p) add('Town', 'North Street', p[0], p[1], face(p[0], p[1], p[0] + 40, p[1])); }
  { const p = roadPt.get('East Street'); if (p) add('Town', 'East Street', p[0], p[1], face(p[0], p[1], p[0], p[1] + 40)); }
  { const v = LANDMARK.theatre; if (v) add('Town', 'Theatre Royal, New Road', v[0], v[1], face(v[0], v[1], v[2], v[3])); }
  { const v = LANDMARK.townhall; if (v) add('Town', 'Town Hall', v[0], v[1], face(v[0], v[1], v[2], v[3])); }
  if (REGENT) add('Town', 'The Regent picture house', REGENT[0], REGENT[1], REGENT[2]);
  { const p = nb('Royal Pavilion'); if (p) { add('Gardens', 'Pavilion Gardens', p[0] - 55, p[1] - 70, face(p[0] - 55, p[1] - 70, p[0], p[1])); add('Gardens', 'Pavilion east lawn', p[0] + 66, p[1], face(p[0] + 66, p[1], p[0], p[1])); } }
  add('Gardens', 'Old Steine: Victoria Fountain', 443.8, 343, 0);
  { const P = namedPoly.get('Brighton War Memorial'); if (P) { const c = P.reduce((a, [x, z]) => [a[0] + x / P.length, a[1] + z / P.length], [0, 0]); add('Gardens', 'War Memorial', c[0], c[1] + 24, face(c[0], c[1] + 24, c[0], c[1])); } }
  { const ws = roadPt.get('West Street'); const u = ws && up(ws[0]); if (u) add('Seafront', 'Upper prom: kiosk by West Street', u[0] - 8, u[1], face(u[0] - 8, u[1], u[0], u[1])); }
  { const u = up(-235); if (u) add('Seafront', 'Upper prom: looking out to the West Pier', u[0], u[1], face(u[0], u[1], -330, 470)); }
  { const l = lowAt(40, 9); if (l) add('Seafront', 'Lower prom: the arches', l[0], l[1], face(l[0], l[1], l[2][0], l[2][1]), true); }
  { const l = lowAt(160, 10); if (l) add('Seafront', 'Lower prom: beach huts', l[0], l[1], face(l[0], l[1], l[0] + 20, l[1] + 5), true); }
  { const l = lowAt(300, 26); if (l) add('Seafront', 'On the shingle', l[0], l[1], face(l[0], l[1], l[0], l[1] + 30), true); }
  if (SF.pa) { const A = SF.pa, yawS = Math.atan2(-A.d[0], -A.d[1]), at = (nm, sv, h = 0, low = false, back = false) => { const [x, z] = A.P(sv, h); add('Pier', nm, x, z, back ? yawS + Math.PI : yawS, low); };
    at('Pier entrance: from the promenade', A.sW - 9, -5);
    at('Pier forecourt and arch', A.sW + 8, 0);
    at('Pier: the neck and windscreen', A.sC + 26, 4);
    at('Pier: Palace of Fun', A.sWG0 - 16, 0);
    at('Pier head: wheel, dodgems and stalls', A.sH0 + 2, 3);
    at('Pier: tea tables by the theatre', A.sEnd - 46, 2);
    if (PIER_CHIPS) add('Pier', 'Fish & chip stand', PIER_CHIPS.fx + (PIER_CHIPS.fx - PIER_CHIPS.x) * .9, PIER_CHIPS.fz + (PIER_CHIPS.fz - PIER_CHIPS.z) * .9, Math.atan2(-(PIER_CHIPS.x - PIER_CHIPS.fx), -(PIER_CHIPS.z - PIER_CHIPS.fz)));
    at('Pier end, looking back to town', A.sEnd - 3, Math.min(34, A.HW * 2 - 16) / 2 + 3.5, false, true);
    { const sv = A.sC + 30, [x, z] = A.P(sv, 2); add('Pier', 'Under the pier', x, z, yawS, true); } }
  { const P = namedPoly.get('Brighton Aquarium'); if (P) { const c = P.reduce((a, [x, z]) => [a[0] + x / P.length, a[1] + z / P.length], [0, 0]); add('Seafront', 'Aquarium, Madeira Drive', c[0] - 40, c[1] + 40, face(c[0] - 40, c[1] + 40, c[0] - 40, c[1]), true); } }
  // the places built for the later chapters, so they can be looked at without playing up to them
  if (CH3.zara) { const { ax, az, fx, fz } = CH3.zara, dx = fx - ax, dz = fz - az, l = Math.hypot(dx, dz) || 1; L.push({ group: 'Review', name: "Madame Zara's arch", x: ax + dx / l * 6, z: az + dz / l * 6, yaw: Math.atan2(dx, dz), low: true }); }
  if (REGENT) { L.push({ group: 'Review', name: 'The Regent foyer', x: 0, z: 0, yaw: 0, go: () => enterLobby() }); L.push({ group: 'Review', name: 'The Regent ballroom', x: 0, z: 0, yaw: 0, go: () => { enterLobby(); setTimeout(() => liftRide(true), 900); } }); }
  if (QUIET) L.push({ group: 'Review', name: 'Inside the Quiet Man (pub)', pub: true, x: 0, z: 0, yaw: 0 });
  if (TUN.enter) L.push({ group: 'Review', name: 'The Pavilion tunnel', x: 0, z: 0, yaw: 0, go: () => enterTunnel() });
  if (CH3.site) L.push({ group: 'Review', name: 'Churchill Square building site', x: CH3.site.gate[0], z: CH3.site.gate[1], yaw: 0 });
  TRAVEL = L;
}
function travelTo(t) { lastStreet = '';
  if (riding) dismount();
  if (t.pub) { if (!PUB.inside) enterPub(); return; }
  pubReset();
  if (t.go) { t.go(); return; }
  LEVEL = t.low ? 'lo' : 'hi';
  let x = t.x, z = t.z; if (blocked(x, z)) { outer: for (let r = 1; r < 14; r += 1) for (let a = 0; a < 6.28; a += .4) { const nx = x + Math.cos(a) * r, nz = z + Math.sin(a) * r; if (!blocked(nx, nz)) { x = nx; z = nz; break outer; } } }
  player.set(x, 0, z); yaw = t.yaw; pitch = -.05; gy = t.low ? SF.LOW : groundAt(x, z, true); jumpY = 0; vy = 0;
}
function travelMenu() {
  if (!TRAVEL) buildTravel();
  const groups = [...new Set(TRAVEL.map(t => t.group))];
  openPanel(`<div class="nb"><h2>Travel (testing)</h2><p style="opacity:.7;margin:.2em 0 1em">Jump straight to a place. Esc to close.</p>${groups.map(g => `<h3 style="margin:.8em 0 .3em">${g}</h3><div style="display:flex;flex-wrap:wrap;gap:6px">${TRAVEL.map((t, i) => t.group === g ? `<button class="mini-b" data-go="${i}">${t.name}</button>` : '').join('')}</div>`).join('')}</div>`);
  pc.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { travelTo(TRAVEL[+b.dataset.go]); closePanel(); });
}
$('bTravel') && ($('bTravel').onclick = () => { if (S.mode === 'play') travelMenu(); });
addEventListener('keydown', e => {
  if (S.mode === 'title') return;
  if (S.mode === 'fight') { e.preventDefault(); fightKey(e.key.toLowerCase(), true); return; }
  const k = e.key.toLowerCase();
  if (k === 'tab') { e.preventDefault(); if (S.mode === 'play') notebook(); else if (pc.querySelector('.nb')) closePanel(); return; }
  if (S.mode === 'panel') {
    if ((k === 'escape' || (k === 'm' && $('bigmap'))) && !pc.querySelector('[data-c],[data-e]')) closePanel();
    const b = pc.querySelector(`[data-c="${{ 1: 'truth', 2: 'doubt', 3: 'lie' }[k]}"]`); if (b) b.click();
    return;
  }
  if (S.mode !== 'play') return;
  if (k === 't') return travelMenu();
  if (k === 'n') return toggleMusic();
  if (k === 'v') return toggleVoice();
  if (k === 'f') { torchOn = !torchOn; toast(riding ? (torchOn ? 'Bike lamp on.' : 'Bike lamp off.') : (torchOn ? 'Torch out.' : 'Torch away. F to take it out again.')); return; }
  if (k === ' ' && !riding) { e.preventDefault(); if (CHASE.active) chaseJump(); else if (jumpY === 0) vy = 4.6; return; }
  if (k === 'q' && riding) return ringBell();
  if (k === 'b' && riding) return dismount();
  if (k === 'e' && riding && !near) return dismount();
  if (k === 'e' && near) { reach = 1; talkFrom(near.x, near.z, near.who || null); near.use(); return; }
  keys.add(k);
});
addEventListener('keyup', e => { if (S.mode === 'fight') return fightKey(e.key.toLowerCase(), false); keys.delete(e.key.toLowerCase()); });
addEventListener('blur', () => keys.clear());
const touch = { move: null, look: null, mx: 0, mz: 0 };
canvas.addEventListener('touchstart', e => { for (const t of e.changedTouches) { if (t.clientX < innerWidth / 2 && !touch.move) touch.move = { id: t.identifier, x: t.clientX, y: t.clientY }; else if (!touch.look) touch.look = { id: t.identifier, x: t.clientX, y: t.clientY }; } }, { passive: true });
canvas.addEventListener('touchmove', e => { for (const t of e.changedTouches) {
  if (touch.move && t.identifier === touch.move.id) { touch.mx = Math.max(-1, Math.min(1, (t.clientX - touch.move.x) / 60)); touch.mz = Math.max(-1, Math.min(1, (t.clientY - touch.move.y) / 60)); }
  if (touch.look && t.identifier === touch.look.id) { yaw -= (t.clientX - touch.look.x) * .005; pitch = Math.max(-1.2, Math.min(1.1, pitch - (t.clientY - touch.look.y) * .005)); touch.look.x = t.clientX; touch.look.y = t.clientY; }
} }, { passive: true });
canvas.addEventListener('touchend', e => { for (const t of e.changedTouches) { if (touch.move && t.identifier === touch.move.id) { touch.move = null; touch.mx = touch.mz = 0; } if (touch.look && t.identifier === touch.look.id) touch.look = null; } });
const prompt = $('prompt');
prompt.style.pointerEvents = 'auto'; prompt.onclick = () => { if (near && S.mode === 'play') { talkFrom(near.x, near.z, near.who || null); near.use(); } };

/* ---------- loop ---------- */
let lastStep = 0, wasAir = false, spokeLoop = null;
let turning = null, edgeT = 0, lastEdge = 0, jumpY = 0, vy = 0, crouch = 0, tapeHint = 0; let gy = 0;
function edgeHit(dt) {
  if (performance.now() - lastEdge > 4000) toast("Detective, the clues didn't lead this way.");
  lastEdge = performance.now(); edgeT += dt;
  if (edgeT > .5 && turning === null) { turning = Math.atan2(-(100 - player.x), -(200 - player.z)); edgeT = 0; }
}
let near = null, reach = 0, bookUp = 0, bob = 0, lastLamp = 0, lastStreet = '', lastMini = 0;
const clock = new THREE.Clock();
function streetName(x, z) {
  let best = 14, name = '';
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
    const l = roadSegs.get((Math.floor(x / 25) + dx) + ',' + (Math.floor(z / 25) + dz)); if (!l) continue;
    for (const [a, c, n] of l) {
      const vx = c[0] - a[0], vz = c[1] - a[1], Lq = vx * vx + vz * vz || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (z - a[1]) * vz) / Lq));
      const d = Math.hypot(x - a[0] - vx * t, z - a[1] - vz * t); if (d < best) { best = d; name = n; }
    }
  }
  return name;
}
function compass() {
  const hd = ((-yaw * 180 / Math.PI) % 360 + 360) % 360, W = $('comp').clientWidth;
  const marks = [['N', 0], ['NE', 45], ['E', 90], ['SE', 135], ['S', 180], ['SW', 225], ['W', 270], ['NW', 315]];
  let tgt = null;
  if (GOAL && !PUB.inside) tgt = (Math.atan2(GOAL.x - player.x, -(GOAL.z - player.z)) * 180 / Math.PI + 360) % 360;
  else if (!S.clues.brief) tgt = (Math.atan2(6.6 - player.x, -(10.6 - player.z)) * 180 / Math.PI + 360) % 360;
  let h = '';
  for (const [l, a] of marks) { const d = ((a - hd + 540) % 360) - 180; if (Math.abs(d) < 75) h += `<div style="left:${W / 2 + d / 75 * W / 2}px">${l}</div>`; }
  if (tgt !== null) { const d = ((tgt - hd + 540) % 360) - 180; if (Math.abs(d) < 75) h += `<div class="tgt" style="left:${W / 2 + d / 75 * W / 2}px">◆</div>`; }
  $('comp').innerHTML = h;
}
const tmpV = new THREE.Vector3();

/* ---------- performance: skip what the fog has already swallowed, and refresh shadows on a rota ---------- */
const CULL_D = 228, cullSphere = new THREE.Sphere(), camPos = new THREE.Vector3(); let cullTick = 0, frameNo = 0;
function noCullMat(m) { return Array.isArray(m) ? m.some(noCullMat) : !!m && m.fog === false; }
function distanceCull() {
  camera.getWorldPosition(camPos); const far = (scene.fog && scene.fog.far ? scene.fog.far : 210) + 18;
  scene.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || o.userData.noCull) return;
    if (o.userData.lm === undefined) { if (noCullMat(o.material)) { o.userData.noCull = true; return; } let p = o.parent; while (p) { if (p === camera) { o.userData.noCull = true; return; } p = p.parent; } o.userData.lm = o.layers.mask; }
    const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); cullSphere.copy(g.boundingSphere).applyMatrix4(o.matrixWorld);
    const out = camPos.distanceTo(cullSphere.center) - cullSphere.radius > far;
    if (out) { if (o.layers.mask) { o.userData.lm = o.layers.mask; o.layers.mask = 0; } } else if (!o.layers.mask && o.userData.lm) o.layers.mask = o.userData.lm;
  });
}
function shadowRota() {
  frameNo++;
  if (frameNo % QS.moonEvery === 0) moonLight.shadow.needsUpdate = true;          // the moon's map every third frame
  if (QS.spotShadows) spots.forEach((s, i) => { if (frameNo % 4 === i % 4) s.shadow.needsUpdate = true; });   // each street lamp every third frame
  if (torchOn && torchLight.intensity > 0) torchLight.shadow.needsUpdate = true;      // the torch only when it's out
  if (++cullTick >= 12) { cullTick = 0; distanceCull(); }
}
renderer.info.autoReset = false; const PERF = { js: 0, n: 0 }, ADAPT = { ema: 1 / 60, t: 0 };
function frame() {
  renderer.info.reset(); const tJ0 = performance.now();
  const rawDt = clock.getDelta(), dt = Math.min(rawDt, .05), t = clock.elapsedTime;
  // keep the frame rate up: render at a lower resolution while frames are slow, climb back when there's room
  if (rawDt > 0 && rawDt < .5) { ADAPT.ema = ADAPT.ema * .95 + rawDt * .05; if ((ADAPT.t += rawDt) > 1.5) { ADAPT.t = 0;
    const pr = renderer.getPixelRatio(), max = Math.min(devicePixelRatio, QS.pr);
    const floor = QUALITY.chosen ? Math.min(devicePixelRatio, QS.pr) * .85 : QS.prMin;   // a chosen setting only gives up a little sharpness
    if (ADAPT.ema > 1 / 45 && pr > floor + .01) { renderer.setPixelRatio(Math.max(floor, pr - .15)); resize(); }
    else if (ADAPT.ema > 1 / 22 && pr <= QS.prMin + .01 && QUALITY.level !== 'low' && !QUALITY.chosen && (ADAPT.slow = (ADAPT.slow || 0) + 1) > 12) { ADAPT.slow = 0; setQuality(QUALITY.level === 'high' ? 'medium' : 'low', true); }
    else if (ADAPT.ema < 1 / 70 && pr < max) { renderer.setPixelRatio(Math.min(max, pr + .1)); resize(); } } }
  let moving = false, running = false;
  if (S.mode === 'fight') updateFight(dt, t);
  if (S.mode === 'play') {
    const fwd = (keys.has('w') || keys.has('arrowup') ? 1 : 0) - (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - touch.mz;
    const str = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0) + touch.mx;
    running = keys.has('shift');
    if (riding) {
      const top = running ? 15 : 10;
      bikeSpeed += (fwd > 0 ? top - bikeSpeed : fwd < 0 ? -bikeSpeed * 3 : -bikeSpeed * .5) * dt * (fwd > 0 ? .9 : 1);
      yaw -= str * dt * (1.1 + bikeSpeed * .04);
      const step = bikeSpeed * dt, fx = -Math.sin(yaw) * step, fz = -Math.cos(yaw) * step;
      const nx = player.x + fx, nz = player.z + fz;
      if (!PUB.inside && !inBound(nx, nz)) { edgeHit(dt); bikeSpeed *= .5; }
      let hit = false;
      LEVEL = PUB.inside ? 'in' : gy > -2 ? 'hi' : 'lo';
      if (!blocked(nx, player.z) && (PUB.inside || inBound(nx, player.z))) player.x = nx; else hit = true;
      if (!blocked(player.x, nz) && (PUB.inside || inBound(player.x, nz))) player.z = nz; else hit = true;
      if (hit) bikeSpeed *= .6;
      crank += bikeSpeed * dt * 1.4; bob = crank; running = bikeSpeed > 6; moving = bikeSpeed > .3;
    }
    crouch += ((!riding && (keys.has('c') || keys.has('control')) ? 1 : 0) - crouch) * Math.min(1, dt * 10);
    if (!CHASE.active && (jumpY > 0 || vy > 0)) { vy -= 13 * dt; jumpY = Math.max(0, jumpY + vy * dt); if (jumpY === 0) vy = 0; }
    const sp = (running && crouch < .3 ? 10 : 4.6) * (1 - crouch * .55) * dt, len = riding ? 0 : Math.hypot(fwd, str);
    if (CHASE.active) { if (chaseStep(dt, fwd, str, running)) { moving = true; bob += dt * (running ? 14 : 9); } }
    else if (len > .05) {
      moving = true;
      const f = Math.min(1, len), fx = (-Math.sin(yaw) * fwd + Math.cos(yaw) * str) / len * f * sp, fz = (-Math.cos(yaw) * fwd - Math.sin(yaw) * str) / len * f * sp;
      const nx = player.x + fx, nz = player.z + fz;
      if (!PUB.inside && !inBound(nx, nz)) edgeHit(dt);
      const overOk = jumpY > .45 || crouch > .7;
      if (!overOk && (crossesTape(player.x, player.z, nx, nz))) { if (performance.now() - tapeHint > 6000) { tapeHint = performance.now(); toast('Police tape. Space to jump over, C to crouch under.'); } }
      else {
      LEVEL = PUB.inside ? 'in' : gy > -2 ? 'hi' : 'lo';
      if (!blocked(nx, player.z) && (PUB.inside || inBound(nx, player.z))) player.x = nx;
      if (!blocked(player.x, nz) && (PUB.inside || inBound(player.x, nz))) player.z = nz;
      }
      bob += dt * (running ? 14 : 9);
    }
    if (!CHASE.active) { const tg = groundAt(player.x, player.z, gy > -2); gy = tg < gy - .6 ? Math.max(tg, gy - dt * 14) : tg; }
    if (turning !== null) { let d = turning - yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); yaw += d * Math.min(1, dt * 3.5); if (Math.abs(d) < .03) turning = null; }
    updateLife(dt, t); updateCharm(dt, t); greetings(dt); quips(dt); updateDrunks(dt, t); goalBeacon(t); updateRoute(dt); updateChase(dt); overhear(); updateAmbience(dt); updateVoice();
    if (!riding && moving && jumpY === 0) { const st = Math.floor(bob / Math.PI); if (st !== lastStep) { lastStep = st; footstep((running ? .55 : .36) * (1 - crouch * .6)); } }
    if (wasAir && jumpY === 0) footstep(.6, .85); wasAir = jumpY > 0;
    if (riding) { if (!spokeLoop && SFX.bike) spokeLoop = sfx('bike', 0, 1, 0, true); if (spokeLoop) { spokeLoop.g.gain.value = Math.min(.42, bikeSpeed / 22); spokeLoop.s.playbackRate.value = .75 + Math.min(bikeSpeed, 12) / 40; } } else if (spokeLoop) { spokeLoop.s.stop(); spokeLoop = null; }
    near = null; let bd = 1e9;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    for (const it of interact) {
      const dx = it.x - player.x, dz = it.z - player.z, d = Math.hypot(dx, dz);
      if (d < (it.r || 2.8) && (dx * fx + dz * fz) / (d || 1) > .55 && d < bd) { bd = d; near = it; }
    }
    prompt.classList.toggle('hide', !near);
    if (near) prompt.innerHTML = `<kbd>${isTouch ? 'Tap' : 'E'}</kbd> ${near.label}`;
    const sn = (SF.pier && pip(player.x, player.z, SF.pier)) ? 'Palace Pier' : (SF.pierOld && pip(player.x, player.z, SF.pierOld)) ? 'Palace Pier' : (LEVEL === 'pub' ? '' : streetName(player.x, player.z));
    if (sn && sn !== lastStreet) { lastStreet = sn; $('street').textContent = sn; }
    $('street').style.opacity = lastStreet ? 1 : 0;
    compass();
    if (t - lastMini > .05) { lastMini = t; drawMini(); }
  }
  if (riding) { camera.position.set(player.x, gy + 1.82 + Math.sin(crank * 2) * .012, player.z); camera.rotation.set(pitch, yaw, Math.sin(crank) * .012 + (keys.has('a') ? .04 : keys.has('d') ? -.04 : 0) * Math.min(1, bikeSpeed / 5), 'YXZ'); fpBike.rotation.y = (keys.has('a') ? .12 : keys.has('d') ? -.12 : 0); fpBike.position.set(0, .16 + Math.sin(crank * 2) * .006, .04); }
  else { camera.position.set(player.x, gy + 1.65 - crouch * .62 + jumpY + Math.sin(bob) * (running ? .07 : .045), player.z); camera.rotation.set(pitch, yaw, 0, 'YXZ'); }
  if (window.__camY) camera.position.y = window.__camY;
  if (window.__cam) { const c = window.__cam; camera.position.set(c[0], c[1], c[2]); camera.rotation.set(c[3], c[4], 0, 'YXZ'); }
  if (S.mode === 'fight' && fight && fight.slow > 0) { camera.fov = 72 - Math.sin(Math.min(1, fight.slow / 1.8) * Math.PI) * 16; camera.updateProjectionMatrix(); } else if (camera.fov !== 72 && !window.__fovLock) { camera.fov = 72; camera.updateProjectionMatrix(); }
  if (window.__top) { const T = window.__top; camera.position.set(T[0], T[2], T[1]); camera.rotation.set(T[3] ?? -Math.PI / 2, T[4] || 0, 0, 'YXZ'); }
  if (shake > 0) { shake = Math.max(0, shake - dt); camera.position.x += (Math.random() - .5) * shake * .3; camera.position.y += (Math.random() - .5) * shake * .3; }
  hands.position.set(Math.cos(bob * .5) * (running ? .03 : .014), Math.abs(Math.sin(bob * .5)) * .02 - (running ? .03 : .01), 0);
  hands.rotation.z = running ? Math.sin(bob * .5) * .04 : 0;
  reach = Math.max(0, reach - dt * 1.6);
  bookUp += ((S.mode === 'panel' && pc.querySelector('.nb') ? 1 : 0) - bookUp) * Math.min(1, dt * 8);
  // which hands are up: the torch only while it's on, the notebook only when you're reading it or have just written in it,
  // and the tea, when you're carrying it, in place of the notebook
  const carrying = !!(S.tea && !S.tramp); bookFlash = Math.max(0, bookFlash - dt);
  torchUp += ((torchOn || riding ? 1 : 0) - torchUp) * Math.min(1, dt * 6);
  mugUp += ((carrying && !bookUp ? 1 : 0) - mugUp) * Math.min(1, dt * 6);
  bookShow += (((bookUp > .05 || bookFlash > 0) && !carrying ? 1 : 0) - bookShow) * Math.min(1, dt * 6);
  mugHand.visible = mugUp > .02; mugHand.position.set(MUGBASE.x + hands.position.x, MUGBASE.y - (1 - mugUp) * .3 + hands.position.y, MUGBASE.z); if (mugHand.visible) mugHand.userData.steam(t);
  handR.visible = torchUp > .02; handL.visible = bookShow > .02;
  const rp = Math.sin(reach * Math.PI), bx = hands.position.x * 2.2, by = hands.position.y * 2.2; sprR.position.set(sprBase.R.x - rp * .08 + bx, sprBase.R.y + rp * .12 + by, 0); sprR.rotation.z = rp * .08;
  handR.position.set(handRBase.p.x - rp * .02, handRBase.p.y + rp * .03 - (1 - torchUp) * .35, handRBase.p.z - rp * .1); if (torchLens) torchLens.material.color.setHex(torchOn ? 0xfff2d0 : 0x6a6a6a);
  const lift = Math.max(Math.sin(reach * Math.PI) * .4, bookUp); sprL.position.set(sprBase.L.x + lift * .14 + hands.position.x * 2, sprL.position.y = sprBase.L.y + lift * .2 + hands.position.y * 2, 0); sprL.rotation.z = -lift * .05; handL.position.set(handLBase.p.x + lift * .05, handLBase.p.y + lift * .07 - (1 - bookShow) * .35, handLBase.p.z + lift * .03);
  if (fpLens) fpLens.material.color.setHex(torchOn ? 0xffeec2 : 0x555555);
  if (riding) { torchLight.position.set(0, -.6, -.65); torchLight.target.position.set(0, -1.8, -14); } else { torchLight.position.copy(ARM.userData.lamp); torchLight.target.position.copy(TORCH_AIM); }
  torchLight.intensity = torchOn ? 22 * (1 + Math.sin(t * 31) * .015) : 0;
  if (t - lastLamp > .35) { lastLamp = t; updateLampLights(); }
  // moon shadow follows the player, snapped to texels to stop shimmer
  const snap = 140 / 2048;
  tmpV.set(Math.round(player.x / snap) * snap, 0, Math.round(player.z / snap) * snap);
  moonLight.target.position.copy(tmpV); moonLight.position.copy(tmpV).add(moonOff);
  moon.position.copy(camera.position).addScaledVector(moonDir, 700); moon.lookAt(camera.position);
  SKY.position.copy(camera.position); for (const c of SKY.userData.clouds) { const u = c.userData; u.az += u.sp * dt; c.position.set(Math.cos(u.el) * Math.sin(u.az) * u.r, Math.sin(u.el) * u.r, Math.cos(u.el) * Math.cos(u.az) * u.r); }
  // Vera: breathing, watching you, gesturing while she talks
  vera.torso.scale.y = 1 + Math.sin(t * 1.7) * .012; vera.hip.position.y = vera.baseHip + Math.abs(Math.sin(t * 1.7)) * .01;
  const veraYaw = Math.atan2(player.x - vera.g.position.x, player.z - vera.g.position.z);
  vera.g.rotation.y += (veraYaw - vera.g.rotation.y) * Math.min(1, dt * 2);
  vera.head.rotation.x = Math.sin(t * .8) * .04;
  vera.head.rotation.z = veraTalking ? Math.sin(t * 6) * .05 : Math.sin(t * .6) * .02;
  vera.arms[1].sh.rotation.x = veraTalking ? -.9 + Math.sin(t * 4) * .25 : -.3; vera.arms[1].sh.rotation.z = veraTalking ? .45 : .1; vera.arms[1].e.rotation.x = veraTalking ? -1.0 + Math.sin(t * 4 + 1) * .3 : -1.45; vera.arms[1].e.rotation.z = veraTalking ? 0 : -.85;
  for (const b of blinkers) b.material.color.setHex(Math.sin(t * 4 + b.position.x) > 0 ? 0xffb347 : 0x5a3a10);
  for (const f of FX) f(t, dt);
  if (S.mode === "play") foghorn(dt);
  updateTrams(dt);
  for (const L of SIREN) { const on = Math.sin(t * 7 + L.ph) > 0 && Math.sin(t * 21) > -.6; L.pl.intensity = on ? 30 : 0; L.lamp.material.color.setHex(on ? L.col : 0x2a2a2a); L.glow.visible = on; }
  for (const f of flutter) f.m.rotation.x = -Math.PI / 2 + Math.sin(t * 2.3 + f.ph) * .04;
  for (const g of guards) { g.head.rotation.y = Math.sin(t * .4) * .6; g.torso.scale.y = 1 + Math.sin(t * 1.5) * .01; }
  if (craneJib) craneJib.rotation.y = Math.sin(t * .05) * .9; if (fire) { const f = .85 + Math.sin(t * 17) * .08 + Math.sin(t * 5.3) * .07; fire.scale.set(1, f * 1.2, 1); fireLight.intensity = 14 * f; }
  if (QUEUE.length && Math.random() < dt * .08) { const q = QUEUE[Math.random() * QUEUE.length | 0]; sfxAt('horn', q.x, q.z, .6, .9 + Math.random() * .25); }
  if (flashLight) { flashT -= dt; if (flashT < 0) { flashT = 7 + Math.random() * 6; flashLight.intensity = 60; if (Math.hypot(player.x - 15, player.z - 8) < 30) sfx('camera', .5); } flashLight.intensity *= Math.pow(.0001, dt); }
  // the opening rain: soft and steady until you walk out of the Quiet Man after the fight, then it eases off over half a minute
  { const want = (fightDone || S.pub) && !PUB.inside ? 0 : 1; RAIN.amt += Math.max(-dt / 30, Math.min(dt / 4, want - RAIN.amt)); const inside = PUB.inside || LEVEL === 'in' || (LEVEL === 'lo' && SF.pier && pip(player.x, player.z, SF.pier));
    post.uniforms.rainAmt.value = inside ? 0 : RAIN.amt; if (RAIN.g && AC) RAIN.g.gain.setTargetAtTime(RAIN.amt * (inside ? .012 : .05), AC.currentTime, .5); }
  // the penny arcade in the Palace of Fun: faint bells and clacking machines as you pass, louder by the doors
  if (SF.arcadeAt && SFX.arcade && AC) { const [ax, az] = SF.arcadeAt, sp = spatial(ax, az), d = Math.hypot(player.x - ax, player.z - az), v = LEVEL === 'in' || PUB.inside ? 0 : Math.max(0, Math.min(1, 1 - (d - 12) / 32)) * .22;
    if (v > .005) { if (!MUSIC.arc) MUSIC.arc = sfx('arcade', 0, 1, 0, true); MUSIC.arc.g.gain.value = v; MUSIC.arc.p.pan.value = sp.pan * .6; } else if (MUSIC.arc) { MUSIC.arc.s.stop(); MUSIC.arc = null; } }
  // now and then, out on the streets, a low swell of strings under the music to keep you on edge
  if (S.mode === 'play' && !PUB.inside && LEVEL !== 'in' && SFX.swell) { MUSIC.stingT -= dt; if (MUSIC.stingT < 0) { MUSIC.stingT = 70 + Math.random() * 90; sfx('swell', .45); } }
  post.uniforms.time.value = t; post.uniforms.flick.value = 1 + (Math.random() - .5) * .035;
  updateRigs(t, camera);
  // outside a fight, the rigged body's right hand holds the torch where the old hand did
  { const D = null; FPT.on = false;   // outside fights the torch is held by the drawn hand (arm.js); the rigged body is only for fights
    if (D) { const cp = camera.getWorldPosition(_v1), fx = -Math.sin(yaw), fz = -Math.cos(yaw); D.g.visible = true;
      D.g.position.set(cp.x - fx * .1, cp.y - D.eye, cp.z - fz * .1); D.g.rotation.y = yaw + Math.PI; D.g.updateMatrixWorld(true); fpTorchPose(); }
    else if (DETFP && !fight) DETFP.g.visible = false; }
  if (DETFP) DETFP.rig.grip = fight ? [1.35, 1.35] : [1.05, 1.05];   // tight fists to fight, a wrap round the barrel to carry the torch
  bandHands(t);
  if (fight && DETFP && DETFP.g.visible) { DETFP.g.updateMatrixWorld(true); fightArm('r', fight, t); fightArm('l', fight, t); }
  // never let the camera end up inside the man you're fighting: if his head, neck or chest comes within reach of the lens (a lunge, a hook clip), slide him back out of it
  if (fight && fight.h && fight.h.rig) { const bo = fight.h.rig.bones, cp = camera.getWorldPosition(_v1); let push = 0, px = 0, pz = 0;
    for (const n of ['Head', 'neck_01', 'spine_03', 'clavicle_l', 'clavicle_r', 'hand_l', 'hand_r']) { const b = bo[n]; if (!b) continue; const w = b.getWorldPosition(_v2), dx = w.x - cp.x, dz = w.z - cp.z, dd = Math.hypot(dx, dz), lim = n.startsWith('hand') ? .32 : .62;
      if (dd < lim && Math.abs(w.y - cp.y) < .7 && lim - dd > push) { push = lim - dd; const fx = fight.h.g.position.x - cp.x, fz = fight.h.g.position.z - cp.z, fl = Math.hypot(fx, fz) || 1; px = fx / fl; pz = fz / fl; } }
    if (push > 0) { fight.h.g.position.x += px * push; fight.h.g.position.z += pz * push; fight.x += px * push; fight.z += pz * push; fight.h.g.updateMatrixWorld(true); } }
  PERF.js += performance.now() - tJ0; PERF.n++;
  shadowRota(); renderer.shadowMap.needsUpdate = true;
  const cS = renderer.info.render.calls; renderer.setRenderTarget(rtC); renderer.render(scene, camera); window.__calls = renderer.info.render.calls; const cC = renderer.info.render.calls;
  // see-through things (smoke, haze, beams, glows) belong to the colour pass only, so the ink-outline pass doesn't draw lines round them
  if ((OUTL.t -= 1) <= 0) { OUTL.t = 180; scene.traverse(o => { if (o.userData.lchk || !(o.isMesh || o.isSprite || o.isPoints)) return; o.userData.lchk = 1; const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (m && (o.isSprite || (m.transparent && (m.depthWrite === false || m.opacity < .6)) || m.blending === THREE.AdditiveBlending)) o.layers.set(1); }); }
  if (QS.normals) {
  const fog = scene.fog, bg = scene.background; scene.overrideMaterial = normalMat; scene.fog = null; scene.background = null;
  moon.visible = false; camera.layers.disable(1); renderer.setClearColor(0x000000, 1);
  const farC = camera.far; camera.far = Math.min(115, QS.fogFar); camera.updateProjectionMatrix();
  renderer.setRenderTarget(rtN); renderer.clear(); renderer.render(scene, camera);
  camera.far = farC; camera.updateProjectionMatrix();
  scene.overrideMaterial = null; scene.fog = fog; scene.background = bg; moon.visible = true; camera.layers.enable(1);
  }
  { const U = post.uniforms; U.invProj.value.copy(camera.projectionMatrixInverse); U.camWorld.value.copy(camera.matrixWorld); U.upV.value.set(0, 1, 0).transformDirection(camera.matrixWorldInverse); U.wet.value = PUB.inside ? 0 : 1; }
  renderer.setRenderTarget(null); renderer.render(postScene, postCam);
  PERF.c = (PERF.c || 0) + renderer.info.render.calls; PERF.sh = (PERF.sh || 0) + cS; PERF.t = (PERF.t || 0) + renderer.info.render.triangles;
  window.__perf = { avgCalls: Math.round(PERF.c / PERF.n), avgShadow: Math.round(PERF.sh / PERF.n), avgTris: Math.round(PERF.t / PERF.n), js: +(PERF.js / Math.max(1, PERF.n)).toFixed(2), n: PERF.n };
  window.__perfReset = () => { PERF.c = PERF.sh = PERF.t = PERF.js = 0; PERF.n = 0; };
  requestAnimationFrame(frame);
}

/* ---------- Harry's G monogram, used wherever the designer signs ---------- */
const LOGO = {};
function drawG(c, x, y, size, col = 'green') { const im = LOGO[col]; if (im && im.complete && im.naturalWidth) c.drawImage(im, x, y, size, size * 154 / 150.5); }
function G_IMG(px, col = 'green') { return `<img src="brand/greener-g-${col}.svg" alt="G" style="height:${px}px;vertical-align:middle">`; }
/* ---------- boot ---------- */
(async () => {
  try {
    LINES = await fetch('lines.json?v=l5').then(r => r.json()).catch(() => ({}));
    await Promise.all(['green', 'black'].map(k => new Promise(res => { const im = new Image(); im.onload = im.onerror = res; im.src = `brand/greener-g-${k}.svg`; LOGO[k] = im; })));
    const r = await fetch('map.json');
    const total = +r.headers.get('content-length') || 0;
    const rd = r.body.getReader(); const parts = []; let got = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; loadEl.textContent = `Loading Brighton… ${(got / 1024 | 0)} KB${total ? ' of ' + (total / 1024 | 0) + ' KB' : ''}`; }
    const data = JSON.parse(new TextDecoder().decode(await new Blob(parts).arrayBuffer()));
    loadEl.textContent = 'Raising the buildings…';
    await new Promise(r => setTimeout(r, 30));
    computeSeafront(data); pierStairs(); shelterStairs(data); westernTerrace(data); buildCity(data); busShelters(data); clockTower(); crimeScene(); pavilion(); { const c0 = circles.length, s0 = solids.length; pierEntrance(); pierFull(); pierMouth(); for (let i = c0; i < circles.length; i++) circles[i][3] = circles[i][3] || 'hi'; for (let i = s0; i < solids.length; i++) solids[i].lvl = 'hi'; } aquarium(); warMemorial(); landmarks(); pavilionGates(); pavilionPlanting(data); kerbsAndTrees(); cullStreetLamps(); quietMan(); chapterTwo(); regentCinema(); decorateFacades(); streetFurniture(); shopfronts(); gardens(); seafront(data); buildingSite(); livedIn(); streetPlates(data); tramLines(data); lanesDressing(data); lanesLife(data); laneHouses(data); shopSigns(); spawnGulls(); setupPlaces(); setupQuips(); setupDrunks(); fingerposts(data); routeGraph(data); deadEnds(data); streetDoors(); chapterThree(); promShelters(); streetLife(); steamVents(); pigeons(); dropLower(); updateLampLights();
    { const [bx, bz] = findFree(15.5, -21.5); parkBike(bx, bz, 2.4); }
    scene.traverse(o => { if (o.isMesh && !o.castShadow && o.geometry && o.geometry.type !== 'BufferGeometry' && !o.isInstancedMesh && o !== moon) { o.castShadow = true; o.receiveShadow = true; } });
    // small things don't need to throw shadows: a bolt, a sign, a bottle each cost a draw in every shadow pass for nothing you'd see
    { const sc = new THREE.Vector3(); scene.traverse(o => { if (!o.isMesh || !o.castShadow || o.isSkinnedMesh || o.isInstancedMesh || !o.geometry) return; const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); o.getWorldScale(sc); if (g.boundingSphere.radius * Math.max(sc.x, sc.y, sc.z) < .35) o.castShadow = false; }); }
    hands.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
    loadEl.textContent = data.credit; startBtn.disabled = false; startBtn.focus();
    window.__ready = true;
  } catch (err) { loadEl.textContent = 'Brighton failed to load: ' + err.message; console.error(err); }
  frame();
})();
startBtn.onclick = () => {
  $('title').classList.add('hide'); $('hud').classList.remove('hide');
  S.mode = 'play'; objectives(); startAudio(); lockPointer();
  setTimeout(() => narrate(['intro1', 'intro2', 'intro3', 'intro4']), 400);
};
window.__game = { roadAt, enterLobby: () => enterLobby(), TRAMS, makeTram, RIGS, HUMAN, rubberWalk, updateRigs, QUIPS: () => QUIPS, SF, circles, solids, streetName, roadPt, probe: (x, z, lv) => { LEVEL = lv; const r = [groundAt(x, z, lv === "hi"), blocked(x, z)]; LEVEL = "hi"; return r; }, travel: () => { if (!TRAVEL) buildTravel(); return TRAVEL; }, travelTo: t => travelTo(t), handR, handL, THREE, camera, toonPerson, makeVehicle, scene, mountBike, summonTaxi, traffic, interact, S, player, setView(x, z, y, p) { player.set(x, 0, z); yaw = y; pitch = p; }, start: () => startBtn.onclick(), cityMap, ride, PLACES, startFight, playerPunch, lanesTarget, get GDOOR() { return GDOOR; }, get fight() { return fight; } };
window.__rd = (x, z) => roadAt(x, z) > .5 ? "R" : blockedPt(x, z) ? "#" : ".";

// ---------- scene select: jump to any point in the story by playing the real steps quickly behind a curtain ----------
// Every jump runs the game's own interactions (talk, examine, win the fight) at high speed, so the story state is
// exactly what a player would have on reaching that point. From the title screen, or F2 at any time.
const SCENES = [
  { id: 'ch1', name: 'Chapter 1 · The Clock Tower', note: 'the start' },
  { id: 'pub', name: 'Chapter 1 · The Quiet Man', note: 'the man in the corner' },
  { id: 'ch2', name: 'Chapter 2 · The Lanes', note: 'after the pub' },
  { id: 'ch3', name: 'Chapter 3 · The Pavilion dragons', note: 'turn the dragons' },
  { id: 'tunnel', name: 'Chapter 3 · The tunnel', note: 'free the woman tied up' },
  { id: 'zara', name: 'Chapter 3 · Madame Zara', note: 'the fortune teller' },
  { id: 'regent', name: 'Chapter 4 · The Regent', note: 'outside, with the sketch' },
  { id: 'ballroom', name: 'Chapter 4 · The ballroom', note: 'ask the head waiter' },
  { id: 'fight', name: 'Chapter 5 · Grime at the building site', note: 'the fight' },
  { id: 'chase', name: 'Chapter 5 · The girder chase', note: 'climb after him' },
  { id: 'top', name: 'Chapter 5 · The top', note: 'the arrest' },
];
const SKIP = { busy: false };
{
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms = 30000, what = 'the next step') => { const t0 = performance.now(); while (!fn()) { if (performance.now() - t0 > ms) throw new Error('waited too long for ' + what); await wait(100); } };
  const find = rx => interact.find(i => { try { return rx.test(i.label) && i.x < 1e5; } catch (e) { return false; } });
  const use = async rx => { await until(() => find(rx), 20000, String(rx)); find(rx).use(); await wait(300); };
  const click = sel => { const e = document.querySelector(sel); if (e) e.click(); return !!e; };
  const ok = async () => { await until(() => { const e = document.getElementById('ok'); return e && !e.classList.contains('hide'); }, 20000, 'a card'); click('#ok'); await wait(400); };
  const ch1Done = () => { S.noteSolved = true; S.interview = 'done'; Object.assign(S.clues, { brief: true, receipt: true, note: true }); markers.forEach(m => m.ring.visible = false); };
  const tp = (x, z, y) => { player.set(x, 0, z); if (y != null) yaw = y; pitch = 0; };
  const steps = {
    async pub() { ch1Done(); objectives();
      if (!TRAVEL) buildTravel(); travelTo(TRAVEL.find(t => t.pub)); await wait(2500); tp(1503.5, 1501.5, -1.75); },
    async ch2() { await use(/man in the corner/);
      for (const q of ['m_q1', 'm_q2', 'm_q3']) { await until(() => document.querySelector(`[data-q=${q}]`), 30000, 'the questions'); click(`[data-q=${q}]`); await wait(1200); }
      await until(() => fight && fight.state && fight.state !== 'intro', 40000, 'the fight'); winFight();
      await until(() => S.pub || (document.getElementById('ok') && !document.getElementById('ok').classList.contains('hide')), 60000, 'the pub to finish'); await wait(600); click('#ok'); await until(() => S.pub, 30000, 'the pub to finish'); await wait(800);
      if (!TRAVEL) buildTravel(); travelTo(TRAVEL.find(t => /chip/i.test(t.name))); await wait(2500);
      await use(/fish and chip/); await until(() => { click('#ok'); return S.lanes; }, 40000, 'the card'); await wait(800); click('#ok'); },
    async ch3() { ch1Done(); Object.assign(S, { pub: true, lanes: true, knocked: true, teaQuest: true, tea: true, tramp: true, ch2done: true }); PAVCLUES.forEach(c => S.pav[c.k] = true); objectives(); await wait(1500);
      await until(() => find(/Turn the dragon/), 20000, 'the dragons'); const d = find(/Turn the dragon/); tp(d.x + 2.5, d.z + 2.5, Math.atan2(2.5, 2.5)); },
    async tunnel() { interact.filter(i => { try { return /Turn the dragon/.test(i.label); } catch (e) { return false; } }).forEach(it => { let n = 0; while (!/Dome/.test(it.label) && n < 5) { it.use(); n++; } });
      await until(() => CH3.opened, 60000, 'the wall to open'); await use(/hidden stair/); await wait(2500); tp(TUN.enter[0], TUN.enter[1], 0); },
    async zara() { tp(TUN.iris[0] + .2, TUN.iris[1] + 1.5, 0); await use(/Untie the woman/); await until(() => S.irisFree, 30000, 'the woman');
      for (const k of [/empty chair/, /black stub/, /card on the floor/]) { await use(k); await ok(); }
      await use(/Climb back/); await until(() => !TUN.inside, 30000, 'the way out'); await wait(800);
      if (CH3.zara) tp(CH3.zara.sx, CH3.zara.sz, Math.PI); },
    async regent() { await until(() => interact.find(i => { try { return /Madame Zara/.test(i.label); } catch (e) { return false; } }), 20000, 'Zara'); interact.find(i => { try { return /Madame Zara/.test(i.label); } catch (e) { return false; } }).use(); await until(() => document.querySelector('[data-t="0"]'), 30000, 'the cards');
      for (let i = 0; i < 3; i++) { click(`[data-t="${i}"]`); await wait(400); } await ok(); await until(() => S.zara, 30000, 'Zara');
      await use(/drawing pinned/); await ok(); await until(() => S.sketch, 30000, 'the sketch');
      const r = find(/Go into the Regent/); if (r) tp(r.x, r.z); },
    async ballroom() { await use(/Go into the Regent/); await wait(3500); await use(/lift up/); await wait(4500); },
    async fight() { await use(/bandleader/); await until(() => S.regent, 30000, 'the bandleader'); await use(/lift back down/); await wait(4000); await use(/Back out/); await wait(3000);
      const m = CH3.site.meet; tp(m[0] + 8, m[1] + 4, 1.1); await until(() => S.overheard, 40000, 'the overheard talk'); await wait(2500); tp(m[0] + 3, m[1] + 3, .8); await wait(500); await use(/Step in/); },
    async chase() { await until(() => fight && fight.state && fight.state !== 'intro', 40000, 'the fight'); fight.hp = 0; winFight();
      await until(() => S.grimeDone && CHASE.armed, 60000, 'the chase'); await wait(1200); tp(CHASE.start[0], CHASE.start[1], 0); },
    async top() { tp(CHASE.start[0], CHASE.start[1], 0); await until(() => CHASE.active, 20000, 'the chase to start'); await wait(1500);
      for (let k = 0; k < 40 && !S.top; k++) { tp(CHASE.topAt[0], CHASE.topAt[2]); CHASE.y = CHASE.topAt[1]; CHASE.vy = 0; await wait(150); }
      await until(() => S.top, 30000, 'the top'); },
  };
  const curtain = document.createElement('div'); curtain.id = 'skipCurtain';
  curtain.style.cssText = 'position:fixed;inset:0;z-index:60;background:#0b0b0b;color:#e9e6dc;display:none;place-items:center;font:600 18px Georgia,serif;text-align:center';
  document.body.appendChild(curtain);
  async function skipTo(id) {
    if (SKIP.busy) return; const target = SCENES.findIndex(s => s.id === id); if (target < 0) return; SKIP.busy = true;
    const order = SCENES.map(s => s.id), from = target >= order.indexOf('ch3') ? order.indexOf('ch3') : 1;
    curtain.style.display = 'grid'; window.__fast = true;
    try {
      if (S.mode === 'title') { startBtn.onclick(); await wait(600); }
      narrToken++; sub.innerHTML = '';
      for (let i = from; i <= target; i++) { curtain.innerHTML = `<div>Skipping to<br><span style="font-size:28px">${SCENES[target].name}</span><br><span style="font-size:14px;color:#9a978f">${i - from + 1} of ${target - from + 1}</span></div>`; await steps[order[i]](); }
      narrToken++; sub.innerHTML = ''; curtain.style.display = 'none';
    } catch (err) { curtain.innerHTML = `<div>Couldn't skip there: ${err.message}<br><button class="btn" style="margin-top:14px" onclick="this.closest('#skipCurtain').style.display='none'">Carry on from here</button></div>`; console.error(err); }
    window.__fast = false; SKIP.busy = false; lockPointer();
  }
  // the menu
  const menu = document.createElement('div'); menu.id = 'sceneMenu'; menu.className = 'over hide';
  menu.innerHTML = `<div class="card" style="max-width:520px"><h2 style="margin:0 0 6px">Scene select</h2><p style="margin:0 0 14px;color:var(--grey);font-size:14px">Jump to any point in the story. The game plays the steps before it at speed, so everything is as it would be.</p>
    <div style="display:grid;gap:6px">${SCENES.map(s => `<button class="btn" data-scene="${s.id}" style="text-align:left;font-size:15px;padding:8px 12px">${s.name} <span style="color:var(--grey);font-size:13px">· ${s.note}</span></button>`).join('')}</div>
    <p style="margin:14px 0 0;font-size:13px;color:var(--grey)">Jumping from the middle of the game starts a fresh copy of the case.</p><button class="btn" id="sceneClose" style="margin-top:10px">Close</button></div>`;
  document.body.appendChild(menu);
  const pick = id => { menu.classList.add('hide');
    if (S.mode !== 'title') { let saved = false; try { sessionStorage.setItem('briefSkip', id); saved = true; } catch (e) { } if (saved) { location.reload(); return; } }
    skipTo(id); };
  menu.addEventListener('click', e => { const b = e.target.closest('[data-scene]'); if (b) pick(b.dataset.scene); if (e.target.id === 'sceneClose') menu.classList.add('hide'); });
  window.openScenes = () => { if (document.pointerLockElement) document.exitPointerLock(); menu.classList.remove('hide'); };
  addEventListener('keydown', e => { if (e.code === 'F2') { e.preventDefault(); menu.classList.contains('hide') ? openScenes() : menu.classList.add('hide'); } });
  const sb = document.createElement('button'); sb.className = 'btn'; sb.textContent = 'Scene select'; sb.style.cssText = 'margin-left:10px;opacity:.85';
  sb.className = 'mini-b'; sb.style.cssText = ''; { const row = document.querySelector('#settings .set-row'); if (row) row.appendChild(sb); } sb.onclick = () => { document.getElementById('settings')?.classList.add('hide'); openScenes(); };   // a testing tool: in Settings (or F2), not on the title screen
  // a jump asked for before a reload carries on once Brighton has loaded
  let pending = null; try { pending = sessionStorage.getItem('briefSkip'); sessionStorage.removeItem('briefSkip'); } catch (e) { }
  if (pending) (async () => { await until(() => window.__ready, 180000, 'Brighton to load'); skipTo(pending); })();
  window.__skipTo = skipTo; window.__skipBusy = () => SKIP.busy;
}
window.__lm = () => LANDMARK; window.__ball = () => BALL; window.__chase = () => CHASE; window.__fight = { start: c => startFight(c), get: () => fight, win: () => winFight() }; window.__rt = () => ({ R: ROUTE && ROUTE.length, G: GOAL && [GOAL.x, GOAL.z], at: routeAt, t: routeT, mode: S.mode }); window.__ch3 = () => ({ CH3, TUN, S, interact, objectives, setPos: (x, z, y) => { player.set(x, 0, z); if (y != null) yaw = y; } }); window.__pathNear = pathNear; window.__setGoal = (x, z) => { GOAL = new THREE.Vector3(x, 0, z); }; window.__route = (a, b, c, d) => rgPath(a, b, c, d); window.__quip = () => { narrToken++; sub.innerHTML = ""; quipT = 0; }; window.__scene = scene; window.__trams = () => TRAMS.map(T => [+T.g.position.x.toFixed(1), +T.g.position.z.toFixed(1), +T.g.rotation.y.toFixed(2)]);
window.__ch2 = () => ({ g: GDOOR && { x: GDOOR.x, z: GDOOR.z, nx: GDOOR.nx, nz: GDOOR.nz, tx: GDOOR.tx, tz: GDOOR.tz }, tea: TEA, pav: PAVCLUES.map(c => [c.k, +c.x.toFixed(1), +c.z.toFixed(1)]), S, man: PUB.manPos, sitDazed, enterPub, interact });
}
