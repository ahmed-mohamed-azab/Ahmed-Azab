/* Header menu, search, and the project list whose projects grow in place and slide sideways. */
(() => {
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const narrow = matchMedia('(max-width: 1000px)');
const pad = n => String(n).padStart(2, '0');
const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const inOut = t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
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

const stops = r => $$('.it', r);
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
  point();
  next.setAttribute('aria-label', n === list.length - 1 ? 'Open next project' : 'Next picture');
  $$('.vid iframe', r).forEach(f => { if (f.closest('.it') !== list[n]) f.remove(); });
}
let slideId = 0;
function slide(r, n) {
  const s = $('.strip', r), list = stops(r);
  if (n >= list.length) { if (at(r) === list.length - 1) return follow(r); n = list.length - 1; }
  s.sliding = true;
  const id = ++slideId, i = list[Math.max(0, n)], from = s.scrollLeft, to = mid(s, i);
  r.want = Math.max(0, n);
  tween(1100, inOut, t => { if (id === slideId) s.scrollLeft = from + (to - from) * t; }).then(() => { if (id === slideId) { r.want = null; s.sliding = false; mark(r); } });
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
  const cap = make('div', 'cap'), cls = make('span', 'cls');
  cap.append(make('b', '', name(r)), make('span', '', r.dataset.c));
  cls.append(cl);
  c.append(cap, ar('Previous picture', 'M21 12H4M11 5l-7 7 7 7', -1), ar('Next picture', 'M3 12h17M13 5l7 7-7 7', 1), n, cls);
  r.append(c);
  const s = $('.strip', r);
  let raf = 0, idle = 0, held = false;
  /* After a swipe, bring the nearest picture to the middle. */
  const tidy = () => {
    clearTimeout(idle);
    idle = setTimeout(() => {
      if (r !== now || busy || held || s.sliding || x !== null) return;
      const n = at(r);
      if (Math.abs(mid(s, stops(r)[n]) - s.scrollLeft) > 3) slide(r, n);
    }, 120);
  };
  s.addEventListener('touchstart', () => { held = true; slideId++; s.sliding = false; r.want = null; }, { passive: true });
  ['touchend', 'touchcancel'].forEach(t => s.addEventListener(t, () => { held = false; tidy(); }, { passive: true }));
  s.addEventListener('scroll', () => { tidy(); raf = raf || requestAnimationFrame(() => { raf = 0; if (r === now) mark(r); }); }, { passive: true });
  /* Drag with the mouse, like pulling the strip along. */
  let x = null, moved = 0;
  s.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button === 0 && r === now) { x = e.clientX; moved = 0; s.start = s.scrollLeft; } });
  addEventListener('pointermove', e => { if (x === null) return; moved = e.clientX - x; if (Math.abs(moved) > 5) { slideId++; s.sliding = false; r.want = null; s.scrollLeft = s.start - moved; } });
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
  const css = getComputedStyle(grid), K = parseFloat(css.getPropertyValue('--kk')), k0 = shrink ? K : 1, k1 = grow ? K : 1;
  const top = () => $('.cover', pin).getBoundingClientRect().top;
  const from = top();
  if (shrink) {
    const s = $('.strip', shrink);
    slideId++;
    s.sliding = false;
    parts.push({ r: shrink, a: height(shrink, '--o'), b: height(shrink, '--c') * k1, s, x: s.scrollLeft });
    shrink.classList.remove('open', 'fresh'); shrink.classList.add('shut');
  }
  if (grow) {
    parts.push({ r: grow, a: height(grow, '--c') * k0, b: height(grow, '--o') });
    grow.classList.add('open', 'fresh');
  }
  const last = parts[parts.length - 1], to = head + Math.max(narrow.matches ? 70 : 16, (innerHeight - head - last.b - (narrow.matches ? 0 : 56)) / 2);
  await tween(1300, inOut, t => {
    grid.style.setProperty('--k', k0 + (k1 - k0) * t);
    for (const p of parts) {
      p.r.style.setProperty('--h', p.a + (p.b - p.a) * t + 'px');
      if (p.s) p.s.scrollLeft = p.x * (1 - t);
    }
    scrollTo({ top: scrollY + top() - (from + (to - from) * t), behavior: 'instant' });
  });
  grid.style.setProperty('--k', grow ? 'var(--kk)' : 1);
  for (const p of parts) p.r === grow ? p.r.style.setProperty('--h', 'var(--o)') : p.r.style.removeProperty('--h');
  if (shrink) { shrink.classList.remove('shut'); $('.strip', shrink).scrollLeft = 0; $$('iframe', shrink).forEach(f => f.remove()); }
}
async function open(r, how) {
  if (busy || r === now) return;
  busy = true;
  await settle();
  const h = href(r);
  try {
    const p = await load(h), was = now;
    if (!r.full) {
      const src = document.importNode(p.row, true);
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
/* Close and Back pressed during an animation wait for it to end. */
const free = async () => { while (busy) await new Promise(f => setTimeout(f, 50)); };
async function leave() {
  await free();
  if (!now) return;
  if (home) history.back(); else location.href = 'index.html#work';
}
async function close() {
  if (!now || busy) return;
  busy = true;
  await settle();
  const r = now;
  now = null;
  document.title = title;
  await resize(null, r);
  $('.cover>a', r).focus({ preventScroll: true });
  history.scrollRestoration = 'auto';
  busy = false;
}

/* While the list is scrolled it zooms out, so more projects pass by for the same scroll. It zooms
   back in when the scrolling stops. The list is scaled around a fixed point (y0) and what follows
   or precedes it moves along; the page is scrolled so the middle of the screen stays put. */
const wrap = $('#gw'), before = home ? [$('#top'), $('#work')] : [], after = home ? [$('#about'), $('footer')] : [$('footer')];
let z = 1, goal = 1, y0 = 0, frame = 0, lastIn = 0, lastMove = 0, lastY = scrollY, run = 0, speed = 0, lastT = 0, waiting = [];
const box0 = () => { let t = 0; for (let e = wrap; e; e = e.offsetParent) t += e.offsetTop; return { t, h: wrap.offsetHeight }; };
const seen = (y, s, b) => y < 0 ? y + y0 * (1 - s) : y > b.h ? y - (b.h - y0) * (1 - s) : y0 + s * (y - y0);
const real = (v, s, b) => { const a = y0 * (1 - s), c = y0 + s * (b.h - y0); return v < a ? v - a : v > c ? v + (b.h - y0) * (1 - s) : y0 + (v - y0) / s; };
function paint(b) {
  const on = z < 1;
  grid.style.transformOrigin = on ? `50% ${y0}px` : '';
  grid.style.transform = on ? `scale(${z})` : '';
  grid.style.willChange = on ? 'transform' : '';
  before.forEach(e => { e.style.transform = on ? `translateY(${y0 * (1 - z)}px)` : ''; });
  after.forEach(e => { e.style.transform = on ? `translateY(${-(b.h - y0) * (1 - z)}px)` : ''; });
}
function loop() {
  const b = box0(), mid = scrollY + innerHeight / 2 - b.t, a = real(mid, z, b), t = performance.now();
  if (goal < 1 && (t - lastMove > 240 || a < 0 || a > b.h)) goal = 1;
  /* A damped spring: it starts softly, lands softly, and can turn around midway. */
  const dt = Math.min(.04, (t - lastT) / 1000 || .016), k = waiting.length ? 11 : 6.5;
  lastT = t;
  speed += (k * k * (goal - z) - 2 * k * speed) * dt;
  let s = z + speed * dt;
  if (Math.abs(goal - s) < .0015 && Math.abs(speed) < .02) { s = goal; speed = 0; }
  if (s !== z) {
    const d = seen(a, s, b) - seen(a, z, b);
    z = s;
    paint(b);
    if (Math.abs(d) > .01) scrollBy({ top: d, behavior: 'instant' });
    lastY = scrollY;
  }
  if (z === 1 && goal === 1) { frame = 0; run = 0; lastT = 0; waiting.splice(0).forEach(f => f()); } else frame = requestAnimationFrame(loop);
}
const settle = () => z === 1 && !frame ? Promise.resolve() : new Promise(f => { goal = 1; waiting.push(f); });
if (!calm) {
  ['wheel', 'touchmove'].forEach(t => addEventListener(t, () => { lastIn = performance.now(); }, { passive: true }));
  addEventListener('scroll', () => {
    const t = performance.now(), d = Math.abs(scrollY - lastY);
    lastY = scrollY;
    if (goal < 1) { lastMove = t; return; }
    if (busy || waiting.length || t - lastIn > 140) return;
    run = t - lastMove < 250 ? run + d : d;
    lastMove = t;
    if (run < 90) return;
    const b = box0(), mid = scrollY + innerHeight / 2 - b.t;
    if (z === 1) { if (mid < 0 || mid > b.h) return; y0 = mid; }
    else { const a = real(mid, z, b); if (a < 0 || a > b.h) return; }
    goal = narrow.matches ? .76 : .64;
    frame = frame || requestAnimationFrame(loop);
  }, { passive: true });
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
  const a = e.target.closest('a'), r = e.target.closest('.row');
  if (!r || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  if (a) e.preventDefault();
  if ($('.strip', r).dragged) return;
  if (r === now && e.detail && mouse.matches && e.target.closest('.strip')) {
    const z = zone(r, e.clientX);
    if (z === 'prev' || z === 'next') return step(r, z === 'next' ? 1 : -1);
  }
  if (!a) return;
  if (r !== now) return void open(r);
  const i = a.closest('.it'), n = stops(r).indexOf(i);
  if (n !== at(r)) return slide(r, n);
  if (i.matches('.cover')) leave();
  else if (i.matches('.vid')) playVideo(a, i, r);
  else enlarge(a, e);
});
/* Beside the centred picture the pointer turns into an arrow, and a click slides. */
const mouse = matchMedia('(hover: hover)');
function zone(r, x) {
  const n = at(r), b = stops(r)[n].getBoundingClientRect();
  return x > b.right ? 'next' : x < b.left ? (n ? 'prev' : '') : 'mid';
}
let px = -1;
const point = () => { if (now && px >= 0) now.dataset.cur = zone(now, px); };
addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { px = e.clientX; point(); } }, { passive: true });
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
addEventListener('popstate', async e => {
  await free();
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
