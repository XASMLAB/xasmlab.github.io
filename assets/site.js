const theme = document.querySelector('#theme');
const root = document.documentElement;

function describe(button, action) {
  button.setAttribute('aria-label', action);
  button.title = action;
}

function setTheme(light) {
  root.classList.toggle('light', light);
  describe(theme, light ? 'Switch to dark mode' : 'Switch to light mode');
}

try {
  setTheme(localStorage.getItem('xasmlab-motion-theme') === 'light');
} catch {
  setTheme(false);
}
theme.hidden = false;
theme.addEventListener('click', () => {
  const light = !root.classList.contains('light');
  setTheme(light);
  try {
    localStorage.setItem('xasmlab-motion-theme', light ? 'light' : 'dark');
  } catch {
    // Local files may have no persistent storage.
  }
});

const motion = document.querySelector('#motion');
if (motion) {
  motion.hidden = false;
  describe(motion, 'Pause image motion');
  root.classList.add('moving');
  motion.addEventListener('click', () => {
    const paused = root.classList.toggle('paused');
    document.dispatchEvent(new Event("motionchange"));
    describe(motion, paused ? 'Resume image motion' : 'Pause image motion');
  });
}

const bit = document.querySelector('#bit');
if (bit) {
  const figure = bit.closest('figure');
  const result = figure.querySelector('output');
  bit.disabled = false;
  bit.addEventListener('click', () => {
    const different = figure.classList.toggle('changed');
    bit.textContent = different ? '1' : '0';
    describe(bit, 'Flip last bit, currently ' + bit.textContent);
    result.value = different ? 'different' : 'identical';
  });
}

const colour = document.querySelector('#colour');
if (colour) {
  colour.hidden = false;
  colour.addEventListener('click', () => {
    colour.textContent = root.classList.toggle('colour') ? 'Mono' : 'Colour';
  });
}

const menu = document.querySelector('#menu');
const header = menu.closest('header');
function showMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  menu.textContent = open ? 'Close' : 'Menu';
}
menu.addEventListener('click', () => showMenu(menu.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) showMenu(false);
});
document.addEventListener('focusin', event => {
  if (!header.contains(event.target)) showMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    showMenu(false);
    menu.focus();
  }
});
