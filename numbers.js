/* The dashboard at the top of the studio page. It reads the website's own counters and draws the graphs. */
(function () {
  "use strict";
  const COUNTER = "https://abacus.jasoncameron.dev/get/ruchi503.github.io/";
  // To count something new: add a line here. "since" is the first day it was counted.
  // "missed" is how many the total failed to count, compared with the days added up.
  const NUMBERS = [
    { id: "visits", total: "visits", day: "visits-", since: "2026-12-29", name: "Visitors", missed: 1, graph: "Visitors each day", bar: "Visited my website" },
    { id: "looks", total: "look-the-water-lilies", day: "look-the-water-lilies-", since: "2026-12-31", name: "Looked at The water lilies", graph: "People who looked at The water lilies each day", bar: "Looked at The water lilies" },
    { id: "buys", total: "buy-the-water-lilies", day: "buy-the-water-lilies-", since: "2026-12-31", name: "Tapped Buy now", graph: "People who tapped Buy now each day", bar: "Tapped Buy now" },
    { id: "poppy", total: "tap-poppy-sweatshirt", day: "tap-poppy-sweatshirt-", since: "2026-12-31", name: "Tapped the poppy sweatshirt", graph: "People who tapped the poppy sweatshirt each day", bar: "Tapped the poppy sweatshirt" },
    { id: "shop", total: "shop-total", day: "shop-", since: "2026-12-29", name: "Opened my ZaveCo shop", graph: "People who opened my ZaveCo shop each day", bar: "Opened my ZaveCo shop" }
  ];
  const COMPARE = "2026-12-31", MOST_DAYS = 14;

  const $ = id => document.getElementById(id);
  const make = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };
  const draw = (tag, at, text) => {
    const n = document.createElementNS("http://www.w3.org/2000/svg", tag);
    Object.keys(at || {}).forEach(k => n.setAttribute(k, at[k]));
    if (text !== undefined) n.textContent = text;
    return n;
  };
  const say = n => n.toLocaleString("en-US");
  const wait = ms => new Promise(r => setTimeout(r, ms));

  /* ---------- days, in Chicago ---------- */
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Chicago" });
  const move = (day, by) => { const d = new Date(day + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + by); return d.toISOString().slice(0, 10); };
  const nice = (day, long) => new Date(day + "T12:00:00Z").toLocaleDateString("en-US", { timeZone: "UTC", month: long ? "long" : "short", day: "numeric" });
  const span = (from, to) => { const list = []; for (let d = from; d <= to; d = move(d, 1)) list.push(d); return list; };

  /* ---------- asking the counter: about 30 questions every 10 seconds is its limit, so this keeps under it ---------- */
  const asked = [], held = {};
  let old = {};   // finished days never change, so they're asked for once
  try { old = JSON.parse(localStorage.getItem("ruchi-days")) || {}; } catch (e) { /* asks again */ }
  let line = Promise.resolve();
  const turn = () => (line = line.then(async () => {
    while (asked.length && Date.now() - asked[0] > 10500) asked.shift();
    if (asked.length >= 24) { await wait(10500 - (Date.now() - asked[0])); asked.shift(); }
    asked.push(Date.now());
  }));
  const get = key => held[key] || (held[key] = (async () => {
    if (key in old) return old[key];
    for (let tries = 0; ; tries++) {
      await turn();
      const r = await fetch(COUNTER + key, { cache: "no-store", referrerPolicy: "no-referrer" });
      if (r.status === 429 && tries < 3) { await wait(10000); continue; }
      if (r.status !== 404 && !r.ok) { delete held[key]; throw new Error(r.status); }
      const n = r.status === 404 ? 0 : (await r.json()).value, day = key.match(/\d{4}-\d\d-\d\d$/);
      if (day && day[0] < today) {
        old[key] = n;
        try { localStorage.setItem("ruchi-days", JSON.stringify(old)); } catch (e) { /* asks again next time */ }
      }
      return n;
    }
  })().catch(e => { delete held[key]; throw e; }));

  /* ---------- a graph of days ---------- */
  const columns = (box, every14, title) => {
    const w = Math.max(260, box.clientWidth), list = every14.slice(w < 560 ? -7 : -MOST_DAYS),   // a week fits a phone
      h = 250, top = 34, foot = 34, floor = h - foot;
    const most = Math.max(1, ...list.map(d => d.n)), slot = w / Math.max(list.length, w < 560 ? 5 : 7), thick = Math.min(48, slot * .62);
    const svg = draw("svg", { viewBox: `0 0 ${w} ${h}`, width: w, height: h, role: "img", "aria-label": title + ": " + list.map(d => nice(d.day, true) + ", " + d.n).join("; ") });
    svg.append(draw("line", { x1: 0, x2: w, y1: floor + .5, y2: floor + .5, class: "floor" }));
    const every = Math.ceil(58 / slot);
    list.forEach((d, i) => {
      const x = slot * i + (slot - thick) / 2, tall = d.n ? Math.max(4, (floor - top) * d.n / most) : 0, y = floor - tall, r = Math.min(4, tall);
      if (tall) svg.append(draw("path", { class: "mark", d: `M${x} ${floor}V${y + r}q0 ${-r} ${r} ${-r}h${thick - 2 * r}q${r} 0 ${r} ${r}V${floor}Z` }));
      svg.append(draw("text", { x: x + thick / 2, y: y - 9, class: "count" }, say(d.n)));
      if ((list.length - 1 - i) % every === 0) svg.append(draw("text", { x: x + thick / 2, y: h - 9, class: "when" }, d.day === today ? "Today" : nice(d.day)));
    });
    box.replaceChildren(svg);
  };

  /* ---------- a graph of names ---------- */
  const rows = (box, list) => {
    const most = Math.max(1, ...list.map(d => d.n)), ul = make("ul", "bars");
    list.forEach(d => {
      const li = make("li"), svg = draw("svg", { viewBox: "0 0 100 14", preserveAspectRatio: "none", "aria-hidden": "true" });
      svg.append(draw("rect", { class: "track", x: 0, y: 0, width: 100, height: 14 }), draw("rect", { class: "mark", x: 0, y: 0, width: 100 * d.n / most, height: 14 }));
      li.append(make("span", "bar-name", d.name), make("strong", "", say(d.n)), svg);
      ul.append(li);
    });
    box.replaceChildren(ul);
  };

  /* ---------- putting it together ---------- */
  const tiles = $("tiles"), graph = $("day-graph"), heading = $("day-title"), note = $("day-note");
  let shown = NUMBERS[0], drawn = null;
  const dayList = async (n, from) => Promise.all(span(from, today).map(async day => ({ day, n: await get(n.day + day) })));
  const trouble = box => box.replaceChildren(make("p", "", "The counter isn’t answering right now. Open this page again in a few minutes."));

  const open = async n => {
    shown = n;
    tiles.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.dataset.id === n.id));
    heading.textContent = n.graph;
    const first = move(today, 1 - MOST_DAYS);
    try {
      const list = await dayList(n, n.since > first ? n.since : first);
      if (shown !== n) return;
      drawn = () => columns(graph, list, n.graph);
      drawn();
      note.textContent = list.some(d => d.n) ? "" : "Nobody yet. New ones will show up here.";
    } catch (e) { if (shown === n) { drawn = null; trouble(graph); note.textContent = ""; } }
  };
  let wide = 0;
  addEventListener("resize", () => { if (drawn && graph.clientWidth !== wide) { wide = graph.clientWidth; drawn(); } });

  (async () => {
    NUMBERS.forEach(n => {
      const b = make("button", "tile");
      b.type = "button"; b.dataset.id = n.id;
      b.append(make("span", "tile-name", n.name), make("strong", "", "…"), make("span", "tile-day", " "));
      b.addEventListener("click", () => open(n));
      tiles.append(b);
    });
    const all = {};
    const count = Promise.all(NUMBERS.map(async (n, i) => {
      const [total, now] = await Promise.all([get(n.total), get(n.day + today)]), b = tiles.children[i];
      all[n.id] = Math.max(total + (n.missed || 0), now);
      b.children[1].textContent = say(all[n.id]);
      b.children[2].textContent = say(now) + " today";
    }));
    try {
      await count;
      await open(shown);
      const early = await Promise.all(NUMBERS.map(async n => n.since < COMPARE ? (await Promise.all(span(n.since, move(COMPARE, -1)).map(d => get(n.day + d)))).reduce((a, b) => a + b, 0) : 0));
      const list = NUMBERS.map((n, i) => ({ name: n.bar, n: Math.max(0, all[n.id] - early[i]) }));
      rows($("compare"), list);
    } catch (e) {
      Array.from(tiles.children).forEach(b => { if (b.children[1].textContent === "…") b.children[1].textContent = "?"; });
      if (!drawn) trouble(graph);
      trouble($("compare"));
    }
    try {
      const art = await (await fetch("artwork.json", { cache: "no-cache" })).json();
      const loved = await Promise.all(art.map(async w => ({ name: w.title, n: await get(w.file.replace(/\.\w+$/, "").replace(/[^\w.-]/g, "-").slice(0, 60)) })));
      const list = loved.filter(d => d.n).sort((a, b) => b.n - a.n), sum = list.reduce((a, d) => a + d.n, 0);
      $("hearts-note").textContent = list.length ? say(sum) + (sum === 1 ? " heart" : " hearts") + " in all" + (list.length > 10 ? ". These are the top 10." : ".") : "No hearts yet. New ones will show up here.";
      if (list.length) rows($("loved"), list.slice(0, 10)); else $("loved").replaceChildren();
    } catch (e) { trouble($("loved")); $("hearts-note").textContent = ""; }
  })();
})();
