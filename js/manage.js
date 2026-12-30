// Manage screen: upload products, edit them, set contact details. Admin only:
// api.php checks the login on every change, whatever this page shows.
const Manage = {
  tab: 'list', edit: null, busy: false,
  blank: () => ({ id: '', name: '', category: '', tagline: '', description: '', theme: 'mist', featured: false, photos: [], highlights: [['', '']], specs: [['Material', ''], ['Size', ''], ['Weight', '']], trade: {}, seo: {} }),
  page(v) {
    if (!Store.canEdit) { Store.checking ? v.innerHTML = '<div class="wrap" style="padding-block:60px"><div class="state load"><b>Opening</b></div></div>' : this.login(v); return }
    v.innerHTML = '<div class="wrap mg" id="mg"></div>'; this.edit ? this.editor() : this.tab === 'site' ? this.site() : this.list();
  },
  top(h, b = '') { return `<div class="mtop"><h1>${h}</h1>${b}<button class="sm" data-out>Log out</button></div>` },
  tabs() { return `<div class="tabs"><button class="chip" data-tab="list" aria-pressed="${this.tab === 'list'}">Products</button><button class="chip" data-tab="site" aria-pressed="${this.tab === 'site'}">Contact and text</button></div>` },

  // ---- admin login
  login(v) {
    v.innerHTML = `<div class="wrap mg"><form id="lf" class="login"><h1>Admin login</h1><p>Only the admin can add, edit or delete products.</p><label class="fld" for="l-user">User name<input id="l-user" autocomplete="username" autocapitalize="none" required></label><label class="fld" for="l-pass">Password<input id="l-pass" type="password" autocomplete="current-password" required></label><button class="btn">Log in</button><p class="err" id="lerr" role="alert"></p></form></div>`;
    $('lf').onsubmit = async e => { e.preventDefault(); const b = e.target.querySelector('.btn'); b.disabled = true; $('lerr').textContent = ''; try { await Store.login($('l-user').value, $('l-pass').value); this.page($('view')); scrollTo(0, 0) } catch (x) { if ($('lerr')) { $('lerr').textContent = x.message; b.disabled = false; $('l-pass').select() } } };
  },

  // ---- list
  list() {
    const live = Store.products, all = [...live.map(p => [p, 1]), ...Store.drafts.map(p => [p, 0])], smp = all.filter(x => x[0].sample).length;
    $('mg').innerHTML = this.top('Manage products', '<button class="btn" id="new">Add product</button>') + this.tabs() +
      (smp ? `<div class="note"><span>${smp} sample product${smp > 1 ? 's are' : ' is'} on the site. Remove ${smp > 1 ? 'them' : 'it'} when your own are ready.</span><button class="sm" id="nosmp">Remove samples</button></div>` : '') +
      (all.length ? `<ul class="pl">${all.map(([p, on], i) => `<li><span class="mv"><button data-mv="-1" data-id="${esc(p.id)}" ${!on || i === 0 ? 'disabled' : ''} aria-label="Move ${esc(p.name)} up">▲</button><button data-mv="1" data-id="${esc(p.id)}" ${!on || i >= live.length - 1 ? 'disabled' : ''} aria-label="Move ${esc(p.name)} down">▼</button></span><span class="th on-g t-${App.theme(p)} ${App.shape(p, p.photos?.[0])}">${App.img(p.photos?.[0])}</span><span><b>${esc(p.name) || 'Untitled'}</b><small>${esc(p.category)}${p.featured ? `${p.category ? ', ' : ''}featured on home page` : ''}${p.sample ? ' (sample)' : ''}</small></span><span class="st ${on ? '' : 'd'}">${on ? 'Published' : 'Draft'}</span><button class="sm" data-ed="${esc(p.id)}">Edit</button></li>`).join('')}</ul>` : '<div class="state"><b>No products yet</b><p>Add a photo, a name and the details buyers ask for.</p></div>');
    $('new').onclick = () => { this.edit = this.blank(); this.editor(); scrollTo(0, 0) };
    if ($('nosmp')) $('nosmp').onclick = e => this.sure(e.target, 'Delete all samples', async () => { for (const [p] of all.filter(x => x[0].sample)) await Store.remove(p); toast('Samples removed') });
  },
  sure(b, t, fn) { if (b.dataset.ok) { b.disabled = true; fn().catch(e => { b.disabled = false; toast(this.why(e)) }); return } const o = b.textContent; b.dataset.ok = 1; b.textContent = t; b.classList.add('red', 'go'); setTimeout(() => { if (b.isConnected && !b.disabled) { delete b.dataset.ok; b.textContent = o; b.classList.remove('go'); if (b.id !== 'del') b.classList.remove('red') } }, 4000) },
  why(e) { return e?.message || 'That did not save. Try again.' },
  async move(id, d) {
    const l = Store.products.map(p => p.id), i = l.indexOf(id), j = i + d; if (i < 0 || !l[j] || this.busy) return; this.busy = true;
    [l[i], l[j]] = [l[j], l[i]]; try { await Store.reorder(l) } catch (e) { toast(this.why(e)) } this.busy = false;
  },

  // ---- contact and text
  site() {
    const s = Store.site; $('mg').innerHTML = this.top('Contact and text') + this.tabs() + `<form id="sf" style="max-width:620px"><label class="fld" for="s-email">Email for inquiries<input id="s-email" type="email" value="${esc(s.email)}" placeholder="export@yourcompany.com"></label><label class="fld" for="s-wa">WhatsApp number<small>With country code. Buyers get a “Send on WhatsApp” button.</small><input id="s-wa" inputmode="tel" value="${esc(s.whatsapp)}" placeholder="+880 1XXX XXXXXX"></label><label class="fld" for="s-ph">Phone<input id="s-ph" inputmode="tel" value="${esc(s.phone)}"></label><label class="fld" for="s-ad">Address<textarea id="s-ad" rows="3">${esc(s.address)}</textarea></label><label class="fld" for="s-st">Home page statement<small>The large text that lights up word by word.</small><textarea id="s-st" rows="4">${esc(s.statement || SAY)}</textarea></label><h2 class="sh">Google</h2><label class="fld" for="s-gt">Home page title<small>Best under 60 characters.</small><input id="s-gt" value="${esc(s.seoTitle)}" placeholder="${esc(HOME_TITLE)}"></label><label class="fld" for="s-gd">Home page description<small>What you sell and to whom, under 155 characters.</small><textarea id="s-gd" rows="3">${esc(s.seoDesc)}</textarea></label><label class="fld" for="s-gv">Search Console verification code<small>Google gives you this when you add the site (HTML tag method). Leave empty to keep the saved one.</small><input id="s-gv" autocomplete="off" placeholder="${s.google ? 'Saved' : ''}"></label><button class="btn">Save</button><p class="err" id="serr" role="alert"></p></form>`;
    $('sf').onsubmit = async e => { e.preventDefault(); const g = i => $(i).value.trim(), w = g('s-wa'); if (w && w.replace(/\D/g, '').length < 8) { $('serr').textContent = 'Enter the WhatsApp number with its country code.'; return } const b = e.target.querySelector('.btn'); b.disabled = true; try { await Store.saveSite({ email: g('s-email'), whatsapp: w, phone: g('s-ph'), address: g('s-ad'), statement: g('s-st'), seoTitle: g('s-gt'), seoDesc: g('s-gd'), google: g('s-gv') || Store.site.google || '' }); toast('Saved') } catch (x) { $('serr').textContent = this.why(x) } b.disabled = false };
  },

  // ---- product editor
  open(id) { const p = Store.find(id); if (!p) return; this.edit = { ...this.blank(), ...JSON.parse(JSON.stringify(p)) }; for (const k of ['highlights', 'specs']) if (!this.edit[k]?.length) this.edit[k] = [['', '']]; this.editor(); scrollTo(0, 0) },
  editor() {
    const p = this.edit, t = p.trade || (p.trade = {}); p.seo = Array.isArray(p.seo) || !p.seo ? {} : p.seo; const live = Store.products.some(x => x.id === p.id), cats = [...new Set([...Store.products, ...Store.drafts].map(x => x.category).filter(Boolean))];
    const f = (id, l, v, o = {}) => `<label class="fld" for="${id}">${l}${o.h ? `<small>${o.h}</small>` : ''}${o.r ? `<textarea id="${id}" rows="${o.r}" data-k="${o.k}">${esc(v)}</textarea>` : `<input id="${id}" data-k="${o.k}" value="${esc(v)}" placeholder="${esc(o.p || '')}" ${o.a || ''}>`}</label>`;
    $('mg').innerHTML = this.top(p.id ? 'Edit product' : 'Add product', '<button class="sm" id="back">Back to list</button>') + `<div class="ed"><form id="ef">
      <fieldset><legend>Photos</legend><div class="phs" id="phs"></div><label class="drop" id="drop"><input type="file" id="file" accept="image/*" multiple><b>Upload photos</b><span>Drop them here or choose from your device. The first photo is the cover.</span></label></fieldset>
      <fieldset><legend>Basics</legend>${f('e-name', 'Name', p.name, { k: 'name', p: 'Bamboo storage basket' })}<div class="row2">${f('e-cat', 'Category', p.category, { k: 'category', a: 'list="cats"', p: 'Bamboo and cane' })}<datalist id="cats">${cats.map(c => `<option value="${esc(c)}">`).join('')}</datalist>${f('e-tag', 'Short line', p.tagline, { k: 'tagline', p: 'Light, strong, easy to stack.' })}</div>${f('e-desc', 'Description', p.description, { k: 'description', r: 4, h: 'Two or three sentences. Shown large on the product page.' })}</fieldset>
      <fieldset><legend>Look</legend><div class="thm">${Object.entries(THEMES).map(([k, n]) => `<label class="t-${k}"><input type="radio" name="theme" value="${k}" ${App.theme(p) === k ? 'checked' : ''}><i></i>${n}</label>`).join('')}</div><label class="sw" style="margin-top:16px"><input type="checkbox" id="e-feat" ${p.featured ? 'checked' : ''}>Feature on the home page</label></fieldset>
      <fieldset><legend>Highlights</legend><div id="highlights"></div><button type="button" class="sm" data-row="highlights">Add highlight</button></fieldset>
      <fieldset><legend>Details</legend><div id="specs"></div><button type="button" class="sm" data-row="specs">Add detail</button></fieldset>
      <fieldset><legend>Export terms</legend><div class="row2">${f('t-price', 'Price', t.price, { k: 'trade.price', p: 'On request' })}${f('t-moq', 'Minimum order', t.moq, { k: 'trade.moq', p: '200 pcs' })}${f('t-lead', 'Lead time', t.lead, { k: 'trade.lead', p: '30 days' })}${f('t-pack', 'Packing', t.packing, { k: 'trade.packing', p: '20 per carton' })}${f('t-hs', 'HS code', t.hs, { k: 'trade.hs' })}${f('t-port', 'Ships from', t.port, { k: 'trade.port', p: 'Chattogram' })}${f('t-unit', 'Sold by', t.unit, { k: 'trade.unit', p: 'pcs' })}${f('t-min', 'Starting quantity', t.min, { k: 'trade.min', p: '200', a: 'type="number" min="1"' })}</div></fieldset>
      <fieldset><legend>Google</legend><div class="gs" id="gs"></div>${f('g-title', 'Title', p.seo.title, { k: 'seo.title', h: 'Leave empty to use the one shown above. Best under 60 characters.' })}${f('g-desc', 'Description', p.seo.desc, { k: 'seo.desc', r: 3, h: 'Leave empty to use the one shown above. Best under 155 characters.' })}</fieldset>
      </form><div class="side"><div id="prev"></div><div class="acts"><button class="btn" id="pub">${live ? 'Save changes' : 'Publish'}</button><button class="btn line" id="dr">${live ? 'Move to drafts' : 'Save as draft'}</button></div>${p.id ? '<button class="sm red" id="del" style="margin-top:12px">Delete product</button>' : ''}<p class="err" id="eerr" role="alert"></p><p>${live ? 'Changes go live as soon as you save.' : 'Only the admin can see drafts.'}</p></div></div>`;
    this.photos(); this.rows('highlights'); this.rows('specs'); this.preview();
    const ef = $('ef'); ef.onsubmit = e => e.preventDefault();
    ef.oninput = e => { const k = e.target.dataset.k; if (k) { const [a, b] = k.split('.'); b ? p[a][b] = e.target.value : p[a] = e.target.value } else if (e.target.name === 'theme') p.theme = e.target.value; else if (e.target.id === 'e-feat') p.featured = e.target.checked; else if (e.target.dataset.r) { const [l, i, c] = e.target.dataset.r.split('.'); p[l][i][c] = e.target.value } if (e.target.id !== 'file') this.preview() };
    $('file').onchange = e => { this.upload([...e.target.files]); e.target.value = '' };
    const d = $('drop'); for (const n of ['dragover', 'dragenter']) d.addEventListener(n, e => { e.preventDefault(); d.classList.add('over') }); d.addEventListener('dragleave', () => d.classList.remove('over')); d.addEventListener('drop', e => { e.preventDefault(); d.classList.remove('over'); this.upload([...e.dataTransfer.files]) });
    $('back').onclick = () => { this.edit = null; this.list(); scrollTo(0, 0) }; $('pub').onclick = () => this.save(true); $('dr').onclick = () => this.save(false);
    if ($('del')) $('del').onclick = e => this.sure(e.target, 'Delete for good', async () => { await Store.remove(p); this.edit = null; toast('Product deleted'); this.page($('view')) });
  },
  preview() { const p = this.edit; $('prev').innerHTML = App.card({ ...p, id: p.id || 'new', name: p.name || 'Product name', tagline: p.tagline || '' }); $('prev').querySelector('.hit').removeAttribute('href'); $('prev').querySelector('.add').remove(); this.snippet(p) },
  id(p) { if (p.id) return p.id; const b = p.name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-$/, '') || 'product'; let i = b, n = 2; while (Store.find(i)) i = `${b}-${n++}`; return i },
  snippet(p) { $('gs').innerHTML = `<small>${esc(location.host + BASE + 'products/' + this.id(p))}</small><b>${esc(p.seo.title || App.autoTitle(p))}</b><span>${esc(p.seo.desc || App.autoDesc(p) || 'Write a short line and a description to fill this in.')}</span>` },
  rows(l) { const ph = l === 'specs' ? ['Material', 'Seasoned bamboo'] : ['Stacks flat', 'One sentence about why it matters.']; $(l).innerHTML = this.edit[l].map((r, i) => `<div class="rowx"><input id="${l}-${i}-0" data-r="${l}.${i}.0" value="${esc(r[0])}" placeholder="${i ? '' : ph[0]}" aria-label="Title"><input id="${l}-${i}-1" data-r="${l}.${i}.1" value="${esc(r[1])}" placeholder="${i ? '' : ph[1]}" aria-label="Text"><button type="button" data-del="${l}.${i}" aria-label="Remove row">×</button></div>`).join('') },
  photos() { const p = this.edit; $('phs').innerHTML = p.photos.map((f, i) => `<div class="ph ${f.fit === 'whole' ? '' : 'fill'}"><div class="im">${App.img(f)}</div><span class="cv">${i ? `Photo ${i + 1}` : 'Cover'}</span><div class="tl">${i ? `<button type="button" data-pa="front.${i}">Make cover</button>` : `<button type="button" data-pa="fit.${i}">${f.fit === 'whole' ? 'Fill tile' : 'Show whole'}</button>`}<button type="button" data-pa="rm.${i}" aria-label="Remove photo ${i + 1}">Remove</button></div></div>`).join('') + (this.up ? `<div class="ph"><div class="im">Uploading ${this.up}</div></div>` : '') },
  async upload(files) {
    files = files.filter(f => /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif)$/i.test(f.name)); if (!files.length) return; const p = this.edit, er = $('eerr'); er.textContent = '';
    if (!Store.assets) { er.textContent = 'Photo upload is not available for this account.'; return } this.up = (this.up || 0) + files.length;
    for (const f of files) { this.edit === p && $('phs') && this.photos(); try { p.photos.push(await Store.addPhoto(f)) } catch (e) { if ($('eerr')) $('eerr').textContent = this.why(e) } this.up-- }
    if (this.edit === p && $('phs')) { this.photos(); this.preview() }
  },
  async save(pub) {
    const p = this.edit, er = $('eerr'); er.textContent = ''; if (this.up) { er.textContent = 'Wait for the photos to finish uploading.'; return } if (!p.name.trim()) { er.textContent = 'Give the product a name.'; $('e-name').focus(); return } if (pub && !p.photos.length) { er.textContent = 'Add at least one photo before publishing.'; return }
    const clean = a => a.map(r => [r[0].trim(), r[1].trim()]).filter(r => r[0] && r[1]), d = JSON.parse(JSON.stringify(p)); d.name = d.name.trim(); d.category = d.category.trim(); d.highlights = clean(d.highlights); d.specs = clean(d.specs); delete d.updatedAt;
    d.id = this.id(d); if (d.order == null) d.order = Math.max(-1, ...Store.products.map(x => x.order ?? 0)) + 1;
    $('pub').disabled = $('dr').disabled = true;
    try { await Store.save(d, pub); this.edit = null; toast(pub ? 'Published' : 'Saved as draft'); this.tab = 'list'; this.page($('view')); scrollTo(0, 0) } catch (e) { er.textContent = this.why(e); $('pub').disabled = $('dr').disabled = false }
  },
  click(e) {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset, p = this.edit;
    if ('out' in d) { this.edit = null; Store.logout().then(() => { history.pushState(null, '', BASE); App.go(true); toast('Logged out') }, x => toast(x.message)) } else if (d.tab) { this.tab = d.tab; this.edit = null; this.page($('view')) } else if (d.ed) this.open(d.ed); else if (d.mv) this.move(d.id, +d.mv);
    else if (d.row) { p[d.row].push(['', '']); this.rows(d.row); $(`${d.row}-${p[d.row].length - 1}-0`).focus() } else if (d.del) { const [l, i] = d.del.split('.'); p[l].splice(+i, 1); this.rows(l) }
    else if (d.pa) { const [a, i] = d.pa.split('.'), f = p.photos[+i]; if (a === 'rm') p.photos.splice(+i, 1); else if (a === 'front') { p.photos.splice(+i, 1); p.photos.unshift(f) } else f.fit = f.fit === 'whole' ? 'fill' : 'whole'; this.photos(); this.preview() }
  }
};
