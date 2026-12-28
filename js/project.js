// Load the YouTube player only when someone asks for it. Without script the link opens YouTube.
document.querySelectorAll('.video').forEach(a => a.addEventListener('click', e => {
  if (e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  const box = document.createElement('div');
  box.className = 'video';
  const f = document.createElement('iframe');
  f.src = `https://www.youtube.com/embed/${a.dataset.id}?autoplay=1`;
  f.title = document.querySelector('h1').textContent + ' video';
  f.allow = 'autoplay; encrypted-media; fullscreen';
  f.allowFullscreen = true;
  box.append(f);
  a.replaceWith(box);
}));
