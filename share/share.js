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

let files = [], kind = '', sentFrom = '', busy = false, stamp = '';
const pictures = new Map();
const senders = { phone: 'From your phone', laptop: 'From your laptop', pc: 'From your home PC' };

async function refresh(quiet) {
  try {
    const got = (await ask('list')).files;
    const now = JSON.stringify(got);
    if (now !== stamp) { stamp = now; files = got; draw(); loadPictures(); }
    if (!busy && (!quiet || $('status').className)) say('Ready', 'Linked to your computers');
  } catch (error) { if (!busy && pass) sorry(error); }
}

const size = (n) => n < 1024 ? `${n} bytes` : n < 1048576 ? `${Math.round(n / 1024)} KB` : n < 1073741824 ? `${(n / 1048576).toFixed(1)} MB` : `${(n / 1073741824).toFixed(1)} GB`;
function ago(when) {
  const m = (Date.now() - new Date(when)) / 60000;
  if (m < 1) return 'Just now';
  if (m < 60) return `${Math.floor(m)} min ago`;
  if (m < 1440) { const h = Math.floor(m / 60); return h === 1 ? '1 hour ago' : `${h} hours ago`; }
  const d = Math.floor(m / 1440); return d === 1 ? 'Yesterday' : `${d} days ago`;
}
const about = (f) => `${ago(f.when)}${f.size ? ` · ${size(f.size)}` : ''}`;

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
  $('none').hidden = shown.length > 0;
  $('none').textContent = sentFrom ? `Nothing ${senders[sentFrom].toLowerCase().replace('pc', 'PC')} yet` : 'Nothing here yet';
}
function show(pic, src) {
  if (!src) return;
  const img = new Image(); img.alt = ''; img.src = src; pic.replaceChildren(img);
}
async function loadPictures() {
  const want = files.filter((f) => f.picture && !pictures.has(f.id)).map((f) => f.id);
  for (let i = 0; i < want.length; i += 12) {
    try {
      const got = (await ask('pictures', { ids: want.slice(i, i + 12) })).pictures;
      for (const id in got) {
        pictures.set(id, got[id]);
        document.querySelectorAll('.pic').forEach((p) => p.dataset.id === id && show(p, got[id]));
      }
    } catch { return; }
  }
}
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
// What's chosen waits for the button.
let chosen = [];
const many = (n) => n === 1 ? '1 file' : `${n} files`;
function offer() {
  $('send').hidden = chosen.length > 0; $('ready').hidden = !chosen.length;
  $('go').querySelector('span').textContent = `Share ${many(chosen.length)}`;
}
async function send() {
  const list = chosen, go = $('go'), label = go.querySelector('span');
  busy = true; go.disabled = true; go.classList.add('busy'); $('not').hidden = true;
  const all = list.reduce((n, f) => n + f.size, 0) || 1;
  let sent = 0, done = 0, failed = null;
  const bar = () => go.style.setProperty('--done', sent / all);
  bar();
  try {
    for (const [n, file] of list.entries()) {
      label.textContent = list.length > 1 ? `Sending ${n + 1} of ${list.length}` : 'Sending';
      say('Sending', 'Keep this open', 'wait');
      const { upload, chunk } = await ask('start', { name: named(file, n), type: file.type, size: file.size });
      for (let from = 0; from < file.size; from += chunk) {
        const piece = file.slice(from, from + chunk);
        const r = await ask('part', { upload, from, data: await asText(piece) });
        sent += piece.size; bar();
        if (r.done) break;
      }
      done++;
    }
  } catch (error) { failed = error; }
  if (failed) {
    sorry(failed);
    if (done) $('under').textContent += `. ${done} of ${list.length} were sent`;
  } else {
    // Full for a moment, then it lights up, ticks, and the logo turns.
    await new Promise((ok) => setTimeout(ok, 300));
    label.textContent = 'Sent'; go.classList.remove('busy'); go.classList.add('sent');
    $('mark').classList.add('turn'); navigator.vibrate?.(12);
    say('Sent', list.length === 1 ? 'It’s on its way to your computers' : `${list.length} files are on their way`);
  }
  const kept = [$('title').textContent, $('under').textContent, $('status').className];
  const wait = failed ? null : new Promise((ok) => setTimeout(ok, 2000));
  await refresh(true); say(...kept); await wait;
  // What didn't go stays, for another try.
  chosen = list.slice(done); $('pick').value = '';
  busy = false; go.disabled = false; $('not').hidden = false;
  go.classList.remove('busy', 'sent'); $('mark').classList.remove('turn');
  offer();
}
$('pick').onchange = () => { chosen = [...$('pick').files]; offer(); };
$('go').onclick = send;
$('not').onclick = () => { chosen = []; $('pick').value = ''; offer(); };

// ---- Opening one

let opened = null, ready = null;
function open(f) {
  opened = f; ready = null;
  $('name').textContent = f.name; $('about').textContent = about(f);
  const src = pictures.get(f.id); $('big').hidden = !src; if (src) $('big').src = src;
  $('save').disabled = false; $('save').textContent = 'Save to phone';
  $('sheet').showModal();
}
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
  files = []; stamp = ''; pictures.clear(); draw();
  if ($('sheet').open) $('sheet').close();
  opened = ready = null; $('big').removeAttribute('src');
  $('linked').hidden = true; $('locked').hidden = false;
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
  $('locked').hidden = true; $('linked').hidden = false;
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
