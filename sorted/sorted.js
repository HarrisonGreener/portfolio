'use strict';
// Everything that's been shared, newest first, under the headings it was sorted into.

let files = [], next = '', stamp = '', busy = false;
let guess = { words: '', got: null };
let place = '', album = '', sought = '', heads = { places: [], albums: [] };
const spread = new Set();
const about = (f) => [f.in || 'Not sorted', f.album, ago(f.when), f.size && size(f.size)].filter(Boolean).join(' · ');
const make = (tag, looks = '', text = '') => { const e = document.createElement(tag); e.className = looks; e.textContent = text; return e; };

// ---- What's there

const wanted = () => ({ place, album, words: sought });
async function refresh(quiet) {
  const view = JSON.stringify(wanted());
  try {
    let got = await ask('find', wanted());
    if (view !== JSON.stringify(wanted())) return;
    if (sought.length > 3 && !got.files.length) {
      // Nothing has those words, so the AI works out what's meant, once they've stopped typing.
      if (guess.words !== sought) {
        $('none').textContent = 'Having a think';
        await new Promise((done) => setTimeout(done, 700));
        if (view !== JSON.stringify(wanted())) return;
        const words = sought, found = await ask('guess', { words });
        if (view !== JSON.stringify(wanted())) return;
        guess = { words, got: found };
      }
      got = guess.got;
    }
    guessed = !!got.guessed && got.files.length > 0;
    const now = view + JSON.stringify(got.files);
    if (now !== stamp) {
      const same = stamp.startsWith(view), ids = new Set(got.files.map((f) => f.id)), last = got.files.at(-1);
      const older = same && got.next && last && !sought ? files.filter((f) => !ids.has(f.id) && f.when < last.when) : [];
      if (!older.length) next = got.next;
      stamp = now; files = [...got.files, ...older]; draw(); loadPictures().then(keep); count().then(keep);
    }
    if (!quiet || $('status').className) say('Ready');
  } catch (error) { if (pass && view === JSON.stringify(wanted())) { sorry(error); $('files').classList.remove('wait'); } }
}
/** Keeps the front page for next time. */
function keep() { if (pass && !place && !sought && heads.places.length) keepLast({ heads }); }
async function count() {
  try { heads = await ask('places'); rails(); } catch { /* next time */ }
}
/** Shows something else: a heading, an album or a search. */
function turn(to) {
  ({ place = '', album = '', words: sought = '' } = to);
  files = []; next = stamp = ''; guessed = false; rails(); draw(true); scrollTo(0, 0);
  refresh();
}

let fetching = false, guessed = false;
async function more() {
  if (!next || fetching || !pass) return;
  fetching = true;
  const view = JSON.stringify(wanted());
  try {
    const got = await ask('find', { ...wanted(), next });
    if (view === JSON.stringify(wanted())) {
      const ids = new Set(files.map((f) => f.id));
      next = got.next; files.push(...got.files.filter((f) => !ids.has(f.id)));
      draw(); loadPictures();
    }
  } catch { next = ''; }
  fetching = false;
}
const near = new IntersectionObserver(([end]) => { if (end.isIntersecting) more(); }, { rootMargin: '500px' });
near.observe($('end'));

// ---- The headings

function rails() {
  rail($('headings'), 'All', heads.places, place, (name) => { $('words').value = ''; turn({ place: name }); });
  const inside = heads.inside?.[place] || [];
  $('albums').hidden = !inside.length;
  if (inside.length) rail($('albums'), 'All', inside, album, (name) => turn({ place, album: name }));
}
function rail(box, first, list, chosen, pick) {
  const nav = box.firstElementChild, names = JSON.stringify(list);
  if (nav.dataset.names !== names) {
    nav.dataset.names = names;
    nav.replaceChildren(...[{ name: '', count: '' }, ...list].map(({ name, count: n }) => {
      const b = make('button'); b.dataset.name = name; b.append(make('span', '', name || first), make('small', '', n || '')); b.classList.toggle('empty', n === 0); return b;
    }));
    const marks = () => {
      const pages = Math.ceil(nav.scrollWidth / nav.clientWidth - 0.05) || 1, dots = box.lastElementChild;
      if (dots.children.length !== (pages > 1 ? pages : 0)) dots.replaceChildren(...Array.from({ length: pages > 1 ? pages : 0 }, () => make('i')));
      const far = nav.scrollWidth - nav.clientWidth, at = far > 0 ? Math.round(nav.scrollLeft / far * (pages - 1)) : 0;
      [...dots.children].forEach((d, i) => d.classList.toggle('on', i === at));
    };
    nav.onscroll = marks; new ResizeObserver(marks).observe(nav); marks();
  }
  nav.onclick = (e) => { const b = e.target.closest('button'); if (b) pick(b.dataset.name); };
  for (const b of nav.children) b.setAttribute('aria-pressed', b.dataset.name === chosen);
}

// ---- The timeline

function dayOf(when) {
  const then = new Date(when), now = new Date(), start = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const days = Math.round((start(now) - start(then)) / 864e5);
  if (days < 1) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return 'This week';
  return then.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
}
const isPhoto = (f) => f.kind === 'Photos' && f.in === 'Photos';
/** Photos sent together are shown together. */
function groups(list) {
  const out = [];
  for (const f of list) {
    const last = out.at(-1), before = last?.at(-1);
    const near = before && isPhoto(f) && isPhoto(before) && (place === 'Photos'
      || (f.from === before.from && f.album === before.album && new Date(before.when) - new Date(f.when) < 9e5));
    if (near) last.push(f); else out.push([f]);
  }
  return out.flatMap((g) => place === 'Photos' || g.length > 2 ? [g] : g.map((f) => [f]));
}
function picOf(f) {
  const pic = make('span', 'pic', (f.name.includes('.') ? f.name.split('.').pop() : 'file').slice(0, 4));
  pic.dataset.id = f.id; show(pic, pictures.get(f.id)); return pic;
}
function device(f) {
  if (!senders[f.from]) return '';
  const from = new Image(24, 24); from.src = `../share/${f.from}.svg`; from.alt = senders[f.from]; from.className = 'from'; return from;
}
const titled = (f) => f.name.replace(/\.[^.\s]{1,8}$/, '');
function row(f) {
  const b = make('button', 'row'), text = make('span', 'text');
  text.append(make('strong', '', titled(f)), make('small', '', place ? `${ago(f.when)}${f.size ? ` · ${size(f.size)}` : ''}` : `${f.in || 'Not sorted'} · ${ago(f.when)}`));
  b.append(picOf(f), text, device(f)); b.onclick = () => open(f); return b;
}
function tiles(list) {
  const box = make('div', 'tiles'), wide = matchMedia('(min-width:900px)').matches ? 6 : 3;
  const all = place === 'Photos' || spread.has(list[0].id) || list.length <= wide * 2;
  const shown = all ? list : list.slice(0, wide * 2 - 1);
  for (const f of shown) { const b = make('button'); b.setAttribute('aria-label', titled(f)); b.append(picOf(f)); b.onclick = () => open(f); box.append(b); }
  if (!all) {
    const b = make('button', 'more', `+${list.length - shown.length}`); b.setAttribute('aria-label', 'Show them all');
    b.onclick = () => { spread.add(list[0].id); draw(); }; box.append(b);
  }
  return box;
}
function set(list) {
  const box = make('div', 'set'), top = make('div'), text = make('span', 'text');
  text.append(make('strong', '', list[0].album || `${list.length} photos`), make('small', '', `${list[0].album ? `${list.length} photos` : 'Photos'} · ${ago(list[0].when)}`));
  top.append(text, device(list[0])); box.append(top, tiles(list)); return box;
}
function draw(waiting) {
  const days = new Map(), list = sought && !guessed ? [...files].sort((a, b) => a.when < b.when ? 1 : -1) : files;
  for (const f of list) { const d = guessed ? 'Closest to that' : dayOf(f.when); if (!days.has(d)) days.set(d, []); days.get(d).push(f); }
  $('files').replaceChildren(...[...days].map(([day, some]) => {
    const part = make('section'); part.append(make('h2', '', day));
    for (const g of groups(some)) part.append(place === 'Photos' && isPhoto(g[0]) ? tiles(g) : g.length > 1 ? set(g) : row(g[0]));
    return part;
  }));
  $('none').hidden = files.length > 0 || !!next;
  $('none').textContent = waiting ? 'One moment' : sought ? 'Nothing like that' : 'Nothing here yet';
  near.unobserve($('end')); near.observe($('end'));
}

let typing = 0;
$('words').oninput = () => {
  clearTimeout(typing);
  typing = setTimeout(() => { const now = $('words').value.trim(); if (now !== sought) turn({ words: now }); }, 350);
};
$('words').onkeydown = (e) => { if (e.key === 'Enter') e.target.blur(); };

// ---- Begin

function begin() {
  $('locked').hidden = true; $('linked').hidden = false;
  const kept = lastTime(); if (kept?.heads) ({ heads } = kept);
  rails(); draw(true); say('Ready');
  // What came from a computer may still need its name and place.
  refresh().then(() => ask('tidy')).then(({ done }) => {
    if (!done.length) return;
    $('mark').classList.add('land'); setTimeout(() => $('mark').classList.remove('land'), 500);
    refresh(true);
  }).catch(() => {});
}
start();
