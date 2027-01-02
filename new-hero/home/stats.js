/* Visitor stats (GoatCounter, no cookies). Only counts on the live domain */
(function () {
  const on = location.hostname === 'harrisongreener.co.uk';
  window.gc = (p, t) => { try { if (on && window.goatcounter && goatcounter.count) goatcounter.count({ path: p, title: t || p, event: true }); } catch (e) {} };
  if (!on) return; const s = document.createElement('script'); s.async = true; s.src = 'https://gc.zgo.at/count.js'; s.setAttribute('data-goatcounter', 'https://harrygreener.goatcounter.com/count'); document.head.appendChild(s);
})();
