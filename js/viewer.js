/* Project viewer.
   On a project page it adds arrows, a counter, keys and zoom to the slides.
   On the home page it opens a project over the page, growing out of its cover. */
(() => {
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const EASE = 'cubic-bezier(.76,0,.24,1)';
const pad = n => String(n).padStart(2, '0');

/* Make one viewer work. next(url) opens the following project. Returns a clean-up function. */
function start(v, { next, close }) {
  const track = v.querySelector('.v-track'), slides = [...track.children], last = slides.length - 1;
  const count = v.querySelector('.v-count'), off = new AbortController(), on = { signal: off.signal };
  let at = 0, want = 0, settle, wheelLock = 0;

  const arrow = (cls, label, d) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'v-arrow ' + cls; b.setAttribute('aria-label', label);
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
    v.append(b);
    return b;
  };
  const prev = arrow('v-prev', 'Previous slide', 'M21 12H4M11 5l-7 7 7 7');
  const nxt = arrow('v-nxt', 'Next slide', 'M3 12h17M13 5l7 7-7 7');

  const unzoom = () => track.querySelectorAll('.zoom').forEach(s => s.classList.remove('zoom'));
  const stopVideo = () => track.querySelectorAll('.v-video iframe').forEach(f => f.remove());
  const show = () => {
    count.textContent = `${pad(at + 1)} / ${pad(last + 1)}`;
    prev.disabled = at === 0;
    nxt.setAttribute('aria-label', at === last ? 'Open next project' : 'Next slide');
    slides.forEach((s, i) => { s.inert = i !== at; });
  };
  const go = n => {
    if (n > last) return next(slides[last].querySelector('a').getAttribute('href'));
    want = Math.max(0, n);
    unzoom();
    track.scrollTo({ left: want * track.clientWidth, behavior: calm ? 'instant' : 'smooth' });
  };

  track.addEventListener('scroll', () => {
    const n = Math.max(0, Math.min(last, Math.round(track.scrollLeft / track.clientWidth)));
    if (n !== at) { at = n; unzoom(); stopVideo(); show(); }
    clearTimeout(settle);
    settle = setTimeout(() => { want = at; }, 160);
  }, on);
  prev.addEventListener('click', () => { go(want - 1); if (want === 0) nxt.focus({ preventScroll: true }); });
  nxt.addEventListener('click', () => go(want + 1));
  addEventListener('resize', () => track.scrollTo({ left: at * track.clientWidth, behavior: 'instant' }), on);
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); go(want + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); go(want - 1); }
    else if (e.key === 'Escape') { if (track.querySelector('.zoom')) unzoom(); else close(); }
  }, on);
  /* A mouse wheel moves one slide at a time. Sideways trackpad swipes scroll as usual. */
  track.addEventListener('wheel', e => {
    if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || e.ctrlKey) return;
    const s = slides[at];
    if (s.classList.contains('zoom') || s.scrollHeight > s.clientHeight + 1) return;
    e.preventDefault();
    const now = performance.now(), quiet = now - wheelLock > 180;
    wheelLock = now;
    if (quiet && Math.abs(e.deltaY) > 3) { const n = want + Math.sign(e.deltaY); if (n <= last) go(n); }
  }, { passive: false, signal: off.signal });

  track.addEventListener('click', e => {
    const a = e.target.closest('a');
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const s = a.closest('.v-slide');
    if (s.matches('.v-next')) { e.preventDefault(); next(a.getAttribute('href')); }
    else if (s.matches('.v-board')) {
      e.preventDefault();
      if (s.classList.contains('zoom')) return unzoom();
      const img = a.querySelector('img'), r = img.getBoundingClientRect();
      const key = e.detail === 0, fx = key ? .5 : (e.clientX - r.left) / r.width, fy = key ? .5 : (e.clientY - r.top) / r.height;
      s.style.setProperty('--zw', Math.max(r.width * 2, 1300) + 'px');
      img.sizes = '2400px';
      s.classList.add('zoom');
      s.scrollTo(fx * img.offsetWidth - s.clientWidth / 2, fy * img.offsetHeight - s.clientHeight / 2);
    } else if (s.matches('.v-video')) {
      e.preventDefault();
      const f = document.createElement('iframe');
      f.src = `https://www.youtube.com/embed/${a.dataset.id}?autoplay=1`;
      f.title = v.querySelector('.v-name').textContent + ' video';
      f.allow = 'autoplay; encrypted-media; fullscreen';
      f.allowFullscreen = true;
      s.append(f);
    }
  }, on);
  show();
  return () => { off.abort(); clearTimeout(settle); };
}

const own = document.querySelector('body > .v');
if (own) {
  const url = location.pathname;
  start(own, { next: h => { location.href = h; }, close: () => own.querySelector('.v-close').click() });
  addEventListener('popstate', () => { if (location.pathname !== url) location.reload(); });
  return;
}

/* ---- Home page ---- */
const grid = document.getElementById('g');
if (!grid) return;
const title = document.title, pages = new Map();
const load = href => {
  if (!pages.has(href)) {
    const p = fetch(href).then(r => { if (!r.ok) throw Error(r.status); return r.text(); })
      .then(t => { const d = new DOMParser().parseFromString(t, 'text/html'); return { v: d.querySelector('.v'), title: d.title }; });
    p.catch(() => pages.delete(href));
    pages.set(href, p);
  }
  return pages.get(href);
};
const cardOf = href => grid.querySelector(`a[href="${href}"]`);
let box = null, stop = null, current = '', busy = false;

/* Grow or shrink a picture between two places on the screen. */
function fly(src, from, to, grey) {
  const z = document.createElement('div'), img = new Image();
  z.id = 'v-zoom'; img.src = src; img.alt = ''; z.append(img); document.body.append(z);
  const k = (r, g) => ({ left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', filter: `grayscale(${g})` });
  return z.animate([k(from, grey[0]), k(to, grey[1])], { duration: 750, easing: EASE, fill: 'both' }).finished.then(() => z);
}
const greyNow = el => getComputedStyle(el).filter === 'none' ? 0 : 1;
const rest = open => [...document.body.children].forEach(el => { if (el !== box && el.id !== 'v-zoom') el.inert = open; });

function fill(p, href) {
  const v = document.importNode(p.v, true);
  v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true'); v.setAttribute('aria-label', v.querySelector('.v-name').textContent);
  if (stop) stop();
  if (box) box.replaceWith(v); else document.body.append(v);
  box = v; current = href; document.title = p.title;
  v.querySelector('.v-close').addEventListener('click', e => { e.preventDefault(); leave(); });
  stop = start(v, { next: follow, close: leave });
  rest(true);
}
async function open(href, push) {
  if (busy) return;
  busy = true;
  try {
    const p = await load(href), card = cardOf(href).querySelector('div'), from = card.getBoundingClientRect(), g = greyNow(card);
    history.scrollRestoration = 'manual';
    if (push) history.pushState({ project: href }, '', href);
    fill(p, href);
    document.body.style.overflow = 'hidden';
    if (!calm) {
      const pic = box.querySelector('.v-cover img');
      box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 450, delay: 150, fill: 'backwards' });
      pic.style.visibility = 'hidden';
      const z = await fly(card.querySelector('img').src, from, pic.getBoundingClientRect(), [g, 0]);
      pic.style.visibility = '';
      await pic.decode().catch(() => {});
      z.remove();
    }
    box.querySelector('.v-nxt').focus({ preventScroll: true });
  } catch (e) { location.href = href; }
  busy = false;
}
async function follow(href) {
  if (busy) return;
  busy = true;
  try {
    const p = await load(href);
    history.replaceState({ project: href }, '', href);
    fill(p, href);
    if (!calm) box.querySelector('.v-cover img').animate([{ opacity: .45 }, { opacity: 1 }], { duration: 500 });
    box.querySelector('.v-nxt').focus({ preventScroll: true });
  } catch (e) { location.href = href; }
  busy = false;
}
function leave() { if (!busy) history.back(); }
async function shut() {
  if (!box) return;
  busy = true;
  const card = cardOf(current), v = box, pic = v.querySelector('.v-cover img');
  let from = pic.getBoundingClientRect();
  if (from.right <= 0) { const t = v.querySelector('.v-track').getBoundingClientRect(); from = { left: 0, top: from.top, width: t.width, height: from.height }; }
  stop(); stop = null; box = null;
  rest(false);
  document.body.style.overflow = '';
  document.title = title;
  if (card.classList.contains('off')) document.querySelector('#f button').click();
  card.classList.add('on');
  const d = card.querySelector('div');
  let to = d.getBoundingClientRect();
  if (to.bottom < 60 || to.top > innerHeight - 60) { card.scrollIntoView({ block: 'center', behavior: 'instant' }); to = d.getBoundingClientRect(); }
  if (!calm) {
    v.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 350, fill: 'forwards' }).finished.then(() => v.remove());
    (await fly(d.querySelector('img').src, from, to, [0, greyNow(d)])).remove();
  }
  v.remove();
  card.focus({ preventScroll: true });
  history.scrollRestoration = 'auto';
  busy = false;
}
grid.addEventListener('click', e => {
  const a = e.target.closest('a.p');
  if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  open(a.getAttribute('href'), true);
});
['pointerover', 'focusin', 'touchstart'].forEach(t => grid.addEventListener(t, e => {
  const a = e.target.closest('a.p');
  if (a) load(a.getAttribute('href')).catch(() => {});
}, { passive: true }));
addEventListener('popstate', e => {
  const h = e.state && e.state.project;
  if (h) { if (!box) open(h, false); } else shut();
});
})();
