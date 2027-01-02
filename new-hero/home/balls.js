/* The opening of Services and prices: the four price circles turn into real balls, drop onto the pink curve and can be thrown about.
   The links stay real links: they sit invisibly on top of the balls and move with them, so tapping, keyboards and screen readers all still work.
   Loaded by services.js after the page is up, never on the light version. Uses the same three.js file as the fruit machine and DJ Selector. */
import * as T from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js';
const TAU = Math.PI * 2, canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const tex = (c, srgb = true) => { const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.wrapS = T.RepeatWrapping; return t; };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
// places on the ball: lon and lat in degrees, 0,0 is the front
const px = (c, lon, lat) => [(lon / 360 + 0.5) * c.width, (0.5 - lat / 180) * c.height];

/* 1. Website: a swirly pink bowling ball */
function bowling() {
  const [c, g] = canvas(1024, 512); g.fillStyle = '#ff4fa3'; g.fillRect(0, 0, 1024, 512); g.lineCap = 'round';
  for (let i = 0; i < 130; i++) { let x = rnd() * 1024, y = rnd() * 512, a = rnd() * TAU; g.strokeStyle = ['#ff86c2', '#f0378d', '#ffa9d4', '#ff62ae'][i % 4]; g.globalAlpha = 0.16 + rnd() * 0.22; g.lineWidth = 4 + rnd() * 20; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 9; k++) { a += (rnd() - 0.5) * 1.3; const nx = x + Math.cos(a) * 42, ny = y + Math.sin(a) * 30; g.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2); x = nx; y = ny; } g.stroke(); }
  g.globalAlpha = 1; for (const [lo, la] of [[-15, 57], [15, 57], [0, 41]]) { const [x, y] = px(c, lo, la), q = 1 / Math.cos(la * Math.PI / 180), r = 14; g.save(); g.translate(x, y); g.scale(q, 1); const d = g.createRadialGradient(0, 3, 2, 0, 0, r); d.addColorStop(0, '#3a0420'); d.addColorStop(0.82, '#6b0d3f'); d.addColorStop(1, '#ffb3d9'); g.fillStyle = d; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.restore(); }
  return { map: tex(c), roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.04 };
}
/* 2. Logo and look: a football, worked out panel by panel (12 black, 20 white), all true size. The badge with the price sits over the front one */
function football() {
  const w = 1280, h = 640, [c, g] = canvas(w, h), [d, e] = canvas(w, h), I = g.createImageData(w, h), J = e.createImageData(w, h), P = (1 + Math.sqrt(5)) / 2, F = [];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); }, add = (v, black) => { for (let k = 0; k < 3; k++) F.push([unit([v[k % 3], v[(k + 1) % 3], v[(k + 2) % 3]]), black]); };
  for (const s of [1, -1]) for (const q of [1, -1]) { add([0, s, q * P], true); add([0, s / P, q * P], false); for (const r of [1, -1]) F.push([unit([s, q, r]), false]); }
  const f = unit([0, 1, P]), p = unit([0, -1, P]), pf = dot(p, f), u = unit(p.map((x, i) => x - f[i] * pf)), r = [u[1] * f[2] - u[2] * f[1], u[2] * f[0] - u[0] * f[2], u[0] * f[1] - u[1] * f[0]];
  const S = F.map(([v, black]) => [dot(v, r) / (black ? 2.327 : 2.267), dot(v, u) / (black ? 2.327 : 2.267), dot(v, f) / (black ? 2.327 : 2.267), black]), step = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  for (let y = 0, i = 0; y < h; y++) { const la = (0.5 - (y + 0.5) / h) * Math.PI, cl = Math.cos(la), sl = Math.sin(la); for (let x = 0; x < w; x++, i += 4) {
    const lo = ((x + 0.5) / w - 0.5) * TAU, X = cl * Math.sin(lo), Z = cl * Math.cos(lo);
    let one = -9, two = -9, black = false; for (const s of S) { const v = X * s[0] + sl * s[1] + Z * s[2]; if (v > one) { two = one; one = v; black = s[3]; } else if (v > two) two = v; }
    const gap = one - two, line = step(gap / 0.006), v = black ? 30 : 60 + 185 * line; I.data[i] = v; I.data[i + 1] = v; I.data[i + 2] = black ? 30 : v * 0.975; I.data[i + 3] = 255; J.data[i] = J.data[i + 1] = J.data[i + 2] = 255 * step(gap / 0.022); J.data[i + 3] = 255; } }
  g.putImageData(I, 0, 0); e.putImageData(J, 0, 0); return { map: tex(c), bumpMap: tex(d, false), bumpScale: 3, roughness: 0.34, clearcoat: 0.55, clearcoatRoughness: 0.18 };
}
/* 3. Both: a basketball */
function basket() {
  const [c, g] = canvas(1536, 768), [d, b] = canvas(1536, 768); g.fillStyle = '#ee8544'; g.fillRect(0, 0, 1536, 768); b.fillStyle = '#777'; b.fillRect(0, 0, 1536, 768);
  for (let la = -87; la < 88; la += 1.5) { const n = Math.round(226 * Math.cos(la * Math.PI / 180)) + 4; for (let i = 0; i < n; i++) { const [x, y] = px(c, (i + (Math.round(la / 1.5) & 1) / 2) * 360 / n - 180, la), q = 1 / Math.max(0.1, Math.cos(la * Math.PI / 180)); b.fillStyle = '#eee'; b.beginPath(); b.ellipse(x, y, 2.1 * q, 2.1, 0, 0, TAU); b.fill(); g.fillStyle = '#f59a5c66'; g.fillRect(x - q, y - 1, 2 * q, 2); } }
  // a real ball's lines: two circles round the middle and a loop at each end, every one unbroken. The ball is turned so the price sits in the gap between two of them
  const t = 21 * Math.PI / 180, r = 47 * Math.PI / 180, I = g.getImageData(0, 0, 1536, 768), J = b.getImageData(0, 0, 1536, 768);
  for (let y = 0, i = 0; y < 768; y++) { const la = (0.5 - (y + 0.5) / 768) * Math.PI, cl = Math.cos(la), sl = Math.sin(la); for (let x = 0; x < 1536; x++, i += 4) {
    const z = cl * Math.cos(((x + 0.5) / 1536 - 0.5) * TAU), u = Math.acos(Math.max(-1, Math.min(1, sl * Math.cos(t) + z * Math.sin(t)))), v = Math.asin(Math.max(-1, Math.min(1, z * Math.cos(t) - sl * Math.sin(t))));
    const far = Math.min(Math.abs(u - Math.PI / 2), Math.abs(u - r), Math.abs(u - Math.PI + r), Math.abs(v)) * 180 / Math.PI, k = Math.min(1, Math.max(0, (1.45 - far) / 0.4)); if (!k) continue;
    [31, 23, 18].forEach((q, n) => { I.data[i + n] += (q - I.data[i + n]) * k; J.data[i + n] += (17 - J.data[i + n]) * k; }); } }
  g.putImageData(I, 0, 0); b.putImageData(J, 0, 0);
  return { map: tex(c), bumpMap: tex(d, false), bumpScale: 1.6, roughness: 0.62, clearcoat: 0.12, clearcoatRoughness: 0.5 };
}
/* 4. Smaller jobs: a pool ball */
function pool() { return { color: '#141414', roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.02 }; }

/* the words, printed on the front */
function label(name, price, ink, white, k = 1) {
  const [c, g] = canvas(1024, 1024); if (white) { g.fillStyle = '#f6f4ec'; g.beginPath(); g.arc(512, 512, white, 0, TAU); g.fill(); if (white > 440) { g.strokeStyle = ink; g.lineWidth = 12; g.stroke(); } }
  g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const wide = white ? white * 1.6 : 930;
  const put = (t, y, size, weight, st, sp) => { g.fontStretch = st; g.letterSpacing = sp * size + 'px'; g.font = `${weight} ${size}px Archivo, Arial`; const w = g.measureText(t).width; if (w > wide) { size *= wide / w; g.letterSpacing = sp * size + 'px'; g.font = `${weight} ${size}px Archivo, Arial`; } g.fillText(t, 512, y); };
  put(name, 372, 128 * k, 800, 'normal', -0.03); put('from', 468, 78, 650, 'normal', -0.01); put(price, 700, 290, 800, 'semi-expanded', -0.055); return tex(c);
}

export function start(top, nav) {
  const links = [...nav.querySelectorAll('a')], R = new T.WebGLRenderer({ antialias: true, alpha: true }), cv = R.domElement; cv.className = 'balls'; cv.setAttribute('aria-hidden', 'true');
  let dpr = Math.min(innerWidth < 820 ? 2 : 1.5, devicePixelRatio || 1), slow = 0; R.setPixelRatio(dpr); R.outputColorSpace = T.SRGBColorSpace; R.toneMapping = T.NoToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(), cam = new T.OrthographicCamera(0, 1, 0, -1, 1, 4000); cam.position.z = 2000;
  { const [c, g] = canvas(512, 256), s = g.createLinearGradient(0, 0, 0, 256); s.addColorStop(0, '#ffffff'); s.addColorStop(0.45, '#9fb09b'); s.addColorStop(0.55, '#6d7f69'); s.addColorStop(1, '#a8446f'); g.fillStyle = s; g.fillRect(0, 0, 512, 256); g.fillStyle = '#fff'; g.filter = 'blur(3px)'; g.fillRect(60, 34, 92, 52); g.fillRect(300, 22, 46, 70); g.fillRect(356, 22, 46, 70); const e = new T.CanvasTexture(c); e.mapping = T.EquirectangularReflectionMapping; e.colorSpace = T.SRGBColorSpace; const p = new T.PMREMGenerator(R); scene.environment = p.fromEquirectangular(e).texture; p.dispose(); e.dispose(); }
  const sun = new T.DirectionalLight('#fff6e8', 1.9); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 9; sun.shadow.bias = -0.002; sun.shadow.normalBias = 2; scene.add(sun, sun.target);
  const wall = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShadowMaterial({ opacity: 0.15 })); wall.receiveShadow = true; scene.add(wall);
  const ball = new T.SphereGeometry(1, 72, 48); ball.rotateY(-Math.PI / 2); const A = 1.34, cap = new T.SphereGeometry(1.003, 40, 40, Math.PI - A / 2, A, Math.PI / 2 - A / 2, A); cap.rotateY(-Math.PI / 2);
  const KIT = [[bowling, '#1F1F1F', false, 1], [football, '#1F1F1F', 490, 1], [basket, '#1F1712', false, 0.9], [pool, '#141414', 430, 1]];
  const B = links.map((a, i) => { const [f, ink, white, k] = KIT[i], m = new T.Group(), o = f(), s = new T.Mesh(ball, new T.MeshPhysicalMaterial({ envMapIntensity: 0.75, ...o })), l = new T.Mesh(cap, new T.MeshPhysicalMaterial({ envMapIntensity: 0.6, roughness: o.roughness, clearcoat: o.clearcoat, clearcoatRoughness: o.clearcoatRoughness, map: label(a.querySelector('span').textContent, a.querySelector('b').textContent, ink, white, k), transparent: true })); s.castShadow = s.receiveShadow = true; m.add(s, l); scene.add(m); return { a, m, x: 0, y: 0, r: 1, vx: 0, vy: 0, w: new T.Vector3(), q: m.quaternion, held: null, mass: 1 }; });
  let W = 0, H = 0, CH = 0, left = 0, peak = 0, dome = 1, seen = true, raf = 0, last = 0, quiet = 0, born = false;
  const pink = top.nextElementSibling.querySelector('.sc') || top.nextElementSibling;
  function measure() {
    const t = top.getBoundingClientRect(), n = nav.getBoundingClientRect(), ow = W; W = Math.round(t.width); H = Math.round(t.height); if (!W) return; peak = pink.getBoundingClientRect().top - t.top; dome = Math.max(1, H - peak); left = innerWidth > 820 ? n.left - t.left - 24 : 8;
    CH = H + 280; cv.style.height = CH + 'px';   // the picture carries on below the opening, so the shadows fall across the curve
    R.setSize(W, CH, false); cam.left = 0; cam.right = W; cam.top = 0; cam.bottom = -CH; cam.updateProjectionMatrix(); wall.scale.set(W * 1.5, CH * 1.5, 1); wall.position.set(W / 2, -CH / 2, -190);
    sun.position.set(W * 0.5 - 420, -CH * 0.5 + 760, 900); sun.target.position.set(W / 2, -CH / 2, 0); const z = Math.max(W, CH) * 0.62; Object.assign(sun.shadow.camera, { left: -z, right: z, top: z, bottom: -z, near: 10, far: 3000 }); sun.shadow.camera.updateProjectionMatrix();
    for (const b of B) { const x = n.left - t.left + b.a.offsetLeft, y = n.top - t.top + b.a.offsetTop, r = b.a.offsetWidth / 2, was = b.r; b.ox = b.a.offsetLeft; b.oy = b.a.offsetTop; b.nx = n.left - t.left; b.ny = n.top - t.top; b.r = r; b.mass = r * r; if (!born) { b.x = x + r; b.y = y + r; } else if (ow && ow !== W) { b.x *= W / ow; b.y += was - r; } b.m.scale.setScalar(r); }
    born = true; wake();
  }
  // how deep a ball is in the pink curve, and which way is out
  const edge = (x) => { const u = Math.max(-1, Math.min(1, (x - W / 2) / (W / 2))); return peak + dome * (1 - Math.sqrt(1 - u * u)); };
  function floor(b) { let best = 1e9, nx = 0, ny = -1; for (let i = -10; i <= 10; i++) { const x = b.x + i / 10 * b.r, y = edge(x), dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy); if (d < best) { best = d; nx = dx / (d || 1); ny = dy / (d || 1); } } if (b.y > edge(b.x)) { best = -best; nx = -nx; ny = -ny; } return [b.r - best, nx, ny]; }
  const bounce = (b, nx, ny, e) => { const v = b.vx * nx + b.vy * ny; if (v < 0) { const k = v < -90 ? 1 + e : 1; b.vx -= k * v * nx; b.vy -= k * v * ny; const tx = -ny, ty = nx, s = b.vx * tx + b.vy * ty; b.vx -= s * 0.02 * tx; b.vy -= s * 0.02 * ty; if (Math.abs(s) > 60) b.w.z += (-s / b.r - b.w.z) * 0.06; } return v; };
  function step(h) {
    for (const b of B) { if (b.held) { const dx = b.held.x - b.x, dy = b.held.y - b.y; b.vx += (dx * 16 - b.vx) * 0.35; b.vy += (dy * 16 - b.vy) * 0.35; } else { b.vy += 2600 * h; b.vx *= 1 - 0.35 * h; } b.x += b.vx * h; b.y += b.vy * h; }
    for (let it = 0; it < 4; it++) {
      for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) { const a = B[i], b = B[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, o = a.r + b.r - d; if (o <= 0) continue; const nx = dx / d, ny = dy / d, ma = a.held ? 1e9 : a.mass, mb = b.held ? 1e9 : b.mass, s = ma + mb; a.x -= nx * o * mb / s; a.y -= ny * o * mb / s; b.x += nx * o * ma / s; b.y += ny * o * ma / s; const v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (v < 0) { const k = -(1 + (v < -90 ? 0.55 : 0)) * v; a.vx -= nx * k * mb / s; a.vy -= ny * k * mb / s; b.vx += nx * k * ma / s; b.vy += ny * k * ma / s; const q = v < -90 ? ((b.vx - a.vx) * -ny + (b.vy - a.vy) * nx) * 0.0006 : 0; a.w.z += q; b.w.z += q; } }
      for (const b of B) { const [d, nx, ny] = floor(b); if (d > 0) { b.x += nx * d; b.y += ny * d; bounce(b, nx, ny, 0.52); } if (b.x < left + b.r) { b.x = left + b.r; bounce(b, 1, 0, 0.5); } if (b.x > W - 8 - b.r) { b.x = W - 8 - b.r; bounce(b, -1, 0, 0.5); } }
    }
    // tumble while moving, then turn back so the price faces you
    for (const b of B) { const sp = Math.hypot(b.vx, b.vy), f = Math.min(1, sp / 700); b.w.x += (b.vy / b.r * 0.75 - b.w.x) * f * 6 * h; b.w.y += (b.vx / b.r * 0.9 - b.w.y) * f * 6 * h; const s = b.q.w < 0 ? -1 : 1, k = (1 - f) * 30 * h; b.w.x -= b.q.x * s * 2 * k; b.w.y -= b.q.y * s * 2 * k; b.w.z -= b.q.z * s * 2 * k; b.w.multiplyScalar(1 - (1.2 + (1 - f) * 3.4) * h); const l = b.w.length(); if (l > 1e-4) b.q.premultiply(spin.setFromAxisAngle(ax.copy(b.w).divideScalar(l), l * h)).normalize(); }
  }
  const spin = new T.Quaternion(), ax = new T.Vector3();
  function paint() { for (const b of B) { b.m.position.set(b.x, -b.y, 0); b.a.style.transform = `translate(${(b.x - b.r - b.nx - b.ox).toFixed(1)}px,${(b.y - b.r - b.ny - b.oy).toFixed(1)}px)`; } R.render(scene, cam); }
  function tick(now) { raf = 0; if (!seen || document.hidden) return; if (now - last > 27 && now - last < 200) slow++; else if (slow) slow -= 0.5; if (slow > 14 && dpr > 0.9) { slow = 0; dpr = Math.max(0.9, dpr * 0.78); R.setPixelRatio(dpr); R.setSize(W, CH, false); }   // struggling: draw it a little softer instead of slower
    let d = Math.min(0.034, (now - last) / 1000); last = now; const n = Math.max(1, Math.round(d / 0.0042)); for (let i = 0; i < n; i++) step(d / n); paint(); const calm = B.every((b) => !b.held && Math.hypot(b.vx, b.vy) < 14 && b.w.length() < 0.06 && Math.abs(b.q.w) > 0.9995); quiet = calm ? quiet + d : 0; if (quiet < 0.5) raf = requestAnimationFrame(tick); else for (const b of B) { b.vx = b.vy = 0; } }
  function wake() { quiet = 0; if (!raf && seen && born) { last = performance.now(); raf = requestAnimationFrame(tick); } }

  // pick up, throw, or just tap
  let moved = 0; for (const b of B) {
    b.a.draggable = false; const at = (e) => { const r = top.getBoundingClientRect(); return { x: e.clientX - r.left - b.gx, y: Math.min(e.clientY - r.top - b.gy, edge(b.x)) }; };
    b.a.addEventListener('pointerdown', (e) => { if (e.button) return; const r = top.getBoundingClientRect(); b.gx = e.clientX - r.left - b.x; b.gy = e.clientY - r.top - b.y; b.sx = e.clientX; b.sy = e.clientY; moved = 0; b.id = e.pointerId; });
    b.a.addEventListener('pointermove', (e) => { if (b.id !== e.pointerId) { if (e.pointerType === 'mouse' && !e.buttons && !b.held) { b.vx += Math.max(-9, Math.min(9, e.movementX)) * 1.6; b.w.y += e.movementX * 0.012; b.w.x += e.movementY * 0.012; wake(); } return; } moved = Math.max(moved, Math.hypot(e.clientX - b.sx, e.clientY - b.sy)); if (moved > 7) { if (!b.held) try { b.a.setPointerCapture(e.pointerId); } catch (x) {} b.held = at(e); wake(); } });
    const drop = (e) => { if (b.id !== e.pointerId) return; b.id = null; if (b.held) { b.held = null; const v = Math.hypot(b.vx, b.vy), m = 2600; if (v > m) { b.vx *= m / v; b.vy *= m / v; } wake(); } }; b.a.addEventListener('pointerup', drop); b.a.addEventListener('pointercancel', drop);
    b.a.addEventListener('click', (e) => { if (moved > 7) { e.preventDefault(); e.stopImmediatePropagation(); } }, true); b.a.addEventListener('dragstart', (e) => e.preventDefault());
  }
  let sy = scrollY; addEventListener('scroll', () => { const d = scrollY - sy; sy = scrollY; if (!seen || Math.abs(d) > 400) return; for (const b of B) { b.vy -= Math.max(-60, Math.min(60, d)) * 5; b.vx += (rnd() - 0.5) * Math.min(60, Math.abs(d)) * 2; } wake(); }, { passive: true });   // a scroll gives them a nudge
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); }).observe(top); document.addEventListener('visibilitychange', wake); cv.addEventListener('webglcontextlost', () => { top.classList.remove('live'); B.forEach((b) => { b.a.style.transform = ''; }); });
  top.append(cv); measure(); B.forEach((b, i) => { b.vx = [-120, 160, 60, -90][i]; b.vy = -520 - i * 90; b.w.set(1.5 - i, 2 - i * 1.4, 0); }); R.compile(scene, cam); paint(); top.classList.add('live');
  let rt; new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(() => { if (Math.round(top.getBoundingClientRect().width) !== W || Math.abs(top.getBoundingClientRect().height - H) > 90) measure(); }, 120); }).observe(top);
  return { B, run: (s) => { for (let i = 0; i < s / 0.004; i++) step(0.004); paint(); }, info: () => [R.info.render.triangles, W, H, Math.round(peak), left], cv };
}
