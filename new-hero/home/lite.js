/* The opening for weak phones and slow connections: the same joke with flat pictures, no 3D, no sound. About 140KB instead of 1MB. */
(() => {
  const root = document.documentElement, pin = document.querySelector('.hi .pin'), dull = document.getElementById('dull'), first = root.classList.contains('intro'), less = matchMedia('(prefers-reduced-motion: reduce)').matches;
  for (const id of ['tower', 'again3d', 'sound']) document.getElementById(id).remove();
  const P = matchMedia('(max-width:820px)').matches, at = P ? [[0, 83.62, 100, 16.38], [0.72, 69.34, 98.56, 17.42], [0, 46.52, 100, 24.91], [0, 8.54, 100, 38.68], [0, 0, 100, 19.51]] : [[0, 74.45, 100, 25.55], [0.9, 50.82, 98.38, 27.2], [0.18, 23.08, 99.82, 29.12], [0.18, 0, 99.82, 31.04]];
  const box = document.createElement('div'), imgs = at.map(([x, y, w, h], i) => { const m = new Image(); m.alt = ''; m.src = '/new-hero/home/lite-' + (P ? 'p' : 'w') + i + '.webp'; m.style.cssText = `left:${x}%;top:${y}%;width:${w}%;height:${h}%;z-index:${9 - i}`; box.append(m); return m; });
  box.className = 'flat'; box.setAttribute('aria-hidden', 'true'); pin.append(box);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), end = () => { root.classList.remove('intro', 'fallen', 'wreck'); dull.remove(); try { sessionStorage.setItem('seen-intro', '1'); } catch (e) {} };
  if (!first || less) { end(); return; }
  box.classList.add('wait'); let gone = false;
  const start = async () => {
    if (gone) return; gone = true; root.classList.add('wreck'); pin.style.perspective = '900px'; pin.style.perspectiveOrigin = '50% 40%';
    await dull.animate([{ transform: 'rotateX(0deg)', easing: 'cubic-bezier(.55,0,.9,.45)' }, { transform: 'rotateX(90deg)' }], { duration: 1300, fill: 'forwards' }).finished; root.classList.add('fallen');
    const say = document.createElement('p'); say.className = 'flat-say'; say.setAttribute('aria-hidden', 'true'); say.innerHTML = '<span>I don’t</span><span>do boring.</span>'; pin.append(say);
    await wait(1900); await Promise.race([Promise.all(imgs.map((m) => m.decode().catch(() => {}))), wait(2500)]);
    const down = (m, d) => m.animate([{ transform: 'translateY(-110svh)', easing: 'cubic-bezier(.5,0,1,.7)' }, { transform: 'none', offset: 0.68, easing: 'ease-out' }, { transform: 'translateY(-2.5%)', offset: 0.82, easing: 'ease-in' }, { transform: 'none' }], { duration: 620, delay: d, fill: 'backwards' });
    say.classList.add('hit'); box.classList.remove('wait'); await Promise.all(imgs.map((m, i) => down(m, i * 330).finished)); say.remove(); end();
  };
  setTimeout(start, 1500); for (const n of ['pointerdown', 'touchmove', 'wheel', 'keydown', 'scroll']) addEventListener(n, start, { passive: true, once: true });
})();
