# Architecture

## Overview

```mermaid
flowchart LR
  customer([Customer, admin]) --> cf[CloudFront]
  cf -- "website" --> web[(S3<br>website)]
  cf -- "/media" --> media[(S3<br>photos)]
  cf -- "/api" --> alb[Private load<br>balancer]
  alb --> api[API<br>ECS Fargate, 1 to 4 tasks]
  api --> db[(MongoDB Atlas)]
  db -. change stream .-> api
  api --> media
  api -- "email" --> sqs[SQS] --> lambda[Lambda] --> ses[SES]
  sqs -. "failed 3 times" .-> dlq[Dead letter<br>queue]
  scheduler[EventBridge<br>every 5 minutes] --> job[Payment jobs<br>ECS task]
  job --> db
  api <--> razorpay[Razorpay]
  job <--> razorpay
  api <--> login[Google, X]
```

The website, the API and the photos share one address. So the browser needs no cross-origin requests, and the login cookie is a normal first-party cookie. The development server, nginx in Docker and Vercel do the same routing as CloudFront.

The API is one application with a module per feature (`src/modules/orders`, `payments`, `catalog` and so on). A module has routes, a service with the rules, and models. It keeps no state in memory that other instances need, so more tasks can be added at any time.

## An order, step by step

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as API
  participant D as MongoDB
  participant R as Razorpay
  B->>A: POST /orders (checkoutId, expectedTotal)
  A->>D: Transaction: take stock, create order, empty cart
  A-->>B: Order, waiting for payment
  B->>A: POST /orders/:id/payment
  A->>R: Create payment link
  B->>R: Customer pays
  par Whichever arrives first
    R->>A: Webhook with signature
  and
    B->>A: Customer comes back
    A->>R: Is the link paid?
  end
  A->>D: PENDING_PAYMENT to PLACED, only once
  D-->>A: Change stream: new notification
  A-->>B: Live message
```

What can go wrong, and what happens then:

| Problem | Answer |
| --- | --- |
| Double click, or the answer got lost and the browser tries again | `checkoutId` has a unique index. The second request gets the first order back. |
| Two customers want the last item | The stock check and the change are one atomic update inside the transaction. One of them gets "sold out". |
| The price changed while the customer was paying | `expectedTotal` no longer matches, and the customer sees the new total first. |
| Somebody calls the payment page without paying | The API never believes the browser. It asks Razorpay. |
| The webhook arrives twice, or together with the customer | The update only matches an order that still waits for the payment, so it works once. |
| The customer never pays | The order expires after 30 minutes and the stock goes back. |
| The money arrives after that | It is refunded automatically. |
| Razorpay is down during a refund | The order stays `REFUND_PENDING` and the job tries again every 5 minutes. |

## Login

- The **access token** (JWT, 15 minutes) only lives in the memory of the page. Every request also checks that the session and the account still exist, so a logout or a blocked account works at once.
- The **refresh token** (30 days) is random, stored as a hash, and sits in an httpOnly cookie that is only sent to `/api/v1/auth`. It works once. If an old one comes back, the session is ended, because somebody has copied it. Two tabs that refresh in the same moment are allowed for (15 seconds).
- **Google** uses OpenID Connect and **X** OAuth 2.0, both with PKCE and a `state` value tied to the browser.

## Notifications

A notification is a document in MongoDB. Every API instance watches the collection with a change stream and passes new documents on to its own browser connections (Server-Sent Events). So it does not matter which instance created it. Emails go to SQS, and a Lambda sends them with SES. A slow mail service never slows down a request, and failed emails end up in a queue that raises an alarm.

## Chat

The bubble in the corner is a script from [Baatein](https://github.com/AnshGaur28/Baatein), a separate application. The shop loads it after the page and works the same without it.

For somebody who is logged in, the API signs a short statement with a secret that only it and Baatein know: the account id, the name and, if it is confirmed, the email address. The page hands it to the bubble. So the team sees who is writing, and nobody can pretend to be another customer. After a logout the bubble forgets the chat. Orders are not shared. The team sees the page somebody wrote from, and looks the order up in the admin panel.

## Caching

Product pages and lists are public and cached by CloudFront for a short time. Everything else under `/api` is sent with `no-store` and is never cached. Files of the website have a hash in their name and are kept for a year, `index.html` is always checked.

## Security on AWS

- Only CloudFront has a public address that answers. The load balancer is private, and the tasks only accept connections from it.
- Secrets are in Secrets Manager. Terraform creates the empty secret, so the values are never in its state.
- GitHub gets a short-lived AWS login through OpenID Connect, limited to the `production` environment and to what a deployment needs.
- Containers run without root and with a read-only file system.

## Limits, and what comes next

| Today | When it gets too small |
| --- | --- |
| Rate limits are counted per API instance | Count them in Redis (`rate-limit-redis`), or use AWS WAF |
| Search uses a MongoDB text index and only finds whole words | Atlas Search, with typo tolerance and suggestions |
| One change stream per API instance | From some dozens of instances on, use Redis Pub/Sub |
| Sales figures are calculated on every visit of the overview | Store one total per day |
| Order emails are lost if the process dies between saving the order and sending the message | Transactional outbox: save the message with the order, send it with the job |
