// The drawings that explain the page: the two models and a bit comparison.
// Each rests when it is off screen.
(() => {
  'use strict';
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const loops = [];
  let stopped = reduced.matches;

  // draw(seconds since last frame, whether anything may move)
  function loop(element, draw, margin = '0px') {
    let visible = false, frame = 0, last = 0;
    const tick = now => {
      frame = 0;
      if (!visible || document.hidden) { last = 0; return }
      const passed = last ? (now - last) / 1000 : 0; last = now;
      draw(stopped ? 0 : passed, !stopped);
      if (!stopped) wake();
    };
    const wake = () => { if (!frame && visible && !document.hidden) frame = requestAnimationFrame(tick) };
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; last = 0; wake() }, { rootMargin: margin }).observe(element);
    new ResizeObserver(wake).observe(element);
    document.addEventListener('visibilitychange', () => { last = 0; wake() });
    loops.push(wake);
    return wake;
  }
  function stop(value) {
    stopped = value;
    loops.forEach(wake => wake());
  }
  reduced.addEventListener('change', () => stop(reduced.matches));
  document.querySelector('#theme')?.addEventListener('click', () => requestAnimationFrame(() => loops.forEach(wake => wake())));

  /* ---- The two models. Each unfolds as its section arrives. ---- */
  document.querySelectorAll('.object').forEach(box => {
    const canvas = box.querySelector('canvas'), mode = Number(box.dataset.study), zoom = Number(box.dataset.zoom);
    const view = { mode, t: 4, x: 0, y: 0, fold: 1 };
    let render, tried = false, drag = null, tx = 0, ty = 0, vx = 0;
    const make = () => { tried = true; try { render = createField(canvas) } catch (error) { console.warn(error) } };
    const wake = loop(canvas, (passed, moving) => {
      if (!tried) make();
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!render || !w) return;
      const dt = Math.min(.05, passed), rect = canvas.getBoundingClientRect();
      // Open from flat while the section crosses the lower part of the screen.
      const seen = Math.max(0, Math.min(1, (innerHeight - rect.top) / (rect.height * .8)));
      const goal = moving ? 1 - seen : 0;
      view.fold += (goal - view.fold) * (moving ? 1 - Math.exp(-passed * 5) : 1);
      view.t += dt * .55;
      if (!drag) { tx += vx * dt; vx *= Math.exp(-dt * 4) }
      const k = moving ? 1 - Math.exp(-dt * 12) : 1;
      view.x += (tx - view.x) * k; view.y += (ty - view.y) * k;
      const pixel = Math.min(Math.max(1.25, devicePixelRatio || 1), 2, 1600 / Math.max(w, h));
      const travel = moving ? (rect.top + rect.height / 2 - innerHeight / 2) / innerHeight : 0;
      render({ ...view, x: view.x + travel * .7, fold: Math.max(0, Math.min(1, view.fold)), zoom, pixel, width: Math.round(w * pixel), height: Math.round(h * pixel) });
      box.classList.add('live');
    });
    canvas.addEventListener('pointerdown', e => { if (!e.isPrimary || e.button) return; canvas.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY, t: e.timeStamp }; vx = 0 });
    canvas.addEventListener('pointermove', e => {
      if (!drag || !e.isPrimary) return;
      const s = 4 / Math.min(canvas.clientWidth, canvas.clientHeight), dx = (e.clientX - drag.x) * s;
      tx += dx; ty += (e.clientY - drag.y) * s;
      vx = Math.max(-2, Math.min(2, dx / Math.max(.008, (e.timeStamp - drag.t) / 1000) * .5));
      drag = { x: e.clientX, y: e.clientY, t: e.timeStamp }; wake();
    });
    canvas.addEventListener('lostpointercapture', () => { drag = null });
    canvas.addEventListener('keydown', e => {
      const x = { ArrowLeft: -.2, ArrowRight: .2 }[e.key];
      if (e.key === 'Home') tx = ty = 0; else if (x) tx += x; else return;
      e.preventDefault(); wake();
    });
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); render = null; box.classList.remove('live') });
    canvas.addEventListener('webglcontextrestored', () => { make(); wake() });
  });

  function sheet(canvas) {
    const w = canvas.clientWidth, h = canvas.clientHeight, p = Math.min(devicePixelRatio || 1, 2);
    const W = Math.round(w * p), H = Math.round(h * p);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(p, 0, 0, p, 0, 0); ctx.clearRect(0, 0, w, h);
    return { ctx, w, h, ink: getComputedStyle(canvas).color };
  }

  /* ---- Method: two results stream past a line that compares them. ---- */
  const compare = document.querySelector('.compare');
  if (compare) {
    const canvas = compare.querySelector('canvas'), result = document.querySelector('#result');
    const bit = (row, col) => { let n = Math.imul(row * 7919 + col * 104729 + 17, 2654435761) >>> 0; n ^= n >>> 15; n = Math.imul(n, 2246822519) >>> 0; return (n >>> 13) & 1 };
    let travel = 0, next = 9, wrong = null, state = 'identical', caught = 0;
    const say = value => { if (value !== state) { state = value; result.value = value === 'identical' ? 'Identical so far' : 'One bit is different' } compare.classList.toggle('failed', value !== 'identical') };
    const wake = loop(canvas, (passed, moving) => {
      const { ctx, w, h, ink } = sheet(canvas);
      if (!w) return;
      const size = Math.max(17, Math.min(30, w / 42)), step = size * 1.42, gap = w < 600 ? 22 : w * .06;
      const block = (w - gap) / 2, columns = Math.floor(block / (size * .92)), cell = block / columns, line = h * .5;
      travel += Math.min(.1, passed) * step * .95;
      if (moving && !wrong && travel / step > next) wrong = { row: Math.ceil((travel + h - line) / step) + 1 };
      const first = Math.floor((travel - line) / step) - 1, last = Math.ceil((travel + h - line) / step) + 1;
      ctx.font = `600 ${size}px XASMFont, monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = ink;
      for (let row = first; row <= last; row++) {
        const y = line + row * step - travel, away = y - line;
        // Waiting below the line, read at the line, confirmed above it.
        const near = Math.max(0, 1 - Math.abs(away) / (step * .9));
        const edge = Math.min(1, y / (h * .22), (h - y) / (h * .22));
        const base = (away > 0 ? .2 : .5) + near * .5;
        for (let side = 0; side < 2; side++) for (let c = 0; c < columns; c++) {
          let value = bit(row, c);
          const bad = wrong && wrong.row === row && c === columns - 1;
          if (bad && side) value ^= 1;
          const x = side * (block + gap) + (c + .5) * cell;
          if (bad && away < step * .45) {
            ctx.globalAlpha = Math.max(0, edge); ctx.fillStyle = '#f13210';
            ctx.fillRect(x - cell * .5, y - step * .46, cell, step * .92);
            ctx.fillStyle = '#101010'; ctx.fillText(value, x, y + size * .04); ctx.fillStyle = ink;
          } else { ctx.globalAlpha = Math.max(0, Math.min(1, base) * edge); ctx.fillText(value, x, y + size * .04) }
        }
        if (wrong && wrong.row === row) {
          if (away < step * .45 && !caught) { caught = 1; say('different') }
          if (y < 0) { wrong = null; caught = 0; say('identical'); next = travel / step + 14 }
        }
      }
      ctx.globalAlpha = 1; ctx.strokeStyle = state === 'identical' ? ink : '#f13210'; ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (const y of [line - step * .56, line + step * .56]) { ctx.moveTo(0, y); ctx.lineTo(w, y) }
      ctx.stroke();
    });
    document.fonts?.ready.then(wake);
  }

  /* ---- Performance: the bars shoot out together, once, and settle. ---- */
  const chart = document.querySelector('.chart');
  if (chart && !stopped) {
    const labels = [...chart.querySelectorAll('.case i')].map(bar => ({ node: bar.querySelector('span'), final: bar.textContent, v: parseFloat(bar.style.getPropertyValue('--v')) }));
    const show = g => {
      chart.style.setProperty('--g', g);
      for (const { node, final, v } of labels) node.textContent = g < 1 ? (v * g).toFixed(2) + '×' : final;
    };
    show(0);
    new IntersectionObserver(([e], observer) => {
      if (!e.isIntersecting) return;
      observer.disconnect();
      const began = performance.now();
      const run = now => {
        const t = stopped ? 1 : Math.max(0, Math.min(1, (now - began) / 850));
        show(t < 1 ? 1 - (1 - t) ** 4 : 1);
        if (t < 1) requestAnimationFrame(run);
      };
      requestAnimationFrame(run);
    }, { threshold: .3 }).observe(chart);
  }

  stop(stopped);
})();
