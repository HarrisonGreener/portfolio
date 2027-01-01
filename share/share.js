'use strict';
// ---- What's there

let files = [], next = '', kind = '', sentFrom = '', busy = false, stamp = '';

async function refresh(quiet) {
  try {
    const got = await ask('list'), now = JSON.stringify(got.files);
    if (now !== stamp) {
      // What was scrolled back to stays, under the newest.
      const ids = new Set(got.files.map((f) => f.id)), last = got.files.at(-1);
      const older = got.next && last ? files.filter((f) => !ids.has(f.id) && f.when <= last.when) : [];
      if (!older.length) next = got.next;
      stamp = now; files = [...got.files, ...older]; draw(); loadPictures().then(() => { if (pass) keepLast(); });
    }
    if (!busy && (!quiet || $('status').className)) say('Ready', 'Linked to your computers');
  } catch (error) { if (!busy && pass) sorry(error); }
}

/** Older files, as the end of the list comes near. */
let fetching = false;
async function more() {
  if (!next || fetching || !pass) return;
  fetching = true;
  try {
    const got = await ask('list', { next }), ids = new Set(files.map((f) => f.id));
    next = got.next; files.push(...got.files.filter((f) => !ids.has(f.id)));
    draw(); loadPictures();
  } catch { next = ''; }
  fetching = false;
}
const near = new IntersectionObserver(([end]) => { if (end.isIntersecting) more(); }, { rootMargin: '500px' });
near.observe($('end'));

const usual = ['', undefined, 'Photos', 'Videos', 'Music', 'Documents', 'Other'];
const about = (f) => `${ago(f.when)}${f.size ? ` · ${size(f.size)}` : ''}${usual.includes(f.in) ? '' : ` · ${f.in}`}`;

function draw() {
  const shown = files.filter((f) => (!sentFrom || f.from === sentFrom) && (!kind || f.kind === kind || (kind === 'Other' && f.kind === 'Music')));
  $('files').replaceChildren(...shown.map((f) => {
    const item = document.createElement('li'), row = document.createElement('button');
    const pic = document.createElement('span'), text = document.createElement('span');
    const name = document.createElement('strong'), under = document.createElement('small');
    pic.className = 'pic'; pic.dataset.id = f.id;
    pic.textContent = (f.name.includes('.') ? f.name.split('.').pop() : 'file').slice(0, 4);
    show(pic, pictures.get(f.id));
    name.textContent = f.name; under.textContent = about(f);
    text.className = 'text'; text.append(name, under); row.append(pic, text); item.append(row);
    const sender = senders[f.from];
    if (sender) {
      const from = new Image(24, 24); from.src = `${f.from}.svg`; from.alt = sender; from.className = 'from'; row.append(from);
    }
    row.onclick = () => open(f);
    return item;
  }));
  $('none').hidden = shown.length > 0 || !!next;
  // Looked at afresh, in case the end still shows.
  near.unobserve($('end')); near.observe($('end'));
  $('none').textContent = sentFrom ? `Nothing ${senders[sentFrom].toLowerCase().replace('pc', 'PC')} yet` : 'Nothing here yet';
}
/** A list, or a grid of pictures. */
function view(grid) {
  $('files').classList.toggle('grid', grid); $('view').setAttribute('aria-pressed', grid);
  localStorage.setItem('view', grid ? 'grid' : '');
}
$('view').onclick = () => view(!$('files').classList.contains('grid'));
view(localStorage.getItem('view') === 'grid');
$('devices').onclick = (e) => {
  const b = e.target.closest('button'); if (!b) return;
  sentFrom = sentFrom === b.dataset.from ? '' : b.dataset.from;
  for (const other of $('devices').children) other.setAttribute('aria-pressed', other.dataset.from === sentFrom);
  draw();
};
$('kinds').onclick = (e) => {
  const b = e.target.closest('button'); if (!b) return;
  kind = b.dataset.kind;
  for (const other of $('kinds').children) other.setAttribute('aria-pressed', other === b);
  draw();
};

// ---- Sending

const asText = (blob) => new Promise((ok, no) => {
  const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = () => no(new Error('failed')); r.readAsDataURL(blob);
});
// What this is. An iPad says it's a Mac, but a Mac has no touch screen. A computer isn't noted: which one it is can't be told.
const here = /iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1) ? 'ipad' : matchMedia('(pointer:coarse)').matches ? 'phone' : '';
/** An iPhone calls every photo from the camera image.jpg. */
function named(file, n) {
  const plain = /^image\.(\w+)$/i.exec(file.name); if (!plain) return file.name;
  const d = new Date(file.lastModified || Date.now()), p = (v) => String(v).padStart(2, '0');
  return `Photo ${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}.${p(d.getMinutes())}.${p(d.getSeconds())}${n ? ` ${n + 1}` : ''}.${plain[1].toLowerCase()}`;
}
// What's chosen waits for the button. It goes as it is, unless `how` asks for photos to be
// compressed or made another type: `copies` holds those, once they're made.
let chosen = [], hide = false, how = '', copies = null, making = null;
const many = (n) => n === 1 ? '1 file' : `${n} files`;
const total = (list) => size(list.reduce((n, f) => n + f.size, 0));
const photo = (f) => /^image\/(jpeg|png|heic|heif|webp|avif|bmp|tiff|x-adobe-dng)$/.test(f.type);
const hints = { small: 'Smaller', jpg: 'Full size', png: 'Full size' };
function offer() {
  if (busy) return;
  $('send').hidden = chosen.length > 0; $('ready').hidden = !chosen.length;
  $('hows').hidden = !chosen.some(photo); $('hide').setAttribute('aria-pressed', hide);
  $('go').querySelector('span').textContent = chosen.length === 1 ? 'Hold to share' : `Hold to share ${chosen.length}`;
  for (const b of $('hows').children) {
    const its = b.dataset.how, on = its === how;
    b.setAttribute('aria-pressed', on);
    b.querySelector('small').textContent = !its ? total(chosen) : !on ? hints[its] : copies ? total(copies) : 'One moment';
  }
}
function choose(list) { chosen = list; hide = false; how = ''; copies = making = null; offer(); }

/** `file` with its photo compressed, as the computer's Shrink does it, or as a JPG or PNG. */
async function changed(file, to) {
  const type = to === 'png' ? 'image/png' : 'image/jpeg';
  if (!photo(file) || (to !== 'small' && file.type === type)) return file;
  const from = URL.createObjectURL(file), img = new Image(), paper = document.createElement('canvas');
  try {
    img.src = from; await img.decode();
    const wide = img.naturalWidth, high = img.naturalHeight;
    const at = (by) => {
      paper.width = Math.round(wide * by); paper.height = Math.round(high * by);
      const draw = paper.getContext('2d');
      if (type === 'image/jpeg') { draw.fillStyle = '#fff'; draw.fillRect(0, 0, paper.width, paper.height); }
      draw.drawImage(img, 0, 0, paper.width, paper.height);
      return new Promise((ok) => paper.toBlob(ok, type, to === 'small' ? 0.78 : 0.92));
    };
    let made = await at(to === 'small' ? Math.min(1, 2560 / Math.max(wide, high)) : 1);
    // Some iPhones can't draw more than 16 million dots at once.
    if (!made && wide * high > 16e6) made = await at(Math.sqrt(16e6 / (wide * high)));
    if (!made) throw new Error('failed');
    if (to === 'small' && made.size >= file.size) return file;
    return new File([made], `${file.name.replace(/\.\w+$/, '')}.${to === 'png' ? 'png' : 'jpg'}`, { type, lastModified: file.lastModified });
  } finally { URL.revokeObjectURL(from); paper.width = paper.height = 0; }
}
/** Makes the copies, one at a time: a phone has little room for big pictures. */
function make() {
  const mine = {}, list = chosen, to = how;
  making = mine;
  mine.over = (async () => {
    const made = []; let stuck = 0;
    for (const f of list) {
      made.push(await changed(f, to).catch(() => { stuck++; return f; }));
      if (making !== mine) return;
    }
    copies = made;
    if (stuck) say('Couldn’t change it', stuck === 1 ? 'One photo will go as it is' : `${stuck} photos will go as they are`, 'wait');
    offer();
  })();
}
$('hows').onclick = (e) => {
  const b = e.target.closest('button'); if (!b || busy || b.dataset.how === how) return;
  how = b.dataset.how; copies = making = null;
  if (how) make();
  offer();
};

/** Sends `file` straight to its own address at Google. False if the phone can't reach that. */
const straight = (file, where, moved) => new Promise((ok, no) => {
  const x = new XMLHttpRequest(); let some = false;
  x.open('PUT', where);
  x.upload.onprogress = (e) => { some ||= e.loaded > 0; moved(Math.min(e.loaded, file.size)); };
  x.onload = () => x.status === 200 || x.status === 201 ? ok(true) : no(new Error(x.status === 403 ? 'full' : 'failed'));
  x.onerror = () => some ? no(new Error(navigator.onLine ? 'failed' : 'offline')) : ok(false);
  x.send(file);
});
async function inParts(file, upload, chunk, moved) {
  for (let from = 0; from < file.size; from += chunk) {
    const piece = file.slice(from, from + chunk);
    const r = await ask('part', { upload, from, data: await asText(piece) });
    moved(from + piece.size);
    if (r.done) return;
  }
}
async function send() {
  const go = $('go'), label = go.querySelector('span');
  busy = true; $('hows').hidden = true; go.disabled = true; go.classList.add('busy'); $('not').hidden = $('hide').hidden = true;
  const hidden = hide;
  go.style.setProperty('--done', 0);
  if (how && !copies) { label.textContent = 'One moment'; say('One moment', 'Keep this open', 'wait'); await making.over; }
  const list = copies || chosen;
  const all = list.reduce((n, f) => n + f.size, 0) || 1;
  const moved = list.map(() => 0), went = new Set(), names = list.map(named);
  let failed = null, noted = null;
  const bar = () => go.style.setProperty('--done', moved.reduce((a, b) => a + b, 0) / all);
  const count = () => { label.textContent = list.length > 1 ? `Sending ${Math.min(went.size + 1, list.length)} of ${list.length}` : 'Sending'; };
  bar(); count(); say('Sending', 'Keep this open', 'wait');
  try {
    for (let first = 0; first < list.length; first += 20) {
      const some = list.slice(first, first + 20);
      const { uploads, chunk } = await ask('begin', { secret: hidden, files: some.map((f, i) => ({ name: names[first + i], type: f.type, size: f.size })) });
      if (!guest && here) noted ||= ask('sent', { names, from: here }).catch(() => {});
      // Three at a time.
      const left = [...some.keys()];
      await Promise.all([0, 1, 2].map(async () => {
        while (left.length) {
          const i = left.shift(), n = first + i, { upload, where, error } = uploads[i];
          const move = (so) => { moved[n] = so; bar(); };
          try {
            if (error) throw new Error(error);
            if (!await straight(some[i], where, move)) await inParts(some[i], upload, chunk, move);
            move(some[i].size); went.add(n); count();
          } catch (e) { failed ||= e; move(0); }
        }
      }));
      if (failed) break;
    }
  } catch (error) { failed = error; }
  const done = went.size;
  if (failed) {
    sorry(failed);
    if (done) $('under').textContent += `. ${done} of ${list.length} were sent`;
  } else {
    // Full for a moment, then it lights up, ticks, and the logo turns.
    await new Promise((ok) => setTimeout(ok, 300));
    label.textContent = 'Sent'; go.classList.remove('busy'); go.classList.add('sent');
    $('mark').classList.add('turn'); navigator.vibrate?.(12);
    say('Sent', hidden ? 'Kept in Private' : list.length === 1 ? 'It’s on its way to your computers' : `${list.length} files are on their way`);
  }
  // The list catches up by itself, without holding up the button.
  const after = guest ? Promise.resolve() : Promise.resolve(noted).then(() => refresh(true));
  if (done && !hidden && !guest) after.then(tidy);
  await (failed ? after : new Promise((ok) => setTimeout(ok, 1800)));
  // What didn't go stays, for another try.
  const stay = (f, n) => !went.has(n);
  chosen = chosen.filter(stay); copies = copies && copies.filter(stay);
  if (!chosen.length) { how = ''; copies = null; hide = false; }
  $('pick').value = '';
  busy = false; go.disabled = false; $('not').hidden = $('hide').hidden = false;
  go.classList.remove('busy', 'sent'); $('mark').classList.remove('turn');
  offer();
}
/** Has what was sent named and sorted, and says what became of it. */
async function tidy() {
  try {
    const { done } = await ask('tidy');
    if (!done.length) return;
    await refresh(true);
    if (!busy) say(done.length === 1 ? 'Sorted' : `${done.length} sorted`, `${done.at(-1).name} · ${done.at(-1).folder}`);
  } catch { /* the clock does it later */ }
}
$('hide').onclick = () => { hide = !hide; offer(); say(hide ? 'Private' : 'Ready', hide ? 'It keeps its name, and stays in Private' : 'It gets named and sorted for you'); };
$('pick').onchange = () => choose([...$('pick').files]);
holding($('go'), () => send());
$('not').onclick = () => { $('pick').value = ''; choose([]); };
// On a computer, files can be dropped anywhere on the page.
const dragging = (on) => document.documentElement.classList.toggle('drop', on);
const canDrop = () => !busy && !$('linked').hidden && !document.querySelector('dialog[open]');
addEventListener('dragover', (e) => {
  if (!e.dataTransfer.types.includes('Files')) return;
  e.preventDefault(); e.dataTransfer.dropEffect = canDrop() ? 'copy' : 'none'; dragging(canDrop());
});
addEventListener('dragleave', (e) => { if (!e.relatedTarget) dragging(false); });
addEventListener('drop', (e) => {
  if (!e.dataTransfer.types.includes('Files')) return;
  e.preventDefault(); dragging(false);
  if (!canDrop()) return;
  // A folder can't be sent as it is.
  const items = [...e.dataTransfer.items].filter((i) => i.kind === 'file');
  const list = items.filter((i) => !i.webkitGetAsEntry?.()?.isDirectory).map((i) => i.getAsFile()).filter(Boolean);
  if (list.length < items.length) say('Folders can’t be sent', 'Open it and choose the files inside', 'wait');
  if (list.length) choose([...chosen, ...list]);
});

// ---- Begin

function begin() {
  $('locked').hidden = true; $('linked').hidden = false;
  if (guest) {
    for (const part of ['devices', 'kinds', 'files', 'none']) $(part).hidden = true;
    if (!$('mine-too')) $('linked').insertAdjacentHTML('afterbegin', `<section id="mine-too"><h2>Send only</h2><p>You used a one-time code, so this ${{ ipad: 'iPad', phone: 'phone' }[here] || 'computer'} can send files but not see them.</p><a class="b" href="#login">Is it yours? Log in to see your files</a></section>`);
    say('Ready', 'Sending only'); offer(); return;
  }
  document.querySelectorAll('.inside').forEach((e) => { e.hidden = false; });
  if (lastTime()) draw();
  say('One moment', '', 'wait'); refresh();
}
start();
