/* The same bouncy buttons, mini game and portrait as the portfolio desk (portfolio/index.html). */
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ===== The drawn me: eyes follow the cursor, a pixel dissolve reveals the photo ===== */
(() => {
  const me = document.getElementById('miMe'); if (!me) return;
  const pupils = [...me.querySelectorAll('.me-pupil')], eyes = [...me.querySelectorAll('.me-eye')];
  const EYE = [[258, 270], [384, 264]];
  let raf = 0, mx = -1, my = -1, over = false, lx = -999, ly = -999;
  // Pixel reveal: the drawing breaks into squares; near the cursor they flip to the photo, with a ragged edge and a fading trail
  const cv = me.querySelector('.me-reveal'), g = cv.getContext('2d'), photo = me.querySelector('.me-photo');
  let cells = [], cols = 0, rows = 0, cell = 12, W = 0, H = 0, dpr = 1, pat = null, patW = 0;
  function layout() {
    const b = cv.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1); W = b.width; H = b.height;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cell = Math.max(8, Math.round(W / 32)); pat = null; cols = Math.ceil(W / cell); rows = Math.ceil(H / cell);
    cells = Array.from({ length: cols * rows }, () => ({ heat: 0, v: 0, n: Math.random(), sp: 5 + Math.random() * 7 }));
  }
  function draw(dt) {
    const R = W * 0.2, kx = photo.naturalWidth / W, ky = photo.naturalHeight / H;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    let busy = false;
    if (!pat || patW !== W) { const oc = document.createElement('canvas'); oc.width = Math.round(W * dpr); oc.height = Math.round(H * dpr); oc.getContext('2d').drawImage(photo, 0, 0, oc.width, oc.height); pat = g.createPattern(oc, 'no-repeat'); pat.setTransform(new DOMMatrix().scale(1 / dpr)); patW = W; }
    g.beginPath();
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const o = cells[r * cols + c], cx = (c + 0.5) * cell, cy = (r + 0.5) * cell;
      if (over) { const d = Math.hypot(cx - lx, cy - ly) / R; if (d < 0.75 + o.n * 0.7) o.heat = 1; }
      o.heat = Math.max(0, o.heat - dt * (0.55 + o.n * 0.6));        // the trail cools unevenly
      const target = o.heat > 0.35 ? 1 : 0;
      o.v += (target - o.v) * Math.min(1, dt * o.sp);
      if (Math.abs(target - o.v) > 0.01 || o.heat > 0) busy = true;
      if (o.v < 0.04) continue;
      const rad = cell * 0.5 * o.v * (o.v > 0.97 ? 1.46 : 1.08);   // round pixels grow from their centres and merge once fully on
      g.moveTo(cx + rad, cy); g.arc(cx, cy, rad, 0, Math.PI * 2);
    }
    g.fillStyle = pat; g.fill();
    return busy;
  }
  let last = 0;
  function tick(now) {
    raf = 0; const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    if (!photo.complete || !photo.naturalWidth) { raf = requestAnimationFrame(tick); return; }
    if (draw(dt) || over) raf = requestAnimationFrame(tick);
  }
  const kick = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  layout(); addEventListener('resize', layout);
  function look() {
    const b = me.getBoundingClientRect(), k = b.width / 678;
    pupils.forEach((p, i) => {
      const ex = b.left + EYE[i][0] * k, ey = b.top + EYE[i][1] * k;
      const dx = mx - ex, dy = my - ey, d = Math.hypot(dx, dy) || 1, f = Math.min(1, d / 260);
      p.setAttribute('transform', `translate(${(dx / d * 10 * f).toFixed(2)} ${(dy / d * 3.5 * f).toFixed(2)})`);
    });
  }
  addEventListener('pointermove', (e) => { mx = e.clientX; my = e.clientY; look(); }, { passive: true });
  me.addEventListener('pointermove', (e) => { const b = cv.getBoundingClientRect(); lx = e.clientX - b.left; ly = e.clientY - b.top; kick(); });
  me.addEventListener('pointerenter', () => { over = true; if (cv.width !== Math.round(cv.getBoundingClientRect().width * dpr)) layout(); kick(); });
  me.addEventListener('pointerleave', () => { over = false; kick(); });
  // the odd blink
  const blink = () => { if (!reduceMotion) { eyes.forEach((e, i) => { const t = `translate(${EYE[i][0]}px,${EYE[i][1]}px)`; e.animate([{ transform: t + ' scaleY(1)' }, { transform: t + ' scaleY(0.08)' }, { transform: t + ' scaleY(1)' }], { duration: 170 }); }); } setTimeout(blink, 2600 + Math.random() * 3800); };
  setTimeout(blink, 3000);
})();

/* Contact orbs: drop in when the footer comes into view, settle on the floor, and get knocked about
   when the cursor sweeps through them. A still cursor doesn't push, so they stay easy to click. */
(() => {
  const pit = document.getElementById('mfPit'); if (!pit) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const B = [...pit.querySelectorAll('.mf-orb')].map((el, i) => ({ el, x: 0, y: 0, vx: 0, vy: 0, r: 60, t: i * 0.14, live: false }));
  let W = 0, H = 0, started = false, running = false, last = 0, startT = 0, hopAt = 0;
  const P = { x: -1e4, y: -1e4, vx: 0, vy: 0, moved: 0 };
  const G = 2600, REST = 0.55;
  function size() {
    const r = pit.getBoundingClientRect(); W = r.width; H = r.height;
    const d = Math.round(Math.min(150, Math.max(72, W / 7.2), H * 0.6));
    B.forEach(b => { b.r = d / 2; b.el.style.setProperty('--d', d + 'px'); b.x = Math.min(Math.max(b.x, b.r), W - b.r); b.y = Math.min(b.y, H - b.r); });
  }
  const put = b => { b.el.style.transform = `translate(${(b.x - b.r).toFixed(1)}px,${(b.y - b.r).toFixed(1)}px)`; };
  function rowOnFloor() {
    const n = B.length, gap = (W - n * B[0].r * 2) / (n + 1);
    B.forEach((b, i) => { b.x = gap + b.r + i * (gap + b.r * 2); b.y = H - b.r; b.vx = b.vy = 0; b.live = true; b.el.classList.add('on'); put(b); });
  }
  addEventListener('pointermove', e => {
    const r = pit.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (P.x > -1e3) { P.vx = P.vx * 0.5 + (x - P.x) * 30; P.vy = P.vy * 0.5 + (y - P.y) * 30; }
    P.x = x; P.y = y; P.moved = performance.now();
  }, { passive: true });
  addEventListener('resize', () => { size(); if (reduce && started) rowOnFloor(); });
  function step(dt, now) {
    const sweeping = now - P.moved < 60, sp = Math.hypot(P.vx, P.vy);
    if (!reduce && now > hopAt) {   // every few seconds one orb hops, so the pile never looks dead
      hopAt = now + 2200 + Math.random() * 2600;
      const b = B[(Math.random() * B.length) | 0];
      if (b.live && b.y > H - b.r - 2) { b.vy = -420 - Math.random() * 260; b.vx += (Math.random() - 0.5) * 220; }
    }
    for (const b of B) {
      if (!b.live) {
        if ((now - startT) / 1000 < b.t) continue;
        b.live = true; b.x = b.r + Math.random() * (W - 2 * b.r); b.y = -b.r * 1.2; b.vx = (Math.random() - 0.5) * 300; b.vy = 0; b.el.classList.add('on');
      }
      b.vy += G * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      {   // a nearby cursor leans on the orb and rolls it away; right in the middle it lets go, so it can still be clicked
        const dx = b.x - P.x, dy = b.y - P.y, d = Math.hypot(dx, dy) || 1, inner = b.r, outer = b.r + 34;
        if (d > inner && d < outer) {
          const f = 700 * (1 - (d - inner) / (outer - inner));
          b.vx += dx / d * f * dt; b.vy += Math.min(0, dy / d) * f * 0.6 * dt;
        }
      }
      if (sweeping && sp > 700) {   // the cursor bats the orb away along the line between them
        const dx = b.x - P.x, dy = b.y - P.y, d = Math.hypot(dx, dy) || 1, reach = b.r + 18;
        if (d < reach) {
          const k = Math.min(sp, 1500) * (1 - d / reach) * 0.6;
          b.vx += dx / d * k + P.vx * 0.12; b.vy += dy / d * k + P.vy * 0.12 - 120;
        }
      }
      if (b.y > b.r) b.in = true;   // once an orb has dropped into the pit, its top edge is a ceiling
      if (b.in && b.y < b.r) { b.y = b.r; b.vy = Math.abs(b.vy) * REST; }
      if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) * REST; }
      if (b.x > W - b.r) { b.x = W - b.r; b.vx = -Math.abs(b.vx) * REST; }
      if (b.y > H - b.r) { b.y = H - b.r; b.vy = -Math.abs(b.vy) * REST; if (Math.abs(b.vy) < 60) b.vy = 0; b.vx *= Math.pow(0.12, dt); }
    }
    for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {   // orbs bump into each other
      const a = B[i], c = B[j]; if (!a.live || !c.live) continue;
      const dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy) || 0.01, min = a.r + c.r;
      if (d >= min) continue;
      const nx = dx / d, ny = dy / d, o = (min - d) / 2;
      a.x -= nx * o; a.y -= ny * o; c.x += nx * o; c.y += ny * o;
      const rel = (c.vx - a.vx) * nx + (c.vy - a.vy) * ny;
      if (rel < 0) { const imp = -(1 + 0.7) * rel / 2; a.vx -= imp * nx; a.vy -= imp * ny; c.vx += imp * nx; c.vy += imp * ny; }
    }
  }
  function frame(now) {
    const r = pit.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight || !r.width) { running = false; return; }
    const dt = Math.min(0.033, (now - last) / 1000 || 0.016); last = now;
    step(dt / 2, now); step(dt / 2, now);
    P.vx *= 0.8; P.vy *= 0.8;
    B.forEach(b => b.live && put(b));
    requestAnimationFrame(frame);
  }
  setInterval(() => {   // wake when the footer is on screen (the menu scrolls in its own layer, so poll rather than listen)
    const r = pit.getBoundingClientRect();
    if (!r.width || r.top > innerHeight * 0.85 || r.bottom < 0) return;
    if (!started) { started = true; size(); startT = performance.now(); if (reduce) rowOnFloor(); }
    if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
  }, 250);
  window.__orbs = B;
})();

/* ===== Footer mini game: me, running, jumping blocks and ducking floating bars ===== */
(() => {
  const box = document.getElementById('mgBox'), cv = document.getElementById('mgCanvas'), g = cv.getContext('2d');
  const msg = document.getElementById('mgMsg'), scoreEl = document.getElementById('mgScore'), bestEl = document.getElementById('mgBest');
  box.tabIndex = 0;
  const touch = matchMedia('(hover:none),(pointer:coarse)').matches, again = touch ? 'Tap' : 'Press space';
  if (touch) msg.innerHTML = '<b>Tap to play</b><span>Tap to jump the blocks</span>';
  // sprite files: [width, height, torso x, feet y], all scaled so standing = 340px
  const SPR = { run1: [142, 346, 40, 342], run2: [130, 344, 51, 340], jump: [198, 334, 124, 330], crouch: [154, 210, 68, 206] };
  // two sets: smiling and straight-faced; he switches between them now and then
  const img = { s: {}, n: {} }; for (const k in SPR) { img.s[k] = new Image(); img.s[k].src = `/assets/game/harry-${k}.webp`; img.n[k] = new Image(); img.n[k].src = `/assets/game/harry-${k}-n.webp`; }
  let mood = 's', moodAt = 0;
  // obstacle sizes in units of my standing height
  const KINDS = [
    { k: 'box', w: 0.27, h: 0.27 }, { k: 'box', w: 0.44, h: 0.2 }, { k: 'stack', w: 0.3, h: 0.4 }, { k: 'pair', w: 0.6, h: 0.27 },
  ];
  let W = 0, H = 0, dpr = 1, U = 160, state = 'idle', y = 0, vy = 0, obs = [], spd = 0, score = 0, best = 0, gap = 0;
  let landT = 0, hitT = 0, raf = 0, last = 0, onScreen = false, dist = 0, ducking = false, keyDuck = false;
  bestEl.textContent = best;
  function size() {
    const r = box.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); U = Math.max(110, Math.min(220, H * 0.56));
  }
  const groundY = () => H - 30;
  const px = () => Math.max(60, Math.min(W * 0.16, 210));
  function reset() { y = 0; vy = 0; obs = []; spd = Math.max(U * 2.4, W * 0.34); score = 0; dist = 0; gap = U * 2.4; scoreEl.textContent = '0'; }
  function start() { reset(); state = 'play'; msg.hidden = true; kick(); }
  function jump() { if (state !== 'play') return start(); if (y === 0 && !ducking) vy = U * 3.95; }
  const setDuck = () => { ducking = state === 'play' && keyDuck; if (ducking && y > 0) vy = Math.min(vy, -U * 3); };
  box.addEventListener('pointerdown', (e) => { e.preventDefault(); jump(); });
  const live = () => onScreen;
  addEventListener('keydown', (e) => {
    if (!live()) return;
    const el = document.activeElement;
    if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;   // only typing fields keep their keys
    if (e.code === 'Space' || e.key === 'ArrowUp' || e.key === 'w') { e.preventDefault(); jump(); }
    else if (e.key === 'ArrowDown' || e.key === 's') { e.preventDefault(); if (state !== 'play') return; keyDuck = true; setDuck(); }
  });
  addEventListener('keyup', (e) => { if (e.key === 'ArrowDown' || e.key === 's') { keyDuck = false; setDuck(); } });
  new IntersectionObserver((es) => { onScreen = es[0].isIntersecting && es[0].intersectionRatio > 0.4; if (onScreen) { size(); kick(); } }, { threshold: [0, 0.4, 1] }).observe(box);
  addEventListener('resize', () => { if (onScreen) size(); });

  function rr(x, y0, w, h) { g.fillRect(Math.round(x), Math.round(y0), Math.round(w), Math.round(h)); }
  // obstacles are plain blocks in the site's own colours, so they read as part of the page
  const INK = '#1F1F1F', PAPER = '#F2F2F0';
  function block(x, y0, w, h, c) { g.fillStyle = c; rr(x, y0, w, h); }
  function drawObs(o, gy) {
    if (o.k === 'bar') { block(o.x, 0, o.w, gy - o.bottom, INK); return; }   // hangs down from the dark footer above
    if (o.k === 'pair') { block(o.x, gy - o.h, o.w * 0.44, o.h, o.c); block(o.x + o.w * 0.56, gy - o.h * 0.7, o.w * 0.44, o.h * 0.7, o.c); return; }
    block(o.x, gy - o.h, o.w, o.h, o.c);
  }
  function drawMe(k, x, footY, rot = 0) {
    const now = performance.now(); if (now > moodAt) { mood = moodAt && Math.random() < 0.6 ? (mood === 's' ? 'n' : 's') : mood; moodAt = now + 2500 + Math.random() * 4500; }
    const [w, h, ax, ay] = SPR[k], im = img[mood][k].complete && img[mood][k].naturalWidth ? img[mood][k] : img.s[k]; if (!im.complete || !im.naturalWidth) return;
    const sc = U / 340;
    g.save(); g.translate(x, footY);
    if (rot) { g.translate(0, -h * sc * 0.5); g.rotate(rot); g.translate(0, h * sc * 0.5); }
    g.drawImage(im, -ax * sc, -ay * sc, w * sc, h * sc); g.restore();
  }
  function frame(now) {
    raf = 0;
    const dt = Math.min(0.033, (now - last) / 1000 || 0); last = now;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.imageSmoothingEnabled = true; g.clearRect(0, 0, W, H);
    const gy = groundY(), hx = px();
    g.fillStyle = '#1F1F1F'; g.fillRect(0, gy, W, H - gy);                 // the ground is a dark band; blocks rise out of it
    if (state === 'play') {
      spd += dt * U * 0.07; dist += spd * dt;
      const wasUp = y > 0; vy -= dt * U * 12.5; y = Math.max(0, y + vy * dt);
      if (y === 0) { if (wasUp) landT = now; vy = 0; }
      gap -= spd * dt;
      if (gap <= 0) {
        if (!touch && score >= 3 && Math.random() < 0.28) obs.push({ k: 'bar', x: W + 10, w: U * 0.7, bottom: U * 0.66, th: U * 0.16, passed: false });
        else { const k = KINDS[Math.floor(Math.random() * (score < 4 ? 3 : KINDS.length))]; obs.push({ k: k.k, x: W + 10, w: k.w * U, h: k.h * U, c: INK, passed: false }); }
        gap = spd * (0.85 + Math.random() * 0.9) + U * 0.9;
      }
      for (const o of obs) { o.x -= spd * dt; if (!o.passed && o.x + o.w < hx - U * 0.15) { o.passed = true; score++; scoreEl.textContent = score; } }
      obs = obs.filter((o) => o.x > -U * 2);
      const low = ducking && y === 0;
      const hb = low ? { x: hx - U * 0.14, w: U * 0.34, top: gy - U * 0.56, bot: gy } : { x: hx - U * 0.11, w: U * 0.24, top: gy - y - U * 0.92, bot: gy - y - U * 0.04 };
      for (const o of obs) {
        const ot = o.k === 'bar' ? 0 : gy - o.h + U * 0.02, ob = o.k === 'bar' ? gy - o.bottom : gy;
        if (hb.x < o.x + o.w - U * 0.03 && hb.x + hb.w > o.x + U * 0.03 && hb.top < ob && hb.bot > ot) {
          state = 'over'; hitT = now;
          if (score > best) { best = score; bestEl.textContent = best; }   // best resets when the page reloads
          msg.innerHTML = `<b>${score} cleared</b><span>${again} to go again</span>`; msg.hidden = false; break;
        }
      }
    }
    for (const o of obs) drawObs(o, gy);
    const sh = Math.max(0.4, 1 - y / (U * 0.9));
    g.fillStyle = 'rgba(31,31,31,.25)'; g.beginPath(); g.ellipse(hx, gy - 1, U * 0.16 * sh, U * 0.022, 0, 0, 7); g.fill();
    if (state === 'over') { const k = Math.min(1, (now - hitT) / 450); drawMe('jump', hx, gy - y - Math.sin(k * Math.PI) * U * 0.12, k * 1.2); }
    else if (state === 'idle') drawMe('run1', hx, gy);
    else if (ducking && y === 0) drawMe('crouch', hx, gy);
    else if (y > 0) drawMe('jump', hx, gy - y);
    else if (now - landT < 80) drawMe('crouch', hx, gy);
    else { const f = Math.floor(dist / (U * 0.55)) % 2; drawMe(f ? 'run2' : 'run1', hx, gy - (Math.floor(dist / (U * 0.275)) % 2) * U * 0.012); }
    if (live() && (state !== 'over' || now - hitT < 600)) kick();
  }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }
  size();
})();
