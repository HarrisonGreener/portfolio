'use strict';
const $ = (id) => document.getElementById(id);
const local = ['localhost', '127.0.0.1'].includes(location.hostname);

// The code is in the part of the address after #, which is never sent to the website.
const code = /^#([\w-]{20,200})\.([\w-]{30,64})$/;
let link = code.exec(location.hash);
if (link) localStorage.setItem('link', link[0]);
else link = code.exec(localStorage.getItem('link') || '');
// Put back in the address, for the Home Screen to keep.
if (link && location.hash !== link[0]) history.replaceState(null, '', link[0]);

const words = {
  code: ['Code changed', 'Scan the new one on your computer'],
  full: ['No room', 'Your storage is full'],
  late: ['Took too long', 'Please send it again'],
  empty: ['Empty file', 'There was nothing in it'],
  gone: ['It has gone', 'That file was moved or deleted'],
  google: ['Can’t save it', 'This kind only opens on a computer'],
  offline: ['Offline', 'Check your internet'],
  name: ['Sorry', 'That name won’t work'],
  failed: ['Sorry', 'That didn’t work. Try again'],
};

let pass = localStorage.getItem('pass') || '';
async function ask(what, more = {}) {
  let r;
  try {
    // Plain text, so that the phone needn't ask Google's permission first.
    r = await fetch(local ? '/api' : `https://script.google.com/macros/s/${link[1]}/exec`, {
      method: 'POST', body: JSON.stringify({ key: link[2], pass, do: what, ...more }),
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    });
  } catch { throw new Error(navigator.onLine ? 'failed' : 'offline'); }
  const answer = await r.json().catch(() => ({ error: 'failed' }));
  if (answer.error === 'locked' && pass) { lock(); }
  if (answer.error) throw Object.assign(new Error(answer.error), answer);
  return answer;
}

function say(title, under = '', look = '') {
  $('title').textContent = title; $('under').textContent = under; $('status').className = look;
}
function sorry(error) {
  const [title, under] = words[error.message] || words.failed;
  say(title, under, 'bad');
}

// ---- What's there

let files = [], next = '', kind = '', sentFrom = '', busy = false, stamp = '';
const pictures = new Map();
const senders = { phone: 'From your phone', laptop: 'From your laptop', pc: 'From your home PC' };

async function refresh(quiet) {
  try {
    const got = await ask('list'), now = JSON.stringify(got.files);
    if (now !== stamp) {
      // What was scrolled back to stays, under the newest.
      const ids = new Set(got.files.map((f) => f.id)), last = got.files.at(-1);
      const older = got.next && last ? files.filter((f) => !ids.has(f.id) && f.when <= last.when) : [];
      if (!older.length) next = got.next;
      stamp = now; files = [...got.files, ...older]; draw(); loadPictures();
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

const size = (n) => n < 1024 ? `${n} bytes` : n < 1048576 ? `${Math.round(n / 1024)} KB` : n < 1073741824 ? `${(n / 1048576).toFixed(1)} MB` : `${(n / 1073741824).toFixed(1)} GB`;
function ago(when) {
  const m = (Date.now() - new Date(when)) / 60000;
  if (m < 1) return 'Just now';
  if (m < 60) return `${Math.floor(m)} min ago`;
  if (m < 1440) { const h = Math.floor(m / 60); return h === 1 ? '1 hour ago' : `${h} hours ago`; }
  const d = Math.floor(m / 1440); return d === 1 ? 'Yesterday' : `${d} days ago`;
}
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
function show(pic, src) {
  if (!src) return;
  const img = new Image(); img.alt = ''; img.src = src; pic.replaceChildren(img); pic.classList.add('has');
}
let getting = false;
async function loadPictures() {
  if (getting) return;
  getting = true;
  try { while (await somePictures()); } catch { /* next time */ }
  getting = false;
}
/** Gets a few that are missing. False once there are none. */
async function somePictures() {
  const want = files.filter((f) => f.picture && !pictures.has(f.id)).map((f) => f.id).slice(0, 12);
  if (!want.length) return false;
  const got = (await ask('pictures', { ids: want })).pictures;
  for (const id of want) {
    pictures.set(id, got[id] || '');
    if (got[id]) document.querySelectorAll('.pic').forEach((p) => p.dataset.id === id && show(p, got[id]));
  }
  return true;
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
      noted ||= ask('sent', { names }).catch(() => {});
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
  const after = Promise.resolve(noted).then(() => refresh(true));
  if (done && !hidden) after.then(tidy);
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
// Held for a moment, so that nothing goes by a slip of the thumb: it fills, then sends.
const HOLD = 650;
/** Has a button do its work only once it's been held until its fill is full. */
function holding(button, work) {
  let held = 0;
  const letGo = () => { clearTimeout(held); held = 0; button.classList.remove('held'); };
  button.onpointerdown = (e) => {
    if (e.button || busy || button.disabled) return;
    letGo(); button.classList.add('held');
    held = setTimeout(() => { letGo(); work(); }, HOLD);
  };
  for (const end of ['pointerup', 'pointercancel', 'pointerleave']) button.addEventListener(end, letGo);
  $('sheet').addEventListener('close', letGo);
  button.oncontextmenu = (e) => e.preventDefault();
  // A keyboard or a screen reader can't hold it.
  button.onclick = (e) => { if (!e.detail && !busy) work(); };
}
holding($('go'), () => send());
$('not').onclick = () => { $('pick').value = ''; choose([]); };

// ---- Opening one

let opened = null, ready = null;
function open(f) {
  opened = f; ready = null;
  $('name').textContent = f.name; $('about').textContent = about(f);
  $('before').textContent = `Was ${f.was}`; $('before').hidden = $('undo').hidden = !f.was;
  naming(false); $('bin').disabled = false; $('bin').textContent = 'Hold to delete';
  $('undo').disabled = false; $('undo').textContent = 'Put its old name back';
  const src = pictures.get(f.id); $('big').hidden = !src; if (src) $('big').src = src;
  if (src) ask('pictures', { ids: [f.id], big: true }).then((got) => { if (opened === f && got.pictures[f.id]) $('big').src = got.pictures[f.id]; }).catch(() => {});
  $('save').disabled = false; $('save').textContent = 'Save to phone';
  $('sheet').showModal();
}
function naming(on) {
  $('name').hidden = on; $('rename').hidden = !on; $('call').disabled = false;
  $('call').textContent = on ? 'Keep this name' : 'Rename';
}
$('call').onclick = async () => {
  const f = opened, box = $('rename');
  if (box.hidden) { naming(true); box.value = f.name.replace(/\.[^.\s]{1,8}$/, ''); box.focus(); box.select(); return; }
  if (!box.value.trim()) return;
  $('call').disabled = true; $('call').textContent = 'One moment';
  try {
    await ask('rename', { id: f.id, name: box.value }); await refresh(true);
    if (opened === f) $('sheet').close();
  } catch (error) { if (opened === f) { $('call').disabled = false; $('call').textContent = (words[error.message] || words.failed)[1]; } }
};
$('rename').onkeydown = (e) => { if (e.key === 'Enter') $('call').click(); };
holding($('bin'), async () => {
  const f = opened, b = $('bin');
  b.disabled = true; b.textContent = 'One moment';
  try {
    await ask('remove', { id: f.id });
    files = files.filter((one) => one.id !== f.id); stamp = ''; draw();
    if (opened === f) $('sheet').close();
    say('Deleted', 'In your Drive’s bin for 30 days');
  } catch (error) { if (opened === f) { b.disabled = false; b.textContent = (words[error.message] || words.failed)[1]; } }
});
$('undo').onclick = async () => {
  const f = opened;
  $('undo').disabled = true; $('undo').textContent = 'One moment';
  try {
    await ask('undo', { id: f.id }); await refresh(true);
    if (opened === f) $('sheet').close();
  } catch (error) { if (opened === f) $('undo').textContent = (words[error.message] || words.failed)[1]; }
};
$('close').onclick = () => $('sheet').close();
$('sheet').onclick = (e) => { if (e.target === $('sheet')) $('sheet').close(); };
$('save').onclick = async () => {
  const f = opened, button = $('save');
  if (ready) return hand(ready);
  button.disabled = true;
  try {
    const parts = []; let from = 0, type = f.type;
    do {
      button.textContent = f.size ? `Getting it, ${Math.round(from / f.size * 100)}%` : 'Getting it';
      const got = await ask('get', { id: f.id, from });
      parts.push(Uint8Array.from(atob(got.data), (c) => c.charCodeAt(0)));
      from = got.next; type = got.type;
      if (from >= got.size) break;
    } while (opened === f && $('sheet').open);
    if (opened !== f || !$('sheet').open) return;
    ready = new File(parts, f.name, { type });
    // The phone only opens its save menu straight after a tap, so this needs one more.
    button.textContent = 'Ready: tap to save';
  } catch (error) {
    button.textContent = (words[error.message] || words.failed)[1];
  }
  button.disabled = false;
};
async function hand(file) {
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); $('sheet').close(); } catch { /* put away */ }
    return;
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

// ---- The 6 digits, asked for once

/** This phone isn't known, or no longer: nothing that was showing is kept. */
function lock() {
  pass = ''; localStorage.removeItem('pass');
  files = []; next = stamp = ''; pictures.clear(); draw();
  if ($('sheet').open) $('sheet').close();
  opened = ready = null; $('big').removeAttribute('src');
  $('linked').hidden = $('view').hidden = true; $('locked').hidden = false;
  say('Nearly there', 'One code and you’re in', 'wait');
  entry('Enter your code', 'Just this once');
}
function entry(title, hint = '') {
  $('ask').textContent = title; $('hint').textContent = hint;
  $('digits').value = ''; $('digits').disabled = false; dots(); $('digits').focus();
}
function dots() { [...$('dots').children].forEach((d, i) => d.classList.toggle('on', i < $('digits').value.length)); }
function refused(error) {
  if (error.message === 'digits') return entry('That’s not it', error.left === 1 ? '1 try left' : `${error.left} tries left`);
  if (error.message === 'wait') {
    say('Locked', 'Too many wrong tries', 'bad');
    return entry('Locked for now', error.minutes === 1 ? 'Try again in 1 minute' : `Try again in ${error.minutes} minutes`);
  }
  sorry(error); entry(error.message === 'code' ? 'Scan the new code' : 'Enter your code');
}
$('lock').onsubmit = (e) => e.preventDefault();
$('digits').oninput = async () => {
  const box = $('digits'); box.value = box.value.replace(/\D/g, ''); dots();
  if (box.value.length < 6) return;
  box.disabled = true;
  try {
    pass = (await ask('unlock', { digits: box.value })).pass;
    localStorage.setItem('pass', pass);
    box.value = ''; box.blur();
    begin();
  } catch (error) { refused(error); }
};

// ---- Begin

function begin() {
  $('locked').hidden = true; $('linked').hidden = $('view').hidden = false;
  say('One moment', '', 'wait'); refresh();
}
if (!link) {
  $('unlinked').hidden = false;
  document.documentElement.classList.add('visitor');
  document.querySelector('meta[name=theme-color]').content = '#73956f';
  document.title = 'A little tool · Harrison Greener';
} else if (navigator.standalone === false) {
  // An iPhone keeps what Safari knows apart from its Home Screen: the code is asked for there.
  $('install').hidden = false;
  say('Scanned', 'One more step', 'wait');
} else {
  if (pass) begin(); else lock();
  setInterval(() => { if (pass && !document.hidden && !busy) refresh(true); }, 15000);
  document.addEventListener('visibilitychange', () => { if (pass && !document.hidden && !busy) refresh(true); });
}
window.addEventListener('hashchange', () => location.reload());
