/* Email links and contact forms. The forms send straight to Harry through a small Cloudflare Worker (see worker/).
   If that fails, they open the visitor's email app, and always offer Gmail, Outlook or copying too, because
   mailto: does nothing on a computer with no email app set up. */
(function () {
  var SEND = 'https://portfolio-enquiry.harrygreener01.workers.dev';
  var TO = 'harrygreener@hotmail.co.uk', panel, now = { subject: '', body: '' };
  var enc = encodeURIComponent, crlf = function (t) { return t.replace(/\r?\n/g, '\r\n'); };   // mail apps expect CRLF

  function build() {
    var st = document.createElement('style');
    st.textContent = '.em-panel{position:fixed;left:50%;bottom:max(16px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:2147483000;box-sizing:border-box;width:min(460px,calc(100vw - 24px));padding:18px 20px 20px;border-radius:18px;background:#141414;color:#F2F2F0;box-shadow:0 0 0 1px rgba(242,242,240,.16),0 18px 50px rgba(0,0,0,.45);font:500 15px/1.45 Archivo,system-ui,sans-serif;text-align:left}'
      + '.em-panel[hidden]{display:none}.em-panel b{display:block;font-size:17px;padding-right:34px}.em-panel p{margin:4px 0 14px;color:#CFCFCB;overflow-wrap:anywhere}'
      + '.em-acts{display:flex;flex-wrap:wrap;gap:8px}.em-acts a,.em-acts button{font:inherit;font-weight:700;line-height:1.2;color:#141414;background:#F2F2F0;border:0;border-radius:999px;padding:12px 16px;text-decoration:none;cursor:pointer}'
      + '.em-x{position:absolute;top:8px;right:8px;width:40px;height:40px;border:0;background:none;color:inherit;font:inherit;font-size:22px;cursor:pointer}'
      + '.em-panel a:focus-visible,.em-panel button:focus-visible{outline:2px solid #73956F;outline-offset:2px}';
    document.head.appendChild(st);
    panel = document.createElement('div');
    panel.className = 'em-panel'; panel.hidden = true;
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Send the email');
    panel.innerHTML = '<button type="button" class="em-x" aria-label="Close">×</button><b>Email not opened?</b><p>Send it another way, to ' + TO + '</p>'
      + '<div class="em-acts"><a data-em="gmail" target="_blank" rel="noopener">Gmail</a><a data-em="outlook" target="_blank" rel="noopener">Outlook</a><button type="button" data-em="copy"></button></div>';
    document.body.appendChild(panel);
    panel.querySelector('.em-x').addEventListener('click', function () { panel.hidden = true; });
    panel.querySelector('[data-em=copy]').addEventListener('click', function (e) { copy(e.currentTarget); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') panel.hidden = true; });
  }

  function copy(btn) {
    var text = now.body ? 'To: ' + TO + '\nSubject: ' + now.subject + '\n\n' + now.body : TO;
    function old() {
      var t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0';
      panel.appendChild(t); t.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (e) {} t.remove(); return ok;
    }
    function done(ok) { btn.textContent = ok ? 'Copied' : 'Could not copy'; }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(old()); });
    else done(old());
  }

  function show(subject, body) {
    if (!panel) build();
    now = { subject: subject, body: body };
    panel.querySelector('[data-em=gmail]').href = 'https://mail.google.com/mail/?view=cm&fs=1&to=' + enc(TO) + '&su=' + enc(subject) + '&body=' + enc(crlf(body));
    panel.querySelector('[data-em=outlook]').href = 'https://outlook.live.com/mail/0/deeplink/compose?to=' + enc(TO) + '&subject=' + enc(subject) + '&body=' + enc(crlf(body));
    panel.querySelector('[data-em=copy]').textContent = body ? 'Copy message' : 'Copy address';
    panel.hidden = false;
  }

  window.emailHarry = function (subject, body) {   // used by the contact forms
    show(subject, body);
    location.href = 'mailto:' + TO + '?subject=' + enc(subject) + '&body=' + enc(crlf(body));
  };

  // Sends a contact form. d is { name, email, subject, message }, say(text) shows progress. Falls back to emailHarry.
  window.sendHarry = function (form, d, say) {
    if (form.dataset.sending) return Promise.resolve(false);
    form.dataset.sending = '1';
    if (panel) panel.hidden = true;
    var btn = form.querySelector('[type=submit]'), stop = new AbortController(), timer = setTimeout(function () { stop.abort(); }, 12000);
    btn.disabled = true;
    say('Sending…');
    return fetch(SEND, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: stop.signal,
      body: JSON.stringify({ name: d.name, email: d.email, subject: d.subject, message: d.message, page: location.pathname, honey: (form.elements._honey || {}).value || '' })
    }).then(function (r) { return r.ok; }, function () { return false; }).then(function (ok) {
      clearTimeout(timer);
      btn.disabled = false;
      delete form.dataset.sending;
      if (ok) { form.reset(); say('Sent. I\'ll reply to ' + d.email + '.'); }
      else { emailHarry(d.subject, d.message); say('That didn\'t send. Your email app should open instead, or use the Gmail, Outlook or Copy buttons.'); }
      return ok;
    });
  };

  document.addEventListener('click', function (e) {   // plain "Email me" links
    var a = e.target.closest && e.target.closest('a[href^="mailto:' + TO + '"]');
    if (!a) return;
    var q = new URLSearchParams(a.href.split('?')[1] || '');
    show(q.get('subject') || '', q.get('body') || '');
  });
})();
