/* Visitor stats (GoatCounter, no cookies). Only counts on the live domain */
(function () {
  const on = location.hostname === 'harrisongreener.co.uk';
  window.gc = (p, t) => { try { if (on && window.goatcounter && goatcounter.count) goatcounter.count({ path: p, title: t || p, event: true }); } catch (e) {} };
  if (!on) return; const s = document.createElement('script'); s.async = true; s.src = 'https://gc.zgo.at/count.js'; s.setAttribute('data-goatcounter', 'https://harrygreener.goatcounter.com/count'); document.head.appendChild(s);
})();

(() => {
  const $ = (id) => document.getElementById(id), less = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const bands = [...document.querySelectorAll('.band')].map((el) => ({ el, pin: el.querySelector('.pin'), seed: (el.dataset.seed || '').split(',').map(Number), col: el.dataset.col, rows: [] }));
  const bar = $('bar'), tones = [...document.querySelectorAll('[data-tone]')].filter((e) => !e.classList.contains('band'));
  let vh = 0, vw = 0, calm = false, raf = 0;

  function size() {
    vw = document.documentElement.clientWidth; calm = less || innerHeight < 540; document.documentElement.classList.toggle('calm', calm);
    vh = calm ? innerHeight : bands[0].pin.offsetHeight;
    bands.forEach((b) => { b.top = b.el.getBoundingClientRect().top + scrollY; });
    bands.forEach((b, i) => { const n = bands[i + 1], open = i ? b.top + vh : b.top; b.open = open; b.end = n ? n.top : b.top + b.el.offsetHeight - vh; });
    strip.travel = Math.max(0, strip.el.scrollWidth - vw);
    draw();
  }

  const strip = { el: $('strip'), travel: 0 }, rolls = [...document.querySelectorAll('.roll span')];

  function draw() {
    raf = 0; const y = scrollY;
    if (!calm) bands.forEach((b, i) => {
      if (i) {
        let ring = 0; const k = clamp((y - b.top) / (vh * 0.9)), [sx, sy] = b.seed, x = sx / 100 * vw, sY = sy / 100 * vh;
        if (k >= 1) b.pin.style.clipPath = 'none';
        else if (k <= 0) b.pin.style.clipPath = 'circle(0 at 50% 50%)';
        else { const far = Math.hypot(Math.max(x, vw - x), Math.max(sY, vh - sY)), r0 = i === 1 ? 28 : 0, e = k * k * (1.6 - 0.6 * k); ring = r0 + (far - r0) * e; b.pin.style.clipPath = `circle(${(r0 + (far - r0) * e).toFixed(1)}px at ${x}px ${sY}px)`; }
        if (i === 1 && ring !== b.ring) { b.ring = ring; if (k < 1) dispatchEvent(new CustomEvent('hero-circle', { detail: { r: ring, x, y: sY } })); }   // the letters in the hero ride up on it
        b.pin.style.visibility = k <= 0 ? 'hidden' : '';
        if (k > 0.72 && !b.on) { b.on = true; b.el.classList.add('on'); if (b.el.classList.contains('qt')) quote(); }
        if (k < 0.1 && b.on) { b.on = false; b.el.classList.remove('on'); }
      }
    });
    const at = (c) => bands.find((b) => b.el.classList.contains(c)), prog = (b) => clamp((y - b.open + vh * 0.25) / Math.max(1, b.end - b.open + vh * 0.25));
    rolls.forEach((r, i) => { const d = (y - at('mf').top) * 0.22; r.style.transform = `translate3d(${i % 2 ? -vw * 0.6 + d : -d}px,0,0)`; });
    if (!calm) strip.el.style.transform = `translate3d(${(-strip.travel * clamp((y - at('more').open) / Math.max(1, at('more').end - vh * 0.3 - at('more').open))).toFixed(1)}px,0,0)`;
    // the logo changes colour with whatever is behind it
    let tone = 'dark'; const probe = 40;
    if (calm) { for (const e of document.querySelectorAll('[data-tone]')) { const r = e.getBoundingClientRect(); if (r.top <= probe && r.bottom > probe) tone = e.dataset.tone; } }
    else { bands.forEach((b, i) => { if (!i) return; const k = (y - b.top) / (vh * 0.9); if (k > 0.8) tone = b.el.dataset.tone; }); for (const e of tones) { const r = e.getBoundingClientRect(); if (r.top <= probe && r.bottom > probe) tone = e.dataset.tone; } }
    bar.classList.toggle('light', tone === 'light');
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(draw); };
  addEventListener('scroll', kick, { passive: true });
  addEventListener('resize', size); addEventListener('load', size); document.fonts?.ready.then(size);

  /* Tabbing to something in a closed band opens that band */
  $('flow').addEventListener('focusin', (e) => { if (calm || !e.target.matches(':focus-visible')) return; const b = bands.find((q) => q.el.contains(e.target)); if (b && (scrollY < b.open - 2 || scrollY > b.end + 2)) scrollTo(0, b.open); });
  document.querySelectorAll('a[href="#start"]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); $('start').scrollIntoView({ behavior: 'auto' }); history.replaceState(null, '', '#start'); gc('home/contact', 'Went to the contact chat'); }));

  /* Testimonials stay hidden on the real website until there are real ones */
  document.querySelector('.quiz').hidden = location.hostname !== 'localhost';

  /* The memory game: every pair is a real project */
  const board = $('board'), tip = $('tip'), redo = $('redo'), skip = $('skip');
  const PICS = [['MyFace', '/new-hero/home/w-myface.webp'], ['Quotable', '/new-hero/home/w-quotable.webp'], ['Stack', '/new-hero/home/w-stack.webp'], ['Rolla', '/new-hero/home/w-rolla.webp'], ['Big Brother Inc.', '/new-hero/home/w-big-brother.webp'], ['The Great Brandomizer', '/new-hero/home/w-brandomizer.webp']];
  const LINKS = ['myface', 'quotable', 'stack', 'rolla', 'big-brother', 'brandomizer'];
  let open2 = false;   // every card showing: now each one opens its project
  const nap = (ms) => new Promise((r) => setTimeout(r, ms));
  let cards = [], picked = [], found = 0, lock = true, round = 0, touched = false;
  const turn = (c, up) => { c.el.classList.toggle('up', up); c.el.setAttribute('aria-label', up ? c.name : 'Card ' + (c.i + 1) + ', face down'); };
  async function deal() {
    board.style.visibility = '';
    const me = ++round; lock = true; picked = []; found = 0; touched = false; redo.hidden = true; skip.hidden = false; open2 = false; board.classList.remove('won'); tip.textContent = 'If you can find them.'; const cols = innerWidth > 820 ? 6 : 3;
    const set = PICS.flatMap(([name, src], k) => [{ k, name, src }, { k, name, src }]);
    do { for (let i = set.length - 1; i > 0; i--) { const q = Math.floor(Math.random() * (i + 1)); [set[i], set[q]] = [set[q], set[i]]; } } while (set.some((c, i) => i % cols && set[i - 1].k === c.k));
    board.innerHTML = '';
    cards = set.map((c, i) => {
      const el = document.createElement('button'); el.type = 'button'; el.className = 'mc up'; el.style.cssText = `--i:${i};--c:${i % cols};--n:${(cols - 1) / 2};--r:${[-1.6, 1.2, -0.7, 1.7, -1.1][i % 5]}deg`;
      el.innerHTML = `<span><i><img src="${c.src}" alt=""></i><i class="bk"><img src="/brand/greener-g-green.svg" alt=""></i></span>`;
      const card = { ...c, el, i, done: false }; el.setAttribute('aria-label', c.name); el.addEventListener('click', () => pick(card)); board.appendChild(el); return card;
    });
    await nap(less ? 2500 : 3600); if (me !== round) return;
    for (const c of cards) { turn(c, false); await nap(less ? 0 : 45); }
    tip.textContent = 'If you can find them.'; lock = false; peep(me);
  }
  async function peep(me) {   // until somebody plays, pairs keep turning over by themselves
    while (me === round && !touched && !less) {
      await nap(2200); if (touched || me !== round) return; if (!seen) continue;
      const k = Math.floor(Math.random() * PICS.length), two = cards.filter((c) => c.k === k); two.forEach((c) => turn(c, true));
      await nap(1500); if (me !== round) return; two.forEach((c) => { if (!picked.includes(c) && !c.done) turn(c, false); });
    }
  }
  async function pick(c) {
    if (open2) { location.href = '/projects/' + LINKS[c.k] + '/'; return; }
    if (lock || c.done || picked.includes(c)) return;
    if (!touched) { touched = true; cards.forEach((o) => { if (o !== c) turn(o, false); }); gc('home/memory-start', 'Started the memory game'); }
    const me = round; turn(c, true); picked.push(c); if (picked.length < 2) return;
    const [a, b] = picked; lock = true; await nap(520); if (me !== round) return;
    if (a.k === b.k) {
      a.done = b.done = true; found++; [a, b].forEach((o) => o.el.classList.add('hit')); tip.textContent = found + ' of 6.';
      if (found === 6) { await nap(600); if (me !== round) return; board.classList.add('won'); tip.textContent = 'See? You remembered.'; open2 = true; skip.hidden = true; redo.textContent = 'Play again'; redo.hidden = false; gc('home/memory-won', 'Finished the memory game'); }
    } else { [a, b].forEach((o) => o.el.classList.add('no')); await nap(620); if (me !== round) return; [a, b].forEach((o) => { o.el.classList.remove('no'); turn(o, false); }); }
    picked = []; lock = false;
  }
  board.innerHTML = '<div class="mc"></div>'.repeat(12); board.style.visibility = 'hidden';   // holds the space until it is dealt
  skip.addEventListener('click', async () => {
    const me = ++round; touched = true; lock = false; picked = []; open2 = true; skip.hidden = true; redo.textContent = 'Fine, I’ll play'; redo.hidden = false; redo.focus({ preventScroll: true });
    tip.textContent = 'Fair enough. Pick one to open it.'; gc('home/memory-skip', 'Too busy for games');
    for (const c of cards) { if (me !== round) return; turn(c, true); await nap(less ? 0 : 45); }
  });
  redo.addEventListener('click', deal);
  let seen = false; new IntersectionObserver((es) => { seen = es[0].isIntersecting; if (seen && !round) deal(); }, { threshold: 0.45 }).observe(board);

  /* MyFace: the real site, loaded only when asked for */
  const live = $('live'), tidy = () => { live.querySelectorAll('iframe').forEach((f) => f.remove()); document.documentElement.style.overflow = ''; };
  const open = () => { const f = document.createElement('iframe'); f.src = 'https://harrisongreener.github.io/myface/'; f.title = 'The MyFace website'; live.appendChild(f); live.showModal(); document.documentElement.style.overflow = 'hidden'; gc('home/myface', 'Opened MyFace from the home page'); };
  $('pc').addEventListener('click', open); $('play').addEventListener('click', open);
  $('shut').addEventListener('click', () => { live.close(); tidy(); }); live.addEventListener('close', tidy);

  /* Quotable: the job types itself, the lines drop in, the total counts up, the customer says yes */
  const job = $('job'), JOB = job.textContent, lis = [...document.querySelectorAll('#slip li')], total = $('total'), stamp = $('stamp'), COST = [33.75, 14.25, 14.9, 330, 78.58];
  let run = 0;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), money = (n) => '£' + n.toFixed(2);
  async function quote() {
    const me = ++run; if (less) { stamp.classList.add('in'); return; }
    stamp.classList.remove('in'); lis.forEach((l) => l.classList.remove('in')); total.textContent = '£0.00'; job.innerHTML = '<i></i>';
    for (let i = 2; i <= JOB.length + 1; i += 2) { if (me !== run) return; job.textContent = JOB.slice(0, i); job.insertAdjacentHTML('beforeend', '<i></i>'); await wait(22); }
    job.textContent = JOB; await wait(250); let sum = 0;
    for (let i = 0; i < lis.length; i++) { if (me !== run) return; lis[i].classList.add('in'); const a = sum; sum += COST[i]; for (let k = 1; k <= 8; k++) { if (me !== run) return; total.textContent = money(a + (sum - a) * k / 8); await wait(26); } await wait(90); }
    await wait(450); if (me === run) stamp.classList.add('in');
  }
  $('again').addEventListener('click', () => { quote(); gc('home/quote', 'Played the quote'); });

  /* The price */
  const roller = $('roller'), addB = $('addBrand'), addG = $('addGuide');
  const show = (n) => { const t = '£' + n.toLocaleString('en-GB'); if (!roller.firstChild) roller.innerHTML = [...t].map((c) => /\d/.test(c) ? '<i data-d>' + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => `<b>${d}</b>`).join('') + '</i>' : `<i><b>${c}</b></i>`).join(''); [...t].forEach((c, i) => { if (/\d/.test(c)) roller.children[i].style.transform = `translateY(${-c * 10}%)`; }); roller.setAttribute('aria-label', t); };
  const price = () => show(1200 + (addB.checked ? 300 : 0) + (addG.checked ? 400 : 0));
  roller.style.overflow = 'hidden'; show(0 + 1000); addB.addEventListener('change', price); addG.addEventListener('change', price);
  new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { price(); o.disconnect(); } }, { threshold: 0.5 }).observe(roller);

  /* The chat */
  const form = $('form'), chat = $('chat'), note = $('note'), asks = [...chat.querySelectorAll('.ask')], said = {};
  const bubble = (t, who, before) => { const p = document.createElement('p'); p.className = 'b ' + who; p.textContent = t; chat.insertBefore(p, before); };
  const val = (n) => form.elements[n].value.trim();
  function step(i, mine, next) { note.textContent = ''; asks[i].hidden = true; bubble(mine, 'y', asks[0]); setTimeout(() => { bubble(next, 'h', asks[0]); asks[i + 1].hidden = false; asks[i + 1].querySelector('input,button').focus({ preventScroll: true }); }, less ? 0 : 500); }
  const first = () => { if (!val('about')) { note.textContent = 'Just a few words is fine.'; form.elements.about.focus(); return; } step(0, val('about'), 'Nice. What do you need?'); };
  chat.querySelector('[data-next]').addEventListener('click', first);
  form.elements.about.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); first(); } });
  asks[1].querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { said.need = b.textContent; step(1, b.textContent, 'Got it. Where should I reply?'); }));
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); if (asks[2].hidden) return;
    const miss = ['name', 'email'].find((n) => !val(n)); if (miss) { note.textContent = miss === 'name' ? 'What’s your name?' : 'I need an email to reply to.'; form.elements[miss].focus(); return; }
    if (!form.elements.email.validity.valid) { note.textContent = 'Please check your email address.'; form.elements.email.focus(); return; }
    const who = val('name'); gc('contact/home-form', 'Sent the home page chat');
    const ok = await sendHarry(form, { name: who, email: val('email'), subject: 'Website enquiry from ' + who, message: `Hi Harry,\n\nMy business: ${val('about')}\nWhat I need: ${said.need}\n\n${who}\n${val('email')}` }, (t) => { note.textContent = t; });
    if (ok) { asks[2].hidden = true; bubble('Thanks! I’ll write back soon.', 'h', asks[0]); }
  });

  size();
})();
