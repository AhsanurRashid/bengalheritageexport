// Events and start-up.
{
  document.addEventListener('click', e => {
    const t = e.target, a = t.closest('a[href]'), add = t.closest('[data-add]'), st = t.closest('[data-st]'), rm = t.closest('[data-rm]'), go = t.closest('[data-go]');
    if (add) { App.toggle(add.dataset.add, add); return }
    if (st) { const i = $('q-' + st.dataset.id), n = +i.value || 1, s = n >= 1000 ? 100 : n >= 100 ? 50 : n >= 20 ? 10 : 1; i.value = Math.max(1, n + s * +st.dataset.st); App.setQty(st.dataset.id, i.value, true); return }
    if (rm) { delete App.inq[rm.dataset.rm]; App.saved(); App.inquiry($('view')); return }
    if (go) { $(go.dataset.go)?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); return }
    if (a) {
      const u = new URL(a.href), ours = u.origin === location.origin && u.pathname.startsWith(BASE) && !/\.[a-z0-9]+$/i.test(u.pathname);
      if (!ours || a.target || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault();
      if (a.dataset.tab) { Manage.tab = a.dataset.tab; Manage.edit = null } const smooth = { behavior: calm ? 'auto' : 'smooth' }, there = u.pathname === location.pathname;
      if (u.hash === '#contact') { $('contact').scrollIntoView(smooth); return }
      if (there && !(a.dataset.tab && App.page === 'manage')) { u.hash && $(u.hash.slice(1)) ? $(u.hash.slice(1)).scrollIntoView(smooth) : scrollTo({ top: 0, ...smooth }); return }
      if (/\/products\/[^/]+$/.test(u.pathname)) { const im = a.closest('[data-pid]')?.querySelector('.pic img,.shot img'); if (im && im.getBoundingClientRect().top < innerHeight) App.clicked = im }
      App.pos[App.last] = scrollY; history.pushState(null, '', u.pathname + u.hash); App.go(true); return;
    }
    if (App.page === 'manage') Manage.click(e);
  });
  document.addEventListener('input', e => { const q = e.target.dataset?.qty; if (q && +e.target.value > 0) App.setQty(q, e.target.value, true) });
  history.scrollRestoration = 'manual';
  addEventListener('popstate', () => { moved(); App.go(false) });
  let q = 0; const later = () => { if (!q) q = requestAnimationFrame(() => { q = 0; if (App.page) App.pos[App.last] = scrollY; App.move() }) };
  addEventListener('scroll', later, { passive: true }); addEventListener('resize', later);
  const rail = $('rail'), step = d => rail.scrollBy({ left: d * Math.min(rail.clientWidth * .8, 700), behavior: calm ? 'auto' : 'smooth' }), ends = () => { $('rail-prev').disabled = rail.scrollLeft < 8; $('rail-next').disabled = rail.scrollLeft > rail.scrollWidth - rail.clientWidth - 8 };
  $('rail-prev').onclick = () => step(-1); $('rail-next').onclick = () => step(1); rail.addEventListener('scroll', ends, { passive: true });
  rail.addEventListener('keydown', e => { if (e.target === rail && /Arrow(Left|Right)/.test(e.key)) { e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1) } });

  Store.on(what => {
    if (what === 'rights') { $('nav-manage').hidden = !Store.canEdit; App.contact() }
    if (what === 'site') { App.contact(); if (App.page === 'manage' && Manage.tab === 'site' && !Manage.edit && !$('mg')?.contains(document.activeElement)) Manage.page($('view')) }
    if (what === 'products' || what === 'drafts' || what === 'rights') {
      $('nav-manage').hidden = !Store.canEdit; if (what === 'products') { App.home(); ends(); App.count() }
      if (App.page === 'manage') { if (!Manage.edit && Manage.tab === 'list' || !$('mg')) Manage.page($('view')) }
      else if (App.page === 'products' && what === 'products') { $('grid') && $('find') !== document.activeElement ? App.paint() : App.fill() }
      else if (App.page !== 'home' && (what !== 'rights' || !Store.find(App.parse()[1])) && !$('view').contains(document.activeElement)) App.paint();
    }
  });
  // Addresses from the first version of the site (/#p-..., /#manage) still open the right page.
  const moved = () => { const m = location.hash.match(/^#(?:p-(.+)|(products|inquiry|manage))$/); if (m && location.pathname === BASE) history.replaceState(null, '', BASE + (m[2] || 'products/' + m[1])) }; moved();
  Store.boot(); App.contact(); App.home(); App.go(true); App.count(); Store.start();
  // Warn before leaving with an unsaved product.
  addEventListener('beforeunload', e => { if (Manage.edit) e.preventDefault() });
}
