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

// As an app on your phone. Both pages belong to it, so going from one to the other stays inside
// it, without Safari's bars. On an iPhone the app opens with the link, so that it's known at once.
if (link && navigator.standalone === false) {
  const at = location.origin, name = document.querySelector('meta[name=apple-mobile-web-app-title]').content;
  document.querySelector('link[rel=manifest]').href = `data:application/manifest+json,${encodeURIComponent(JSON.stringify({
    name, short_name: name, display: 'standalone', scope: `${at}/`, start_url: at + location.pathname + link[0],
    background_color: '#1c1f1d', theme_color: '#1c1f1d', icons: [{ src: `${at + location.pathname}icon-512.png`, sizes: '512x512', type: 'image/png' }],
  }))}`;
}
// Some iPhones say there's nothing at the top when the clock and the island are right over the page.
function island() {
  const probe = document.createElement('i');
  probe.style.cssText = 'position:fixed;visibility:hidden;height:env(safe-area-inset-top)'; document.body.append(probe);
  const told = probe.offsetHeight; probe.remove();
  const over = navigator.standalone && !told && screen.height >= 812 && innerHeight > innerWidth && screen.height - innerHeight < 30;
  document.documentElement.style.setProperty('--island', over ? '59px' : '0px');
}
island(); addEventListener('resize', island);

const words = {
  code: ['Code changed', 'Scan the new one on your computer'],
  full: ['No room', 'Your storage is full'],
  late: ['Took too long', 'Please send it again'],
  empty: ['Empty file', 'There was nothing in it'],
  gone: ['It has gone', 'That file was moved or deleted'],
  google: ['Can’t save it', 'This kind only opens on a computer'],
  offline: ['Offline', 'Check your internet'],
  name: ['Sorry', 'That name won’t work'],
  locked: ['Time’s up', 'Get a new code'],
  failed: ['Sorry', 'That didn’t work. Try again'],
};

// Where the private script is. It answers only to your password, your 6 digits, or a code from your phone.
const SCRIPT = 'AKfycbwQAL6TpPhFPkgGF6qntgY6-TMIvYJiLK-Vy73Mwoh3jzdFp_pmErKllrO-rIbumCQH7A';
let pass = localStorage.getItem('pass') || '';
// On someone else's computer: lets it send, and is forgotten when the page is closed.
let guest = '';
async function ask(what, more = {}) {
  let r;
  try {
    // Plain text, so that the phone needn't ask Google's permission first.
    r = await fetch(local ? '/api' : `https://script.google.com/macros/s/${link ? link[1] : SCRIPT}/exec`, {
      method: 'POST', body: JSON.stringify({ ...(guest ? { guest } : link ? { key: link[2], pass } : {}), do: what, ...more }),
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    });
  } catch { throw new Error(navigator.onLine ? 'failed' : 'offline'); }
  const answer = await r.json().catch(() => ({ error: 'failed' }));
  if (answer.error === 'locked') { if (guest) { guest = ''; visiting('Time’s up', 'Get a new code from your phone'); } else if (pass) lock(); }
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
const senders = { phone: 'From your phone', ipad: 'From your iPad', laptop: 'From your laptop', pc: 'From your home PC' };
const size = (n) => n < 1024 ? `${n} bytes` : n < 1048576 ? `${Math.round(n / 1024)} KB` : n < 1073741824 ? `${(n / 1048576).toFixed(1)} MB` : `${(n / 1073741824).toFixed(1)} GB`;
function ago(when) {
  const m = (Date.now() - new Date(when)) / 60000;
  if (m < 1) return 'Just now';
  if (m < 60) return `${Math.floor(m)} min ago`;
  if (m < 1440) { const h = Math.floor(m / 60); return h === 1 ? '1 hour ago' : `${h} hours ago`; }
  const d = Math.floor(m / 1440); return d === 1 ? 'Yesterday' : `${d} days ago`;
}
// What was showing last time is there at once, while the newest is on its way.
const LAST = `last${location.pathname}`;
function keepLast(more = {}) {
  const pics = files.slice(0, 15).map((f) => [f.id, pictures.get(f.id)]).filter(([, src]) => src);
  try { localStorage.setItem(LAST, JSON.stringify({ files: files.slice(0, 40), pics, ...more })); } catch { localStorage.removeItem(LAST); }
}
function lastTime() {
  try {
    const kept = JSON.parse(localStorage.getItem(LAST));
    for (const [id, src] of kept.pics) pictures.set(id, src);
    files = kept.files; return kept;
  } catch { return null; }
}
function forget() { for (const name of Object.keys(localStorage)) if (name.startsWith('last/')) localStorage.removeItem(name); }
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
  $('note').textContent = f.note || ''; $('note').hidden = !f.note;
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
  pass = ''; localStorage.removeItem('pass'); forget();
  files = []; next = stamp = ''; pictures.clear(); draw();
  if ($('sheet').open) $('sheet').close();
  opened = ready = null; $('big').removeAttribute('src');
  if ($('me')?.open) $('me').close();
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
  if (error.message === 'nocode') return entry('That code has run out', 'Get a new one from your phone');
  if (error.message === 'digits') return entry('That’s not it', error.left === 1 ? '1 try left' : `${error.left} tries left`);
  if (error.message === 'wait') {
    say('Locked', 'Too many wrong tries', 'bad');
    return entry('Locked for now', error.minutes === 1 ? 'Try again in 1 minute' : `Try again in ${error.minutes} minutes`);
  }
  sorry(error); entry(error.message === 'code' ? 'Scan the new code' : link ? 'Enter your code' : 'Code from your phone');
}
$('lock').onsubmit = (e) => e.preventDefault();
$('digits').oninput = async () => {
  const box = $('digits'); box.value = box.value.replace(/\D/g, ''); dots();
  if (box.value.length < 6) return;
  box.disabled = true;
  try {
    if (link) {
      pass = (await ask('unlock', { digits: box.value })).pass;
      localStorage.setItem('pass', pass);
    } else guest = (await ask('visit', { code: box.value })).guest;
    box.value = ''; box.blur();
    begin();
  } catch (error) { refused(error); }
};

// ---- Someone else's computer

function visiting(title = 'Code from your phone', hint = 'Tap the person in Share, then Use another computer') {
  $('linked').hidden = true; $('locked').hidden = false;
  say('Another computer', 'It can send, and nothing else', 'wait');
  entry(title, hint);
}

// ---- Logging in

function logIn() {
  document.body.insertAdjacentHTML('beforeend', `<main id="login">
    <h1>Log in</h1>
    <form>
      <input id="who" aria-label="Your name" placeholder="Your name" autocomplete="username" autocapitalize="words" maxlength="100" required>
      <div class="secret"><input id="secret" type="password" aria-label="Password" placeholder="Password" autocomplete="current-password" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="200" required><button type="button" id="peek" aria-label="Show the password">Show</button></div>
      <p role="alert"></p>
      <button class="main">Log in</button>
    </form>
    <p>Not yours? Don’t type your password here.</p>
    <a class="b" href="../share/#code">Just send files, with a code</a>
  </main>`);
  say('Hello', 'Only on your own devices', 'wait');
  const form = document.querySelector('#login form'), why = form.querySelector('p'), button = form.querySelector('.main');
  $('peek').onclick = () => {
    const hidden = $('secret').type === 'password';
    $('secret').type = hidden ? 'text' : 'password'; $('peek').textContent = hidden ? 'Hide' : 'Show';
    $('peek').setAttribute('aria-label', `${hidden ? 'Hide' : 'Show'} the password`); $('secret').focus();
  };
  $('who').focus();
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (button.disabled) return;
    button.disabled = true; button.textContent = 'One moment'; why.textContent = '';
    try {
      const got = await ask('login', { name: $('who').value, password: $('secret').value.replace(/[\u2010-\u2015\u2212]/g, '-').replace(/[.\s]+$/, '') });
      localStorage.setItem('link', `#${SCRIPT}.${got.key}`); localStorage.setItem('pass', got.pass);
      location.replace(location.pathname);
      return;
    } catch (error) {
      why.textContent = error.message === 'login' ? 'That’s not it. Check both and try again'
        : error.message === 'wait' ? `Too many wrong tries. Try again in ${error.minutes === 1 ? '1 minute' : `${error.minutes} minutes`}`
        : error.message === 'nologin' ? 'No password has been set yet' : (words[error.message] || words.failed)[1];
    }
    button.disabled = false; button.textContent = 'Log in';
  };
}

// ---- Your account: codes for other computers, the password, and logging out

function account() {
  document.querySelector('header').insertAdjacentHTML('beforeend', '<button id="account" aria-label="Your account"><svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><path d="M11 1a4.5 4.5 0 0 0 0 9h4.5V5.500A4.500 4.500 0 0 0 11 1ZM10 12a8 8 0 0 0-8 8v1h17v-9Z"/></svg></button>');
  document.body.insertAdjacentHTML('beforeend', `<dialog id="me" aria-labelledby="mine">
    <h2 id="mine">Your account</h2><p id="told" role="status"></p>
    <output id="lent" hidden></output>
    <button id="lend" class="main">Use another computer</button>
    <form id="change"><input id="fresh" type="password" aria-label="New password" placeholder="New password, 12 letters or more" autocomplete="new-password" maxlength="200" hidden><button id="passes">Change password</button></form>
    <button id="others">Log out my other devices</button>
    <button id="out">Log out</button>
    <button id="shut">Close</button>
  </dialog>`);
  const told = (text) => { $('told').textContent = text; };
  const trying = async (button, work) => {
    button.disabled = true; told('One moment');
    try { await work(); } catch (error) { told(error.message === 'short' ? 'Make it 12 letters or more' : (words[error.message] || words.failed)[1]); }
    button.disabled = false;
  };
  const tidied = () => { told(''); $('lent').hidden = true; $('lent').textContent = ''; $('fresh').hidden = true; $('fresh').value = ''; $('passes').textContent = 'Change password'; $('lend').textContent = 'Use another computer'; $('others').textContent = 'Log out my other devices'; };
  $('account').onclick = () => { tidied(); $('me').showModal(); };
  $('me').addEventListener('close', tidied);
  $('shut').onclick = () => $('me').close();
  $('me').onclick = (e) => { if (e.target === $('me')) $('me').close(); };
  $('lend').onclick = () => trying($('lend'), async () => {
    const { code } = await ask('lend');
    $('lent').textContent = `${code.slice(0, 3)} ${code.slice(3)}`; $('lent').hidden = false; $('lend').textContent = 'New code';
    told('On that computer, open harrisongreener.co.uk/share/#code and type this. It works once, in the next 10 minutes, and can only send files.');
  });
  $('change').onsubmit = (e) => {
    e.preventDefault();
    const box = $('fresh');
    if (box.hidden) { box.hidden = false; $('passes').textContent = 'Keep this password'; told('Capitals don’t matter'); box.focus(); return; }
    trying($('passes'), async () => { await ask('password', { name: 'Harrison Greener', password: box.value }); tidied(); told('Password changed'); });
  };
  $('others').onclick = () => {
    if ($('others').textContent !== 'Tap again to log them out') { $('others').textContent = 'Tap again to log them out'; return; }
    trying($('others'), async () => { await ask('leave', { others: true }); tidied(); told('Done. Only this one is logged in'); });
  };
  $('out').onclick = () => trying($('out'), async () => {
    await ask('leave');
    localStorage.removeItem('link'); localStorage.removeItem('pass'); forget();
    history.replaceState(null, '', location.pathname); location.reload();
  });
}

// ---- Begin

function start() {
  if (!link && location.hash === '#code') visiting();
  else if (!link && (location.hash === '#login' || navigator.standalone)) logIn();
  else if (!link) {
    $('unlinked').insertAdjacentHTML('beforeend', '<a class="in" href="#login">Log in</a>');
    $('unlinked').hidden = false;
    document.documentElement.classList.add('visitor');
    document.querySelector('meta[name=theme-color]').content = '#73956f';
    document.title = 'A little tool · Harrison Greener';
  } else if (navigator.standalone === false && !pass) {
    // An iPhone keeps what Safari knows apart from its Home Screen: the code is asked for there.
    $('install').hidden = false;
    say('Scanned', 'One more step', 'wait');
  } else {
    account();
    if (pass) begin(); else lock();
    setInterval(() => { if (pass && !document.hidden && !busy) refresh(true); }, 15000);
    document.addEventListener('visibilitychange', () => { if (pass && !document.hidden && !busy) refresh(true); });
  }
  window.addEventListener('hashchange', () => location.reload());
}
