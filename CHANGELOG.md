# Changelog

All notable changes to this project. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- Customers can chat with the shop, through the bubble of [Baatein](https://github.com/AnshGaur28/Baatein). It knows who is logged in, so the chat follows the account. Set `BAATEIN_KEY` and `BAATEIN_SECRET` to switch it on. On AWS both keys have to be in the secret, empty or not, before the next deployment.
- Errors and a shop that does not answer can be posted to a Slack channel.

### Changed

- The shop is now called Dukaan, in the logo, page titles and emails.
- A privacy policy page, linked from the footer.
- New sample photos from Pexels, served with the website. The old ones were loaded from another shop's servers. `npm run migrate` moves existing sample products and past orders to the new photos.
- Uploaded photos are resized to WebP in two sizes, and location and camera details are removed. Lists show the small size.

## [2.0.0] - 2026-12-15

A new version of the whole application: API, website, admin panel and infrastructure.

### Before you upgrade

- New required settings: `JWT_SECRET` (at least 32 characters) and `PUBLIC_URL`. The database address is now `MONGO_URI` and the Razorpay settings are `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET`. See [.env.example](E-dukaan%20backend/.env.example).
- Run `npm run migrate` before the new version starts. It only adds indexes and writes emails in small letters.
- MongoDB has to be a replica set. Atlas always is one.
- Everybody has to log in again.
- Carts and orders use new collections (`shop_carts`, `shop_orders`). The old ones stay in the database but are not shown.
- The API moved to `/api/v1` and its answers changed. There is no compatible old version.

### Added

- Login with Google and X, email confirmation and password reset.
- Cart for visitors, which moves into the account after the login.
- Order tracking, cancelling with refund, reviews from real buyers, wishlist, saved addresses.
- Live notifications on the page and order emails.
- Admin panel with sales, orders, products with photo upload, customers and an activity log.
- Terraform for AWS (ECS Fargate, CloudFront, S3, SQS, Lambda, SES, Secrets Manager), Docker files, CI and a deploy workflow.
- `render.yaml` for running the API for free on Render.
- Without AWS, emails can go through Brevo and photos to any storage that speaks S3, such as Backblaze B2.
- Tests for the API, the website, the email Lambda and the infrastructure.

### Changed

- New design for every page, also for phones.
- Prices are shown in rupees, the currency that is charged.
- Short-lived access tokens in memory and a refresh token in an httpOnly cookie, instead of a lasting token in local storage.

### Fixed

- Checkout charged the price without the discount.
- Orders counted as paid without asking Razorpay, and could sell more than was in stock.
- Placing an order never got an answer, and the order history and reviews showed made-up data.
- After the login, requests were sent without a valid token until the page was reloaded, and the logout did not clear the account.
- Filters did not work together, and the pictures on the home page were missing.
- Registering an existing email stopped the server.

### Security

- Only admins can manage products. Before, every customer could.
- The list of users, with their password hashes, is no longer public.
- The JWT secret is no longer part of the code, and `.env` is no longer part of the repository. The old values stay in the Git history, so they have to be replaced.
- Checked input, rate limits, security headers, and webhooks with a verified signature.

## [1.0.0]

First version with products, cart, login and Razorpay payment links.

[2.0.0]: https://github.com/AnshGaur28/E-dukaan/compare/1e5ed59...main
