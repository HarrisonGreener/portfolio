/* The 3D radio by the footer. home.js owns the sound and sets the classes: `tease` while it crackles for attention, `on` while the jingle plays.
   Nothing is drawn while it is off screen or sitting still. */
import * as T from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js';
export function start(btn) {
  const R = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' }), cv = R.domElement, scene = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, 0.1, 40);
  R.setPixelRatio(Math.min(2, devicePixelRatio || 1)); R.outputColorSpace = T.SRGBColorSpace; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.15; cv.setAttribute('aria-hidden', 'true');
  const paint = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
  const env = paint(256, 128, (g) => { const s = g.createLinearGradient(0, 0, 0, 128); s.addColorStop(0, '#dfe6ea'); s.addColorStop(0.5, '#6f7f74'); s.addColorStop(1, '#1b1d1b'); g.fillStyle = s; g.fillRect(0, 0, 256, 128); g.fillStyle = '#fff'; g.fillRect(40, 14, 54, 26); g.fillRect(168, 20, 26, 34); });
  env.mapping = T.EquirectangularReflectionMapping; const pm = new T.PMREMGenerator(R); scene.environment = pm.fromEquirectangular(env).texture;
  const key = new T.DirectionalLight('#fff1dc', 2.6); key.position.set(-3, 5, 6); scene.add(key); const rim = new T.DirectionalLight('#9fd39a', 2); rim.position.set(4, 2, -4); scene.add(rim);
  const mat = (color, roughness, metalness = 0, more = {}) => new T.MeshPhysicalMaterial({ color, roughness, metalness, ...more });
  const green = mat('#5f8a5b', 0.32, 0, { clearcoat: 1, clearcoatRoughness: 0.12 }), cream = mat('#efe6d0', 0.5), black = mat('#1b1816', 0.6), chrome = mat('#e6e6e2', 0.16, 1), leather = mat('#6b3f26', 0.65), brass = mat('#d5a64a', 0.25, 1);
  const set = new T.Group(); scene.add(set); const put = (g, m, x, y, z, to = set) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); to.add(o); return o; };
  const slab = (w, h, d, r, b) => { const s = new T.Shape(), x = w / 2 - b, y = h / 2 - b, q = r - b; s.moveTo(-x + q, -y); s.lineTo(x - q, -y); s.absarc(x - q, -y + q, q, -Math.PI / 2, 0); s.lineTo(x, y - q); s.absarc(x - q, y - q, q, 0, Math.PI / 2); s.lineTo(-x + q, y); s.absarc(-x + q, y - q, q, Math.PI / 2, Math.PI); s.lineTo(-x, -y + q); s.absarc(-x + q, -y + q, q, Math.PI, Math.PI * 1.5); const g = new T.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 5, curveSegments: 12 }); g.translate(0, 0, -d / 2 + b); return g; };
  put(slab(3, 1.72, 1, 0.34, 0.1), green, 0, 0.98, 0); put(slab(2.66, 1.38, 0.1, 0.22, 0.03), cream, 0, 0.98, 0.5);
  // speaker: dark cloth behind, slats across, a brass ring round it
  const disc = (r, d, m, x, y, z, to) => { const o = put(new T.CylinderGeometry(r, r, d, 40), m, x, y, z, to); o.rotation.x = Math.PI / 2; return o; };
  disc(0.53, 0.04, black, -0.68, 0.98, 0.55); put(new T.TorusGeometry(0.54, 0.035, 12, 48), brass, -0.68, 0.98, 0.57);
  for (let i = -4; i <= 4; i++) { const y = i * 0.11; put(new T.BoxGeometry(2 * Math.sqrt(0.52 * 0.52 - y * y), 0.042, 0.05), cream, -0.68, 0.98 + y, 0.585); }
  // the dial lights up from behind
  const face = paint(512, 220, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 220); g.fillStyle = '#2b1c08'; g.font = '700 50px Archivo,Arial'; g.textAlign = 'center'; ['88', '92', '96', '100', '104'].forEach((n, i) => g.fillText(n, 66 + i * 95, 84)); for (let i = 0; i < 25; i++) g.fillRect(56 + i * 16.8, 112, 4, i % 5 ? 26 : 50); g.font = '800 34px Archivo,Arial'; g.fillText('GREENER FM', 256, 204); });
  const glow = new T.MeshBasicMaterial({ map: face, color: '#8a7650', toneMapped: false }); put(slab(1.14, 0.58, 0.08, 0.08, 0.02), brass, 0.62, 1.27, 0.54); put(new T.PlaneGeometry(1.04, 0.48), glow, 0.62, 1.27, 0.586);
  const pin = put(new T.BoxGeometry(0.03, 0.44, 0.02), new T.MeshBasicMaterial({ color: '#FF4FA3', toneMapped: false }), 0.3, 1.27, 0.6), lamp = new T.PointLight('#ffc45a', 0, 3); lamp.position.set(0.62, 1.2, 1.1); set.add(lamp);
  const knobs = [0.32, 0.92].map((x) => { const k = new T.Group(); k.position.set(x, 0.66, 0.6); set.add(k); disc(0.2, 0.16, black, 0, 0, 0, k); disc(0.15, 0.18, chrome, 0, 0, 0, k); put(new T.BoxGeometry(0.03, 0.13, 0.02), black, 0, 0.07, 0.095, k); return k; });
  for (const x of [-1.05, 1.05]) put(new T.CylinderGeometry(0.11, 0.09, 0.14, 20), black, x, 0.07, 0.1);
  put(new T.TubeGeometry(new T.CatmullRomCurve3([[-1, 1.7], [-0.98, 2.06], [-0.7, 2.2], [0, 2.23], [0.7, 2.2], [0.98, 2.06], [1, 1.7]].map((p) => new T.Vector3(p[0], p[1], 0))), 60, 0.07, 12), leather, 0, 0, 0); for (const x of [-1, 1]) put(new T.CylinderGeometry(0.11, 0.11, 0.1, 20), brass, x, 1.84, 0);
  const mast = new T.Group(); mast.position.set(1.22, 1.8, -0.3); mast.rotation.z = -0.5; set.add(mast); put(new T.CylinderGeometry(0.022, 0.034, 1.15, 10), chrome, 0, 0.57, 0, mast); put(new T.SphereGeometry(0.055, 16, 12), chrome, 0, 1.17, 0, mast);
  cam.position.set(0.5, 2, 8.6); cam.lookAt(0.16, 1.8, 0);

  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, warm = new T.Color('#ffe2a0'), dim = new T.Color('#8a7650');
  let raf = 0, seen = false, last = 0, t = 0, lit = 0, tune = 0.3, yaw = -0.34, aim = -0.34, hop = 0;
  const size = () => { const w = btn.clientWidth, h = Math.round(w * 0.96); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); go(); };
  function frame(now) {
    raf = 0; const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; t += dt; const on = btn.classList.contains('on'), tease = !on && btn.classList.contains('tease'), buzz = Math.sin(t * 91) * Math.sin(t * 37);
    const want = on ? 1 : tease ? (buzz > -0.15 ? 0.85 : 0.1) : 0; lit += (want - lit) * Math.min(1, dt * (tease ? 40 : 9)); glow.color.copy(dim).lerp(warm, lit); lamp.intensity = lit * 2.2;
    const to = on ? 0.86 : tease ? 0.55 + 0.3 * Math.sin(t * 2.3) + 0.03 * buzz : 0.3; tune += (to - tune) * Math.min(1, dt * 5); pin.position.x = tune; knobs[0].rotation.z = -tune * 5; knobs[1].rotation.z = -lit * 2;
    yaw += (aim - yaw) * Math.min(1, dt * 6); set.rotation.y = yaw; hop = calm ? 0 : on ? Math.abs(Math.sin(t * 6.8)) : 0;
    set.position.y = hop * 0.1; set.scale.set(1 + (0.5 - hop) * (on ? 0.03 : 0), 1 - (0.5 - hop) * (on ? 0.05 : 0), 1); set.rotation.z = calm ? 0 : on ? Math.sin(t * 6.8) * 0.045 : tease ? buzz * 0.03 : 0; mast.rotation.z = -0.5 + (calm ? 0 : on ? Math.sin(t * 13.6) * 0.07 : tease ? buzz * 0.05 : 0);
    R.render(scene, cam); if (on || tease || lit > 0.01 || Math.abs(aim - yaw) > 0.004 || Math.abs(to - tune) > 0.004) go();
  }
  const go = () => { if (!raf && seen) raf = requestAnimationFrame(frame); };
  addEventListener('pointermove', (e) => { if (!seen || e.pointerType !== 'mouse') return; const r = btn.getBoundingClientRect(); aim = Math.max(-0.75, Math.min(0.4, (e.clientX - r.left - r.width / 2) / innerWidth * 0.9 - 0.1)); go(); }, { passive: true });
  new MutationObserver(go).observe(btn, { attributes: true, attributeFilter: ['class'] }); new IntersectionObserver((es) => { seen = es[0].isIntersecting; go(); }).observe(btn); new ResizeObserver(size).observe(btn);
  document.fonts?.ready.then(() => { face.needsUpdate = true; go(); });
  size(); R.render(scene, cam); btn.append(cv); btn.classList.add('solid');
  return { frame: (ms = 16) => { seen = true; frame(last + ms); } };
}
