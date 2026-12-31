# The ArtSense shop

## Where things are

- `products.json`: every product, price and category. Change this to change the shop.
- `shop.html`, `product.html`, `cart.html`, `thank-you.html`: the pages. `shop.js` and `shop.css` run and style them.
- `checkout/worker.js`: the helper that opens Stripe's payment page. It runs on Cloudflare, not on the website.

## A product in products.json

- `id`: a short name with no spaces. Never use the same one twice, even after a piece is gone.
- `category`: `prints`, `originals`, `cards` or `stickers`. A category with no products says Coming soon.
- `price`: a number, such as `12.50`.
- `images`: file names, such as `["my-print.jpg"]`. The first one is the main picture.
- `onlyOne`: `true` for a one of a kind piece.
- `sold`: `true` when it's gone.
- `buy`: a Stripe payment link for this one piece. Buy now opens it, and the piece skips the cart. When it sells, set `sold` to `true` too.
- `shippingNote`: a short line about shipping, shown under the price.
- `sample`: `true` marks a sample. Samples can never be bought.

## Turning on payments

1. Make a Stripe account. In Stripe's test mode, make a restricted key that can only write Checkout Sessions.
2. Make a free Cloudflare account, create a Worker, and paste in `worker.js`.
3. In the Worker's settings, add a **secret** named `STRIPE_KEY` and paste the key there. Never put the key in this repository, in an email or in a chat.
4. In `products.json`, set `checkout` to the Worker's address, `shipping.price` to a number, and `open` to `true`. Replace the samples with real products.
5. Buy something with one of Stripe's test cards. Check the address form, the thank-you page and the order in Stripe.
6. In Stripe, turn on emails to customers for successful payments, and turn on your own payment notifications.
7. Swap the test key for a live one, place one small real order, and refund it.
8. Before opening: add shipping and returns information, mention Stripe on the Privacy page, take `noindex` off `shop.html` and `product.html`, and point the Shop button at `shop.html`.

## Good to know

- One of a kind pieces are checked against finished Stripe orders before the payment page opens. Two people paying within the same half hour could still both buy one. If so, refund the second. Mark the piece `sold` as soon as it sells.
- Sales tax isn't set up. Ask a tax professional or your state what applies.
- Add a Cloudflare rate limit to the Worker before opening, so nobody can flood it.
