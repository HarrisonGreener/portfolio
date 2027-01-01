'use strict';
// What Share and Sorted have in common: the link, pictures, opening a file, and the 6 digits.
// Each page has its own `files`, `stamp`, `busy`, `about`, `draw`, `refresh` and `begin`.
const $ = (id) => document.getElementById(id);
const local = ['localhost', '127.0.0.1'].includes(location.hostname);

// The code is in the part of the address after #, which is never sent to the website.
const code = /^#([\w-]{20,200})\.([\w-]{30,64})$/;
let link = code.exec(location.hash);
if (link) localStorage.setItem('link', link[0]);
else link = code.exec(localStorage.getItem('link') || '');
// An iPhone's Home Screen keeps the address, so it stays in it there. Elsewhere it's put out of sight.
if (link) history.replaceState(null, '', 'standalone' in navigator ? link[0] : location.pathname);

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

// ---- Files

const pictures = new Map();
const senders = { phone: 'From your phone', laptop: 'From your laptop', pc: 'From your home PC' };
const size = (n) => n < 1024 ? `${n} bytes` : n < 1048576 ? `${Math.round(n / 1024)} KB` : n < 1073741824 ? `${(n / 1048576).toFixed(1)} MB` : `${(n / 1073741824).toFixed(1)} GB`;
function ago(when) {
  const m = (Date.now() - new Date(when)) / 60000;
  if (m < 1) return 'Just now';
  if (m < 60) return `${Math.floor(m)} min ago`;
  if (m < 1440) { const h = Math.floor(m / 60); return h === 1 ? '1 hour ago' : `${h} hours ago`; }
  const d = Math.floor(m / 1440); return d === 1 ? 'Yesterday' : `${d} days ago`;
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

// ---- Opening one

const touch = matchMedia('(pointer:coarse)').matches;
let opened = null, ready = null;
function open(f) {
  opened = f; ready = null;
  $('name').textContent = f.name; $('about').textContent = about(f);
  $('before').textContent = `Was ${f.was}`; $('before').hidden = $('undo').hidden = !f.was;
  naming(false); $('bin').disabled = false; $('bin').textContent = 'Hold to delete';
  $('undo').disabled = false; $('undo').textContent = 'Put its old name back';
  const src = pictures.get(f.id); $('big').hidden = !src; if (src) $('big').src = src;
  if (src) ask('pictures', { ids: [f.id], big: true }).then((got) => { if (opened === f && got.pictures[f.id]) $('big').src = got.pictures[f.id]; }).catch(() => {});
  $('save').disabled = false; $('save').textContent = touch ? 'Save to phone' : 'Save';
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
    if (touch) button.textContent = 'Ready: tap to save'; else { hand(ready); button.textContent = 'Saved'; }
  } catch (error) {
    button.textContent = (words[error.message] || words.failed)[1];
  }
  button.disabled = false;
};
async function hand(file) {
  if (touch && navigator.canShare?.({ files: [file] })) {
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
  $('linked').hidden = true; document.querySelectorAll('.inside').forEach((e) => { e.hidden = true; }); $('locked').hidden = false;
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

function start() {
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
}
