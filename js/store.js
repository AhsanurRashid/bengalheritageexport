// Data layer for your own server. The page talks to api.php and to nothing else.
// The server decides who is admin: hiding buttons here is only for looks.
const Store = {
  state: 'loading', products: [], drafts: [], site: {}, canEdit: false, assets: null, db: null, token: '', subs: [],
  outText: ['The products could not load', 'Check your connection and reload the page.'],
  on(fn) { this.subs.push(fn) },
  tell(what) { this.subs.forEach(f => f(what)) },
  url(ph) { return ph && ph.id ? 'uploads/' + encodeURIComponent(ph.id) : '' },
  find(id) { return this.products.find(p => p.id === id) || (this.canEdit && this.drafts.find(p => p.id === id)) || null },
  sort(l) { return [...l].sort((a, b) => (a.order ?? 1e9) - (b.order ?? 1e9) || String(a.name).localeCompare(String(b.name))) },

  async call(a, data) {
    const form = data instanceof FormData, r = await fetch('api.php?a=' + a, data === undefined ? { credentials: 'same-origin' } : { method: 'POST', credentials: 'same-origin', headers: { 'X-Admin-Token': this.token, ...(form ? {} : { 'Content-Type': 'application/json' }) }, body: form ? data : JSON.stringify(data) }).catch(() => { throw new Error('The connection dropped. Try again.') });
    const j = await r.json().catch(() => null);
    if (!r.ok || !j) { if (r.status === 401 && a !== 'login' && this.canEdit) { this.canEdit = false; this.db = this.assets = null; this.tell('rights') } throw new Error(j?.error || 'The server did not answer. Try again.') }
    return j;
  },
  async refresh() {
    const j = await this.call('state'), was = this.canEdit;
    this.products = this.sort(j.products); this.drafts = this.sort(j.drafts || []); this.site = j.site || {}; this.token = j.token || '';
    this.canEdit = !!j.admin; this.db = this.canEdit ? true : null; this.assets = this.canEdit ? { delete: id => this.call('delphoto', { id }) } : null; this.state = 'ready';
    if (was !== this.canEdit) this.tell('rights'); this.tell('site'); this.tell('products');
  },
  // The page arrives with its products inside it, so visitors never wait for a second request.
  boot() {
    const d = JSON.parse(document.getElementById('boot').textContent); this.products = this.sort(d.products); this.site = d.site; this.state = 'ready'; this.checking = d.admin;
  },
  async start() { if (this.checking) { try { await this.refresh() } catch {} this.checking = false; this.tell('rights') } },
  async login(user, password) { await this.call('login', { user, password }); await this.refresh() },
  async logout() { await this.call('logout', {}); await this.refresh() },

  async save(p, publish) {
    const old = this.find(p.id), og = await this.sharePhoto(p).catch(() => null); if (og) p.og = og;
    await this.call('save', { product: p, publish, fresh: !old });
    if (old) await this.tidy([...(old.photos || []).filter(o => !(p.photos || []).some(n => n.id === o.id)), ...(old.og && old.og !== p.og ? [{ id: old.og }] : [])]); await this.refresh();
  },
  async remove(p) { await this.call('remove', { id: p.id }); await this.tidy([...(p.photos || []), ...(p.og ? [{ id: p.og }] : [])]); await this.refresh() },
  // The server keeps any photo that another product still uses.
  tidy(photos) { return Promise.all(photos.map(f => this.assets?.delete(f.id).catch(() => {}))) },
  async reorder(ids) { await this.call('order', { ids }); await this.refresh() },
  async saveSite(d) { await this.call('site', d); await this.refresh() },

  // Makes the 1200 x 630 picture that WhatsApp, Facebook and LinkedIn show when someone shares the product link.
  async sharePhoto(p) {
    const f = p.photos?.[0]; if (!f) return null; const m = new Image(); m.src = this.url(f); await m.decode();
    const c = Object.assign(document.createElement('canvas'), { width: 1200, height: 630 }), x = c.getContext('2d');
    x.fillStyle = { white: '#ffffff', mist: '#f1f4ec', sprout: '#dcecb9', cane: '#f6e3bd', forest: '#02300a' }[p.theme] || '#f1f4ec'; x.fillRect(0, 0, 1200, 630);
    const whole = f.fit === 'whole', k = whole ? Math.min(1000 / m.naturalWidth, 570 / m.naturalHeight) : Math.max(1200 / m.naturalWidth, 630 / m.naturalHeight), w = m.naturalWidth * k, h = m.naturalHeight * k;
    if (f.bg === 'white' && p.theme !== 'forest') x.globalCompositeOperation = 'multiply';
    x.drawImage(m, (1200 - w) / 2, (630 - h) / 2, w, h);
    const fd = new FormData(); fd.append('photo', await new Promise(r => c.toBlob(r, 'image/jpeg', .86)), 'share.jpg'); return (await this.call('upload', fd)).id;
  },

  // Shrinks a photo in the browser, checks whether it is a cut-out or on white, then uploads it.
  async addPhoto(file) {
    let bmp;
    try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }) }
    catch { throw new Error(`${file.name} could not be read. Use a JPG, PNG or WebP photo.`) }
    const k = Math.min(1, 1800 / Math.max(bmp.width, bmp.height)), w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
    const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(bmp, 0, 0, w, h);
    const m = Math.max(2, Math.round(Math.min(w, h) * .02)), px = [[m, m], [w - m, m], [m, h - m], [w - m, h - m], [w >> 1, m]].map(([a, b]) => x.getImageData(Math.min(a, w - 1), Math.min(b, h - 1), 1, 1).data);
    const cut = px.filter(d => d[3] < 20).length >= 3, white = !cut && px.filter(d => Math.min(d[0], d[1], d[2]) > 236).length >= 4;
    const to = (t, q) => new Promise(r => c.toBlob(r, t, q));
    let blob = await to('image/webp', .86);
    if (!blob || blob.type !== 'image/webp') blob = await to(cut ? 'image/png' : 'image/jpeg', .88);
    const fd = new FormData(); fd.append('photo', blob, 'photo');
    const up = await this.call('upload', fd);
    return { id: up.id, w, h, fit: cut || white ? 'whole' : 'fill', bg: cut ? 'none' : white ? 'white' : 'photo' };
  }
};
