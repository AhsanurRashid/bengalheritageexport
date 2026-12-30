// Scroll-driven hero: draws the rendered globe frames on a canvas and pins the
// "Bangladesh" label to its place on the globe. window.GLOBE comes from globe/track.js data below.
const Hero = (() => {
  const $ = i => document.getElementById(i), N = 64;
  const el = $('hero'), cv = $('globe'), cx = cv.getContext('2d'), pin = $('pin'), c1 = $('cap1'), c2 = $('cap2'), scrim = $('scrim');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = innerWidth * Math.min(devicePixelRatio, 2) <= 1000, dir = small ? 'globe-s/' : 'globe/';
  const imgs = Array(N), cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), sm = (a, b, v) => { v = cl((v - a) / (b - a)); return v * v * (3 - 2 * v) };
  let cur = 0, track = null, W = 0, H = 0, raf = 0, shown = true;
  const name = i => dir + String(i).padStart(3, '0') + '.webp';
  function load(i) { return new Promise(r => { if (imgs[i]) return r(); const m = new Image(); m.onload = () => { imgs[i] = m; kick(); r() }; m.onerror = r; m.src = name(i) }) }
  async function loadAll() {
    const order = []; for (const s of [16, 8, 4, 2, 1]) for (let i = 0; i < N; i += s) if (!order.includes(i)) order.push(i); order.splice(1, 0, N - 1);
    const q = [...new Set(order)]; await Promise.all(Array.from({ length: 6 }, async () => { while (q.length) await load(q.shift()) }));
  }
  function size() { const d = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * d; cv.height = H * d; cx.setTransform(d, 0, 0, d, 0, 0); cx.imageSmoothingQuality = 'high' }
  const near = i => { for (let d = 0; d < N; d++) { if (imgs[i + d]) return i + d; if (imgs[i - d]) return i - d } return -1 };
  function draw() {
    const i = near(Math.ceil(cur - .02)); if (i < 0) return;
    const t = cur / (N - 1), im = imgs[i], S = im.naturalWidth, land = W > H * 1.25;
    const cover = Math.max(W, H) / S, contain = (land ? Math.min(H * 1.02, W * .66) : Math.min(W * 1.1, H * .7)) / S, u = sm(.45, .68, t);
    let k = Math.exp(Math.log(cover) * (1 - u) + Math.log(contain) * u);
    if (track && i > cur) { const a = Math.floor(cur), f = cur - a, z = track.zoom; k *= Math.max(1, (z[a] * (1 - f) + z[Math.min(N - 1, a + 1)] * f) / z[i]) }
    const ox = land ? u * Math.min(W * .22, W / 2 - contain * S * .36) : 0, oy = land ? u * 18 : u * (H * .5 - contain * S * .46);
    const x = (W - S * k) / 2 + ox, y = (H - S * k) / 2 + oy;
    cx.fillStyle = '#fff'; cx.fillRect(0, 0, W, H); cx.drawImage(im, x, y, S * k, S * k);
    c1.style.opacity = 1 - sm(.03, .16, t); c1.style.transform = `translateY(${-t * 260}px)`; scrim.style.opacity = 1 - sm(.04, .24, t);
    const v = sm(.6, .76, t); c2.style.opacity = v; c2.style.visibility = v > .02 ? 'visible' : 'hidden'; if (land) c2.style.transform = `translateY(calc(-50% + ${(1 - v) * 44}px))`; else c2.style.transform = `translateY(${(1 - v) * 44}px)`;
    if (track) {
      const p = track.bd[i], o = p[2] ? sm(.17, .27, t) * (1 - sm(.56, .64, t)) : 0;
      pin.style.opacity = o; pin.style.transform = `translate(${x + p[0] * S * k}px,${y + p[1] * S * k}px) translate(-50%,calc(-100% - 18px))`;
    }
  }
  function goal() { const r = el.getBoundingClientRect(); return cl(-r.top / Math.max(1, r.height - innerHeight)) * (N - 1) }
  function tick() { raf = 0; const g = goal(), d = g - cur; cur = Math.abs(d) < .01 ? g : cur + d * .16; draw(); if (cur !== g) kick() }
  function kick() { if (!raf && shown) raf = requestAnimationFrame(tick) }
  function snap() { if (!shown) return; cur = goal(); kick() }
  let begun = false;
  function begin() {
    if (begun) return; begun = true;
    if (still) { document.documentElement.classList.add('still'); load(N - 1).then(() => { shown = false; size(); cur = N - 1; draw() }); addEventListener('resize', () => { size(); draw() }); return }
    size(); load(0).then(() => { draw(); $('poster').hidden = true; loadAll() });
    addEventListener('scroll', kick, { passive: true }); addEventListener('resize', () => { size(); kick() });
    fetch('globe/track.json').then(r => r.json()).then(j => { track = j; kick() }).catch(() => {});
  }
  return { snap, show(v) { if (v) begin(); shown = v && !still; if (shown) { size(); snap() } } };
})();
