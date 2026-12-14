// Pause off-screen covers; preserve continuous motion while hovered or keyboard-focused.
(() => {
  const covers = document.querySelectorAll('.raitraff-cover');
  if (!('IntersectionObserver' in window)) { covers.forEach(el => el.classList.add('is-visible')); return; }
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => entry.target.classList.toggle('is-visible', entry.isIntersecting));
  }, { rootMargin:'100px' });
  covers.forEach(el => observer.observe(el));
})();
