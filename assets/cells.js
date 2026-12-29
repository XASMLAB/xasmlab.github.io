(() => {
  'use strict';

  const poster = document.querySelector('.cells');
  if (!window.Path2D || !window.IntersectionObserver || !window.ResizeObserver ||
      typeof faces === 'undefined') return;

  const field = poster.querySelector('.field');
  const canvas = poster.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const origin = 193;
  const clamp = x => Math.max(0, Math.min(1, x));
  function ease(x) {
    x = clamp(x);
    return x * x * (3 - 2 * x);
  }

  // The seam centres belong to both faces. Leave the bevel exposed.
  const cells = faces.map((face, id) => {
    let x = 0, y = 0;
    for (let k = 0; k < 12; k += 2) {
      x += face[k] / 6;
      y += face[k + 1] / 6;
    }
    const path = new Path2D();
    for (let k = 0; k < 12; k += 2) {
      const dx = face[k] - x, dy = face[k + 1] - y;
      const inset = 1 - 3.6 / Math.hypot(dx, dy);
      path.lineTo(x + dx * inset, y + dy * inset);
    }
    path.closePath();
    const radius = Math.hypot(x - 1700, y - 2840);
    const weight = ease((2400 - radius) / 440);
    return { id, x, y, path, weight, value: face[12] / 255,
             neighbours: face.slice(13), touch: -10 };
  });

  // Each update can only arrive through a shared side. Similar values
  // exchange sooner. Change the preferred direction between generations.
  function propagate(angle) {
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const times = new Float32Array(cells.length).fill(Infinity);
    times[origin] = 0;
    const queue = [origin];
    while (queue.length) {
      const id = queue.pop(), a = cells[id];
      for (const next of a.neighbours) {
        const b = cells[next];
        const along = ((b.x - a.x) * dx + (b.y - a.y) * dy) / 96;
        const step = .156 + .19 * Math.abs(a.value - b.value) - .048 * along;
        const arrival = times[id] + step;
        if (arrival >= times[next]) continue;
        times[next] = arrival;
        let k = queue.length;
        while (k && times[queue[k - 1]] < arrival) k--;
        queue.splice(k, 0, next);
      }
    }
    return times;
  }

  const period = 13.8;
  let waves;
  function prepare() {
    waves = [[0, 2.7], [4.4, -.32], [9.3, 1.14]].map(([start, angle], n) => {
      const times = propagate(angle);
      return cells.map(({id, x, y}) => {
        const dx = x - cells[origin].x, dy = y - cells[origin].y;
        const facing = (dx * Math.cos(angle) + dy * Math.sin(angle)) / Math.max(1, Math.hypot(dx, dy));
        const grain = Math.sin(id * 41.31 + n * 15.2) * 4357.1;
        const u = grain - Math.floor(grain);
        return {
          at: (start + times[id]) % period,
          power: (.68 + .32 * facing) * (.46 + .64 * u),
          decay: .49 + .39 * u
        };
      });
    });
  }

  let budget = 850000, visibleCells = [], frame = 0;
  let time = .94, previous = 0, samples = 0, elapsed = 0;
  let visible = false, ready = false, dirty = true;
  function resize() {
    const box = poster.getBoundingClientRect(), crop = field.getBoundingClientRect();
    const w = box.width, h = box.height;
    const scale = Math.min(devicePixelRatio || 1, 2, Math.sqrt(budget / (w * h)));
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    const sx = canvas.width / w, sy = canvas.height / h;
    const left = crop.left - box.left, top = crop.top - box.top;
    ctx.setTransform(sx * crop.width / 2560, 0, 0, sy * crop.height / 2560, sx * left, sy * top);
    visibleCells = cells.filter(({x, y, id}) =>
      id !== origin && left + (x + 72) * crop.width / 2560 > 0 &&
      left + (x - 72) * crop.width / 2560 < w &&
      top + (y + 72) * crop.height / 2560 > 0 &&
      top + (y - 72) * crop.height / 2560 < h);
    dirty = false;
  }

  function tick(now) {
    const dt = previous ? (now - previous) / 1000 : 0;
    previous = now;
    time += Math.min(.05, dt);
    if (dt > 0 && dt < .15 && budget > 350000) {
      elapsed += dt;
      if (++samples === 90) {
        if (elapsed > 1.86) {
          budget = Math.max(350000, canvas.width * canvas.height * .72);
          dirty = true;
        }
        samples = elapsed = 0;
      }
    }
    if (dirty) resize();
    ctx.clearRect(-2, -2, 2564, 2564);
    const phase = time % period;
    for (const cell of visibleCells) {
      let light = 0;
      for (const wave of waves) {
        const {at, power, decay} = wave[cell.id];
        let t = phase - at;
        if (t < 0) t += period;
        if (t > 1.74) continue;
        // A quick uptake, then a shallow undershoot before settling.
        const peak = ease(t / .16) * (1 - ease((t - .16) / decay));
        const wake = ease((t - .4) / .48) * (1 - ease((t - .88) / .86));
        light += power * (.43 * peak - .235 * wake);
      }
      const age = time - cell.touch;
      if (age > 0 && age < 1.15)
        light += .38 * ease(age / .13) * (1 - ease((age - .13) / 1.02));
      const alpha = Math.abs(light) * cell.weight;
      if (alpha < .004) continue;
      ctx.globalAlpha = Math.min(.55, alpha);
      ctx.fillStyle = light > 0 ? '#fff' : '#101010';
      ctx.fill(cell.path);
    }
    frame = requestAnimationFrame(tick);
  }

  let lastCell = -1;
  function excite(event) {
    if (!frame) return;
    const rect = field.getBoundingClientRect();
    const x = (event.clientX - rect.left) * 2560 / rect.width;
    const y = (event.clientY - rect.top) * 2560 / rect.height;
    let best = 54 ** 2, id = -1;
    for (const cell of cells) {
      const d = (x - cell.x) ** 2 + (y - cell.y) ** 2;
      if (d < best) { id = cell.id; best = d }
    }
    if (id < 0 || (lastCell === id && event.type === 'pointermove')) return;
    lastCell = id;
    const cell = cells[id];
    if (time - cell.touch > .58) cell.touch = time;
    for (const next of cell.neighbours)
      if (time - cells[next].touch > .85) cells[next].touch = time + .14;
  }
  poster.addEventListener('pointermove', excite, {passive: true});
  poster.addEventListener('pointerdown', excite, {passive: true});
  poster.addEventListener('pointerleave', () => { lastCell = -1 });

  function sync() {
    cancelAnimationFrame(frame);
    frame = previous = samples = elapsed = 0;
    if (document.documentElement.classList.contains('paused') || reduced.matches || document.hidden || !visible || !ready) return;
    if (!waves) prepare();
    dirty = true;
    frame = requestAnimationFrame(tick);
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(poster);
  new ResizeObserver(() => { dirty = true }).observe(poster);
  document.addEventListener('visibilitychange', sync);
  document.addEventListener('motionchange', sync);
  reduced.addEventListener('change', sync);
  const photo = field.querySelector('img');
  function start() { ready = true; sync() }
  if (photo.complete && photo.naturalWidth) start();
  else photo.addEventListener('load', start, {once: true});
})();
