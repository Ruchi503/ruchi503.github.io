/* This file makes the website work. You don't need to change it. */
(async function () {
  "use strict";
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const make = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  };

  // A typing slip in my-details.js stops it loading, so say so plainly.
  if (typeof MY_DETAILS === "undefined") {
    document.body.prepend(make("p", "notice",
      "my-details.js has a small typing mistake, so your details can't load. Check for a missing quote mark or comma near your last change."));
    return;
  }

  const me = MY_DETAILS;
  const TYPES = { painting: "Paintings and drawings", digital: "Digital illustrations", indian: "Indian designs", abstract: "Abstract art" };
  const KIND = { painting: "art", digital: "digital illustration", indian: "Indian design", abstract: "abstract art" };
  const clean = v => String(v || "").trim().replace(/^@/, "");

  /* ---------- the menu button ---------- */
  const top = $(".top"), nav = top && $("nav", top);
  if (nav && $("a[href='contact.html']", nav)) {
    const root = document.body, b = make("button", "menu");
    b.type = "button";
    b.append(make("span"));
    const set = open => {
      root.classList.toggle("menu-open", open);
      b.setAttribute("aria-expanded", open);
      b.setAttribute("aria-label", open ? "Close the menu" : "Open the menu");
      $$("main, .bottom").forEach(n => { n.inert = open; });
    };
    top.insertBefore(b, nav);
    root.classList.add("has-menu");
    set(false);
    b.addEventListener("click", () => set(!root.classList.contains("menu-open")));
    nav.addEventListener("click", () => set(false));
    addEventListener("keydown", e => { if (e.key === "Escape" && root.classList.contains("menu-open")) { set(false); b.focus(); } });
  }

  /* ---------- snow, behind everything ---------- */
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  // Snow in December and January, the garden from February to November.
  // To see one early: ?garden=1 at the end of the address for the garden, ?garden=0 for the snow.
  const month = +new Date().toLocaleDateString("en-CA", { timeZone: "America/Chicago" }).slice(5, 7);
  let garden = month >= 2 && month <= 11;
  try {
    const asked = new URLSearchParams(location.search).get("garden");
    if (asked) sessionStorage.setItem("ruchi-try-garden", asked === "0" ? "0" : "1");
    const tried = sessionStorage.getItem("ruchi-try-garden");
    if (tried) garden = tried === "1";
  } catch (e) { /* goes by the month */ }
  if (!me.snow) garden = false;
  if (garden) {
    const s = make("script");
    s.src = "garden.js?v=2";
    document.body.append(s);
  }
  if (me.snow && !garden && !calm.matches) {
    const sky = make("canvas", "snow");
    sky.setAttribute("aria-hidden", "true");
    const pen = sky.getContext("2d");
    let w = 0, h = 0, flakes = [], frame = 0, last = 0, on = true;
    try { on = localStorage.getItem("ruchi-snow") !== "off"; } catch (e) { /* stays on */ }

    const flake = anywhere => {
      const near = Math.random();
      return {
        x: Math.random() * w, y: anywhere ? Math.random() * h : -20,
        size: 2 + near * near * 7, speed: 16 + near * 34,
        sway: 8 + Math.random() * 18, turn: Math.random() * 6.3, star: near > 0.62, alpha: 0.45 + near * 0.45
      };
    };
    const size = () => {
      const d = Math.min(window.devicePixelRatio || 1, 2), wide = innerWidth !== w;
      w = innerWidth; h = innerHeight;
      sky.width = w * d; sky.height = h * d;
      pen.setTransform(d, 0, 0, d, 0, 0);
      const many = Math.min(110, Math.round(w * h / 11000));
      if (wide) flakes = Array.from({ length: many }, () => flake(true));
    };
    // The snow that has landed: one height for each point across the screen.
    const POINTS = 90, floor = $(".bottom");
    let pile = new Array(POINTS + 1).fill(0);
    try {
      const kept = JSON.parse(sessionStorage.getItem("ruchi-pile"));
      if (Array.isArray(kept) && kept.length === pile.length && kept.every(n => n >= 0 && n < 200)) pile = kept;
    } catch (e) { /* starts bare */ }
    const keepPile = () => {
      try { sessionStorage.setItem("ruchi-pile", JSON.stringify(pile.map(n => Math.round(n * 10) / 10))); } catch (e) { /* this page only */ }
    };
    addEventListener("pagehide", keepPile);
    const land = f => {
      const most = Math.min(110, h * 0.13), gap = w / POINTS, wide = 16 + f.size * 3;
      const deep = Math.max(3, Math.min(6, w / 230)) * (0.6 + f.size / 9);
      pile.forEach((n, i) => {
        const away = (i * gap - f.x) / wide;
        if (Math.abs(away) < 3) pile[i] += deep * Math.exp(-away * away) * Math.max(0, 1 - n / most);
      });
      // Steep heaps slide down a little, like real snow.
      pile = pile.map((n, i) => n * 0.96 + ((pile[i - 1] ?? n) + (pile[i + 1] ?? n)) * 0.02);
    };
    const drawPile = ground => {
      const gap = w / POINTS, paint = pen.createLinearGradient(0, ground - 80, 0, ground);
      paint.addColorStop(0, "#ffffff");
      paint.addColorStop(1, "#d6c7f1");
      pen.globalAlpha = 1;
      pen.beginPath();
      pen.moveTo(-9, ground - pile[0]);
      pile.forEach((n, i) => {
        const next = pile[i + 1] ?? n;
        pen.quadraticCurveTo(i * gap, ground - n, (i + 0.5) * gap, ground - (n + next) / 2);
      });
      pen.lineTo(w + 9, ground - pile[POINTS]);
      pen.lineTo(w + 9, ground + 9);
      pen.lineTo(-9, ground + 9);
      pen.closePath();
      pen.fillStyle = paint;
      pen.fill();
      pen.strokeStyle = "#c6b2ea";
      pen.lineWidth = 2;
      pen.stroke();
    };
    const step = now => {
      const t = Math.min((now - last) / 1000, 0.05);
      last = now;
      pen.clearRect(0, 0, w, h);
      // Snow rests on the bottom of the screen, or on the footer once it's in view.
      const ground = Math.min(h, floor ? floor.getBoundingClientRect().top : h);
      if (pile.some(n => n > 0.5)) drawPile(ground);
      pen.fillStyle = pen.strokeStyle = "#b9a2e4";
      pen.lineCap = "round";
      flakes.forEach((f, i) => {
        f.y += f.speed * t;
        f.turn += t * 0.6;
        const top = ground - (pile[Math.round(f.x / w * POINTS)] || 0);
        if (f.y > top + 30) flakes[i] = f = flake(true);        // the footer just scrolled up past it
        else if (f.y > top + 2) { land(f); flakes[i] = f = flake(false); }
        const x = f.x + Math.sin(f.turn) * f.sway;
        pen.globalAlpha = f.alpha;
        pen.beginPath();
        if (f.star) {
          pen.lineWidth = Math.max(1, f.size * 0.17);
          for (let k = 0; k < 3; k++) {
            const a = f.turn * 0.4 + k * Math.PI / 3, c = Math.cos(a) * f.size, s = Math.sin(a) * f.size;
            pen.moveTo(x - c, f.y - s);
            pen.lineTo(x + c, f.y + s);
          }
          pen.stroke();
        } else {
          pen.arc(x, f.y, f.size * 0.7, 0, 6.3);
          pen.fill();
        }
      });
      frame = requestAnimationFrame(step);
    };
    const button = make("button", "snow-switch");
    button.type = "button";
    const play = () => {
      cancelAnimationFrame(frame);
      const go = on && !calm.matches;
      sky.hidden = !go;
      button.textContent = on ? "Stop the snow" : "Let it snow";
      if (go && !document.hidden) { last = performance.now(); frame = requestAnimationFrame(step); }
    };
    button.addEventListener("click", () => {
      on = !on;
      try { localStorage.setItem("ruchi-snow", on ? "on" : "off"); } catch (e) { /* this page only */ }
      play();
    });
    document.body.prepend(sky);
    const line = $(".bottom p");
    if (line) line.after(button);
    addEventListener("resize", size);
    document.addEventListener("visibilitychange", play);
    calm.addEventListener("change", play);
    size();
    play();
  }

  /* ---------- the message form ---------- */
  const write = $("#write");
  if (write && clean(me.messages)) {
    const sent = $("#sent"), send = $("button", write);
    write.hidden = false;
    write.addEventListener("submit", async e => {
      e.preventDefault();
      const f = write.elements;
      send.disabled = true;
      send.textContent = "Sending";
      sent.hidden = true;
      try {
        const reply = await fetch("https://api.web3forms.com/submit", {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            access_key: clean(me.messages),
            subject: "New message from your website",
            from_name: "Ruchi's website",
            name: f.name.value.trim(), email: f.email.value.trim(), message: f.message.value.trim(),
            botcheck: f.botcheck.checked
          })
        });
        const result = await reply.json();
        if (!reply.ok || !result.success) throw new Error();
        write.hidden = true;
        sent.textContent = "Thank you! Your message is on its way to Ruchi.";
      } catch (err) {
        sent.textContent = "Your message didn't send. Check your connection and try again, or write to me on Instagram.";
      }
      sent.hidden = false;
      send.disabled = false;
      send.textContent = "Send message";
    });
  }

  /* ---------- sample pictures, shown until real ones are added ---------- */
  const wrap = (w, h, body) => "data:image/svg+xml," + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${body}</svg>`);
  const SAMPLES = {
    painting: [
      wrap(800, 1000, `<rect width="800" height="1000" fill="#d9c9f0"/><circle cx="545" cy="300" r="120" fill="#f7effc"/><path d="M0 560Q200 430 420 540T800 480V1000H0Z" fill="#a78bd6"/><path d="M0 690Q240 570 470 680T800 640V1000H0Z" fill="#7c58b8"/><path d="M0 840Q260 740 520 830T800 800V1000H0Z" fill="#4b2c7d"/>`),
      wrap(1000, 760, `<rect width="1000" height="760" fill="#f1e8fa"/><path d="M485 760Q470 560 500 330M500 560Q400 500 350 400M505 520Q610 470 660 350" stroke="#5b3a8f" stroke-width="9" fill="none"/><g fill="#a78bd6"><ellipse cx="500" cy="220" rx="52" ry="112"/><ellipse cx="435" cy="255" rx="45" ry="100" transform="rotate(-38 435 255)" fill="#c3aee6"/><ellipse cx="565" cy="255" rx="45" ry="100" transform="rotate(38 565 255)" fill="#8462bf"/><ellipse cx="325" cy="345" rx="34" ry="76" transform="rotate(-28 325 345)"/><ellipse cx="685" cy="295" rx="36" ry="80" transform="rotate(26 685 295)" fill="#d8b7e6"/></g>`)
    ],
    digital: [
      wrap(1000, 800, `<rect width="1000" height="800" fill="#38205f"/><circle cx="700" cy="250" r="105" fill="#efe4fb"/><circle cx="660" cy="225" r="100" fill="#38205f"/><g fill="#cbb8ea"><circle cx="180" cy="150" r="6"/><circle cx="330" cy="260" r="4"/><circle cx="480" cy="110" r="5"/><circle cx="870" cy="120" r="4"/><circle cx="880" cy="400" r="6"/></g><path d="M0 800V560h130v-90h120v160h90V390h150v210h80V500h140v130h110V440h180v360Z" fill="#7650b0"/><g fill="#f0dcf7"><rect x="375" y="430" width="28" height="38"/><rect x="430" y="500" width="28" height="38"/><rect x="165" y="510" width="28" height="38"/><rect x="605" y="545" width="28" height="38"/><rect x="865" y="490" width="28" height="38"/></g>`),
      wrap(800, 960, `<rect width="800" height="960" fill="#e4d2f3"/><path d="M250 470h300l-40 350H290Z" fill="#6b3fa0"/><path d="M240 440h320v60H240Z" fill="#4b2c7d"/><g fill="none" stroke="#7c58b8" stroke-width="10"><path d="M400 440V190M400 440Q330 330 230 290M400 440Q480 330 590 280"/></g><g fill="#9a7bd0"><path d="M400 90q80 90 0 200q-80-110 0-200"/><path d="M170 240q130-10 170 110q-130 10-170-110"/><path d="M640 220q-130-10-170 120q130 10 170-120"/></g>`)
    ],
    abstract: [
      wrap(800, 800, `<rect width="800" height="800" fill="#f3ebfb"/><path d="M0 0h420a420 420 0 0 1-420 420Z" fill="#b79ce0"/><path d="M800 800H330a470 470 0 0 1 470-470Z" fill="#5b3a8f"/><circle cx="440" cy="390" r="135" fill="#e2bfea"/><path d="M90 700 700 110" stroke="#2e1a47" stroke-width="7"/>`),
      wrap(800, 1060, `<rect width="800" height="1060" fill="#cdbbeb"/><g fill="none" stroke-linecap="round" stroke-width="92"><path d="M110 210Q360 40 690 230" stroke="#f3e6fa"/><path d="M110 400Q400 230 690 430" stroke="#9576cc"/><path d="M110 600Q330 760 690 610" stroke="#4b2c7d"/><path d="M110 820Q430 980 690 800" stroke="#e0b6e6"/></g>`)
    ]
  };
  SAMPLES.indian = SAMPLES.digital;
  const seen = {};
  // The artwork list is always checked for changes, so new pieces show right away.
  let artwork = [];
  if ($("#grid") || $("#flip") || ($("#about-photo") && !me.photo)) {
    try {
      const reply = await fetch("artwork.json", { cache: "no-cache" });
      if (!reply.ok) throw new Error(reply.status);
      artwork = await reply.json();
    } catch (e) {
      document.body.prepend(make("p", "notice", "The artwork didn't load. Check your internet connection and refresh the page."));
    }
  }
  const works = artwork.filter(Boolean).map(w => {
    const type = TYPES[w.type] ? w.type : "painting";
    const n = seen[type] = (seen[type] || 0) + 1;
    return {
      type, title: w.title || "Untitled", made: w.details || "", year: w.year || "", width: w.width, height: w.height,
      alt: w.alt || (w.title || "Untitled") + ", " + KIND[type] + " by Ruchi", small: w.small ? encodeURI(w.small) : "",
      details: [w.details, w.year].filter(Boolean).join(", "), file: w.file || "", wall: w.wall,
      src: w.file ? encodeURI(w.file) : SAMPLES[type][(n - 1) % 2]
    };
  });
  // Lists use the small copy, which loads fast. The full picture opens in the viewer.
  const picture = (w, full, now) => {
    const img = make("img");
    img.alt = w.alt || w.title;
    img.decoding = "async";
    if (!full && !now) img.loading = "lazy";
    if (w.width && w.height) { img.width = w.width; img.height = w.height; }
    img.addEventListener("error", () => {
      if (img.dataset.small) { delete img.dataset.small; img.src = w.src; return; }
      img.replaceWith(make("span", "missing",
        `Can't find a picture named "${w.file}". Check that it's uploaded and the name matches exactly.`));
    });
    if (w.small && !full) img.dataset.small = "yes";
    img.src = w.small && !full ? w.small : w.src;
    img.classList.add("kept");
    img.draggable = false;
    return img;
  };

  /* ---------- details used across the pages ---------- */
  $$("[data-tagline]").forEach(n => { n.textContent = me.tagline || ""; });
  const links = {
    instagram: clean(me.instagram) && "https://www.instagram.com/" + clean(me.instagram) + "/",
    youtube: clean(me.youtube) && "https://www.youtube.com/@" + clean(me.youtube),
    pinterest: clean(me.pinterest) && "https://www.pinterest.com/" + clean(me.pinterest) + "/",
    shop: clean(me.shop) && "https://" + clean(me.shop).replace(/^https?:\/\//, ""),
    email: clean(me.email) && "mailto:" + clean(me.email)
  };
  $$("[data-link]").forEach(a => {
    const k = a.dataset.link;
    if (!links[k]) { (a.closest("li") || a).remove(); return; }
    a.href = links[k];
    // The shop opens in the same tab, so the back arrow returns here.
    if (k !== "email" && k !== "shop") { a.target = "_blank"; a.rel = "noopener"; }
    const h = $("[data-handle]", a);
    if (h) h.textContent = k === "shop" ? "Shop my designs" : k === "email" ? clean(me.email) : "@" + clean(me[k]);
  });

  /* ---------- about ---------- */
  const about = $("#about-text");
  if (about) {
    about.replaceChildren(...[].concat(me.about || []).map(t => make("p", "", t)));
    $("#about-photo").append(picture(me.photo
      ? { title: "Ruchi", alt: me.photoShows || "The artist Ruchi", file: me.photo, src: encodeURI(me.photo) }
      : works[0] || { title: "Sample artwork", src: SAMPLES.painting[0] }));
  }

  /* ---------- the wall color for a picture, taken from its own edges ---------- */
  const walls = {};
  const wall = w => walls[w.src] = walls[w.src] || new Promise(done => {
    // artwork.json already holds the answer for most pieces. New ones are read here.
    if (w.wall) { done(w.wall); return; }
    const img = new Image();
    let tries = 0;
    const read = () => {
      try {
        const N = 32, c = make("canvas"), dots = [];
        c.width = c.height = N;
        const g = c.getContext("2d");
        g.drawImage(img, 0, 0, N, N);
        const d = g.getImageData(0, 0, N, N).data;
        // iPads can hand back an empty picture (which looks black) before it is ready: wait and read again.
        if (d[3] < 255 || d[d.length - 1] < 255) {
          if (++tries < 12) setTimeout(read, 200); else done(null);
          return;
        }
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
          if (x > 1 && y > 1 && x < N - 2 && y < N - 2) continue;
          const p = (y * N + x) * 4;
          dots.push([d[p], d[p + 1], d[p + 2]]);
        }
        const mid = [0, 1, 2].map(k => dots.map(p => p[k]).sort((a, b) => a - b)[dots.length >> 1]);
        const near = dots.filter(p => Math.hypot(p[0] - mid[0], p[1] - mid[1], p[2] - mid[2]) < 26).length;
        // Where the art itself sits on its background, as parts of the picture from 0 to 1.
        const M = 160, box = [1, 1, 0, 0];
        c.width = c.height = M;
        g.drawImage(img, 0, 0, M, M);
        const e = g.getImageData(0, 0, M, M).data;
        for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) {
          const p = (y * M + x) * 4;
          if (Math.hypot(e[p] - mid[0], e[p + 1] - mid[1], e[p + 2] - mid[2]) < 45) continue;
          box[0] = Math.min(box[0], x / M); box[1] = Math.min(box[1], y / M);
          box[2] = Math.max(box[2], (x + 1) / M); box[3] = Math.max(box[3], (y + 1) / M);
        }
        done({ color: mid, plain: near / dots.length > 0.7, box });
      } catch (e) { done(null); }
    };
    img.onload = () => (img.decode ? img.decode() : Promise.resolve()).then(read, read);
    img.onerror = () => done(null);
    img.src = w.small || w.src;
  });

  // How bright a color looks, from 0 to 1.
  const light = c => { const [r, g, b] = c.map(v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

  /* ---------- home: one wide artwork, and the arrows flip through them all ---------- */
  const flip = $("#flip");
  if (flip) {
    // Takes one from each kind in turn, so the pictures stay varied. The first in the gallery comes first.
    const kinds = {}, list = [];
    works.forEach(w => (kinds[w.type] = kinds[w.type] || []).push(w));
    for (let k = 0; list.length < works.length; k++) Object.values(kinds).forEach(some => { if (some[k]) list.push(some[k]); });
    if (!list.length) list.push({ type: "painting", title: "Sample artwork", src: SAMPLES.painting[0] });
    const art = $("#flip-art"), piece = $("#flip-piece");
    let at = 0, turn = 0, paint = null;

    // Every picture fills the space from edge to edge. Art on a plain background is
    // scaled up as far as it fits, and its own background color fills the rest.
    const fit = () => {
      const w = list[at], img = art.firstChild, W = flip.clientWidth, H = flip.clientHeight;
      const [l, t, r, b] = paint ? paint.box : [0, 0, 1, 1], wide = r - l, tall = b - t;
      const whole = !!paint && paint.plain && wide > 0 && tall > 0 && !(wide > 0.96 && tall > 0.96);
      art.classList.toggle("whole", whole);
      art.style.backgroundColor = whole ? "rgb(" + paint.color + ")" : "";
      img.style.transform = "";
      if (!whole) return;
      const s = Math.min(W / w.width, H / w.height), iw = w.width * s, ih = w.height * s;
      const side = 2 * $("#flip-next").offsetWidth + 24;
      const zoom = Math.min(H * 0.9 / (tall * ih), (W - side) / (wide * iw));
      img.style.transform = `translate(${(0.5 - (l + r) / 2) * iw * zoom}px, ${(0.5 - (t + b) / 2) * ih * zoom}px) scale(${zoom})`;
    };
    const go = async i => {
      const mine = ++turn, next = ((i % list.length) + list.length) % list.length, w = list[next];
      const img = picture(w, true);
      if (next === 0) img.fetchPriority = "high";
      const color = wall(w);
      // The picture on screen stays until the next one is ready, so there is no blank flash.
      if (art.firstChild) { try { await img.decode(); } catch (e) { /* shows its own message */ } }
      const found = await color;
      if (mine !== turn) return;
      at = next; paint = found;
      art.replaceChildren(img);
      piece.textContent = w.title;
      // A tap on the picture opens its own part of the gallery.
      art.href = "gallery.html#" + w.type;
      fit();
      // Gets the pictures on both sides ready.
      if (list.length > 1) [at + 1, at - 1].forEach(n => {
        const near = list[(n + list.length) % list.length];
        new Image().src = near.src;
        wall(near);
      });
    };
    let aim = 0;
    const step = n => { aim += n; go(aim); };
    $("#flip-next").addEventListener("click", () => step(1));
    $("#flip-back").addEventListener("click", () => step(-1));
    addEventListener("keydown", e => {
      if (document.body.classList.contains("menu-open")) return;
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    });
    // A swipe flips too.
    let from = null, swiped = 0;
    flip.addEventListener("touchstart", e => { from = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
    flip.addEventListener("touchend", e => {
      if (!from) return;
      const x = e.changedTouches[0].clientX - from[0], y = e.changedTouches[0].clientY - from[1];
      from = null;
      if (Math.abs(x) > 45 && Math.abs(x) > Math.abs(y) * 1.5) { swiped = Date.now(); step(x < 0 ? 1 : -1); }
    });
    // A swipe only flips; it never opens the gallery.
    art.addEventListener("click", e => { if (Date.now() - swiped < 500) e.preventDefault(); });
    addEventListener("resize", fit);
    go(0);
  }

  /* ---------- home: rooms filled with one picture each ---------- */
  $$("[data-room]").forEach(async n => {
    const type = n.dataset.room, mine = works.filter(w => w.type === type);
    const w = ("next" in n.dataset && mine[1]) || mine[0] || { title: TYPES[type], src: SAMPLES[type][0] };
    const img = picture(w);
    n.append(img);
    const line = $(".label p", n.parentNode);
    if (line && w.file) line.textContent = w.title;
    // Art on a plain background is shown whole, and its color fills the room.
    const paint = await wall(w);
    if (paint && paint.plain) {
      n.classList.add("whole");
      n.style.backgroundColor = "rgb(" + paint.color + ")";
    }
  });

  /* ---------- no "Save image" menu on the artwork (a right click, or press and hold) ---------- */
  const ART = ".work button:not(.heart), #viewer-picture, .room-art, .room";
  ["contextmenu", "dragstart"].forEach(kind => document.addEventListener(kind, e => {
    if (e.target.closest && e.target.closest(ART)) e.preventDefault();
  }));

  /* ---------- hearts: a free counter keeps the totals, one for each picture ---------- */
  const COUNTER = "https://abacus.jasoncameron.dev/";
  const totals = {}, hearts = {}, asked = {}, sending = {};
  let loved = [];
  try { loved = JSON.parse(localStorage.getItem("ruchi-hearts")) || []; } catch (e) { /* none yet */ }
  const heartKey = w => w.file.replace(/\.\w+$/, "").replace(/[^\w.-]/g, "-").slice(0, 60);
  const count = async (what, key) => {
    const reply = await fetch(COUNTER + what + "/ruchi503.github.io/" + key, { cache: "no-store", referrerPolicy: "no-referrer", keepalive: what === "hit" });
    if (reply.status === 404) return 0;   // nobody has tapped it yet
    if (!reply.ok) throw new Error(reply.status);
    return (await reply.json()).value;
  };

  /* ---------- Google Analytics: starts only after a visitor says yes. It never runs on the
     contact page, so nothing typed there reaches Google, and Ruchi's own devices are left out. ---------- */
  const MEASURE = "G-GLRDGG91HH";
  const memory = {
    get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* asks again next time */ } }
  };
  const measure = () => {
    if (window.gtag || /\/contact(\.html)?$/.test(location.pathname)) return;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("consent", "default", { analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });
    window.gtag("js", new Date());
    window.gtag("config", MEASURE, { allow_google_signals: false, allow_ad_personalization_signals: false });
    const s = make("script");
    s.async = true;
    s.src = "https://www.googletagmanager.com/gtag/js?id=" + MEASURE;
    document.head.append(s);
  };
  const answer = yes => {
    memory.set("ruchi-cookies", yes ? "yes" : "no");
    window["ga-disable-" + MEASURE] = !yes;
    if (yes) { measure(); return; }
    document.cookie.split("; ").map(c => c.split("=")[0]).filter(n => /^_ga/.test(n)).forEach(n => {
      ["", "; domain=.zahvy.com", "; domain=www.zahvy.com"].forEach(d => { document.cookie = n + "=; max-age=0; path=/" + d; });
    });
  };
  if (location.hostname === "www.zahvy.com") {
    const mine = memory.get("ruchi-mine") || memory.get("ruchi-studio-key"), said = memory.get("ruchi-cookies");
    if (!mine && said === "yes") measure();
    if (!mine && !said && !$("#cookie-choice")) {
      const box = make("section", "asking"), text = make("p", "", "Can I use Google Analytics to see how many people visit and which art they like? It uses cookies. ");
      const more = make("a", "", "Privacy"), yes = make("button", "", "Yes, that’s okay"), no = make("button", "", "No, thanks");
      box.setAttribute("aria-label", "Cookies");
      more.href = "privacy.html";
      yes.type = no.type = "button";
      yes.addEventListener("click", () => { answer(true); box.remove(); });
      no.addEventListener("click", () => { answer(false); box.remove(); });
      const row = make("div");
      row.append(yes, no);
      text.append(more);
      box.append(text, row);
      document.body.append(box);
    }
  }
  if ($("#cookie-choice")) {
    const show = () => {
      const said = memory.get("ruchi-cookies");
      $("#cookie-now").textContent = said === "yes" ? "Right now you’ve said yes." : said === "no" ? "Right now you’ve said no." : "You haven’t chosen yet, so Google Analytics is off.";
    };
    $("#cookie-yes").addEventListener("click", () => { answer(true); show(); });
    $("#cookie-no").addEventListener("click", () => { answer(false); show(); });
    show();
  }

  /* ---------- counting visitors: each browser counts once a day, and only the number is kept.
     The studio page shows the totals. Ruchi's own devices are left out. ---------- */
  try {
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Chicago" });
    if (location.hostname === "www.zahvy.com" && !localStorage.getItem("ruchi-mine")
        && !localStorage.getItem("ruchi-studio-key") && localStorage.getItem("ruchi-visit") !== today) {
      localStorage.setItem("ruchi-visit", today);
      count("hit", "visits").catch(() => {});
      count("hit", "visits-" + today).catch(() => {});
    }
  } catch (e) { /* private browsing: not counted */ }
  // How many people open the shop: also once a day for each browser.
  document.addEventListener("click", e => {
    const a = e.target.closest && e.target.closest('a[href*="zaveco.printify.me"]');
    if (!a) return;
    try {
      const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Chicago" });
      if (location.hostname !== "www.zahvy.com" || localStorage.getItem("ruchi-mine")
          || localStorage.getItem("ruchi-studio-key")) return;
      // The poppy sweatshirt has its own number as well
      if (a.href.includes("/product/37090183/") && localStorage.getItem("ruchi-tap-poppy-sweatshirt") !== today) {
        localStorage.setItem("ruchi-tap-poppy-sweatshirt", today);
        count("hit", "tap-poppy-sweatshirt").catch(() => {});
        count("hit", "tap-poppy-sweatshirt-" + today).catch(() => {});
      }
      if (localStorage.getItem("ruchi-shop") === today) return;
      localStorage.setItem("ruchi-shop", today);
      count("hit", "shop-total").catch(() => {});
      count("hit", "shop-" + today).catch(() => {});
    } catch (e2) { /* not counted */ }
  });
  const paintHearts = key => (hearts[key] || []).forEach(h => {
    const mine = loved.includes(key);
    h.classList.toggle("loved", mine);
    h.setAttribute("aria-pressed", mine);
    h.lastChild.textContent = totals[key] || "";
    h.setAttribute("aria-label", (mine ? "You liked " : "Like ") + h.dataset.title
      + (totals[key] ? ", " + totals[key] + (totals[key] === 1 ? " like" : " likes") : ""));
  });
  const askTotal = key => {
    if (asked[key]) return;
    asked[key] = true;
    count("get", key).then(n => { totals[key] = Math.max(n, totals[key] || 0); paintHearts(key); })
      .catch(() => { asked[key] = false; });
  };
  const seenHearts = "IntersectionObserver" in window && new IntersectionObserver(list => list.forEach(e => {
    if (e.isIntersecting) { seenHearts.unobserve(e.target); askTotal(e.target.dataset.key); }
  }));
  const heart = w => {
    const key = heartKey(w), b = make("button", "heart");
    b.type = "button";
    b.dataset.key = key;
    b.dataset.title = w.title;
    b.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M12 20.3C5.6 15.6 3 12.4 3 8.9 3 6.2 5.1 4.2 7.6 4.2c1.8 0 3.4 1 4.4 2.7 1-1.7 2.6-2.7 4.4-2.7C18.9 4.2 21 6.2 21 8.9c0 3.5-2.6 6.7-9 11.4Z"/></svg><span></span>';
    hearts[key] = (hearts[key] || []).filter(h => h.isConnected).concat(b);
    b.addEventListener("click", async e => {
      e.stopPropagation();
      if (loved.includes(key) || sending[key]) return;
      sending[key] = true;
      const before = totals[key] || 0;
      loved.push(key);
      totals[key] = before + 1;
      paintHearts(key);
      try {
        totals[key] = await count("hit", key);
        try { localStorage.setItem("ruchi-hearts", JSON.stringify(loved)); } catch (err) { /* this visit only */ }
      } catch (err) {
        loved = loved.filter(k => k !== key);
        totals[key] = before;
      }
      sending[key] = false;
      paintHearts(key);
    });
    paintHearts(key);
    if (seenHearts) seenHearts.observe(b); else askTotal(key);
    return b;
  };

  /* ---------- gallery ---------- */
  const grid = $("#grid");
  if (grid) {
    const filters = $$("[data-filter]");
    // Only shows on a device where the studio has been opened.
    try {
      if (localStorage.getItem("ruchi-studio-key")) {
        const add = make("a", "", "Add art");
        add.href = "studio.html";
        filters[0].parentNode.append(add);
      }
    } catch (e) { /* no link */ }
    const box = $("#viewer");
    let shown = [], at = 0;

    // The wall behind the open picture takes its color from the art.
    const dress = async w => {
      const paint = await wall(w);
      if (!paint || shown[at] !== w) return;
      let c = paint.color;
      const dark = light(c) > 0.26;                      // dark words on a light wall
      for (let k = 0; k < 30 && (dark ? (light(c) + 0.05) / 0.066 : 1.05 / (light(c) + 0.05)) < 5; k++) {
        c = c.map(v => dark ? v + (255 - v) * 0.06 : v * 0.94);
      }
      box.style.backgroundColor = "rgb(" + c.map(Math.round) + ")";
      box.style.color = dark ? "#2e1a47" : "#fff";
    };

    const open = i => {
      at = (i + shown.length) % shown.length;
      const w = shown[at];
      $("#viewer-picture").replaceChildren(picture(w, true));
      $("#viewer-title").textContent = w.title;
      $("#viewer-details").textContent = w.details;
      $("#viewer-heart").replaceChildren(...(me.hearts && w.file ? [heart(w)] : []));
      if (!box.open) box.showModal();
      dress(w);
    };
    const show = type => {
      if (!TYPES[type]) type = "all";
      filters.forEach(f => f.dataset.filter === type
        ? f.setAttribute("aria-current", "true") : f.removeAttribute("aria-current"));
      $("#grid-title").textContent = TYPES[type] || "All artwork";
      shown = works.filter(w => type === "all" || w.type === type);
      grid.replaceChildren(...shown.map((w, i) => {
        const box = make("div", "work"), b = make("button"), cap = make("div", "caption");
        b.type = "button";
        b.append(picture(w, false, i < 2));
        const words = make("div");
        words.append(make("h3", "", w.title), make("span", "", w.details));
        cap.append(words);
        if (me.hearts && w.file) cap.append(heart(w));
        box.append(b, cap);
        box.addEventListener("click", () => open(i));
        return box;
      }));
      if (!shown.length) grid.append(make("p", "", "New pieces are on the way."));
    };
    // Tells search engines what each picture is. Always matches the gallery.
    const site = "https://www.zahvy.com/";
    const facts = make("script");
    facts.type = "application/ld+json";
    facts.textContent = JSON.stringify({
      "@context": "https://schema.org", "@type": "CollectionPage", "@id": site + "gallery.html#page",
      url: site + "gallery.html", name: "Ruchi's art gallery", isPartOf: { "@id": site + "#site", "@type": "WebSite", name: "ArtSense", url: site },
      author: { "@type": "Person", "@id": site + "#ruchi", name: "Ruchi", url: site + "about.html" },
      mainEntity: {
        "@type": "ItemList", numberOfItems: works.length,
        itemListElement: works.map((w, i) => ({
          "@type": "ListItem", position: i + 1,
          item: {
            "@type": "VisualArtwork", name: w.title, description: w.alt, image: site + w.src, artform: TYPES[w.type],
            artMedium: w.made || undefined, dateCreated: w.year || undefined,
            creator: { "@id": site + "#ruchi", "@type": "Person", name: "Ruchi" },
            copyrightHolder: { "@id": site + "#ruchi" }, copyrightNotice: "© Ruchi 2026/ArtSense studios. All rights reserved.",
            acquireLicensePage: site + "contact.html"
          }
        }))
      }
    });
    document.head.append(facts);

    const fromAddress = () => show(location.hash.slice(1));
    window.addEventListener("hashchange", fromAddress);
    fromAddress();

    $("#previous").addEventListener("click", () => open(at - 1));
    $("#next").addEventListener("click", () => open(at + 1));
    $("#close").addEventListener("click", () => box.close());
    box.addEventListener("click", e => { if (e.target === box) box.close(); });
    box.addEventListener("keydown", e => {
      if (e.key === "ArrowLeft") open(at - 1);
      if (e.key === "ArrowRight") open(at + 1);
    });
  }

  /* ---------- videos: the player loads only when someone taps ---------- */
  const PLAY_HERE = true;
  const shelf = $("#videos");
  if (shelf) {
    const videoId = v => (String(v.link).match(/(?:v=|youtu\.be\/|shorts\/|live\/|embed\/)([\w-]{11})/) || [])[1];
    const picks = typeof MY_VIDEOS === "undefined" ? [] : MY_VIDEOS.filter(Boolean);

    // The newest videos from YouTube. A helper on GitHub refreshes this list every hour.
    let newest = [], shorts = [];
    for (const place of ["https://raw.githubusercontent.com/Ruchi503/ruchi503.github.io/main/videos.json", "videos.json"]) {
      try {
        const reply = await fetch(place, { cache: "no-cache" });
        if (!reply.ok) continue;
        const found = await reply.json();
        newest = found.videos.filter(videoId);
        shorts = (found.shorts || []).filter(videoId);
        if (newest.length) break;
      } catch (e) { /* try the next one */ }
    }

    const addVideo = (place, v, tall) => {
      const id = videoId(v);
      const item = make("div", "video");
      if (!id) {
        item.append(make("p", "missing", `The link for "${v.title}" doesn't look like a YouTube video link. Copy it again from YouTube's Share button.`));
        place.append(item);
        return;
      }
      const a = make("a");
      a.href = "https://www.youtube.com/watch?v=" + id;
      a.target = "_blank";
      a.rel = "noopener";
      const frame = make("span", "frame");
      const img = make("img");
      img.alt = "";
      if (v.picture) img.src = encodeURI(v.picture);
      else {
        // Tries the best cover first, then the ones YouTube always makes.
        const covers = (tall ? ["oardefault", "maxresdefault", "hqdefault"] : ["maxresdefault", "hqdefault"])
          .map(size => `https://i.ytimg.com/vi/${id}/${size}.jpg`);
        const next = () => { if (covers.length && img.naturalWidth < 200) img.src = covers.shift(); };
        img.addEventListener("load", next);
        img.addEventListener("error", next);
        img.src = covers.shift();
      }
      frame.append(img, make("span", "play"));
      a.append(frame, make("h3", "video-title", v.title));
      a.setAttribute("aria-label", "Play video: " + v.title);
      if (PLAY_HERE) a.addEventListener("click", e => {
        if (e.metaKey || e.ctrlKey) return;
        e.preventDefault();
        const player = make("iframe", "frame");
        player.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0`;
        player.title = v.title;
        player.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
        player.allowFullscreen = true;
        player.referrerPolicy = "strict-origin-when-cross-origin";
        a.replaceWith(player, make("h3", "video-title", v.title));
        player.focus();
      });
      item.append(a);
      place.append(item);
    };
    const row = $("#shorts");
    if (row && shorts.length) {
      shorts.slice(0, 8).forEach(v => addVideo(row, v, true));
      row.parentNode.hidden = false;
    }
    const more = $("#more-videos");
    if (newest.length) newest.slice(0, more ? 7 : 4).forEach(v => addVideo(shelf, v));
    else picks.forEach(v => addVideo(shelf, v));
    if (more && newest.length) {
      const shown = newest.slice(0, 7).map(videoId);
      const rest = picks.filter(v => !shown.includes(videoId(v)));
      rest.forEach(v => addVideo(more, v));
      more.parentNode.hidden = !rest.length;
    }
  }

  /* ---------- home: the page you can paint on ---------- */
  const canvas = $("#paint");
  if (canvas) {
    const ctx = canvas.getContext("2d");
    const PAINTS = { Violet: "#6b3fa0", Pink: "#ee7fb8", Yellow: "#f7c52b", Blue: "#2b98cf", Ink: "#2e1a47" };
    let W = 0, H = 0, strokes = [], live = null, brush = "mandala", color = PAINTS.Violet;

    // Mixes a paint color with the canvas color, so overlaps stay smooth.
    const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
    const BASE = rgb("#e9e1f8");
    const tint = (c, amount) => "rgb(" + rgb(c).map((v, i) => Math.round(BASE[i] + (v - BASE[i]) * amount)).join(",") + ")";
    const chance = n => Math.abs(Math.sin(n * 78.233) * 43758.5) % 1;

    const line = (g, x1, y1, x2, y2, width) => {
      g.lineWidth = width;
      g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    };
    // Each brush draws one short piece of a stroke. "wide" is its size, "push" the pencil pressure.
    const BRUSHES = {
      // One line, copied and mirrored all the way around the middle.
      mandala: { name: "Mandala", wide: 5, draw(g, s, i, x1, y1, x2, y2, push, w, h) {
        g.strokeStyle = s.color;
        for (let k = 0; k < 16; k++) {
          g.save();
          g.translate(w / 2, h / 2);
          g.rotate(Math.floor(k / 2) * Math.PI / 4);
          if (k % 2) g.scale(1, -1);
          line(g, x1 - w / 2, y1 - h / 2, x2 - w / 2, y2 - h / 2, s.size * (0.5 + push));
          g.restore();
        }
      } },
      // Many fine lines side by side look like the bristles of a brush.
      paint: { name: "Paint", wide: 64, draw(g, s, i, x1, y1, x2, y2, push) {
        const n = 26, size = s.size * (0.6 + 0.8 * push);
        for (let k = 0; k < n; k++) {
          const r = chance(k + 1 + s.seed / 78.233);
          if (r < 0.12) continue;
          const off = (k / (n - 1) - 0.5) * size;
          g.strokeStyle = tint(s.color, 0.4 + r * 0.6);
          line(g, x1 + off * 0.35, y1 + off, x2 + off * 0.35, y2 + off, size / n * (0.6 + r * 1.1));
        }
      } },
      eraser: { name: "Eraser", wide: 40, draw(g, s, i, x1, y1, x2, y2) {
        g.globalCompositeOperation = "destination-out";
        g.strokeStyle = "#000";
        line(g, x1, y1, x2, y2, s.size);
        g.globalCompositeOperation = "source-over";
      } }
    };
    const segmentOn = (g, w, h, s, i) => {
      const a = s.points[i - 1], b = s.points[i];
      g.lineCap = "round";
      BRUSHES[s.brush || "paint"].draw(g, s, i, a[0] * w, a[1] * h, b[0] * w, b[1] * h, b[2], w, h);
    };
    const segment = (s, i) => segmentOn(ctx, W, H, s, i);
    const redraw = () => {
      ctx.clearRect(0, 0, W, H);
      $("#hint").hidden = strokes.length > 0;
      strokes.forEach(s => { for (let i = 1; i < s.points.length; i++) segment(s, i); });
    };

    /* the brushes and colors to pick from */
    const samples = [];
    const showSamples = () => samples.forEach(([c, key]) => {
      const g = c.getContext("2d"), w = 76, h = 38;
      g.setTransform(2, 0, 0, 2, 0, 0);
      g.clearRect(0, 0, w, h);
      const mandala = key === "mandala", eraser = key === "eraser";
      if (eraser) { g.fillStyle = tint("#b096de", 0.9); g.fillRect(4, 5, w - 8, h - 10); }
      const size = { paint: 17, mandala: 1.6, eraser: 11 }[key];
      const s = { brush: key, color, size, seed: 4, points: [] };
      for (let t = 0; t <= 1.001; t += 1 / 24) s.points.push(mandala
        ? [0.5 + (0.03 + t * 0.19), 0.5 + Math.sin(t * 3.14) * 0.17, 0.5]
        : [0.16 + t * 0.68, 0.5 + Math.sin(t * 6.28) * 0.17, 0.5]);
      for (let i = 1; i < s.points.length; i++) segmentOn(g, w, h, s, i);
    });
    const choose = (group, b) => $$("button", group).forEach(o => o.setAttribute("aria-pressed", o === b));
    const brushRow = $("#brushes"), colorRow = $("#colors");
    Object.keys(BRUSHES).forEach(key => {
      const b = make("button", "brush"), c = make("canvas");
      b.type = "button";
      c.width = 152; c.height = 76;
      c.setAttribute("aria-hidden", "true");
      b.append(c, make("span", "", BRUSHES[key].name));
      b.setAttribute("aria-pressed", key === brush);
      b.addEventListener("click", () => { brush = key; choose(brushRow, b); });
      samples.push([c, key]);
      brushRow.append(b);
    });
    Object.keys(PAINTS).forEach(name => {
      const b = make("button", "color");
      b.type = "button";
      b.style.setProperty("--c", PAINTS[name]);
      b.setAttribute("aria-label", name);
      b.setAttribute("aria-pressed", PAINTS[name] === color);
      b.addEventListener("click", () => { color = PAINTS[name]; choose(colorRow, b); showSamples(); });
      colorRow.append(b);
    });
    // The rainbow circle opens the device's own color picker.
    const any = make("label", "color any"), picker = make("input");
    picker.type = "color";
    picker.value = "#3c9a57";
    picker.setAttribute("aria-label", "Pick any color");
    any.append(picker);
    const pick = () => {
      color = picker.value;
      any.style.setProperty("--c", color);
      any.classList.add("picked");
      choose(colorRow, null);
      showSamples();
    };
    picker.addEventListener("input", pick);
    picker.addEventListener("change", pick);
    // Tapping it again goes back to the last color picked there.
    picker.addEventListener("click", () => { if (any.classList.contains("used")) pick(); any.classList.add("used"); });
    colorRow.append(any);
    colorRow.addEventListener("click", e => { if (e.target.closest("button")) any.classList.remove("picked"); });
    showSamples();

    const fit = () => {
      const r = canvas.getBoundingClientRect();
      if (r.width === W && r.height === H) return;
      const d = Math.min(window.devicePixelRatio || 1, 2);
      W = r.width; H = r.height;
      canvas.width = W * d; canvas.height = H * d;
      ctx.setTransform(d, 0, 0, d, 0, 0);
      redraw();
    };
    const spot = e => {
      const r = canvas.getBoundingClientRect();
      return [(e.clientX - r.left) / W, (e.clientY - r.top) / H,
        e.pointerType === "pen" ? e.pressure : 0.5];
    };
    canvas.addEventListener("pointerdown", e => {
      canvas.setPointerCapture(e.pointerId);
      const wide = BRUSHES[brush].wide, thin = brush === "mandala";
      live = { brush, color, size: thin ? wide : wide * Math.max(0.62, Math.min(1, W / 900)), seed: strokes.length * 5 + 2, points: [spot(e)] };
      // A single tap leaves a dot.
      const p = live.points[0];
      live.points.push([p[0] + 0.6 / W, p[1], p[2]]);
      strokes.push(live);
      $("#hint").hidden = true;
      $("#saved").textContent = "";
      segment(live, 1);
    });
    canvas.addEventListener("pointermove", e => {
      if (!live) return;
      const p = spot(e), q = live.points[live.points.length - 1];
      if (Math.hypot((p[0] - q[0]) * W, (p[1] - q[1]) * H) < 3) return;
      live.points.push(p);
      segment(live, live.points.length - 1);
    });
    ["pointerup", "pointercancel"].forEach(n => canvas.addEventListener(n, () => { live = null; }));
    $("#clear").addEventListener("click", () => { strokes = []; redraw(); });
    $("#undo").addEventListener("click", () => { strokes.pop(); redraw(); });

    /* Save my drawing: phones and tablets open the share sheet, computers download the picture */
    const say = words => { $("#saved").textContent = words; };
    const download = blob => {
      const a = make("a"), url = URL.createObjectURL(blob);
      a.href = url;
      a.download = "my-artsense-drawing.png";
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      say("Saved. Look for my-artsense-drawing in your downloads.");
    };
    $("#save").addEventListener("click", () => {
      if (!strokes.length) { say("Draw something first, then save it."); return; }
      const out = make("canvas"), g = out.getContext("2d");
      out.width = canvas.width; out.height = canvas.height;
      g.fillStyle = "#e9e1f8";
      g.fillRect(0, 0, out.width, out.height);
      g.drawImage(canvas, 0, 0);
      out.toBlob(async blob => {
        if (!blob) { say("That didn’t save. Please tap the button again."); return; }
        const file = new File([blob], "my-artsense-drawing.png", { type: "image/png" });
        const touch = window.matchMedia("(pointer: coarse)").matches;
        if (touch && navigator.canShare && navigator.canShare({ files: [file] })) {
          try { await navigator.share({ files: [file] }); return; }
          catch (e) { if (e.name === "AbortError") return; }
        }
        download(blob);
      }, "image/png");
    });
    new ResizeObserver(fit).observe(canvas);
    fit();
  }
})();
