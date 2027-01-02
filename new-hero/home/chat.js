/* The contact chat, on the home page and on Services and prices. One question at a time, then it is sent to Harry. */
(() => {
  const $ = (id) => document.getElementById(id), less = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const form = $('form'), chat = $('chat'), note = $('note'), asks = [...chat.querySelectorAll('.ask')], said = {}, top = asks[0]; let at = 0;
  const val = (n) => form.elements[n].value.trim(), list = () => window.picked ? window.picked() : null;
  const bubble = (t, who) => { const p = document.createElement('p'); p.className = 'b ' + who; p.textContent = t; chat.insertBefore(p, top); };
  // coming from one of the service pages: start from what they were reading about
  const FROM = { 'small-business-web-design': 'a website', 'landing-page-design': 'a landing page', 'website-updates': 'updates to my website', 'seo-setup': 'Google and SEO setup', 'logo-design': 'a logo', branding: 'branding', 'brand-guidelines': 'brand guidelines', 'custom-lettering-typefaces': 'custom lettering or a typeface', 'poster-design': 'a poster', 'flyer-leaflet-design': 'flyers or leaflets', 'business-card-design': 'business cards', 'packaging-label-design': 'packaging or labels', 'illustration-graphics': 'an illustration or graphic', 'social-media-graphics': 'social media graphics', 'pitch-deck-design': 'a pitch deck', 'app-ux-ui-design': 'an app', blueprint: 'the Blueprint', 'free-website-review': 'a free website review', 'social-media-management': 'help with social media', 'interactive-websites': 'an interactive website', 'freelance-designer-for-agencies': 'freelance work for an agency' };
  let topic = ''; try { const u = new URL(document.referrer), s = u.pathname.split('/').filter(Boolean).pop(); if (u.origin === location.origin && Object.hasOwn(FROM, s)) topic = FROM[s]; } catch (e) {}
  const review = topic === 'a free website review';
  const greet = () => { if (at) return; const p = list(); $('aboutL').textContent = review ? 'Your website' : 'Your business'; $('hi').textContent = review ? 'Hi! What’s your website address? I’ll take a look for free.' : p ? 'Hi! I’ve got your cart. What’s your business called, and what do you do?' : topic ? `Hi! You’re after ${topic.replace(' my ', ' your ')}. What’s your business called, and what do you do?` : 'Hi! What’s your business called, and what do you do?'; };
  // what's in the cart sits above the chat, already filled in, and follows any changes
  const cart = () => {
    const p = list(), box = $('inCart'); box.hidden = !p; box.textContent = ''; if (!p) return;
    const h = document.createElement('b'), ul = document.createElement('ul'), a = document.createElement('a'); h.textContent = 'What you’d like'; a.href = '#top'; a.textContent = 'Change it';
    a.onclick = (e) => { e.preventDefault(); document.querySelector('.sv,main').scrollIntoView({ behavior: less ? 'auto' : 'smooth' }); };
    p.rows.forEach(([n, v]) => { const li = document.createElement('li'), s = document.createElement('span'); li.textContent = n; s.textContent = v; li.append(s); ul.append(li); }); box.append(h, ul, a);
  };
  const changed = () => { greet(); cart(); };
  const ASK = { need: 'Nice. What do you need?', when: 'When do you need it?' };
  function next(mine) {
    note.textContent = ''; asks[at].hidden = true; bubble(mine, 'y'); at++;
    if (asks[at].dataset.q === 'need' && (list() || topic)) at++;
    if (asks[at].dataset.q === 'when' && review) at++;
    const a = asks[at]; setTimeout(() => { bubble(ASK[a.dataset.q] || 'Got it. Where should I reply?', 'h'); a.hidden = false; a.querySelector('input,button').focus({ preventScroll: true }); }, less ? 0 : 500);
  }
  changed(); addEventListener('list-changed', () => { changed(); if (asks[at].dataset.q === 'need' && !asks[at].hidden && list()) next('What’s in my cart'); });
  const first = () => { if (!val('about')) { note.textContent = review ? 'Pop your website address in first.' : 'Just a few words is fine.'; form.elements.about.focus(); return; } next(val('about')); };
  chat.querySelector('[data-next]').addEventListener('click', first);
  form.elements.about.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); first(); } });
  asks.forEach((a) => a.dataset.q && a.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { if (a.hidden) return; said[a.dataset.q] = b.textContent; next(b.textContent); })));
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); if (asks[3].hidden) return;
    const miss = ['name', 'email'].find((n) => !val(n)); if (miss) { note.textContent = miss === 'name' ? 'What’s your name?' : 'I need an email to reply to.'; form.elements[miss].focus(); return; }
    if (!form.elements.email.validity.valid) { note.textContent = 'Please check your email address.'; form.elements.email.focus(); return; }
    const who = val('name'), p = list(); gc(p || window.picked ? 'contact/services-form' : 'contact/home-form', 'Sent the contact chat');
    const body = ['Hi Harry,', '', (review ? 'My website: ' : 'My business: ') + val('about'), !p && (said.need || topic) ? 'What I need: ' + (said.need || topic) : '', p ? '\nMy cart:\n' + p.text + (topic ? '\nI was also reading about ' + topic + '.' : '') + '\n' : '', said.when ? 'When: ' + said.when : '', '', who, val('email')].filter((l, i, a) => l || (i && a[i - 1])).join('\n');
    const about = review ? 'Free website review for ' : p ? 'Project enquiry: ' + p.names.slice(0, 3).join(', ') + (p.names.length > 3 ? ' and more' : '') + ', from ' : 'Website enquiry from ';
    const ok = await sendHarry(form, { name: who, email: val('email'), subject: about + who, message: body }, (t) => { note.textContent = t; });
    if (ok) { asks[3].hidden = true; bubble('Thanks! I’ll write back soon.', 'h'); }
  });
})();
