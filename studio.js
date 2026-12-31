/* This file runs the studio page. You don't need to change it. */
(function () {
  "use strict";
  const REPO = "Ruchi503/ruchi503.github.io";
  const API = "https://api.github.com/repos/" + REPO + "/";
  const STORE = "ruchi-studio-key";
  const TYPES = { painting: "Paintings and drawings", digital: "Digital illustrations", indian: "Indian designs", abstract: "Abstract art" };
  const BIGGEST = 1800;
  const SMALL = 1100;   // the quick copy shown in the gallery

  const $ = id => document.getElementById(id);
  const make = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  };
  const say = (text, problem) => {
    const s = $("status");
    s.textContent = text;
    s.hidden = !text;
    s.classList.toggle("problem", !!problem);
    if (text) s.scrollIntoView({ block: "center", behavior: "smooth" });
  };

  /* ---------- visitors ---------- */
  try { localStorage.setItem("ruchi-mine", "1"); } catch (e) { /* this device may be counted */ }
  (async () => {
    const START = "2026-12-29", days = [];
    const get = async k => {
      const r = await fetch("https://abacus.jasoncameron.dev/get/ruchi503.github.io/" + k, { cache: "no-store", referrerPolicy: "no-referrer" });
      if (r.status === 404) return 0;
      if (!r.ok) throw new Error(r.status);
      return (await r.json()).value;
    };
    const day = back => new Date(Date.now() - back * 864e5).toLocaleDateString("en-CA", { timeZone: "America/Chicago" });
    for (let i = 0; i < 7; i++) if (day(i) >= START) days.push(day(i));
    // The total is counted separately and can miss one, so it never shows less than the week.
    const show = async (list, total, daily) => {
      const [all, ...each] = await Promise.all([total].concat(days.map(d => daily + d)).map(get));
      const week = each.reduce((a, b) => a + b, 0);
      [["Today", each[0] || 0], ["Last 7 days", week], ["Since December 29, 2026", Math.max(all, week)]].forEach(([name, n]) => {
        const box = make("div");
        box.append(make("dt", "", name), make("dd", "", n.toLocaleString("en-US")));
        $(list).append(box);
      });
    };
    try {
      await show("visits", "visits", "visits-");
      await show("shop", "shop-total", "shop-");
      // One piece for sale: the counter allows about 30 questions at a time, so this asks only for today and the total
      const two = async (list, name) => {
        const [all, now] = await Promise.all([get(name), get(name + "-" + day(0))]);
        [["Today", now], ["Since December 31, 2026", Math.max(all, now)]].forEach(([label, n]) => {
          const box = make("div");
          box.append(make("dt", "", label), make("dd", "", n.toLocaleString("en-US")));
          $(list).append(box);
        });
      };
      await two("looks", "look-the-water-lilies");
      await two("buys", "buy-the-water-lilies");
      await two("poppy", "tap-poppy-sweatshirt");
      $("visits-note").textContent = "Each person counts once a day. Your own visits on this device aren't counted.";
    } catch (e) {
      $("visits-note").textContent = "The counter isn't answering right now. Try again in a few minutes.";
    }
  })();

  /* ---------- the key ---------- */
  let key = "";
  try { key = localStorage.getItem(STORE) || ""; } catch (e) { /* kept for this visit only */ }
  const keep = k => {
    key = k;
    try { k ? localStorage.setItem(STORE, k) : localStorage.removeItem(STORE); } catch (e) { /* same */ }
  };
  $("make-key").href = "https://github.com/settings/personal-access-tokens/new?" + new URLSearchParams({
    name: "Ruchi website studio", description: "Lets my studio page add art to my website",
    target_name: "Ruchi503", expires_in: "365", contents: "write"
  });

  /* ---------- talking to GitHub ---------- */
  class Problem extends Error {
    constructor(text, code) { super(text); this.code = code; }
  }
  const ask = async (path, body, method) => {
    let r;
    try {
      r = await fetch(API + path, {
        method: method || (body ? "POST" : "GET"), cache: "no-store",
        headers: { Authorization: "Bearer " + key, Accept: "application/vnd.github+json" },
        body: body && JSON.stringify(body)
      });
    } catch (e) { throw new Problem("Can't reach GitHub. Check your internet connection and try again.", 0); }
    if (r.ok) return r.json();
    if (r.status === 401) throw new Problem("Your key has expired or isn't right. Make a new one below.", 401);
    if (r.status === 403 || r.status === 404) throw new Problem(
      r.headers.get("x-ratelimit-remaining") === "0"
        ? "GitHub is asking you to slow down. Try again in an hour."
        : "This key can't change your website. Make a new one, and check that you picked ruchi503.github.io in step 2.", r.status);
    throw new Problem("GitHub couldn't save that. Wait a minute and try again.", r.status);
  };
  const base64 = bytes => {
    let s = "";
    for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768));
    return btoa(s);
  };
  const readList = async at => {
    const f = await ask("contents/artwork.json?ref=" + at);
    const text = new TextDecoder().decode(Uint8Array.from(atob(f.content.replace(/\s/g, "")), c => c.charCodeAt(0)));
    return JSON.parse(text);
  };

  // Saves pictures and the list together. Always starts from the newest list,
  // so a change made somewhere else is never lost.
  const save = async (change, message, pictures, removed) => {
    const files = [];
    for (const p of pictures || []) {
      const blob = await ask("git/blobs", { content: base64(new Uint8Array(await p.data.arrayBuffer())), encoding: "base64" });
      files.push({ path: p.file, mode: "100644", type: "blob", sha: blob.sha });
    }
    for (let attempt = 1; ; attempt++) {
      const head = (await ask("git/ref/heads/main")).object.sha;
      const commit = await ask("git/commits/" + head);
      const list = change(await readList(head));
      const gone = (removed || []).map(path => ({ path, mode: "100644", type: "blob", sha: null }));
      const tree = await ask("git/trees", {
        base_tree: commit.tree.sha,
        tree: files.concat(gone, { path: "artwork.json", mode: "100644", type: "blob", content: JSON.stringify(list, null, 2) + "\n" })
      });
      const next = await ask("git/commits", { message, tree: tree.sha, parents: [head] });
      try {
        await ask("git/refs/heads/main", { sha: next.sha }, "PATCH");
        return list;
      } catch (e) {
        if (attempt === 3 || (e.code !== 409 && e.code !== 422)) throw e;
      }
    }
  };

  /* ---------- pictures ---------- */
  // Redrawing the photo makes it a good size for the web and drops hidden
  // details, such as where it was taken.
  const prepare = async (file, biggest) => {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const k = Math.min(1, biggest / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement("canvas");
      c.width = Math.round(img.naturalWidth * k);
      c.height = Math.round(img.naturalHeight * k);
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, c.width, c.height);
      const data = await new Promise(done => c.toBlob(done, "image/jpeg", biggest < BIGGEST ? 0.8 : 0.9));
      if (!data) throw new Error();
      return { data, width: c.width, height: c.height };
    } catch (e) {
      throw new Problem(`"${file.name}" couldn't be opened as a picture. Try saving it as a JPEG or PNG first.`);
    } finally { URL.revokeObjectURL(url); }
  };
  const fileName = title => (title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "art")
    + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5) + ".jpg";

  const yearBox = () => {
    const i = make("input", "year");
    i.type = "text";
    i.inputMode = "numeric";
    i.pattern = "(19|20)[0-9]{2}";
    i.maxLength = 4;
    i.title = "Four numbers, such as 2026";
    return i;
  };

  let count = 0;
  const fields = (piece, box) => {
    const n = ++count;
    const add = (label, el, value) => {
      const l = make("label", "", label);
      el.id = "f" + n + label.replace(/\W/g, "");
      l.htmlFor = el.id;
      box.append(l, el);
      el.value = value;
      return el;
    };
    const text = () => { const i = make("input"); i.type = "text"; i.maxLength = 120; return i; };
    const title = add("Title", text(), piece.title || "");
    title.required = true;
    const choice = make("select");
    Object.entries(TYPES).forEach(([k, v]) => { const o = make("option", "", v); o.value = k; choice.append(o); });
    const alt = add("What it shows, in a few words", text(), piece.alt || "");
    alt.maxLength = 200;
    alt.placeholder = "A purple mandala on a green background";
    const type = add("Where it goes", choice, piece.type || "painting");
    const details = add("Made with", text(), piece.details || "");
    details.setAttribute("list", "materials");
    const year = add("Year made", yearBox(), piece.year || "");
    return () => ({ title: title.value.trim(), alt: alt.value.trim(), type: type.value, details: details.value.trim(), year: year.value.trim() });
  };

  /* ---------- adding ---------- */
  let waiting = [];
  $("photos").addEventListener("change", async e => {
    const chosen = Array.from(e.target.files);
    e.target.value = "";
    say("");
    for (const file of chosen) {
      try {
        const { data, width, height } = await prepare(file, BIGGEST);
        const little = (await prepare(file, SMALL)).data;
        const card = make("div", "card");
        const img = make("img");
        img.src = URL.createObjectURL(data);
        img.alt = "The photo you chose";
        const box = make("div");
        const item = { data, little, width, height, card, src: img.src, read: fields({}, box) };
        const drop = make("button", "plain", "Don't add this one");
        drop.type = "button";
        drop.addEventListener("click", () => {
          waiting = waiting.filter(w => w !== item);
          card.remove();
          $("add").hidden = !waiting.length;
        });
        box.append(drop);
        card.append(img, box);
        $("new").append(card);
        waiting.push(item);
        $("add").hidden = false;
      } catch (err) { say(err.message, true); }
    }
  });

  // Runs one save at a time and explains anything that goes wrong.
  let busy = false;
  const run = async (text, work) => {
    if (busy) return false;
    busy = true;
    document.querySelectorAll("#open button").forEach(b => { b.disabled = true; });
    say(text);
    try { await work(); return true; }
    catch (e) {
      say(e instanceof Problem ? e.message : "Something went wrong. Refresh this page and try again.", true);
      if (e.code === 401) { keep(""); lock(); }
      return false;
    } finally {
      busy = false;
      document.querySelectorAll("#open button").forEach(b => { b.disabled = false; });
    }
  };

  // Watches the website until visitors can see the change.
  let watch = 0;
  const untilLive = async (list, done) => {
    const mine = ++watch, want = JSON.stringify(list);
    for (let i = 0; i < 40; i++) {
      await new Promise(r => setTimeout(r, 8000));
      if (mine !== watch || busy) return;
      try {
        const now = await (await fetch("artwork.json?t=" + Date.now(), { cache: "no-store" })).json();
        if (JSON.stringify(now) === want) { if (mine === watch && !busy) say(done); return; }
      } catch (e) { /* try again */ }
    }
  };

  $("new-form").addEventListener("submit", e => {
    e.preventDefault();
    const batch = waiting.map(w => {
      const v = w.read();
      const file = fileName(v.title);
      return { w, piece: { file, title: v.title, type: v.type, details: v.details, year: v.year, alt: v.alt, small: "small/" + file, width: w.width, height: w.height } };
    });
    if (!batch.length) return;
    const many = batch.length > 1;
    run(many ? "Adding your art. Keep this page open." : "Adding your picture. Keep this page open.", async () => {
      const list = await save(old => batch.map(b => b.piece).concat(old),
        "Add " + batch.map(b => b.piece.title).join(", "),
        batch.flatMap(b => [{ file: b.piece.file, data: b.w.data }, { file: b.piece.small, data: b.w.little }]));
      batch.forEach(b => { fresh[b.piece.file] = b.w.src; b.w.card.remove(); });
      waiting = [];
      $("add").hidden = true;
      draw(list);
      say("Saved. It'll be on your website in about a minute.");
      untilLive(list, "It's on your website now. Open the gallery to see it.");
    });
  });

  /* ---------- changing ---------- */
  const fresh = {};   // pictures added just now, before the website has them
  const drawYears = list => {
    const missing = list.filter(p => !p.year);
    $("years").hidden = !missing.length;
    $("years-title").textContent = "Fill in missing years (" + missing.length + ")";
    const boxes = missing.map((p, n) => {
      const row = make("div", "year-row");
      const img = make("img");
      img.alt = "";
      img.loading = "lazy";
      img.addEventListener("error", () => img.replaceWith(make("span", "blank")));
      img.src = fresh[p.file] || encodeURI(p.file);
      const l = make("label", "", p.title);
      const box = yearBox();
      box.id = "y" + n;
      l.htmlFor = box.id;
      row.append(img, l, box);
      return { file: p.file, box, row };
    });
    $("years-rows").replaceChildren(...boxes.map(b => b.row));
    $("years-form").onsubmit = e => {
      e.preventDefault();
      const typed = {};
      boxes.forEach(b => { if (b.box.value.trim()) typed[b.file] = b.box.value.trim(); });
      if (!Object.keys(typed).length) { say("Type at least one year first.", true); return; }
      run("Saving the years.", async () => {
        const now = await save(l => l.map(p => typed[p.file] ? { ...p, year: typed[p.file] } : p), "Add years");
        draw(now);
        say("Saved. Your website will change in about a minute.");
        untilLive(now, "Your website is up to date.");
      });
    };
  };
  const draw = list => {
    drawYears(list);
    $("pieces").replaceChildren(...list.map(piece => {
      const d = make("details");
      const s = make("summary");
      const img = make("img");
      img.alt = "";
      img.loading = "lazy";
      img.addEventListener("error", () => img.replaceWith(make("span", "blank")));
      img.src = fresh[piece.file] || encodeURI(piece.file);
      const words = make("span");
      words.append(make("b", "", piece.title), make("small", "", TYPES[piece.type] || piece.type));
      s.append(img, words);
      const f = make("form");
      const read = fields(piece, f);
      const row = make("div", "row");
      const ok = make("button", "main", "Save changes");
      const up = make("button", "plain", "Move to the front");
      const off = make("button", "plain", "Remove");
      up.type = off.type = "button";
      row.append(ok, up, off);
      f.append(row);

      const finish = (text, change, message, removed) => run(text, async () => {
        const now = await save(change, message, [], removed);
        draw(now);
        say("Saved. Your website will change in about a minute.");
        untilLive(now, "Your website is up to date.");
      });
      f.addEventListener("submit", e => {
        e.preventDefault();
        const v = read();
        finish("Saving.", l => l.map(p => p.file === piece.file ? { ...p, ...v } : p), "Change " + v.title);
      });
      up.addEventListener("click", () => finish("Moving it.",
        l => l.filter(p => p.file === piece.file).concat(l.filter(p => p.file !== piece.file)), "Move " + piece.title + " to the front"));
      let sure = false;
      off.addEventListener("click", () => {
        if (!sure) { sure = true; off.textContent = "Tap again to remove it"; return; }
        finish("Removing it.", l => l.filter(p => p.file !== piece.file), "Remove " + piece.title, [piece.file].concat(piece.small || []));
      });
      d.append(s, f);
      return d;
    }));
  };

  /* ---------- opening and locking ---------- */
  const lock = () => { $("open").hidden = true; $("locked").hidden = false; };
  const unlock = async () => {
    draw(await readList("main"));
    $("locked").hidden = true;
    $("open").hidden = false;
  };
  $("key-form").addEventListener("submit", async e => {
    e.preventDefault();
    const b = e.target.querySelector("button");
    b.disabled = true;
    key = $("key").value.trim();
    say("Checking your key.");
    try {
      await ask("git/blobs", { content: "key check", encoding: "utf-8" });
      keep(key);
      $("key").value = "";
      await unlock();
      say("Your studio is open.");
    } catch (err) {
      keep("");
      say(err instanceof Problem ? err.message : "Something went wrong. Refresh this page and try again.", true);
    }
    b.disabled = false;
  });
  $("forget").addEventListener("click", () => {
    keep("");
    lock();
    say("Your key is no longer on this device.");
  });
  if (key) unlock().catch(e => {
    if (e.code === 401) keep("");
    lock();
    say(e instanceof Problem ? e.message : "Something went wrong. Refresh this page and try again.", true);
  });
  else lock();
})();
