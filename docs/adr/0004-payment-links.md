# 4. Razorpay payment links, checked by the server

Accepted, 2026-12-15

## Context

The first version used payment links but marked an order as paid when the browser said so.

## Decision

Keep payment links. An order is only paid when Razorpay says so, after a signed webhook or when the customer returns. Both ways use the same code, which fetches the link from Razorpay.

## Consequences

- Card data never touches this application.
- It also works when the webhook is late or not set up.
- The order is saved and the stock is taken before the payment. Unpaid orders therefore have to expire, which the payment job does.
- The customer leaves the site for a moment. Razorpay Checkout inside the page would be smoother and can replace the link later without changing the order flow.
