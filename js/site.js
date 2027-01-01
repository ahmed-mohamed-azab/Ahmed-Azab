/* Header menu, search, and the project list whose projects grow in place and slide sideways. */
(() => {
/* A refresh starts again at the top, also after #about and the like. */
const [entry] = performance.getEntriesByType('navigation');
if (entry && entry.type === 'reload') {
  history.scrollRestoration = 'manual';
  if (location.hash) history.replaceState(null, '', location.pathname);
  const top = () => scrollTo({ top: 0, behavior: 'instant' });
  top();
  addEventListener('load', top);
}
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const narrow = matchMedia('(max-width: 1000px)');
/* Some Android phones claim that a finger can hover, so ask for a precise pointer too. */
const mouse = matchMedia('(hover: hover) and (pointer: fine)');
const pad = n => String(n).padStart(2, '0');
const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
/* Every move below is a transform (or a fade) handed to the browser as one animation. The page is laid
   out once, in its final state, so nothing is re-measured or rounded to whole pixels on the way. */
const SOFT = 'cubic-bezier(.45,0,.4,1)';
/* The end of a move. Never wait for longer than it lasts: a cancelled or stalled animation must not lock the page. */
const over = (all, ms) => Promise.race([Promise.all(all.map(a => a.finished)).catch(() => {}), new Promise(f => setTimeout(f, ms + 500))]);
const play = (el, frames, duration, easing = SOFT, more) => el.animate(frames, { duration, easing, fill: 'backwards', ...more });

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

/* The lighter copies of a picture (AVIF), where the browser uses them; otherwise the JPEGs. */
const avif = img => !!img && /\.avif$/.test(img.currentSrc);
const light = img => avif(img) ? img.previousElementSibling : img;
/* A closed cover is asked for in a small size; an opening project needs the bigger one. */
const widen = r => $$('.cover source,.cover img', r).forEach(e => { e.sizes = '(max-width: 1000px) 92vw, min(78vw, 110vh)'; });
/* Fetch the first pictures of a project the pointer is on, before it is opened. */
const warm = p => $$('.it:not(.cover) img', p.row).slice(0, 2).forEach(m => {
  const s = m.previousElementSibling, a = s && avif($('.cover img', grid)) ? s : m, i = new Image();
  i.sizes = a.sizes; i.srcset = a.srcset;
});

/* Pictures that stand inside a board page get a slide of their own (.ph) only on narrow screens. */
const stops = r => $$(narrow.matches ? '.it' : '.it:not(.ph)', r);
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
  list.slice(Math.max(0, n - 1), n + 6).forEach(i => $$('img', i).forEach(m => { m.loading = 'eager'; }));
  next.setAttribute('aria-label', n === list.length - 1 ? 'Open next project' : 'Next picture');
  $$('.vid iframe', r).forEach(f => { if (f.closest('.it') !== list[n]) f.remove(); });
}
let run = [];
/* Where the strip appears to be, also in the middle of a slide. */
const shift = () => run.length ? new DOMMatrix(getComputedStyle(run[0].effect.target).transform).e : 0;
function halt(r) {
  if (!run.length) return;
  const s = $('.strip', r), x = shift();
  run.splice(0).forEach(a => a.cancel());
  s.scrollLeft -= x;
}
function slide(r, n) {
  const s = $('.strip', r), list = stops(r);
  if (n >= list.length) { if (at(r) === list.length - 1) return follow(r); n = list.length - 1; }
  /* Asked again in the middle of a slide: carry on from the same place at the same speed. */
  const x0 = shift(), from = s.scrollLeft - x0;
  let v = 0;
  if (run.length) { run[0].currentTime += 8; v = (shift() - x0) / 8; }
  run.splice(0).forEach(a => a.cancel());
  s.scrollLeft = mid(s, list[Math.max(0, n)]);
  mark(r);
  const to = s.scrollLeft, d = to - from, w = s.clientWidth;
  if (Math.abs(d) < 1) return;
  /* With reduced motion set on the device, things fade instead of travelling. */
  if (calm) return void play(s, { opacity: [0, 1] }, 450, 'ease-out');
  const near = list.filter(i => { const a = i.offsetLeft - Math.max(from, to), b = i.offsetLeft + i.offsetWidth - Math.min(from, to); return b > 0 && a < w; });
  const mine = near.map(i => play(i, [{ transform: `translateX(${d}px)` }, { transform: 'none' }], 1300, v ? `cubic-bezier(.3,${.3 * Math.max(0, Math.min(3, -v * 1300 / d))},.4,1)` : SOFT));
  run = mine;
  Promise.all(mine.map(a => a.finished)).then(() => { if (run === mine) run = []; }, () => {});
}
const step = (r, d) => slide(r, at(r) + d);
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
      if (r !== now || busy || held || run.length || x !== null) return;
      const n = at(r);
      if (Math.abs(mid(s, stops(r)[n]) - s.scrollLeft) > 3) slide(r, n);
    }, 120);
  };
  s.addEventListener('touchstart', () => { held = true; halt(r); }, { passive: true });
  ['touchend', 'touchcancel'].forEach(t => s.addEventListener(t, () => { held = false; tidy(); }, { passive: true }));
  s.addEventListener('scroll', () => { tidy(); raf = raf || requestAnimationFrame(() => { raf = 0; if (r === now) mark(r); }); }, { passive: true });
  /* Drag with the mouse, like pulling the strip along. */
  let x = null, moved = 0;
  s.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button === 0 && r === now) { x = e.clientX; moved = 0; s.start = s.scrollLeft; } });
  addEventListener('pointermove', e => { if (x === null) return; moved = e.clientX - x; if (Math.abs(moved) > 5) { if (run.length) { halt(r); s.start = s.scrollLeft + moved; } s.scrollLeft = s.start - moved; } });
  addEventListener('pointerup', () => {
    if (x === null) return;
    x = null;
    if (Math.abs(moved) > 5) { s.dragged = true; setTimeout(() => { s.dragged = false; }); const n = at(r); slide(r, Math.min(stops(r).length - 1, n)); }
  });
  s.addEventListener('dragstart', e => e.preventDefault());
}
/* Grow one project and shrink another in a single move. Measure what is on screen, lay the page out as it
   will be, then let every part travel from its old place to its new one. `glide` is 1 or -1 when the
   project is left by scrolling: the list then carries on to the next project that way. */
async function morph(grow, shrink, glide) {
  const list = rows().filter(r => !r.classList.contains('off')), H = innerHeight, cx = $('.strip', list[0]).getBoundingClientRect();
  const centre = cx.left + cx.width / 2, blocks = [...before, ...after];
  if (shrink) halt(shrink);
  const rects = () => {
    const m = new Map();
    list.forEach(r => {
      const a = $('.cover', r).getBoundingClientRect(), w = a.width || 1, s = $('.side', r).getBoundingClientRect();
      m.set(r, { x: centre, y: a.top, w: r === shrink && a.width ? a.height * 1.4143 : w, sx: narrow.matches ? s.left : centre - w / 2, sy: s.top });
    });
    blocks.forEach(b => m.set(b, { y: b.getBoundingClientRect().top }));
    return m;
  };
  const z = scale(), S = rects(), n = shrink ? at(shrink) : 0;
  /* What fades away with the project that closes: its pictures on screen and its controls. */
  let ghosts = [];
  const layer = make('div', 'ghosts');
  if (shrink && !calm) {
    const h = $('.cover', shrink).offsetHeight, a = S.get(shrink);
    layer.style.setProperty('--h', h + 'px');
    const add = (el, i) => {
      const b = el.getBoundingClientRect();
      if (b.right < 0 || b.left > innerWidth || b.bottom < 0 || b.top > H) return;
      const g = el.cloneNode(true);
      $$('.side,iframe', g).forEach(x => x.remove());
      $$('img', g).forEach(m => { m.loading = 'eager'; m.decoding = 'sync'; });
      g.style.cssText = `position:fixed;margin:0;left:${b.left}px;top:${b.top}px;width:${b.width}px;height:${b.height}px;transform-origin:${centre - b.left}px ${a.y - b.top}px`;
      layer.append(g);
      ghosts.push([g, i]);
    };
    stops(shrink).forEach((i, k) => { if (n || k) add(i, k); });
    add($('.ctl', shrink), -1);
    document.body.append(layer);
  }
  /* The final layout */
  still();
  /* Back to the first picture while the strip can still scroll, so the project opens there next time. */
  if (shrink) { $('.strip', shrink).scrollLeft = 0; shrink.classList.remove('open'); delete shrink.dataset.cur; $$('iframe', shrink).forEach(f => f.remove()); }
  if (grow) grow.classList.add('open', 'fresh');
  grid.classList.toggle('has', !!grow);
  grid.style.setProperty('--k', grow ? 'var(--kk)' : 1);
  const head = $('.hd').offsetHeight;
  let pin = grow || shrink;
  if (glide) { const i = list.indexOf(shrink) + glide; pin = list[i] || shrink; }
  const size = $('.cover', pin).offsetHeight, end = glide > 0 && pin === shrink;
  const to = end ? head + 24 - size * .6 : head + Math.max(narrow.matches ? 70 : 16, (H - head - size - (grow && !narrow.matches ? 56 : 0)) / 2);
  scrollTo({ top: Math.round(scrollY + $('.cover', pin).getBoundingClientRect().top - to), behavior: 'instant' });
  if (grow) mark(grow);
  if (calm) { if (grow) grow.classList.remove('fresh'); return over([play(grid, { opacity: [0, 1] }, 600, 'ease-out')], 600); }
  const E = rects(), ms = 1500, all = [], near = (a, b, h) => Math.min(a, b) < H + 100 && Math.max(a, b) + h > -100;
  const go = (el, x, y, k, origin) => { el.style.transformOrigin = origin; all.push(play(el, [{ transform: `translate(${x}px,${y}px) scale(${k})` }, { transform: 'none' }], ms)); };
  list.forEach(r => {
    const s = S.get(r), e = E.get(r);
    if (!near(s.y, e.y, Math.max(s.w, e.w))) return;
    go($('.cover>a', r), 0, s.y - e.y, s.w / e.w, '50% 0');
    go($('.side', r), s.sx - e.sx, s.sy - e.sy, z, narrow.matches ? '0 0' : 'calc(100% + 1.75rem) 0');
    if (!narrow.matches && (r === grow || r === shrink)) all.push(play($('.side', r), { opacity: r === grow ? [1, 0, 0] : [0, 0, 1], visibility: ['visible', 'visible'] }, ms, 'ease-in-out'));
  });
  blocks.forEach(b => { const s = S.get(b).y, e = E.get(b).y; if (near(s, e, b.offsetHeight)) go(b, 0, s - e, 1, ''); });
  if (grow) all.push(play($('.ctl', grow), { opacity: [0, 0, 1] }, ms, 'ease-in-out'));
  if (shrink) {
    const s = S.get(shrink), e = E.get(shrink), k = e.w / s.w;
    if (n) all.push(play($('.cover>a', shrink), { opacity: [0, 1, 1] }, ms, 'ease-in-out'));
    ghosts.forEach(([g, i]) => {
      /* The controls stay under the picture and are gone before the next project gets there. */
      const h = s.w / 1.4143;
      all.push(play(g, [{ transform: 'none' }, { transform: i < 0 ? `translateY(${e.y - s.y + h * (k - 1)}px)` : `translateY(${e.y - s.y}px) scale(${k})` }], ms));
      all.push(play(g, { opacity: i === n ? [1, 1, 0] : i < 0 ? [1, 0, 0, 0, 0] : [1, 0, 0] }, ms, 'ease-in-out', { fill: 'both' }));
    });
  }
  await over(all, ms);
  layer.remove();
  if (grow) grow.classList.remove('fresh');
}
let want = null;
async function open(r, how) {
  /* A tap while something is still opening or closing waits its turn. The last tap wins. */
  if (busy) { want = r; await free(); if (want !== r) return; }
  want = null;
  if (r === now) return;
  const h = href(r);
  /* A project with a page of its own (the sketches) opens as a page. */
  if (r.dataset.page !== undefined) {
    busy = true;
    if (!calm) await over([document.body.animate({ opacity: [1, 0] }, { duration: 400, easing: 'ease-in-out', fill: 'forwards' })], 400);
    location.href = h;
    return;
  }
  busy = true;
  grid.classList.add('lock');
  try {
    const p = await load(h), was = now;
    if (!r.full) {
      const src = document.importNode(p.row, true);
      if (!$('.tx', r)) $('.strip', r).append(...$$('.it:not(.cover)', src));
      r.full = true;
    }
    if (!home && !r.nextElementSibling && p.next) { grid.append(document.importNode(p.next, true)); lit(r.nextElementSibling); }
    controls(r);
    hold(true);
    history.scrollRestoration = 'manual';
    /* The title first: Google Analytics counts the project when the address changes, under the title of that moment. */
    document.title = p.title;
    if (how !== 'pop') (was ? history.replaceState : history.pushState).call(history, { project: h }, '', h);
    now = r;
    widen(r);
    r.classList.add('on');
    await morph(r, was);
    $$('.ar', r)[1].focus({ preventScroll: true });
  } catch (e) { location.href = h; }
  rest = scrollY;
  grid.classList.remove('lock');
  busy = false;
}
/* Close and Back pressed during an animation wait for it to end. */
const free = async () => { while (busy) await new Promise(f => setTimeout(f, 50)); };
async function leave() {
  glide = 0;
  await free();
  if (!now) return;
  if (home) history.back(); else location.href = './#work';
}
/* Scrolling away from an open project closes it and carries on in that direction. */
let glide = 0, rest = scrollY;
function exit(d) {
  if (busy || !now) return;
  glide = d;
  if (home) history.back(); else close();
}
async function close() {
  if (!now || busy) return;
  busy = true;
  grid.classList.add('lock');
  const r = now, d = glide;
  glide = 0;
  now = null;
  document.title = title;
  await morph(null, r, d);
  hold(false);
  grid.classList.remove('lock');
  if (!d) $('.cover>a', r).focus({ preventScroll: true });
  history.scrollRestoration = 'auto';
  busy = false;
}

/* The faster the list is scrolled, the further it zooms out, and as soon as the scrolling stops it eases
   back. One loop follows the scrolling: `heat` is how much was scrolled lately, `size` the scale on screen
   (a spring, so it never starts or stops abruptly) and `lift` how far the list's top stands from its place.
   Each change of size keeps the middle of the screen still. The page itself is only ever scrolled once the
   reader has stopped, and then together with the list, so nothing shows. */
const wrap = $('#gw'), before = home ? [$('#top'), $('#work')] : [], after = home ? [$('#about'), $('footer')] : [$('footer')];
let size = 1, speed = 0, lift = 0, heat = 0, pivot = null, loop = 0, tick = 0, lastIn = 0, lastMove = 0, lastY = scrollY, touching = false;
const box0 = () => { let t = 0; for (let e = wrap; e; e = e.offsetParent) t += e.offsetTop; return { t, h: wrap.offsetHeight }; };
const scale = () => size;
function still() {
  cancelAnimationFrame(loop);
  loop = 0; size = 1; speed = lift = heat = 0; pivot = null;
  [grid, ...before, ...after].forEach(e => { e.style.transform = e.style.transformOrigin = e.style.willChange = ''; });
}
function paint(h) {
  grid.style.transformOrigin = '50% 0';
  grid.style.transform = `translateY(${lift}px) scale(${size})`;
  before.forEach(e => { e.style.transform = `translateY(${lift}px)`; });
  after.forEach(e => { e.style.transform = `translateY(${lift + (size - 1) * h}px)`; });
}
/* Scroll the page to where the middle of the screen will be at full size, and move the list along with it. */
function settle(b) {
  const h = innerHeight / 2, v = scrollY + h - b.t, end = lift + size * b.h;
  const y = v < lift ? v - lift : v > end ? v - end + b.h : (v - lift) / size, y0 = scrollY;
  const y1 = Math.max(0, Math.min(document.documentElement.scrollHeight - innerHeight, y + b.t - h));
  if (Math.abs(y1 - y0) >= 1) { scrollTo({ top: y1, behavior: 'instant' }); lastY = scrollY; lift += lastY - y0; }
}
function zooming(t) {
  const dt = Math.min(.05, Math.max(.001, (t - tick) / 1000)), b = box0(), v = scrollY + innerHeight / 2 - b.t, low = narrow.matches ? .76 : .64;
  tick = t;
  heat *= Math.exp(-dt / .25);
  const rest = performance.now() - lastMove > 130, outside = v < lift || v > lift + size * b.h;
  if (rest && !touching) { if (pivot === null) { settle(b); pivot = size < .999 ? lift / (1 - size) : 0; } }
  else { pivot = null; if (outside) settle(b); }
  const u = Math.max(0, Math.min(1, (heat - 60) / 210)), goal = rest || outside ? 1 : 1 - (1 - low) * u * u * (3 - 2 * u), w = goal < size ? 11 : 6.5, old = size;
  for (let i = 0; i < 4; i++) { speed += (w * w * (goal - size) - 2 * w * speed) * dt / 4; size = Math.min(1, size + speed * dt / 4); }
  if (rest && size > .9995 && !touching) return still();
  const m = scrollY + innerHeight / 2 - b.t;
  if (pivot !== null) lift = pivot * (1 - size);
  else if (m > lift + old * b.h) lift += (old - size) * b.h;
  else if (m >= lift) lift = m - size * (m - lift) / old;
  paint(b.h);
  loop = requestAnimationFrame(zooming);
}
['wheel', 'touchmove', 'keydown'].forEach(t => addEventListener(t, () => { lastIn = performance.now(); }, { passive: true }));
addEventListener('touchstart', () => { touching = true; }, { passive: true });
['touchend', 'touchcancel'].forEach(t => addEventListener(t, e => { touching = e.touches.length > 0; }, { passive: true }));
addEventListener('scroll', () => {
  const t = performance.now(), d = scrollY - lastY;
  lastY = scrollY;
  if (busy || !d) return;
  if (now) { if (t - lastIn < 1000 && Math.abs(scrollY - rest) > 60) exit(Math.sign(scrollY - rest)); return; }
  /* Only for the reader's own scrolling, with the glide after a swipe, and not for a jump to a section. */
  if (calm || (t - lastIn > 300 && t - lastMove > 130)) return;
  lastMove = t;
  heat += Math.min(Math.abs(d), 200) * Math.max(1, 1000 / innerHeight);
  if (!loop && heat > 0) {
    const b = box0(), v = scrollY + innerHeight / 2 - b.t;
    if (v < 0 || v > b.h) { heat = 0; return; }
    tick = t; grid.style.willChange = 'transform';
    loop = requestAnimationFrame(zooming);
  }
}, { passive: true });

/* Back to top: not one of the reader's own scrolls, so the list stays still on the way. */
const toTop = $('.totop');
if (toTop) toTop.addEventListener('click', e => { e.preventDefault(); lastIn = lastMove = -1e4; scrollTo({ top: 0, behavior: calm ? 'instant' : 'smooth' }); });

/* An open project answers to the wheel itself, and while something opens or closes the page holds still. */
let pull = 0, lastWheel = 0, stale = false;
function wheel(e) {
  if (zoom.open || e.ctrlKey) return;
  const t = performance.now(), fresh = t - lastWheel > 160;
  lastWheel = t;
  if (busy) { stale = true; return e.preventDefault(); }
  if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
  const tx = e.target.closest('.tx');
  if (tx && (e.deltaY > 0 ? tx.scrollTop + tx.clientHeight < tx.scrollHeight - 1 : tx.scrollTop > 0)) return;
  e.preventDefault();
  if (fresh) { pull = 0; stale = false; }
  if (stale) return;
  pull += e.deltaMode ? e.deltaY * 30 : e.deltaY;
  if (Math.abs(pull) > 30) { exit(Math.sign(pull)); pull = 0; stale = true; }
}
const hold = on => { removeEventListener('wheel', wheel); if (on) addEventListener('wheel', wheel, { passive: false }); };
let tap = null;
addEventListener('touchstart', e => { const p = e.touches[0], tx = e.target.closest('.tx'); tap = now && !busy && !zoom.open && e.touches.length === 1 && !(tx && tx.scrollHeight > tx.clientHeight + 1) ? [p.clientX, p.clientY] : null; }, { passive: true });
addEventListener('touchmove', e => {
  if (!tap || e.touches.length > 1) return;
  const p = e.touches[0], x = p.clientX - tap[0], y = p.clientY - tap[1];
  if (Math.abs(x) > 24 && Math.abs(x) > Math.abs(y)) tap = null;
  else if (Math.abs(y) > 40 && Math.abs(y) > 1.4 * Math.abs(x)) { tap = null; exit(y < 0 ? 1 : -1); }
}, { passive: true });

/* Full screen: the whole picture, and all the other pictures of the project beside it. Scrolling, the
   arrows, the arrow keys and a swipe move to the next one. A click on a picture brings it closer. */
const zoom = make('dialog'), reel = make('div', 'reel'), zn = make('span', 'n');
zoom.id = 'zoom';
/* One entry for each picture; the two halves of a split drawing (.join) are shown as one. */
const shots = r => $$('.im:not(.vid)>a', r).reduce((all, a) => { if (a.parentNode.matches('.join')) all[all.length - 1].push(a); else all.push([a]); return all; }, []);
const spot = () => Math.round(reel.scrollLeft / (reel.clientWidth || 1));
const zar = (label, d, by) => {
  const b = make('button', 'ar');
  b.type = 'button'; b.setAttribute('aria-label', label);
  b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  b.addEventListener('click', () => turn(by));
  return b;
};
const zcl = make('button', 'cl', 'Close'), zbar = make('div', 'zbar');
zcl.type = 'button';
zcl.addEventListener('click', () => zoom.close());
zn.setAttribute('aria-live', 'polite');
const zars = [zar('Previous picture', 'M21 12H4M11 5l-7 7 7 7', -1), zar('Next picture', 'M3 12h17M13 5l7 7-7 7', 1)];
zbar.append(zn, ...zars, zcl);
zoom.append(reel, zbar);
document.body.append(zoom);
let seen = 0, aim = 0, fly = 0;
function look() {
  const list = [...reel.children];
  if (!list.length) return;
  seen = Math.max(0, Math.min(list.length - 1, spot()));
  zn.textContent = `${pad(seen + 1)} / ${pad(list.length)}`;
  zars[0].disabled = seen === 0; zars[1].disabled = seen === list.length - 1;
  list.slice(Math.max(0, seen - 1), seen + 3).forEach(f => $$('img', f).forEach(i => { if (!i.hasAttribute('src')) i.src = i.dataset.src; }));
  zoom.setAttribute('aria-label', $('img', list[seen]).alt.replace(', left half', ''));
}
const far = () => $$('.near', reel).forEach(f => f.classList.remove('near'));
function turn(d) {
  const at0 = fly ? aim : spot(), n = Math.max(0, Math.min(reel.children.length - 1, at0 + d));
  far();
  if (n === at0) return;
  cancelAnimationFrame(fly);
  aim = n;
  const from = reel.scrollLeft, to = n * reel.clientWidth, t0 = performance.now(), ms = calm ? 1 : 900;
  reel.classList.add('fly');
  const f = t => {
    const k = Math.min(1, Math.max(0, (t - t0) / ms));
    reel.scrollLeft = from + (to - from) * (k < .5 ? 4 * k * k * k : 1 - (2 - 2 * k) ** 3 / 2);
    if (k < 1) fly = requestAnimationFrame(f); else { fly = 0; reel.classList.remove('fly'); }
  };
  fly = requestAnimationFrame(f);
}
reel.addEventListener('scroll', look, { passive: true });
/* Up close, the picture follows the pointer. */
const pan = (e, f) => { const i = f.firstChild; i.style.transformOrigin = `${(e.clientX - i.offsetLeft) / i.offsetWidth * 100}% ${(e.clientY - i.offsetTop) / i.offsetHeight * 100}%`; };
reel.addEventListener('click', e => {
  const f = e.target.closest('figure');
  if (!f || !mouse.matches || !e.detail) return;
  if (f.classList.contains('near')) return far();
  if (e.target === f) return turn(e.clientX < innerWidth / 2 ? -1 : 1);
  pan(e, f); f.classList.add('near');
});
reel.addEventListener('pointermove', e => { const f = $('.near', reel); if (f) pan(e, f); }, { passive: true });
let zp = 0, zt = 0, zs = false;
zoom.addEventListener('wheel', e => {
  if (e.ctrlKey) return;
  e.preventDefault();
  const t = performance.now();
  if (t - zt > 160) { zp = 0; zs = false; }
  zt = t;
  if (zs) return;
  const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
  zp += e.deltaMode ? d * 30 : d;
  if (Math.abs(zp) > 30) { turn(Math.sign(zp)); zp = 0; zs = true; }
}, { passive: false });
zoom.addEventListener('keydown', e => {
  const d = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 }[e.key];
  if (d) { e.preventDefault(); turn(d); }
});
/* On closing, the project stands at the picture that was last on screen. */
zoom.addEventListener('close', () => {
  cancelAnimationFrame(fly); fly = 0; reel.classList.remove('fly');
  const r = now, a = r && (shots(r)[seen] || [])[0];
  reel.replaceChildren();
  if (!a) return;
  const list = stops(r), s = $('.strip', r);
  let i = a.closest('.it');
  while (i && !list.includes(i)) i = i.previousElementSibling;
  if (i) { s.scrollLeft = mid(s, i); mark(r); }
});
addEventListener('resize', () => { if (zoom.open) reel.scrollLeft = seen * reel.clientWidth; });
function enlarge(a, r) {
  const list = shots(r), link = a.getAttribute('href');
  reel.replaceChildren(...list.map(set => {
    const f = make('figure'), box = make('div');
    let ratio = 0;
    set.forEach(l => {
      const small = $('img', l), i = new Image(), many = light(small).getAttribute('srcset') || '', w = small.getAttribute('width'), h = small.getAttribute('height');
      i.width = w; i.height = h; i.alt = small.alt || name(r);
      i.style.flexGrow = w / h;
      ratio += w / h;
      i.dataset.src = many.includes(',') ? many.split(',').pop().trim().split(' ')[0] : l.closest('.cover') ? small.getAttribute('src') : l.getAttribute('href');
      /* What is already on the page shows at once, until the big one has arrived. */
      if (small.complete && small.currentSrc) i.style.background = `url("${small.currentSrc}") 0 0/100% 100%`;
      box.append(i);
    });
    box.style.setProperty('--r', ratio);
    f.append(box);
    return f;
  }));
  zoom.showModal();
  reel.scrollLeft = Math.max(0, list.findIndex(set => set.some(l => l === a || l.getAttribute('href') === link))) * reel.clientWidth;
  look();
  zcl.focus({ preventScroll: true });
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
  if (i.matches('.vid')) playVideo(a, i, r);
  else enlarge(a, r);
});
/* Without a mouse there is nothing to hover with: the project in the middle of the screen gets its colours. */
const mids = !mouse.matches && 'IntersectionObserver' in window && new IntersectionObserver(es => es.forEach(e => e.target.closest('.row').classList.toggle('lit', e.isIntersecting)), { rootMargin: '-42% 0px -42% 0px' });
const lit = r => { if (mids) mids.observe($('.cover', r)); };
if (mids) { grid.classList.add('mids'); rows().forEach(lit); }
/* Beside the centred picture the pointer turns into an arrow, and a click slides. */
function zone(r, x) {
  const n = at(r), s = $('.strip', r).getBoundingClientRect(), d = x - s.left - s.width / 2, w = stops(r)[n].offsetWidth / 2;
  return d > w ? 'next' : d < -w ? (n ? 'prev' : '') : 'mid';
}
let px = -1;
const point = () => { if (now && px >= 0) now.dataset.cur = zone(now, px); };
addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { px = e.clientX; point(); } }, { passive: true });
function playVideo(a, i, r) {
  const f = make('iframe');
  f.src = `https://www.youtube-nocookie.com/embed/${a.dataset.id}?autoplay=1`;
  f.title = name(r) + ' video';
  f.allow = 'autoplay; encrypted-media; fullscreen';
  f.allowFullscreen = true;
  i.append(f);
}
['pointerover', 'focusin'].forEach(t => grid.addEventListener(t, e => {
  const a = e.target.closest('.row:not(.open) .cover>a');
  if (a) load(a.getAttribute('href')).then(p => { if (!p.warm) { p.warm = true; warm(p); } }).catch(() => {});
}, { passive: true }));
/* Back from such a page to this one, kept as it was. */
addEventListener('pageshow', e => { if (e.persisted) { busy = false; document.body.getAnimations().forEach(x => x.cancel()); } });
addEventListener('popstate', async e => {
  await free();
  const h = e.state && e.state.project, r = h && rowOf(h);
  if (r) open(r, 'pop'); else if (home) close(); else location.replace(location.href);
});
addEventListener('resize', () => { if (now && !busy) { rest = scrollY; const s = $('.strip', now); s.scrollLeft = mid(s, stops(now)[Math.min(at(now), stops(now).length - 1)]); mark(now); } });
if (now) { now.full = true; grid.classList.add('has'); controls(now); mark(now); hold(true); addEventListener('load', () => { rest = scrollY; }); }

/* ---- Filters and search ---- */
const box = $('.find input'), sug = $('.sug'), hits = $('#hits'), filters = $('#f');
const TERMS = ['Heritage', 'Parametric', 'Tower', 'Library', 'Rhino', 'Sketches'];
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
  if (!home) { location.href = './' + (q ? '?q=' + encodeURIComponent(q) : '') + '#work'; return; }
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
  const d = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 }[e.key];
  if (d) { e.preventDefault(); return exit(d); }
  if (e.key === 'ArrowRight') { e.preventDefault(); step(now, 1); }
  if (e.key === 'ArrowLeft') { e.preventDefault(); step(now, -1); }
});
})();
