/* Header menu, search, and the project list whose projects grow in place and slide sideways. */
(() => {
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const narrow = matchMedia('(max-width: 1000px)');
const pad = n => String(n).padStart(2, '0');
const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const inOut = t => t < .5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2;
const out = t => 1 - (1 - t) ** 4;
const tween = (ms, ease, step) => new Promise(done => {
  if (calm) { step(1); return done(); }
  const t0 = performance.now();
  requestAnimationFrame(function f(now) {
    const t = Math.min(1, Math.max(0, (now - t0) / ms));
    step(ease(t));
    t < 1 ? requestAnimationFrame(f) : done();
  });
});

/* ---- Menu ---- */
const logo = $('.logo'), menu = $('.menu');
const setMenu = on => { logo.setAttribute('aria-expanded', on); menu.classList.toggle('on', on); };
$$('a', menu).forEach((a, i) => a.style.setProperty('--i', i));
logo.addEventListener('click', () => setMenu(!menu.classList.contains('on')));
menu.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });

/* ---- Project list ---- */
const grid = $('#g'), rows = () => $$('.row', grid), home = !!$('#work'), title = document.title;
const name = r => $('.side b', r).textContent, href = r => $('.cover>a', r).getAttribute('href');
const rowOf = h => rows().find(r => href(r) === h);
const pages = new Map();
const load = h => {
  if (!pages.has(h)) {
    const p = fetch(h).then(r => { if (!r.ok) throw Error(r.status); return r.text(); })
      .then(t => { const d = new DOMParser().parseFromString(t, 'text/html'); const [row, next] = $$('.row', d); return { row, next, title: d.title }; });
    p.catch(() => pages.delete(h));
    pages.set(h, p);
  }
  return pages.get(h);
};
let now = $('.row.open', grid), busy = false;

const stops = r => $$('.it', r).filter(i => i.matches('.im') || narrow.matches);
const mid = (s, i) => i.offsetLeft + i.offsetWidth / 2 - s.clientWidth / 2;
function at(r) {
  const s = $('.strip', r), list = stops(r);
  let best = 0, gap = Infinity;
  list.forEach((i, n) => { const d = Math.abs(mid(s, i) - s.scrollLeft); if (d < gap) { gap = d; best = n; } });
  return best;
}
function mark(r) {
  const n = at(r), list = stops(r), c = $('.ctl', r);
  $('.n', c).textContent = `${pad(n + 1)} / ${pad(list.length)}`;
  const [prev, next] = $$('.ar', c);
  prev.disabled = n === 0;
  next.setAttribute('aria-label', n === list.length - 1 ? 'Open next project' : 'Next picture');
  $$('.vid iframe', r).forEach(f => { if (f.closest('.it') !== list[n]) f.remove(); });
}
let slideId = 0;
function slide(r, n) {
  const s = $('.strip', r), list = stops(r);
  if (n >= list.length) { if (at(r) === list.length - 1) return follow(r); n = list.length - 1; }
  const id = ++slideId, i = list[Math.max(0, n)], from = s.scrollLeft, to = mid(s, i);
  r.want = Math.max(0, n);
  tween(850, out, t => { if (id === slideId) s.scrollLeft = from + (to - from) * t; }).then(() => { if (id === slideId) { r.want = null; mark(r); } });
}
const step = (r, d) => slide(r, (r.want ?? at(r)) + d);
function follow(r) {
  let n = r.nextElementSibling;
  while (n && n.classList.contains('off')) n = n.nextElementSibling;
  n = n || (home && rows().find(x => !x.classList.contains('off') && x !== r));
  if (n) open(n);
}
function controls(r) {
  if ($('.ctl', r)) return;
  const c = make('div', 'ctl');
  const ar = (label, d, by) => {
    const b = make('button', 'ar');
    b.type = 'button'; b.setAttribute('aria-label', label);
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
    b.addEventListener('click', () => step(r, by));
    return b;
  };
  const cl = make('button', 'cl', 'Close');
  cl.type = 'button';
  cl.addEventListener('click', leave);
  const n = make('span', 'n');
  n.setAttribute('aria-live', 'polite');
  c.append(ar('Previous picture', 'M21 12H4M11 5l-7 7 7 7', -1), ar('Next picture', 'M3 12h17M13 5l7 7-7 7', 1), n, cl);
  r.append(c);
  const s = $('.strip', r);
  let raf = 0;
  s.addEventListener('scroll', () => { raf = raf || requestAnimationFrame(() => { raf = 0; if (r === now) mark(r); }); }, { passive: true });
  /* Drag with the mouse, like pulling the strip along. */
  let x = null, moved = 0;
  s.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button === 0 && r === now) { x = e.clientX; moved = 0; s.start = s.scrollLeft; } });
  addEventListener('pointermove', e => { if (x === null) return; moved = e.clientX - x; if (Math.abs(moved) > 5) { slideId++; r.want = null; s.scrollLeft = s.start - moved; } });
  addEventListener('pointerup', () => {
    if (x === null) return;
    x = null;
    if (Math.abs(moved) > 5) { s.dragged = true; setTimeout(() => { s.dragged = false; }); const n = at(r); slide(r, Math.min(stops(r).length - 1, n)); }
  });
  s.addEventListener('dragstart', e => e.preventDefault());
}
/* The height a picture has when closed (--c) or open (--o), in pixels. */
function height(r, v) {
  const old = r.style.getPropertyValue('--h');
  r.style.setProperty('--h', `var(${v})`);
  const h = $('.cover', r).offsetHeight;
  old ? r.style.setProperty('--h', old) : r.style.removeProperty('--h');
  return h;
}
/* Grow one project and shrink another together, moving the page so the picture stays in view. */
async function resize(grow, shrink) {
  const head = $('.hd').offsetHeight, parts = [], pin = grow || shrink;
  const top = () => $('.cover', pin).getBoundingClientRect().top;
  const from = top();
  if (shrink) {
    const s = $('.strip', shrink);
    slideId++;
    parts.push({ r: shrink, a: height(shrink, '--o'), b: height(shrink, '--c'), s, x: s.scrollLeft });
    shrink.classList.remove('open', 'fresh'); shrink.classList.add('shut');
  }
  if (grow) {
    parts.push({ r: grow, a: height(grow, '--c'), b: height(grow, '--o') });
    grow.classList.add('open', 'fresh');
  }
  const last = parts[parts.length - 1], to = head + Math.max(narrow.matches ? 70 : 20, (innerHeight - head - last.b) / 2);
  await tween(950, inOut, t => {
    for (const p of parts) {
      p.r.style.setProperty('--h', p.a + (p.b - p.a) * t + 'px');
      if (p.s) p.s.scrollLeft = p.x * (1 - t);
    }
    scrollTo({ top: scrollY + top() - (from + (to - from) * t), behavior: 'instant' });
  });
  for (const p of parts) p.r.style.setProperty('--h', p.r === grow ? 'var(--o)' : 'var(--c)');
  if (shrink) { shrink.classList.remove('shut'); $('.strip', shrink).scrollLeft = 0; $$('iframe', shrink).forEach(f => f.remove()); }
}
async function open(r, how) {
  if (busy || r === now) return;
  busy = true;
  const h = href(r);
  try {
    const p = await load(h), was = now;
    if (!r.full) {
      const src = document.importNode(p.row, true);
      const dl = $('.side dl', src);
      if (dl && !$('.side dl', r)) $('.side', r).append(dl);
      if (!$('.tx', r)) $('.strip', r).append(...$$('.it:not(.cover)', src));
      r.full = true;
    }
    if (!home && !r.nextElementSibling && p.next) grid.append(document.importNode(p.next, true));
    controls(r);
    history.scrollRestoration = 'manual';
    if (how !== 'pop') (was ? history.replaceState : history.pushState).call(history, { project: h }, '', h);
    document.title = p.title;
    now = r;
    r.classList.add('on');
    mark(r);
    await resize(r, was);
    mark(r);
    $$('.ar', r)[1].focus({ preventScroll: true });
  } catch (e) { location.href = h; }
  busy = false;
}
function leave() {
  if (busy || !now) return;
  if (home) history.back(); else location.href = 'index.html#work';
}
async function close() {
  if (!now || busy) return;
  busy = true;
  const r = now;
  now = null;
  document.title = title;
  await resize(null, r);
  $('.cover>a', r).focus({ preventScroll: true });
  history.scrollRestoration = 'auto';
  busy = false;
}

/* Larger view of one board */
const zoom = make('dialog');
zoom.id = 'zoom';
zoom.append(make('button', '', 'Close'));
zoom.addEventListener('click', () => zoom.close());
zoom.addEventListener('close', () => $('img', zoom).remove());
document.body.append(zoom);
function enlarge(a, e) {
  const small = $('img', a), b = small.getBoundingClientRect(), key = e.detail === 0, img = new Image();
  const fx = key ? .5 : (e.clientX - b.left) / b.width, fy = key ? .5 : (e.clientY - b.top) / b.height;
  img.width = 4960; img.height = 3507; img.alt = small.alt; img.src = a.getAttribute('href');
  zoom.setAttribute('aria-label', small.alt);
  zoom.prepend(img);
  zoom.showModal();
  zoom.scrollTo(fx * img.offsetWidth - innerWidth / 2, fy * img.offsetHeight - innerHeight / 2);
}

grid.addEventListener('click', e => {
  const a = e.target.closest('a'), r = a && a.closest('.row');
  if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  if ($('.strip', r).dragged) return;
  if (r !== now) return void open(r);
  const i = a.closest('.it'), n = stops(r).indexOf(i);
  if (n !== at(r)) return slide(r, n);
  if (i.matches('.cover')) leave();
  else if (i.matches('.vid')) playVideo(a, i, r);
  else enlarge(a, e);
});
function playVideo(a, i, r) {
  const f = make('iframe');
  f.src = `https://www.youtube.com/embed/${a.dataset.id}?autoplay=1`;
  f.title = name(r) + ' video';
  f.allow = 'autoplay; encrypted-media; fullscreen';
  f.allowFullscreen = true;
  i.append(f);
}
['pointerover', 'focusin'].forEach(t => grid.addEventListener(t, e => {
  const a = e.target.closest('.row:not(.open) .cover>a');
  if (a) load(a.getAttribute('href')).catch(() => {});
}, { passive: true }));
addEventListener('popstate', e => {
  const h = e.state && e.state.project, r = h && rowOf(h);
  if (r) open(r, 'pop'); else if (home) close(); else location.reload();
});
addEventListener('resize', () => { if (now && !busy) { const s = $('.strip', now); s.scrollLeft = mid(s, stops(now)[Math.min(at(now), stops(now).length - 1)]); mark(now); } });
if (now) { now.full = true; controls(now); mark(now); }

/* ---- Filters and search ---- */
const box = $('.find input'), sug = $('.sug'), hits = $('#hits'), filters = $('#f');
const TERMS = ['Heritage', 'Parametric', 'Tower', 'Library', 'Rhino'];
const words = r => `${name(r)} ${r.dataset.c} ${r.dataset.s}`.toLowerCase();
const match = (r, q) => q.toLowerCase().split(/\s+/).every(w => words(r).includes(w));
let cat = 'All';
async function show(c, q) {
  if (now) { if (home) { history.back(); await new Promise(f => { const t = setInterval(() => { if (!now && !busy) { clearInterval(t); f(); } }, 50); }); } }
  cat = c;
  let n = 0;
  rows().forEach(r => { const ok = (c === 'All' || r.dataset.c === c) && (!q || match(r, q)); r.classList.toggle('off', !ok); r.classList.add('on'); if (ok) n++; });
  $$('button', filters).forEach(b => b.setAttribute('aria-pressed', b.textContent === c));
  hits.textContent = q ? (n ? `${n} ${n === 1 ? 'project' : 'projects'} for “${q}”` : `No projects match “${q}”`) : '';
  if (q) { const b = make('button', '', 'Show all projects'); b.type = 'button'; b.addEventListener('click', () => { box.value = ''; show('All', ''); }); hits.append(b); }
}
function search(q) {
  setSug(false);
  box.blur();
  if (!home) { location.href = 'index.html' + (q ? '?q=' + encodeURIComponent(q) : '') + '#work'; return; }
  box.value = q;
  show('All', q).then(() => $('#work').scrollIntoView({ behavior: calm ? 'instant' : 'smooth' }));
}
const setSug = on => sug.classList.toggle('on', on);
function suggest() {
  const q = box.value.trim(), list = q && home ? rows().filter(r => match(r, q)) : [];
  const terms = TERMS.filter(t => !q || t.toLowerCase().startsWith(q.toLowerCase()));
  const items = [...list.map(r => [name(r), () => { setSug(false); box.value = ''; show('All', '').then(() => open(r)); }]),
    ...(list.length ? [] : terms.map(t => [t, () => search(t)]))];
  sug.replaceChildren(...items.map(([t, go], i) => {
    const b = make('button', '', t);
    b.type = 'button'; b.style.setProperty('--i', i);
    b.addEventListener('click', go);
    return b;
  }));
  if (!items.length) sug.append(make('p', '', home ? 'No projects match' : 'Press Enter to search'));
}
box.addEventListener('focus', () => { setMenu(false); suggest(); requestAnimationFrame(() => setSug(true)); });
box.addEventListener('input', () => { suggest(); sug.offsetWidth; setSug(true); });
$('.find').addEventListener('submit', e => { e.preventDefault(); search(box.value.trim()); });
$('.find').addEventListener('keydown', e => {
  const all = [box, ...$$('button', sug)], i = all.indexOf(document.activeElement), d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
  if (d) { e.preventDefault(); all[Math.max(0, Math.min(all.length - 1, i + d))].focus(); }
});
if (!calm) { let k = 0; setInterval(() => { box.placeholder = TERMS[k = (k + 1) % TERMS.length]; }, 2600); }
if (filters) {
  ['All', ...new Set(rows().map(r => r.dataset.c))].forEach(c => {
    const b = make('button', '', c);
    b.type = 'button'; b.setAttribute('aria-pressed', c === 'All');
    b.addEventListener('click', () => { box.value = ''; show(c, ''); });
    filters.append(b);
  });
  const q = new URLSearchParams(location.search).get('q');
  if (q) { box.value = q; show('All', q); }
}

document.addEventListener('pointerdown', e => {
  if (!e.target.closest('.logo,.menu')) setMenu(false);
  if (!e.target.closest('.find')) setSug(false);
});
document.addEventListener('focusin', e => { if (!e.target.closest('.find')) setSug(false); });
addEventListener('keydown', e => {
  if (zoom.open || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Escape') {
    if (menu.classList.contains('on')) { setMenu(false); logo.focus(); }
    else if (sug.classList.contains('on')) { setSug(false); box.blur(); }
    else leave();
  }
  if (e.target === box || !now || busy) return;
  if (e.key === 'ArrowRight') { e.preventDefault(); step(now, 1); }
  if (e.key === 'ArrowLeft') { e.preventDefault(); step(now, -1); }
});
})();
