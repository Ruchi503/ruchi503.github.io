/* The garden: petals that move away from a finger, and a mandala flower wherever someone taps.
   You don't need to change this file. */
(function () {
  "use strict";
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const make = (tag, cls) => { const n = document.createElement(tag); if (cls) n.className = cls; return n; };
  // A small random-number maker, so a flower looks the same when its page is opened again.
  const dice = seed => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  /* ---------- the flowers ---------- */
  // Colors from Ruchi's mandalas.
  const SETS = [
    ["#f7718f", "#f9c58d", "#7fbdf2", "#8a7cf0", "#c9f59a"],
    ["#ee7fb8", "#f6a94a", "#7fb88a", "#b096de", "#f7d65a"],
    ["#8f86e8", "#f2a3cf", "#7fd8e0", "#f7c86a", "#b9a2f0"],
    ["#f28c4a", "#f7d65a", "#ee7fb8", "#8a7cf0", "#8fd19a"],
    ["#5fb6e8", "#c3a6f2", "#f9a7c4", "#f7c86a", "#8fd8c8"]
  ];
  const INK = "#3a2463";
  const petal = (g, from, to, wide, kind) => {
    const len = to - from;
    g.beginPath();
    if (kind === 0) {            // round petal
      g.moveTo(0, -from);
      g.bezierCurveTo(wide * 1.2, -from - len * 0.35, wide, -to, 0, -to);
      g.bezierCurveTo(-wide, -to, -wide * 1.2, -from - len * 0.35, 0, -from);
    } else if (kind === 1) {     // pointed petal
      g.moveTo(0, -from);
      g.quadraticCurveTo(wide * 1.5, -from - len * 0.45, 0, -to);
      g.quadraticCurveTo(-wide * 1.5, -from - len * 0.45, 0, -from);
    } else {                     // heart-shaped petal
      g.moveTo(0, -from);
      g.bezierCurveTo(wide * 1.5, -from - len * 0.5, wide * 1.1, -to * 1.04, 0, -to + len * 0.16);
      g.bezierCurveTo(-wide * 1.1, -to * 1.04, -wide * 1.5, -from - len * 0.5, 0, -from);
    }
    g.closePath();
  };
  const plan = seed => {
    const r = dice(seed), set = SETS[Math.floor(r() * SETS.length)], folds = [8, 8, 10, 12][Math.floor(r() * 4)];
    const rings = 3 + Math.floor(r() * 2), radius = 46 + r() * 34, first = Math.floor(r() * 5), parts = [];
    for (let k = 0; k < rings; k++) {     // from the outside in
      const out = 1 - k * (0.78 / rings);
      parts.push({
        to: out, from: Math.max(0.12, out - 0.42), kind: Math.floor(r() * 3), color: set[(first + k) % 5], inner: set[(first + k + 2) % 5],
        half: k % 2 ? 0.5 : 0, dots: r() > 0.55, vein: r() > 0.45, late: (rings - 1 - k) * 0.13
      });
    }
    return { folds, parts, radius, heart: set[(first + 3) % 5], seed };
  };
  const ease = t => { t = Math.min(1, Math.max(0, t)); const b = t - 1; return 1 + 2.1 * b * b * b + 1.1 * b * b; };
  const draw = (g, f, t) => {
    const R = f.radius;
    g.lineJoin = g.lineCap = "round";
    g.strokeStyle = INK;
    f.parts.forEach(p => {
      const s = ease((t - p.late) / 0.55);
      if (s <= 0) return;
      const to = p.to * R, from = p.from * R, wide = Math.PI * to / f.folds * 0.62;
      for (let i = 0; i < f.folds; i++) {
        g.save();
        g.rotate((i + p.half) * 2 * Math.PI / f.folds + (1 - s) * 0.7);
        g.scale(s, s);
        petal(g, from, to, wide, p.kind);
        g.fillStyle = p.color; g.fill();
        g.lineWidth = 1.6; g.stroke();
        petal(g, from + (to - from) * 0.24, to - (to - from) * 0.24, wide * 0.48, 1);
        g.fillStyle = p.inner; g.fill();
        g.lineWidth = 1; g.stroke();
        if (p.vein) { g.beginPath(); g.moveTo(0, -from - (to - from) * 0.3); g.lineTo(0, -to + (to - from) * 0.32); g.stroke(); }
        if (p.dots) { g.beginPath(); g.arc(0, -to - 3.6, 2.1, 0, 6.3); g.fillStyle = p.inner; g.fill(); g.stroke(); }
        g.restore();
      }
    });
    const s = ease(t / 0.4);
    if (s > 0) {
      g.beginPath(); g.arc(0, 0, R * 0.15 * s, 0, 6.3); g.fillStyle = f.heart; g.fill(); g.lineWidth = 1.6; g.stroke();
      g.beginPath(); g.arc(0, 0, R * 0.06 * s, 0, 6.3); g.fillStyle = INK; g.fill();
    }
  };
  const bed = make("div", "garden-bed");
  bed.setAttribute("aria-hidden", "true");
  document.body.prepend(bed);
  const KEEP = "ruchi-garden" + location.pathname, MOST = 30;
  let planted = [];
  try { planted = JSON.parse(sessionStorage.getItem(KEEP)) || []; } catch (e) { /* starts empty */ }
  const plant = (p, grow) => {
    const f = plan(p.seed);
    if (p.r) f.radius = Math.min(f.radius, p.r);
    const side = Math.ceil(f.radius * 2 + 24), d = Math.min(window.devicePixelRatio || 1, 2);
    const c = make("canvas", "bloom"), g = c.getContext("2d");
    c.width = c.height = side * d;
    if (p.soft) c.classList.add("soft");
    c.style.cssText = `left:${p.x * 100}%;top:${p.y}px;width:${side}px;height:${side}px;margin:${-side / 2}px 0 0 ${-side / 2}px`;
    bed.append(c);
    const paint = t => {
      g.setTransform(d, 0, 0, d, 0, 0);
      g.clearRect(0, 0, side, side);
      g.translate(side / 2, side / 2);
      draw(g, f, t);
    };
    if (!grow || calm.matches) { paint(2); return; }
    const start = performance.now();
    const step = now => { const t = (now - start) / 1000; paint(t); if (t < 1.2) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  };
  const fitBed = () => { bed.style.height = document.documentElement.scrollHeight + "px"; };
  fitBed();
  planted.forEach(p => plant(p, false));
  // How far a spot is from the nearest words, so a flower can stay clear of them.
  const toWords = (x, y) => {
    let near = 999;
    document.querySelectorAll("main h1, main h2, main h3, main p, main nav a, main li, main .caption span").forEach(n => {
      const b = n.getBoundingClientRect();
      if (!b.width || b.top > y + 130 || b.bottom < y - 130) return;
      const words = document.createRange();
      words.selectNodeContents(n);
      [...words.getClientRects()].forEach(q => {
        near = Math.min(near, Math.hypot(Math.max(q.left - x, 0, x - q.right), Math.max(q.top - y, 0, y - q.bottom)));
      });
    });
    return near;
  };
  const grow = (x, y) => {
    const room = toWords(x, y) - 6;
    const p = { r: Math.max(26, Math.min(90, room)), soft: room < 26, x: x / document.documentElement.clientWidth, y: Math.round(y + scrollY), seed: Math.floor(Math.random() * 1e9) };
    fitBed();
    planted.push(p);
    if (planted.length > MOST) { planted.shift(); bed.firstChild.remove(); }
    try { sessionStorage.setItem(KEEP, JSON.stringify(planted)); } catch (e) { /* this visit only */ }
    plant(p, true);
  };

  // A tap on an empty spot. Taps on art, buttons, words you can use, and the bottom bar do what they always do.
  const BUSY = "a,button,input,textarea,select,label,form,dialog,video,iframe,.hero,.work,.room,.canvas,.tools,.product-picture,.asking,.top,.bottom,.portrait,img";
  let down = null;
  addEventListener("pointerdown", e => { down = e.isPrimary ? { x: e.clientX, y: e.clientY, t: performance.now() } : null; });
  addEventListener("pointercancel", () => { down = null; });
  addEventListener("pointerup", e => {
    const d = down;
    down = null;
    if (!d || performance.now() - d.t > 600 || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 10) return;
    if (e.button || !on || document.body.classList.contains("menu-open") || document.querySelector("dialog[open]")) return;
    if (!(e.target instanceof Element) || e.target.closest(BUSY)) return;
    if (String(getSelection()).length) return;
    grow(e.clientX, e.clientY);
  });

  /* ---------- the petals ---------- */
  let on = true;
  try { on = localStorage.getItem("ruchi-snow") !== "off"; } catch (e) { /* stays on */ }
  const sky = make("canvas", "snow"), pen = sky.getContext("2d");
  sky.setAttribute("aria-hidden", "true");
  document.body.prepend(sky);
  const HUES = ["#f6a03c", "#f7c04a", "#f28a5a", "#f29ac4", "#e98bd0", "#b79af0"];
  let w = 0, h = 0, petals = [], frame = 0, last = 0;
  const loose = anywhere => {
    const near = Math.random();
    return { x: Math.random() * w, y: anywhere ? Math.random() * h : -24, size: 7 + near * 9, speed: 14 + near * 24, turn: Math.random() * 6.3,
      spin: (Math.random() - 0.5) * 1.6, tip: Math.random() * 6.3, sway: Math.random() * 6.3, vx: 0, vy: 0, color: HUES[Math.floor(Math.random() * HUES.length)], alpha: 0.4 + near * 0.35 };
  };
  const size = () => {
    const d = Math.min(window.devicePixelRatio || 1, 2), wide = innerWidth !== w;
    w = innerWidth; h = innerHeight;
    sky.width = w * d; sky.height = h * d;
    pen.setTransform(d, 0, 0, d, 0, 0);
    if (wide) petals = Array.from({ length: Math.max(16, Math.min(48, Math.round(w * h / 19000))) }, () => loose(true));
    fitBed();
  };
  // The wind a finger or mouse makes.
  let hand = null;
  const move = (x, y) => {
    const now = performance.now(), dt = hand ? (now - hand.t) / 1000 : 1;
    if (hand && dt > 0 && dt < 0.12) {
      const vx = Math.max(-900, Math.min(900, (x - hand.x) / dt)), vy = Math.max(-900, Math.min(900, (y - hand.y) / dt));
      petals.forEach(p => {
        const dx = p.x - x, dy = p.y - y, far = Math.hypot(dx, dy) || 1;
        if (far > 150) return;
        const push = (1 - far / 150);
        p.vx += (vx * 0.22 + dx / far * 90) * push;
        p.vy += (vy * 0.22 + dy / far * 90) * push;
        p.spin += (Math.random() - 0.5) * 5 * push;
      });
    }
    hand = { x, y, t: now };
  };
  addEventListener("mousemove", e => move(e.clientX, e.clientY), { passive: true });
  addEventListener("touchmove", e => { const f = e.touches[0]; if (f) move(f.clientX, f.clientY); }, { passive: true });
  addEventListener("touchend", () => { hand = null; }, { passive: true });
  const step = now => {
    const t = Math.min((now - last) / 1000, 0.05), slow = Math.exp(-t * 1.5);
    last = now;
    pen.clearRect(0, 0, w, h);
    petals.forEach((p, i) => {
      p.vx *= slow; p.vy *= slow;
      p.spin += (Math.sign(p.spin) * 0.5 - p.spin) * t * 0.8;
      p.sway += t * 0.9;
      p.tip += t * (1 + Math.abs(p.vx) * 0.01);
      p.x += (Math.sin(p.sway) * 14 + p.vx) * t;
      p.y += (p.speed + p.vy) * t;
      p.turn += p.spin * t;
      if (p.y > h + 30 || p.x < -60 || p.x > w + 60) petals[i] = p = loose(false);
      pen.save();
      pen.globalAlpha = p.alpha;
      pen.translate(p.x, p.y);
      pen.rotate(p.turn);
      pen.scale(1, 0.45 + 0.55 * Math.abs(Math.cos(p.tip)));     // it tumbles as it falls
      pen.beginPath();
      pen.moveTo(0, p.size);
      pen.bezierCurveTo(p.size * 0.95, p.size * 0.35, p.size * 0.7, -p.size, 0, -p.size * 0.72);
      pen.bezierCurveTo(-p.size * 0.7, -p.size, -p.size * 0.95, p.size * 0.35, 0, p.size);
      pen.fillStyle = p.color;
      pen.fill();
      pen.restore();
    });
    frame = requestAnimationFrame(step);
  };
  const button = make("button", "snow-switch");
  button.type = "button";
  const play = () => {
    cancelAnimationFrame(frame);
    const go = on && !calm.matches;
    sky.hidden = !go;
    bed.hidden = !on;
    button.textContent = on ? "Stop the garden" : "Grow the garden";
    if (go && !document.hidden) { last = performance.now(); frame = requestAnimationFrame(step); }
  };
  button.addEventListener("click", () => {
    on = !on;
    try { localStorage.setItem("ruchi-snow", on ? "on" : "off"); } catch (e) { /* this page only */ }
    play();
  });
  const line = document.querySelector(".bottom p");
  if (line) line.after(button);
  const hello = document.querySelector(".hello p");
  if (hello) {
    const hint = make("p", "garden-hint");
    hint.textContent = "Tap an empty spot to grow a flower.";
    hello.after(hint);
  }
  document.body.classList.add("has-garden");
  addEventListener("resize", size);
  addEventListener("load", fitBed);
  document.addEventListener("visibilitychange", play);
  calm.addEventListener("change", play);
  size();
  play();
})();
