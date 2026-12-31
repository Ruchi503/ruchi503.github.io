/* This file runs the shop pages. The products themselves are in products.json.
   Nothing secret belongs here: card details and Stripe keys never touch this website. */
(async function () {
  "use strict";
  const $ = s => document.querySelector(s);
  const make = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };
  const link = (href, cls, text) => { const a = make("a", cls, text); a.href = href; return a; };
  const button = (cls, text, act) => { const b = make("button", cls, text); b.type = "button"; b.addEventListener("click", act); return b; };
  const MOST = 20;   // the most of one thing in one order

  /* ---------- the cart: only product names and amounts, kept in this browser ---------- */
  const KEY = "artsense-cart";
  let kept = {};
  const readCart = () => {
    try {
      const c = JSON.parse(localStorage.getItem(KEY));
      kept = {};
      if (c && typeof c === "object") Object.keys(c).forEach(id => { if (Number.isInteger(c[id]) && c[id] > 0) kept[id] = c[id]; });
    } catch (e) { /* private browsing: the cart lasts as long as the page */ }
    return kept;
  };
  const saveCart = () => {
    try { localStorage.setItem(KEY, JSON.stringify(kept)); } catch (e) { /* as above */ }
    showCount();
  };
  const showCount = () => {
    const n = Object.values(kept).reduce((a, b) => a + b, 0), at = $("#cart-link");
    if (!at) return;
    $("#cart-count").textContent = n || "";
    at.setAttribute("aria-label", "Cart, " + (n === 1 ? "1 thing" : n + " things"));
  };
  readCart();

  /* ---------- products ---------- */
  let shop;
  const root = $("#shop") || $("#one") || $("#cart") || $("#order");
  try {
    const reply = await fetch("products.json", { cache: "no-cache" });
    if (!reply.ok) throw new Error(reply.status);
    shop = await reply.json();
  } catch (e) {
    showCount();
    root.replaceChildren(make("p", "shop-note", "The shop couldn’t load. Check your connection, then open this page again."));
    return;
  }
  const kinds = shop.categories;
  const items = shop.products.filter(p => !shop.open || !p.sample);   // samples show only while the shop is closed
  const byId = id => items.find(p => p.id === id);
  const kindOf = p => kinds.find(k => k.id === p.category) || { id: "", name: "" };
  const money = n => new Intl.NumberFormat("en-US", { style: "currency", currency: shop.currency || "usd" }).format(n);
  const priced = p => typeof p.price === "number" && p.price > 0;
  const cost = p => priced(p) ? money(p.price) : "Price coming soon";
  const limit = p => p.sold || !priced(p) ? 0 : p.onlyOne ? 1 : MOST;
  const pageOf = p => "product.html?item=" + encodeURIComponent(p.id);
  // A piece with its own Stripe payment link is bought there, one at a time, and skips the cart
  const direct = p => !p.sold && !p.sample && priced(p) && /^https:\/\/buy\.stripe\.com\/\w+$/.test(p.buy || "") ? p.buy : "";
  const ready = () => /^https:\/\//.test(shop.checkout || "");
  // Things that left the shop leave the cart too
  Object.keys(kept).forEach(id => {
    const p = byId(id);
    if (!p || !limit(p) || direct(p)) delete kept[id]; else kept[id] = Math.min(kept[id], limit(p));
  });
  saveCart();
  const add = (p, n) => {
    readCart();
    const before = kept[p.id] || 0;
    kept[p.id] = Math.min(before + n, limit(p));
    saveCart();
    return kept[p.id] - before;
  };

  /* ---------- counting: how many people looked at a piece and tapped Buy now. Once a day for each
     browser, only the number is kept, and Ruchi's own devices are left out. ---------- */
  const tally = (what, p) => {
    try {
      const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Chicago" }), name = what + "-" + p.id;
      if (location.hostname !== "www.zahvy.com" || p.sample || localStorage.getItem("ruchi-mine")
          || localStorage.getItem("ruchi-studio-key") || localStorage.getItem("ruchi-" + name) === today) return;
      localStorage.setItem("ruchi-" + name, today);
      [name, name + "-" + today].forEach(k => {
        fetch("https://abacus.jasoncameron.dev/hit/ruchi503.github.io/" + k, { cache: "no-store", referrerPolicy: "no-referrer", keepalive: true }).catch(() => {});
      });
    } catch (e) { /* private browsing: not counted */ }
  };
  const buyLink = (p, cls) => {
    const a = link(direct(p), cls, "Buy now");
    a.addEventListener("click", () => tally("buy", p));
    return a;
  };

  /* ---------- pictures ---------- */
  // Until a product has a photo, a blank print, canvas, card or sticker holds its place.
  const words = (x, y, a, b) => `<text x="${x}" y="${y}" text-anchor="middle" font-family="Inria Serif, Georgia, serif" font-weight="300" font-size="21" fill="#6b3fa0"><tspan x="${x}">${a}</tspan><tspan x="${x}" dy="25">${b}</tspan></text>`;
  const BLANK = {
    prints: '<path fill="#c6b2ea" d="M88 58h136v196H88z" opacity=".6"/><path fill="#fff" d="M80 48h136v196H80z"/><path fill="#f7f4fd" stroke="#c6b2ea" stroke-width="1.5" d="M94 62h108v168H94z"/>' + words(148, 142, "Your art", "here"),
    originals: '<path fill="none" stroke="#4b2c7d" stroke-width="7" stroke-linecap="round" d="M150 34v26M118 214 92 272M182 214l26 58M150 220v36"/><path fill="#c6b2ea" d="m236 66 9 8v132l-9-6z"/><path fill="#fff" d="M64 62h172v140H64z"/><path fill="#4b2c7d" d="M58 202h190v11H58z"/>' + words(150, 128, "Your art", "here"),
    cards: '<path fill="#c6b2ea" d="M150 126h124v94H150z"/><path fill="none" stroke="#6b3fa0" stroke-width="2" stroke-linejoin="round" d="m154 126 60 50 60-50"/><path fill="#4b2c7d" d="m172 70 16 10v164l-16-8z" opacity=".35"/><path fill="#fff" d="M54 70h118v166H54z"/>' + words(113, 148, "Your art", "here"),
    stickers: '<path fill="#fff" d="M150 46a104 104 0 1 0 104 104c0-7-1-14-2-21a86 86 0 0 1-81-81c-7-1-14-2-21-2Z"/><path fill="#c6b2ea" d="M171 48c2 46 36 80 81 81-10-41-41-71-81-81Z"/>' + words(140, 146, "Your art", "here")
  };
  const drawing = id => {
    const d = make("div", "blank");
    d.innerHTML = '<svg viewBox="0 0 300 300" aria-hidden="true">' + (BLANK[id] || BLANK.prints) + "</svg>";
    return d;
  };
  const picture = (p, n) => {
    const box = make("div", "goods-picture"), file = (p.images || [])[n || 0];
    if (file) {
      const img = make("img", "kept");
      img.src = file; img.alt = p.alt || p.title; img.loading = n === undefined ? "lazy" : "eager";
      img.addEventListener("error", () => box.replaceChildren(drawing(p.category)));
      box.append(img);
    } else box.append(drawing(p.category));
    if (p.sold || p.sample) box.append(make("span", "tag", p.sold ? "Sold" : "Sample"));
    return box;
  };
  document.addEventListener("contextmenu", e => { if (e.target.closest(".goods-picture")) e.preventDefault(); });

  /* ---------- paying: the helper checks the prices and opens Stripe's own page ---------- */
  const NOT_YET = "You can’t pay here yet. Checkout isn’t open, so nothing was charged.";
  const pay = async (list, from, say, b) => {
    if (!ready()) { say(NOT_YET); return; }
    if (list.some(i => byId(i.id).sample)) { say("Samples can’t be bought. Take them out of your cart to continue."); return; }
    b.disabled = true;
    say("Opening the payment page…");
    try {
      const reply = await fetch(shop.checkout.replace(/\/$/, "") + "/checkout", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ items: list, from })
      });
      const answer = await reply.json();
      if (!reply.ok || !/^https:\/\/checkout\.stripe\.com\//.test(answer.url)) throw new Error(answer.error || "");
      location.href = answer.url;
    } catch (e) {
      say((e instanceof TypeError || !e.message || e instanceof SyntaxError ? "The payment page didn’t open." : e.message) + " Nothing was charged. Please try again in a minute.");
      b.disabled = false;
    }
  };
  addEventListener("pageshow", e => { if (e.persisted) location.reload(); });

  const addButton = (p, cls, say, amount) => {
    const b = button(cls, "Add to cart", () => {
      const n = add(p, amount ? amount() : 1);
      say(n ? "added" : "full");
    });
    return b;
  };

  /* ---------- the shop page ---------- */
  if ($("#shop")) {
    const grid = $("#goods"), search = $("#search"), found = $("#found"), tabs = $("#kinds");
    if (!shop.open) $("#not-open").hidden = false;
    [{ id: "all", name: "All" }].concat(kinds).forEach(k => {
      const a = link("#" + k.id, "", k.name);
      a.dataset.kind = k.id;
      tabs.append(a);
    });
    const card = p => {
      const box = make("article", "goods"), a = link(pageOf(p), "goods-link"), title = make("h2", "", p.title);
      a.append(picture(p), title);
      const row = make("div", "goods-row");
      row.append(make("span", "price", cost(p)));
      if (direct(p)) {
        const a2 = buyLink(p, "small");
        a2.setAttribute("aria-label", "Buy " + p.title + " now");
        row.append(a2);
      } else if (limit(p)) {
        const b = addButton(p, "small", what => {
          b.textContent = what === "added" ? "Added" : "In your cart";
          found.textContent = p.title + (what === "added" ? " is in your cart." : " is already in your cart.");
          setTimeout(() => { b.textContent = "Add to cart"; }, 1800);
        });
        b.setAttribute("aria-label", "Add " + p.title + " to cart");
        row.append(b);
      } else if (p.sold) row.append(make("span", "", "Sold"));
      box.append(a, make("p", "goods-words", p.description), row);
      return box;
    };
    const soon = k => {
      const box = make("article", "goods soon"), pic = make("div", "goods-picture");
      const d = drawing(k.id);
      d.querySelector("text").innerHTML = d.querySelector("text").innerHTML.replace("Your art", "Coming").replace("here", "soon");
      pic.append(d);
      box.append(pic, make("h2", "", k.name), make("p", "goods-words", "Coming soon. Please check back."));
      return box;
    };
    const show = () => {
      const at = location.hash.slice(1), kind = kinds.find(k => k.id === at), q = search.value.trim().toLowerCase();
      tabs.querySelectorAll("a").forEach(a => {
        if (a.dataset.kind === (kind ? kind.id : "all")) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
      });
      const inKind = items.filter(p => !kind || p.category === kind.id);
      const list = inKind.filter(p => q.split(/\s+/).every(w => (p.title + " " + p.description + " " + kindOf(p).name).toLowerCase().includes(w)));
      const cards = list.map(card);
      if (!q) (kind ? [kind] : kinds).filter(k => !items.some(p => p.category === k.id)).forEach(k => cards.push(soon(k)));
      if (!cards.length) {
        const none = make("div", "shop-note");
        none.append(make("p", "", "Nothing here matches “" + search.value.trim() + "”."));
        none.append(button("plain", "Show everything", () => { search.value = ""; if (location.hash && location.hash !== "#all") location.hash = "all"; else show(); search.focus(); }));
        cards.push(none);
      }
      grid.replaceChildren(...cards);
      found.textContent = q ? (list.length === 1 ? "1 thing found" : list.length + " things found") : "";
    };
    search.addEventListener("input", show);
    search.form.addEventListener("submit", e => { e.preventDefault(); search.blur(); });
    addEventListener("hashchange", show);
    show();
  }

  /* ---------- plus and minus ---------- */
  const stepper = (p, now, changed) => {
    const box = make("div", "stepper"), n = make("output", "", now);
    const less = button("", "−", () => go(-1)), more = button("", "+", () => go(1));
    const paint = () => { n.textContent = now; less.disabled = now <= 1; more.disabled = now >= limit(p); };
    const go = by => { now = Math.max(1, Math.min(limit(p), now + by)); paint(); changed(now); };
    box.setAttribute("role", "group");
    box.setAttribute("aria-label", "How many of " + p.title);
    less.setAttribute("aria-label", "One less");
    more.setAttribute("aria-label", "One more");
    box.append(less, n, more);
    paint();
    return box;
  };

  /* ---------- one product ---------- */
  if ($("#one")) {
    const one = $("#one"), p = byId(new URLSearchParams(location.search).get("item"));
    if (!p) {
      const box = make("div", "shop-note");
      box.append(make("h1", "", "This isn’t in my shop"), make("p", "", "It may have been sold or taken down."), link("shop.html", "go", "See the shop"));
      one.replaceChildren(box);
    } else {
      document.title = p.title + " | ArtSense shop";
      tally("look", p);
      let amount = 1;
      const pics = make("div", "one-pictures"), big = make("div"), info = make("div", "one-words");
      big.append(picture(p, 0));
      pics.append(big);
      if ((p.images || []).length > 1) {
        const row = make("div", "one-more");
        p.images.forEach((file, i) => {
          const b = button("", "", () => {
            big.replaceChildren(picture(p, i));
            row.querySelectorAll("button").forEach((x, j) => x.setAttribute("aria-pressed", i === j));
          }), img = make("img", "kept");
          img.src = file; img.alt = "";
          b.setAttribute("aria-label", "Picture " + (i + 1));
          b.setAttribute("aria-pressed", i === 0);
          b.append(img);
          row.append(b);
        });
        pics.append(row);
      }
      const say = make("p", "say");
      say.setAttribute("role", "status");
      const kind = kindOf(p);
      const back = link("shop.html#" + kind.id, "back", kind.name);
      info.append(back, make("h1", "", p.title), make("p", "price", cost(p)));
      if (p.shippingNote && !p.sold) info.append(make("p", "", p.shippingNote));
      if (p.onlyOne && !p.sold) info.append(make("p", "", "There’s only one of these."));
      info.append(make("p", "", p.description));
      if ((p.details || []).length) { const ul = make("ul", "facts"); p.details.forEach(t => ul.append(make("li", "", t))); info.append(ul); }
      if (!limit(p)) info.append(make("p", "say", p.sold ? "This one is sold." : "You can’t buy this one yet."));
      else if (direct(p)) {
        const row = make("div", "buy");
        row.append(buyLink(p, "go"));
        info.append(row, make("p", "", "You’ll pay on Stripe’s secure page."));
      } else {
        if (limit(p) > 1) info.append(stepper(p, 1, n => { amount = n; }));
        const row = make("div", "buy");
        const now = button("go", "Buy now", () => pay([{ id: p.id, quantity: amount }], "now", t => { say.textContent = t; }, now));
        row.append(now, addButton(p, "go quiet-go", what => {
          say.replaceChildren(what === "added" ? "It’s in your cart. " : "You already have as many as you can buy. ", link("cart.html", "", "See your cart"));
        }, () => amount));
        info.append(row, say);
      }
      one.replaceChildren(pics, info);
    }
  }

  /* ---------- the cart page ---------- */
  if ($("#cart")) {
    const cart = $("#cart");
    const show = () => {
      const ids = Object.keys(kept);
      if (!ids.length) {
        const none = make("div", "shop-note");
        none.append(make("p", "", "Your cart is empty."), link("shop.html", "go", "See the shop"));
        cart.replaceChildren(none);
        return;
      }
      const list = make("ul", "lines"), total = make("strong"), say = make("p", "say");
      say.setAttribute("role", "status");
      const sum = () => { total.textContent = money(ids.reduce((s, id) => s + (kept[id] || 0) * Math.round(byId(id).price * 100), 0) / 100); };
      ids.forEach(id => {
        const p = byId(id), li = make("li"), pic = link(pageOf(p), "line-picture"), mid = make("div", "line-words"), cost = make("span", "price");
        pic.append(picture(p)); pic.tabIndex = -1; pic.setAttribute("aria-hidden", "true");
        const price = () => { cost.textContent = money(kept[id] * p.price); };
        const h = make("h2"); h.append(link(pageOf(p), "", p.title));
        const row = make("div", "line-row");
        if (limit(p) > 1) row.append(stepper(p, kept[id], n => { kept[id] = n; saveCart(); price(); sum(); }));
        else row.append(make("span", "", "Only one"));
        const gone = button("plain", "Remove", () => {
          delete kept[id]; saveCart(); show();
          const next = cart.querySelector("a, button"); if (next) next.focus();
        });
        gone.setAttribute("aria-label", "Remove " + p.title);
        row.append(gone);
        mid.append(h, row);
        price();
        li.append(pic, mid, cost);
        list.append(li);
      });
      const end = make("div", "total"), line = make("p", "subtotal");
      line.append("Subtotal", total);
      sum();
      const b = button("go", "Check out", () => pay(ids.map(id => ({ id, quantity: kept[id] })), "cart", t => { say.textContent = t; }, b));
      end.append(line);
      if (ready()) end.append(make("p", "", "You’ll add your address and pay on Stripe’s secure page. Shipping is added there."), b);
      else end.append(make("p", "", "Checkout isn’t open yet, so you can’t pay here right now. Your cart will stay on this device."));
      end.append(say, link("shop.html", "", "Keep looking"));
      cart.replaceChildren(list, end);
    };
    show();
    addEventListener("storage", e => { if (e.key === KEY) location.reload(); });
  }

  /* ---------- after paying: it only says thank you once Stripe says the order is paid ---------- */
  if ($("#order")) {
    const order = $("#order"), id = window.ORDER || "";
    const tell = (title, text, extra) => order.replaceChildren(make("h1", "", title), ...[].concat(text).map(t => make("p", "", t)), ...(extra || []));
    const back = link("shop.html", "go", "Back to the shop");
    if (!ready() || !/^cs_\w+$/.test(id)) { tell("No order here", "This page shows your order after you pay.", [back]); return; }
    try {
      const reply = await fetch(shop.checkout.replace(/\/$/, "") + "/order?id=" + encodeURIComponent(id));
      if (!reply.ok) throw new Error(reply.status);
      const o = await reply.json();
      if (!o.paid) { tell("Your payment isn’t finished", "Stripe hasn’t confirmed this payment. Your cart is still saved.", [link("cart.html", "go", "Go to your cart")]); return; }
      if (o.from === "cart") { kept = {}; saveCart(); }
      const list = make("ul", "facts");
      o.items.forEach(i => list.append(make("li", "", i.quantity + " × " + i.name)));
      const total = make("p", "subtotal");
      total.append("Total", make("strong", "", money(o.total / 100)));
      tell("Thank you!", [o.test ? "This was a test order. No real money moved." : "Your order is in. I’ll get it ready for you.", "Order " + o.number], [list, total, back]);
    } catch (e) {
      tell("I couldn’t check your order", ["If you paid, your payment is safe with Stripe. Open this page again in a minute, or write to me and I’ll look."], [link("contact.html", "go", "Write to me")]);
    }
  }
})();
