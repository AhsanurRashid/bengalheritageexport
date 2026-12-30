// Pages, product tiles and the inquiry list.
const $ = i => document.getElementById(i);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const BASE = new URL(document.baseURI).pathname, SUFFIX = ' | Bengal Heritage Export', HOME_TITLE = 'Bengal Heritage Export | Products made in Bangladesh, shipped worldwide';
const slug = v => String(v).trim().toLowerCase().replace(/[\s/\\?#%&+.,;:'"]+/gu, '-').replace(/^-+|-+$/g, '');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const THEMES = { white: 'White', mist: 'Mist', sprout: 'Sprout', cane: 'Cane', forest: 'Forest' };
const SAY = 'Cane is still split and woven. Jute is still twisted into rope. Clay is still turned, then fired. We bring that work from Bangladesh to you.';
const keep = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} } };

const App = {
  inq: keep.get('bhe-inquiry', {}), form: keep.get('bhe-form', {}), cat: 'All', q: '', pos: {}, page: '',
  theme: p => THEMES[p.theme] ? p.theme : 'mist',
  // White-background photos blend into light grounds; on dark grounds they keep their own frame.
  shape(p, ph) { if (!ph) return ''; const whole = ph.fit === 'whole' && !(ph.bg === 'white' && p.theme === 'forest'); return (whole ? 'whole' : 'fill') + (whole && ph.bg === 'white' ? ' mul' : '') },
  img(ph, alt = '', lazy = true) { return ph ? `<img src="${esc(Store.url(ph))}" alt="${esc(alt)}" ${ph.w ? `width="${+ph.w}" height="${+ph.h}"` : ''} ${lazy ? 'loading="lazy"' : ''} decoding="async">` : '' },
  plus: '<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path class="p" d="M9 3v12M3 9h12"/></svg>',
  tick: '<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.500 9.500l3.800 3.700L14.500 5"/></svg>',
  add(p) { const on = !!this.inq[p.id]; return `<button class="add" data-add="${esc(p.id)}" aria-pressed="${on}" aria-label="${on ? 'Remove from' : 'Add to'} inquiry: ${esc(p.name)}">${on ? this.tick : this.plus}</button>` },
  addBtn(p, cls = 'btn line') { return `<button class="${cls}" data-add="${esc(p.id)}" data-words>${this.inq[p.id] ? 'Added to inquiry' : 'Add to inquiry'}</button>` },
  card(p) { const ph = p.photos?.[0]; return `<article class="card on-g t-${this.theme(p)}" data-pid="${esc(p.id)}"><a class="hit" href="products/${esc(p.id)}" aria-label="${esc(p.name)}"></a><p class="cat">${esc(p.category)}</p><h3>${esc(p.name)}</h3><p class="tag">${esc(p.tagline)}</p><div class="shot ${this.shape(p, ph)}">${this.img(ph, p.name)}</div>${p.sample ? '<span class="smp">Sample</span>' : ''}${this.add(p)}</article>` },
  tile(p, wide) { const ph = p.photos?.[0]; return `<article class="tile on-g t-${this.theme(p)} ${wide ? 'wide' : ''}" data-pid="${esc(p.id)}"><a class="hit" href="products/${esc(p.id)}" tabindex="-1" aria-hidden="true"></a><div class="txt"><h2>${esc(p.name)}</h2><p class="tag">${esc(p.tagline)}</p><div class="acts"><a class="btn" href="products/${esc(p.id)}" aria-label="Learn more about ${esc(p.name)}">Learn more</a>${this.addBtn(p)}</div></div><div class="pic ${this.shape(p, ph)}" data-scrub><span class="glow"></span>${this.img(ph, p.name, false)}</div>${p.sample ? '<span class="smp">Sample product</span>' : ''}</article>` },
  state() {
    if (Store.state === 'loading') return '<div class="state load"><b>Loading products</b></div>';
    if (Store.state === 'out') return `<div class="state"><b>${Store.outText[0]}</b><p>${Store.outText[1]}</p></div>`;
    return Store.canEdit ? '<div class="state"><b>Your catalogue is empty</b><p>Add a product with a photo and it appears here straight away.</p><a class="btn" href="manage">Add your first product</a></div>' : '<div class="state"><b>Products are on their way</b><p>The first items are being added now.</p></div>';
  },

  // ---- home
  home() {
    const ps = Store.products, f = ps.filter(p => p.featured).slice(0, 5), show = f.length ? f : ps.slice(0, 5), odd = show.length % 2;
    $('tiles').innerHTML = show.length ? show.map((p, i) => this.tile(p, i === 0 && (odd || show.length === 1))).join('') : this.state();
    $('shelf').hidden = !ps.length; $('rail').innerHTML = ps.map(p => this.card(p)).join('');
    this.pick(); this.scan();
    $('foot-cats').innerHTML = [...new Set(ps.map(p => p.category).filter(Boolean))].map(c => `<p><a href="category/${encodeURIComponent(slug(c))}">${esc(c)}</a></p>`).join('');
  },
  pick() {
    const ids = Object.keys(this.inq), mine = ids.map(i => Store.find(i)).filter(Boolean), list = mine.length ? mine : Store.products.slice(0, 4);
    $('pick-h').textContent = mine.length ? 'On your list now' : 'Start with one of these'; $('pick').parentElement.hidden = !list.length;
    $('pick').innerHTML = list.slice(0, 5).map(p => `<li><span class="th on-g t-${this.theme(p)} ${this.shape(p, p.photos?.[0])}">${this.img(p.photos?.[0])}</span><a href="products/${esc(p.id)}">${esc(p.name)}<small>${this.inq[p.id] ? `${+this.inq[p.id]} ${esc(p.trade?.unit || 'pcs')}` : esc(p.category)}</small></a>${this.add(p)}</li>`).join('');
  },
  words(el, text) { el.innerHTML = String(text).split(/\s+/).map(w => `<span>${esc(w)}</span>`).join(' '); if (!calm) el.classList.add('live') },

  // ---- catalogue
  catalogue(v) {
    const cats = ['All', ...new Set(Store.products.map(p => p.category).filter(Boolean))]; 
    v.innerHTML = `<div class="wrap cat-top"><h1>${esc(this.cat === 'All' ? 'Products' : this.cat)}</h1></div><div class="bar"><div class="wrap"><div class="chips">${cats.map(c => `<a class="chip" href="${c === 'All' ? 'products' : 'category/' + encodeURIComponent(slug(c))}" ${c === this.cat ? 'aria-current="page"' : ''}>${esc(c)}</a>`).join('')}</div><input class="find" id="find" type="search" placeholder="Search" aria-label="Search products" value="${esc(this.q)}"></div></div><div class="wrap grid" id="grid"></div>`;
    $('find').oninput = e => { this.q = e.target.value; this.fill() }; this.fill();
  },
  fill() {
    const q = this.q.trim().toLowerCase(), l = Store.products.filter(p => (this.cat === 'All' || p.category === this.cat) && (!q || [p.name, p.tagline, p.category, p.description].join(' ').toLowerCase().includes(q)));
    $('grid').innerHTML = l.length ? l.map(p => this.card(p)).join('') : Store.products.length ? `<div class="state"><b>Nothing matches “${esc(this.q)}”</b><p>Try a shorter word or another category.</p></div>` : this.state();
  },

  // ---- product details
  product(v, id) {
    const p = Store.find(id);
    if (!p) { v.innerHTML = `<div class="wrap" style="padding-block:60px">${Store.state === 'ready' ? '<div class="state"><b>This product is no longer listed</b><a class="btn" href="products">See all products</a></div>' : this.state()}</div>`; return }
    const t = p.trade || {}, phs = p.photos || [], ph = phs[0], th = this.theme(p), unit = t.unit || 'pcs';
    const terms = [['Price', t.price || 'On request'], ['Minimum order', t.moq], ['Lead time', t.lead], ['Packing', t.packing], ['HS code', t.hs], ['Ships from', t.port]].filter(x => x[1]);
    const more = Store.products.filter(x => x.id !== p.id).sort((a, b) => (b.category === p.category) - (a.category === p.category)).slice(0, 8);
    const band = phs[1] && phs[1].fit !== 'whole' ? phs[1] : phs.slice(1).find(x => x.fit !== 'whole');
    v.innerHTML = `<div class="sub"><div class="wrap"><strong>${esc(p.name)}</strong>${(p.specs || []).length ? '<button class="lk" data-go="d-spec">Details</button>' : ''}<button class="lk" data-go="d-terms">Export terms</button>${this.addBtn(p, 'btn')}</div></div>
    <section class="phero on-g t-${th}"><nav class="crumb" aria-label="Breadcrumb"><a href="products">Products</a>${p.category ? ` / <a href="category/${encodeURIComponent(slug(p.category))}">${esc(p.category)}</a>` : ''}</nav><h1>${esc(p.name)}</h1><p class="tag">${esc(p.tagline)}</p><div class="acts">${this.addBtn(p, 'btn')}<button class="btn line" data-go="d-terms">Export terms</button></div>
      <div class="stage ${this.shape(p, ph)}" id="stage"><span class="glow"></span>${this.img(ph, p.name, false).replace('<img', '<img class="main" id="main-ph"')}</div>
      ${phs.length > 1 ? `<div class="thumbs">${phs.map((f, i) => `<button data-ph="${i}" aria-pressed="${i === 0}" aria-label="Photo ${i + 1} of ${phs.length}">${this.img(f, `${p.name}, photo ${i + 1}`)}</button>`).join('')}</div>` : ''}
      ${p.sample ? '<p class="smp" style="padding-bottom:20px">Sample product. Details below are examples.</p>' : ''}</section>
    ${band ? `<section class="band" data-band><div>${this.img(band, `${p.name}, close view`)}</div></section>` : ''}
    ${p.description ? '<section class="desc"><p class="words" id="desc"></p></section>' : ''}
    ${(p.highlights || []).length ? `<section class="wrap his">${p.highlights.map(h => `<div><h3>${esc(h[0])}</h3><p>${esc(h[1])}</p></div>`).join('')}</section>` : ''}
    ${(p.specs || []).length ? `<section class="spec" id="d-spec"><div class="wrap"><h2>Details</h2><dl>${p.specs.map(s => `<div><dt>${esc(s[0])}</dt><dd>${esc(s[1])}</dd></div>`).join('')}</dl></div></section>` : ''}
    <section class="terms" id="d-terms"><div class="wrap"><h2>Export terms</h2><dl>${terms.map(s => `<div><dt>${s[0]}</dt><dd>${esc(s[1])}</dd></div>`).join('')}</dl><div class="qty inv">${this.stepper(p, this.inq[p.id] || +t.min || 100)}<span>${esc(unit)}</span>${this.addBtn(p, 'btn')}<a class="more" style="color:#fff" href="inquiry">Open inquiry list</a></div></div></section>
    ${more.length ? `<section class="shelf"><div class="wrap head"><h2>More products</h2><a class="more" href="products">Browse all products</a></div><div class="rail" tabindex="0" aria-label="More products, scroll sideways">${more.map(x => this.card(x)).join('')}</div></section>` : ''}`;
    if (p.description) this.words($('desc'), p.description);
    v.querySelectorAll('[data-ph]').forEach(b => b.onclick = () => {
      const f = phs[+b.dataset.ph], go = () => { $('stage').className = 'stage ' + this.shape(p, f); $('main-ph').src = Store.url(f) };
      v.querySelectorAll('[data-ph]').forEach(x => x.setAttribute('aria-pressed', x === b)); calm ? go() : $('main-ph').animate([{ opacity: 1 }, { opacity: 0 }], 160).finished.then(() => { go(); $('main-ph').animate([{ opacity: 0, scale: .97 }, { opacity: 1, scale: 1 }], { duration: 420, easing: 'cubic-bezier(.2,.7,.2,1)' }) });
    });
  },
  stepper(p, n) { return `<span class="stp"><button data-st="-1" data-id="${esc(p.id)}" aria-label="Fewer">−</button><input id="q-${esc(p.id)}" data-qty="${esc(p.id)}" type="number" min="1" inputmode="numeric" value="${+n || 1}" aria-label="Quantity of ${esc(p.name)}"><button data-st="1" data-id="${esc(p.id)}" aria-label="More">+</button></span>` },

  // ---- inquiry
  items() { return Object.keys(this.inq).map(i => Store.find(i)).filter(Boolean) },
  message() {
    const f = this.form, l = this.items();
    return [`Hello Bengal Heritage Export,`, '', 'Please send a quotation for:', ...l.map(p => `- ${p.name}: ${this.inq[p.id]} ${p.trade?.unit || 'pcs'}`), '', f.dest && `Ship to: ${f.dest}`, f.note && `Notes: ${f.note}`, (f.dest || f.note) && '', f.name && `${f.name}${f.company ? ', ' + f.company : ''}`, !f.name && f.company, f.mail && f.mail].filter(x => x === '' || x).join('\n').trim();
  },
  inquiry(v) {
    const l = this.items(), f = this.form;
    if (!l.length) { v.innerHTML = `<div class="wrap inq"><h1>Your inquiry</h1>${Store.state === 'loading' ? this.state() : '<div class="state"><b>Your list is empty</b><p>Add products to get one quotation for all of them.</p><a class="btn" href="products">See products</a></div>'}</div>`; return }
    v.innerHTML = `<div class="wrap inq"><h1>Your inquiry</h1><div class="duo"><div>${l.map(p => `<div class="ln"><span class="th on-g t-${this.theme(p)} ${this.shape(p, p.photos?.[0])}">${this.img(p.photos?.[0])}</span><div><a href="products/${esc(p.id)}">${esc(p.name)}</a><br><button class="rm" data-rm="${esc(p.id)}">Remove</button></div><span>${this.stepper(p, this.inq[p.id])} <small>${esc(p.trade?.unit || 'pcs')}</small></span></div>`).join('')}</div>
    <form class="send" id="send"><h2>Where should we reply?</h2><div class="row2"><label class="fld" for="f-name">Name<input id="f-name" data-f="name" autocomplete="name" value="${esc(f.name)}"></label><label class="fld" for="f-company">Company<input id="f-company" data-f="company" autocomplete="organization" value="${esc(f.company)}"></label></div><label class="fld" for="f-mail">Email<input id="f-mail" data-f="mail" type="email" autocomplete="email" value="${esc(f.mail)}"></label><label class="fld" for="f-dest">Destination port or city<input id="f-dest" data-f="dest" value="${esc(f.dest)}"></label><label class="fld" for="f-note">Anything else<textarea id="f-note" data-f="note" rows="2">${esc(f.note)}</textarea></label><p class="fld">Your message</p><pre id="msg"></pre><div class="acts" id="ways"></div></form></div></div>`;
    $('send').onsubmit = e => e.preventDefault();
    $('send').oninput = e => { const k = e.target.dataset.f; if (k) { this.form[k] = e.target.value; keep.set('bhe-form', this.form); this.ways() } }; this.ways();
  },
  ways() {
    if (!$('msg')) return; const m = this.message(), s = Store.site, w = String(s.whatsapp || '').replace(/\D/g, ''), e = encodeURIComponent; $('msg').textContent = m;
    $('ways').innerHTML = `${w ? `<a class="btn" target="_blank" rel="noopener" href="https://wa.me/${w}?text=${e(m)}">Send on WhatsApp</a>` : ''}${s.email ? `<a class="btn ${w ? 'line' : ''}" href="mailto:${esc(s.email)}?subject=${e('Product inquiry')}&amp;body=${esc(e(m))}">Send by email</a>` : ''}<button type="button" class="btn ${w || s.email ? 'line' : ''}" id="copy">Copy message</button>${s.email ? `<p style="flex-basis:100%;color:var(--mute);font-size:15px">Or paste it into an email to ${esc(s.email)}</p>` : ''}${!w && !s.email && Store.canEdit ? '<p style="flex-basis:100%;color:var(--mute);font-size:15px">Buyers can only copy this until you <a href="manage" data-tab="site">add your email or WhatsApp</a>.</p>' : ''}`;
    $('copy').onclick = () => navigator.clipboard.writeText(m).then(() => toast('Message copied'), () => { getSelection().selectAllChildren($('msg')); toast('Select and copy the message') });
  },
  setQty(id, n, quiet) { n = Math.max(1, Math.round(+n || 1)); if (this.inq[id]) { this.inq[id] = n; this.saved(); if (this.page === 'inquiry') this.ways() } if (!quiet) document.querySelectorAll(`[data-qty="${CSS.escape(id)}"]`).forEach(i => i.value = n) },
  toggle(id, from) {
    const p = Store.find(id); if (!p) return; const on = !this.inq[id];
    if (on) { const i = document.querySelector(`[data-qty="${CSS.escape(id)}"]`); this.inq[id] = Math.max(1, Math.round(+(i?.value || p.trade?.min) || 100)); this.fly(p, from) } else delete this.inq[id];
    this.saved(); this.marks();
  },
  saved() { keep.set('bhe-inquiry', this.inq); this.count() },
  count() { const n = this.items().length; $('bag-n').textContent = n; $('bag-n').hidden = !n; $('bag').setAttribute('aria-label', `Inquiry list, ${n} product${n === 1 ? '' : 's'}`) },
  marks() {
    document.querySelectorAll('[data-add]').forEach(b => { const p = Store.find(b.dataset.add), on = !!this.inq[b.dataset.add]; if ('words' in b.dataset) b.textContent = on ? 'Added to inquiry' : 'Add to inquiry'; else { b.innerHTML = on ? this.tick : this.plus; b.setAttribute('aria-label', `${on ? 'Remove from' : 'Add to'} inquiry: ${p?.name || ''}`) } b.setAttribute('aria-pressed', on) }); if (this.page === 'home') this.pick();
  },
  fly(p, from) {
    if (calm || !from) return; const s = (from.closest('[data-pid],li,.phero')?.querySelector('.pic img,.shot img,.th img,.main') || from).getBoundingClientRect(), e = $('bag').getBoundingClientRect(); if (!p.photos?.[0]) return;
    const w = Math.min(150, s.width), m = Object.assign(new Image(), { src: Store.url(p.photos[0]), className: 'fly' }), x = s.left + s.width / 2 - w / 2, y = Math.max(60, s.top + s.height / 2 - w / 2); Object.assign(m.style, { width: w + 'px', height: w + 'px', left: x + 'px', top: y + 'px' }); document.body.append(m);
    const dx = e.left + 22 - x - w / 2, dy = e.top + 22 - y - w / 2;
    m.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${dx * .5}px,${dy * .85}px) scale(.55)`, opacity: 1, offset: .55 }, { transform: `translate(${dx}px,${dy}px) scale(.1)`, opacity: .5 }], { duration: 720, easing: 'cubic-bezier(.4,0,.2,1)' }).finished.then(() => { m.remove(); $('bag').animate([{ transform: 'scale(1)' }, { transform: 'scale(1.24)' }, { transform: 'scale(1)' }], { duration: 320, easing: 'ease-out' }) });
  },

  // ---- scroll-linked motion
  scan() { this.sc = [...document.querySelectorAll('[data-scrub]')]; this.bn = [...document.querySelectorAll('[data-band]')]; this.wd = [...document.querySelectorAll('.words.live')]; this.move() },
  move() {
    const h = innerHeight, c = v => Math.min(1, Math.max(0, v)); if (calm) return;
    for (const e of this.sc || []) { const r = e.getBoundingClientRect(); if (r.bottom > -200 && r.top < h + 200) { const v = c((h - r.top) / (h * .8)); e.style.setProperty('--p', (1 - (1 - v) ** 2.500).toFixed(4)) } }
    for (const e of this.bn || []) { const r = e.getBoundingClientRect(); e.style.setProperty('--p', c((h * .75 - r.top) / (h * .8)).toFixed(4)) }
    for (const e of this.wd || []) { const r = e.getBoundingClientRect(), v = c((h * .82 - r.top) / (r.height + h * .30)), k = e.children, n = Math.round(v * k.length); for (let i = 0; i < k.length; i++) k[i].classList.toggle('on', i < n) }
    const s = $('stage'); if (s) s.style.setProperty('--q', c(scrollY / h).toFixed(4));
  },

  // ---- footer
  contact() {
    const s = Store.site, w = String(s.whatsapp || '').replace(/\D/g, ''), r = [];
    if (s.email) r.push(`<p><a href="mailto:${esc(s.email)}">${esc(s.email)}</a></p>`); if (w) r.push(`<p><a target="_blank" rel="noopener" href="https://wa.me/${w}">WhatsApp ${esc(s.whatsapp)}</a></p>`); if (s.phone) r.push(`<p>${esc(s.phone)}</p>`); if (s.address) r.push(`<p style="white-space:pre-line">${esc(s.address)}</p>`);
    $('contact-body').innerHTML = r.join('') || (Store.canEdit ? '<p><a href="manage" data-tab="site">Add your email, WhatsApp and address</a></p>' : '<p>Bangladesh</p>'); this.words($('say'), s.statement || SAY); $('fine').textContent = `© ${new Date().getFullYear()} Bengal Heritage Export`; this.ways(); this.scan();
  },

  // ---- routing
  parse() {
    const p = decodeURIComponent(location.pathname.slice(BASE.length)).replace(/\/$/, ''), [a, b] = [p.split('/')[0], p.slice(p.indexOf('/') + 1)];
    if (!p) return ['home', location.hash.slice(1)]; if (a === 'products' && b !== a) return ['product', b]; if (['products', 'inquiry', 'manage'].includes(p)) return [p, 'All'];
    if (a === 'category') { const c = [...new Set(Store.products.map(x => x.category))].find(x => x && slug(x) === b); if (c) return ['products', c] } return ['missing'];
  },
  // Same wording as index.php, for visitors who move between pages without a reload.
  meta(pg, arg) {
    const p = pg === 'product' && Store.find(arg), s = Store.site, t = p ? p.seo?.title || this.autoTitle(p) : pg === 'products' ? (arg === 'All' ? 'Products for export from Bangladesh' : `${arg} products from Bangladesh`) + SUFFIX : pg === 'home' ? s.seoTitle || HOME_TITLE : ({ inquiry: 'Your inquiry', manage: 'Manage' }[pg] || 'Page not found') + SUFFIX;
    document.title = t; const set = (q, k, v) => document.querySelector(q)?.setAttribute(k, v); if (p) set('meta[name=description]', 'content', p.seo?.desc || this.autoDesc(p)); set('link[rel=canonical]', 'href', location.origin + location.pathname);
  },
  autoTitle: p => `${p.name || 'Product name'} wholesale from Bangladesh${SUFFIX}`,
  autoDesc(p) { const v = [p.tagline, p.description, p.trade?.moq && `Minimum order ${p.trade.moq}.`].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim(), c = [...v]; return c.length <= 158 ? v : c.slice(0, 157).join('').replace(/\s+\S*$/, '').replace(/[ ,.;:]+$/, '') + '…' },
  paint() {
    const [pg, arg] = this.parse(), v = $('view'); this.page = pg; $('home').hidden = pg !== 'home'; v.hidden = pg === 'home'; Hero.show(pg === 'home');
    document.querySelectorAll('[data-nav]').forEach(a => a.dataset.nav === pg || (pg === 'product' && a.dataset.nav === 'products') ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    if (pg === 'home') v.innerHTML = ''; else if (pg === 'missing') v.innerHTML = '<div class="wrap" style="padding-block:60px"><div class="state"><b>This page is not here</b><p>The product may have been removed.</p><a class="btn" href="products">See all products</a></div></div>'; else if (pg === 'products') { this.cat = arg; this.catalogue(v) } else if (pg === 'product') this.product(v, arg); else if (pg === 'inquiry') this.inquiry(v); else Manage.page(v);
    this.meta(pg, arg); this.scan();
  },
  go(fresh) {
    const [pg, arg] = this.parse(), key = location.pathname + location.hash, same = this.lastPage === 'products' && pg === 'products', y = scrollY; if (fresh && pg === 'products' && !same) this.q = '';
    const go = () => {
      this.paint(); const a = pg === 'home' && arg && $(arg);
      if (a) a.scrollIntoView(); else scrollTo(0, fresh ? (same ? Math.min(y, document.querySelector('.bar').offsetTop - 52) : 0) : this.pos[key] || 0); Hero.snap(); this.move();
    };
    const im = pg === 'product' && this.clicked; this.clicked = null; document.querySelectorAll('[style*="view-transition-name"]').forEach(e => e.style.viewTransitionName = '');
    if (!document.startViewTransition || calm || this.last === undefined || (this.lastPage === 'home' && pg === 'home')) go();
    else { if (im) im.style.viewTransitionName = 'photo'; const t = document.startViewTransition(() => { if (im) im.style.viewTransitionName = ''; go(); if (im && $('main-ph')) $('main-ph').style.viewTransitionName = 'photo' }); t.ready.catch(() => {}); t.finished.finally(() => { if ($('main-ph')) $('main-ph').style.viewTransitionName = '' }).catch(() => {}) }
    this.last = key; this.lastPage = pg;
  }
};
function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('up'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('up'), 2600) }
