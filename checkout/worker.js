/* The checkout helper for the ArtSense shop. It runs on Cloudflare Workers, not on the website.
   It has no key inside it. The Stripe key is saved in Cloudflare as a secret named STRIPE_KEY.
   Prices always come from products.json on the website, never from the customer's browser. */
const SITE = "https://www.zahvy.com";
const STRIPE = "https://api.stripe.com/v1/";
const MOST = 20;

class Sorry extends Error {}

const stripe = async (env, path, form) => {
  const reply = await fetch(STRIPE + path, {
    method: form ? "POST" : "GET",
    headers: { authorization: "Bearer " + env.STRIPE_KEY, "content-type": "application/x-www-form-urlencoded" },
    body: form ? form.toString() : undefined
  });
  const answer = await reply.json();
  if (!reply.ok) {
    console.error("Stripe said:", answer.error && answer.error.message);
    throw new Error("stripe " + reply.status);
  }
  return answer;
};

const cents = n => {
  const c = Math.round(Number(n) * 100);
  if (!Number.isInteger(c) || c < 0) throw new Error("bad price in products.json");
  return c;
};

// Has a one of a kind piece already been paid for? Looks through the finished orders at Stripe.
const alreadySold = async (env, ids) => {
  let after = "";
  for (let page = 0; page < 10; page++) {
    const list = await stripe(env, "checkout/sessions?status=complete&limit=100" + after);
    for (const s of list.data) {
      const bought = ((s.metadata && s.metadata.ids) || "").split(",");
      if (ids.some(id => bought.includes(id))) return true;
    }
    if (!list.has_more || !list.data.length) return false;
    after = "&starting_after=" + encodeURIComponent(list.data[list.data.length - 1].id);
  }
  return false;
};

const checkout = async (request, env) => {
  const text = await request.text();
  if (text.length > 5000) throw new Sorry("That order is too big.");
  let asked;
  try { asked = JSON.parse(text); } catch (e) { throw new Sorry("That order couldn’t be read."); }
  if (!asked || !Array.isArray(asked.items) || !asked.items.length || asked.items.length > 30) throw new Sorry("Your cart is empty or too big.");

  const file = await fetch(SITE + "/products.json", { cf: { cacheTtl: 60 } });
  if (!file.ok) throw new Error("products.json " + file.status);
  const shop = await file.json();
  if (!shop.open) throw new Sorry("The shop isn’t open yet.");
  if (!shop.shipping || typeof shop.shipping.price !== "number") throw new Sorry("Shipping isn’t set up yet.");

  const form = new URLSearchParams(), ids = [], single = [];
  asked.items.forEach((item, i) => {
    const p = shop.products.find(x => x.id === (item && item.id));
    if (!p || p.sample || p.sold) throw new Sorry("Something in your cart isn’t for sale anymore.");
    if (ids.includes(p.id)) throw new Sorry("Something is in your cart twice.");
    const most = p.onlyOne ? 1 : MOST, n = item.quantity;
    if (!Number.isInteger(n) || n < 1 || n > most) throw new Sorry("You can buy up to " + most + " of " + p.title + ".");
    if (cents(p.price) < 1) throw new Error("no price for " + p.id);
    ids.push(p.id);
    if (p.onlyOne) single.push(p.id);
    const at = `line_items[${i}]`;
    form.set(at + "[quantity]", n);
    form.set(at + "[price_data][currency]", shop.currency);
    form.set(at + "[price_data][unit_amount]", cents(p.price));
    form.set(at + "[price_data][product_data][name]", p.title);
    if (p.images && p.images[0]) form.set(at + "[price_data][product_data][images][0]", new URL(p.images[0], SITE + "/").href);
  });
  if (ids.join(",").length > 500) throw new Sorry("That’s a lot of different things. Please split it into two orders.");
  if (single.length && await alreadySold(env, single)) throw new Sorry("Someone just bought a one of a kind piece in your cart.");

  form.set("mode", "payment");
  form.set("success_url", SITE + "/thank-you.html?order={CHECKOUT_SESSION_ID}");
  form.set("cancel_url", SITE + "/cart.html");
  form.set("expires_at", Math.floor(Date.now() / 1000) + 31 * 60);
  form.set("metadata[ids]", ids.join(","));
  form.set("metadata[from]", asked.from === "now" ? "now" : "cart");
  shop.shipping.countries.forEach((c, i) => form.set(`shipping_address_collection[allowed_countries][${i}]`, c));
  form.set("shipping_options[0][shipping_rate_data][type]", "fixed_amount");
  form.set("shipping_options[0][shipping_rate_data][display_name]", shop.shipping.name);
  form.set("shipping_options[0][shipping_rate_data][fixed_amount][amount]", cents(shop.shipping.price));
  form.set("shipping_options[0][shipping_rate_data][fixed_amount][currency]", shop.currency);
  return { url: (await stripe(env, "checkout/sessions", form)).url };
};

// What the thank-you page may show. No name, email or address leaves Stripe.
const order = async (url, env) => {
  const id = url.searchParams.get("id") || "";
  if (!/^cs_\w{10,200}$/.test(id)) throw new Sorry("That order couldn’t be found.");
  const s = await stripe(env, "checkout/sessions/" + id + "?expand[]=line_items");
  return {
    paid: s.status === "complete" && s.payment_status === "paid",
    total: s.amount_total,
    test: !s.livemode,
    from: s.metadata && s.metadata.from,
    number: s.id.slice(-8).toUpperCase(),
    items: s.line_items.data.map(i => ({ name: i.description, quantity: i.quantity }))
  };
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const headers = {
      "access-control-allow-origin": SITE, "access-control-allow-headers": "content-type",
      "access-control-allow-methods": "GET, POST", "cache-control": "no-store", vary: "origin"
    };
    const say = (status, body) => new Response(JSON.stringify(body), { status, headers: { ...headers, "content-type": "application/json" } });
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (request.headers.get("origin") !== SITE) return say(403, { error: "This only works from the shop." });
    try {
      if (!env.STRIPE_KEY) throw new Error("STRIPE_KEY is missing");
      if (request.method === "POST" && url.pathname === "/checkout") return say(200, await checkout(request, env));
      if (request.method === "GET" && url.pathname === "/order") return say(200, await order(url, env));
      return say(404, { error: "Nothing here." });
    } catch (e) {
      if (e instanceof Sorry) return say(400, { error: e.message });
      console.error(e.message);
      return say(502, { error: "The payment page didn’t open." });
    }
  }
};
