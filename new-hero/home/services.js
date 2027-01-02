/* Services and prices: tap things, and your cart adds itself up. The chat takes the cart with it (window.picked). */
(() => {
  const $ = (id) => document.getElementById(id), less = matchMedia('(prefers-reduced-motion: reduce)').matches, bar = $('bar');
  const adds = [...document.querySelectorAll('.add')], all = new Map(adds.map((b) => [b.dataset.id, { id: b.dataset.id, name: b.dataset.name, price: +b.dataset.price || 0, one: b.dataset.one, b, label: b.textContent }]));
  const money = (n) => '£' + n.toLocaleString('en-GB'); let list = [], shown = 0, raf = 0;
  try { list = JSON.parse(sessionStorage.getItem('my-list') || '[]').filter((id) => all.has(id)); } catch (e) {}
  const sum = () => { const off = list.includes('website') && list.includes('brand') ? 200 : 0, n = list.reduce((a, id) => a + all.get(id).price, 0) - off; return { off, n, quoted: list.filter((id) => !all.get(id).price) }; };
  function roll(to) {
    cancelAnimationFrame(raf); const from = shown, t0 = performance.now(); if (less) { shown = to; $('totN').textContent = money(to); return; }
    const f = (t) => { const u = Math.min(1, Math.max(0, (t - t0) / 450)), e = 1 - (1 - u) ** 3; shown = Math.round((from + (to - from) * e) / 5) * 5; if (u === 1) shown = to; $('totN').textContent = money(shown); if (u < 1) raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f);
  }
  function show(fresh) {
    const { off, n, quoted } = sum(), ul = $('lines'); ul.textContent = '';
    const row = (name, price, id) => { const li = document.createElement('li'), t = document.createElement('div'), p = document.createElement('span'); t.textContent = name; p.textContent = price; li.append(t, p); if (id) { const x = document.createElement('button'); x.type = 'button'; x.textContent = '×'; x.setAttribute('aria-label', 'Take ' + name + ' out of your cart'); x.onclick = () => { flip(id); ($('lines').querySelector('button') || $('askList')).focus({ preventScroll: true }); }; li.append(x); } else p.className = 'off'; if (id !== fresh) li.style.animation = 'none'; ul.append(li); };
    list.forEach((id) => { const i = all.get(id); row(i.name, i.price ? money(i.price) : 'quoted', id); }); if (off) row('Website and logo together', '−£200');
    all.forEach((i) => { const on = list.includes(i.id); i.b.classList.toggle('on', on); i.b.setAttribute('aria-pressed', on); i.b.setAttribute('aria-label', (on ? 'Take out of your cart: ' : 'Add to your cart: ') + i.name); if (!i.b.closest('.job-r')) i.b.textContent = on ? 'In your cart' : i.label; i.b.closest('.job-r')?.classList.toggle('has', on); });
    const both = list.includes('website') && list.includes('brand'); $('addBoth').classList.toggle('on', both); $('addBoth').textContent = both ? 'In your cart' : 'Add both to cart';
    $('none').hidden = !!list.length; $('tot').hidden = !n; roll(n); $('plus').hidden = !quoted.length; $('plus').textContent = quoted.length ? (n ? 'Plus ' : '') + quoted.map((id) => all.get(id).name.replace(/^S/, 's')).join(' and ') + ', which I’ll price for you.' : '';
    $('askList').textContent = list.length ? 'Ask for a fixed price' : 'Ask me anything'; $('tabT').textContent = (list.length === 1 ? '1 thing' : list.length + ' things') + (n ? ', from ' + money(n) : ''); tab();
    try { sessionStorage.setItem('my-list', JSON.stringify(list)); } catch (e) {}
    dispatchEvent(new Event('list-changed'));
  }
  function flip(id) {
    const i = all.get(id), on = list.includes(id); list = list.filter((q) => q !== id && !(i.one && !on && all.get(q).one === i.one)); if (!on) { list.push(id); const s = i.b.closest('.sc'); if (s && !less) { s.classList.remove('hop'); void s.offsetWidth; s.classList.add('hop'); } gc('packages/' + id, 'Added ' + i.name); } show(on ? '' : id);
  }
  adds.forEach((b) => b.addEventListener('click', () => flip(b.dataset.id)));
  $('addBoth').addEventListener('click', () => { const both = ['website', 'brand'], on = both.every((id) => list.includes(id)); list = on ? list.filter((id) => !both.includes(id)) : [...new Set([...list, ...both])]; if (!on) gc('packages/both', 'Added both'); show(on ? '' : 'brand'); });
  window.picked = () => { if (!list.length) return null; const { off, n, quoted } = sum(); return { rows: [...list.map((id) => { const i = all.get(id); return [i.name, i.price ? money(i.price) : 'quoted']; }), ...(off ? [['Website and logo together', '−£200']] : []), ...(n ? [['Starts from', money(n)]] : [])], names: list.map((id) => all.get(id).name), text: list.map((id) => { const i = all.get(id); return '- ' + i.name + (i.price ? ', from ' + money(i.price) : ', to be quoted'); }).join('\n') + (off ? '\n- Website and logo together, £200 off' : '') + (n ? '\nComes to: from ' + money(n) + (quoted.length ? ', plus the quoted part' : '') : '') }; };

  // the little bar on phones, out of the way once the list itself or the chat is on screen
  let away = new Set(); const tab = () => { $('tab').hidden = !list.length || away.size > 0; };
  const io = new IntersectionObserver((es) => { es.forEach((e) => away[e.isIntersecting ? 'add' : 'delete'](e.target)); tab(); }); io.observe($('list')); io.observe($('how')); io.observe($('start'));
  const tones = [...document.querySelectorAll('[data-tone]')]; let q = 0;
  const tone = () => { q = 0; let t = 'dark'; for (const e of tones) { const r = e.getBoundingClientRect(); if (r.top <= 40 && r.bottom > 40) t = e.dataset.tone; } bar.classList.toggle('light', t === 'light'); bar.style.setProperty('--up', Math.max(0, Math.min(scrollY, 160))); bar.classList.toggle('past', scrollY >= 160);   // the logo belongs to the opening: it slides off with it, so it never sits on top of anything
  };
  addEventListener('scroll', () => { if (!q) q = requestAnimationFrame(tone); }, { passive: true });
  if (!less) document.querySelectorAll('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => { const to = document.querySelector(a.getAttribute('href')); if (!to) return; e.preventDefault(); to.scrollIntoView({ behavior: 'smooth' }); history.replaceState(null, '', a.getAttribute('href')); }));

  /* the fruit machine: the real one in 3D when it gets close, a picture of it on weak phones. A spin gives this page its colours and headline font */
  const mach = $('mach'), pull = $('pull'), root = document.documentElement, lite = root.classList.contains('lite'); let frame = null, ready = false, want = false, near = false, busy = 0;
  const FLAT = [['Memphis', 'Righteous', ['#131313', '#FF5A4E', '#FFC42E', '#26C8AE', '#FFF6E5']], ['Cyberpunk', 'Orbitron', ['#0C0A1D', '#FF2E88', '#00E5D1', '#F7E733', '#E9F6FF']], ['Tropical', 'Pacifico', ['#0E3B36', '#FF7A59', '#FFC145', '#3FC1A5', '#FFF7E6']], ['Bauhaus', 'Jost', ['#1B1B1B', '#E4432F', '#F2B92B', '#4C86C6', '#F3EBDD']]]; let turn = 0;
  const lum = (c) => c.map((v) => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  const num = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join(''), ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const nudge = (c, to, good) => { let d = c; for (let k = 0; k <= 1 && !good(d); k += 0.04) d = c.map((v, i) => v + (to[i] - v) * k); return d; };   // just far enough that the words stay readable
  const style = document.body.style; let type = null;
  function wear({ colors, head, theme }) {
    const c = colors.map(num).sort((a, b) => lum(a) - lum(b)), W = [255, 255, 255], K = [0, 0, 0], ink = nudge(c[0], K, (d) => lum(d) < 0.022), paper = nudge(c[c.length - 1], W, (d) => lum(d) > 0.78), vivid = (q) => Math.max(...q) - Math.min(...q), mid = c.slice(1, -1).sort((a, b) => vivid(b) - vivid(a));
    const on = (q) => nudge(q, W, (d) => ratio(d, ink) >= 5), deep = nudge(mid.slice().sort((a, b) => lum(a) - lum(b))[0], K, (d) => ratio(d, paper) >= 6);
    const go = () => { const set = { '--ink': ink, '--paper': paper, '--pink': on(mid[0]), '--green': on(mid[1]), '--orange': on(mid[2] || mid[0]), '--sun': on(mid[1]), '--navy2': deep }; for (const k in set) style.setProperty(k, hex(set[k])); style.setProperty('--head', '"' + head + '"'); document.body.classList.add('spun'); fitHeads(); };
    const say = () => { $('oddT').textContent = theme + ', set in ' + head + '. Now look around.'; $('back').hidden = false; dots(colors); pull.textContent = 'Pull it again'; pull.disabled = false; busy = 0; };
    if (!type) { type = document.createElement('link'); type.rel = 'stylesheet'; document.head.append(type); }
    type.href = 'https://fonts.googleapis.com/css2?family=' + encodeURIComponent(head).replace(/%20/g, '+') + '&display=swap';
    const font = new Promise((ok) => { type.onload = () => document.fonts.load('40px "' + head + '"').then(ok, ok); type.onerror = ok; setTimeout(ok, 1500); });
    font.then(() => { swap(() => { go(); say(); }); setTimeout(fitHeads, 1200); }); gc('services/spin', 'Spun the page');
  }
  function swap(f) { if (less || lite || !document.startViewTransition) { f(); return; } const r = mach.getBoundingClientRect(); root.style.setProperty('--vx', r.left + r.width / 2 + 'px'); root.style.setProperty('--vy', r.top + r.height * 0.7 + 'px'); const v = document.startViewTransition(f); v.ready.catch(() => {}); v.finished.catch(() => {}); }
  // a new headline font must never move the page: each heading keeps the height it had, and the letters shrink until they fit
  function fitHeads() { const hs = [...document.querySelectorAll('.sv h1,.sv h2')], b = document.body, spun = b.classList.contains('spun'); hs.forEach((h) => { h.style.fontSize = h.style.height = ''; }); if (!spun) return;
    b.classList.remove('spun'); const H = hs.map((h) => h.offsetHeight); b.classList.add('spun'); hs.forEach((h, i) => { if (!H[i]) return; let size = parseFloat(getComputedStyle(h).fontSize); for (let k = 0; k < 16 && (h.scrollWidth > h.clientWidth + 2 || h.offsetHeight > H[i] + 1); k++) h.style.fontSize = (size *= 0.93) + 'px'; h.style.height = H[i] + 'px'; }); }
  let wide = innerWidth; addEventListener('resize', () => { if (innerWidth !== wide) { wide = innerWidth; fitHeads(); } });
  const mine = ['#FF4FA3', '#73956F', '#F0894B', '#F2F2F0', '#F2AE3D'], dots = (c) => $('chips').replaceChildren(...c.slice(0, 5).map((h, i) => { const d = document.createElement('i'); d.style.background = h; d.style.setProperty('--i', i); return d; })); dots(mine);
  $('back').addEventListener('click', () => swap(() => { ['--ink', '--paper', '--pink', '--green', '--orange', '--sun', '--navy2', '--head'].forEach((k) => style.removeProperty(k)); document.body.classList.remove('spun'); fitHeads(); $('back').hidden = true; dots(mine); $('oddT').textContent = 'Back to normal. Until you pull it again.'; }));
  const load = () => { if (frame || lite) return; frame = document.createElement('iframe'); frame.title = 'The Great Brandomizer, a 3D fruit machine'; frame.tabIndex = -1; frame.src = '/new-hero/home/machine.html'; mach.append(frame); setTimeout(() => { if (!ready) { frame.remove(); flat = true; if (want) flatSpin(); } }, 15000); };
  let flat = lite; const flatSpin = () => { want = false; const [theme, head, colors] = FLAT[turn++ % FLAT.length]; setTimeout(() => wear({ colors, head, theme }), 250); };
  pull.addEventListener('click', () => { if (busy) return; busy = 1; pull.disabled = true; if (flat) { flatSpin(); return; } if (!ready) { want = true; $('oddT').textContent = 'Warming up the bulbs…'; load(); return; } $('oddT').textContent = 'Here it goes…'; frame.contentWindow.machine.pull(); if (innerWidth <= 820) mach.scrollIntoView({ behavior: less ? 'auto' : 'smooth', block: 'center' }); });
  addEventListener('message', (e) => { if (!frame || e.origin !== location.origin || e.source !== frame.contentWindow) return; const d = e.data;
    if (d.ready) { ready = true; mach.classList.add('live'); frame.contentWindow.machine.run(near); if (want) { want = false; $('oddT').textContent = 'Here it goes…'; frame.contentWindow.machine.pull(); } }
    if (d.spun) wear(d.spun);
    if (d.nudge) { const r = $('real'); r.classList.remove('nudge'); void r.offsetWidth; r.classList.add('nudge'); } });
  new IntersectionObserver(([e]) => { if (e.isIntersecting) load(); }, { rootMargin: '900px 0px' }).observe(mach);
  new IntersectionObserver(([e]) => { near = e.isIntersecting; if (ready && frame) frame.contentWindow.machine.run(near); }).observe(mach);
  new IntersectionObserver(([e]) => $('list').classList.toggle('away', e.isIntersecting), { rootMargin: '-38% 0px -50% 0px' }).observe($('custom'));   // the list steps aside for the machine
  // the price circles turn into real balls once the page has settled
  if (!lite && !less) { const roll = () => Promise.all([import('/new-hero/home/balls.js?v=myeabdzd'), document.fonts.load('800 60px Archivo')]).then(([m]) => { window.balls = m.start(document.querySelector('.top'), $('services')); }).catch(() => {}); const soon = () => setTimeout(roll, 900); document.readyState === 'complete' ? soon() : addEventListener('load', soon); }

  // DJ Selector sits up in 3D once he is close to the screen; weak phones, and anyone who has turned movement off, keep the picture
  const djs = [...document.querySelectorAll('.dj')];
  if (!lite && !less) { const soon = new IntersectionObserver((es) => { if (!es.some((e) => e.isIntersecting)) return; soon.disconnect(); import('/new-hero/home/selector.js?v=myeabdzd').then((m) => { window.dj = m.start(djs); }).catch(() => {}); }, { rootMargin: '700px 0px' }); djs.forEach((d) => soon.observe(d)); }

  /* the Stack brand guidelines, opened from the book: the pages only load once it's opened. Page 1 is a copy without the student details, page 24 only points at the pitch site */
  const pages = $('pages'), close = () => pages.close();
  $('book').addEventListener('click', () => {
    if (!$('sheets').children.length) for (let i = 1; i < 24; i++) { const p = new Image(900, 506); p.loading = i < 3 ? 'eager' : 'lazy'; p.alt = 'Stack brand guidelines, page ' + i; p.src = i === 1 ? $('book').querySelector('.cov').src : '/assets/projects/stack/brand/p-' + String(i).padStart(2, '0') + '.jpg'; $('sheets').append(p); }
    pages.showModal(); pages.scrollTop = 0; root.style.overflow = 'hidden'; gc('services/guidelines', 'Opened the Stack guidelines');
  });
  $('shut').addEventListener('click', close); pages.addEventListener('click', (e) => { if (e.target === pages || e.target === $('sheets')) close(); }); pages.addEventListener('close', () => { root.style.overflow = ''; });

  show(); tone();
})();
