// The controls stay in place for the whole page; this seats them in the bar.
(() => {
  'use strict';
  const root = document.documentElement, bar = document.querySelector('.bar'), main = document.querySelector('main'), pill = document.querySelector('#theme');
  const seat = () => {
    const height = bar.offsetHeight, offset = Math.max(18, Math.min(36, innerHeight * .029));
    const rest = offset + pill.offsetHeight / 2 - height / 2, top = Math.max(0, main.getBoundingClientRect().top - height);
    root.style.setProperty('--lift', Math.max(0, Math.min(rest, top)) + 'px');
    root.classList.toggle('landed', top < rest + height / 2);
  };
  addEventListener('scroll', seat, { passive: true }); addEventListener('resize', seat); seat();

  // Down hides the bar, up shows it. It stays until the text is well under way.
  const menu = document.querySelector('#menu'), show = () => root.classList.remove('away');
  let last = scrollY, turn = last, down = false;
  addEventListener('scroll', () => {
    const y = Math.max(0, Math.min(scrollY, root.scrollHeight - innerHeight));
    if (y === last) return;
    if (y > last !== down) { down = y > last; turn = last }
    last = y;
    if (!down ? turn - y > 3 : main.getBoundingClientRect().top > -60) show();
    else if (down && y - turn > 12 && menu.getAttribute('aria-expanded') !== 'true') root.classList.add('away');
  }, { passive: true });
  for (const part of document.querySelectorAll('.home header, .home .brand')) part.addEventListener('focusin', show);
  const links = [...document.querySelectorAll('#navigation a')].filter(a => a.getAttribute('href').startsWith('#') && a.hash !== '#contact');
  if (links.length) {
    const watch = new IntersectionObserver(entries => entries.forEach(({ target, isIntersecting }) => {
      const link = links.find(a => a.hash === '#' + target.id);
      link.classList.toggle('here', isIntersecting);
      isIntersecting ? link.setAttribute('aria-current', 'true') : link.removeAttribute('aria-current');
    }), { rootMargin: '-35% 0px -64% 0px' });
    links.forEach(a => { const s = document.querySelector(a.hash); if (s) watch.observe(s) });
  }
})();