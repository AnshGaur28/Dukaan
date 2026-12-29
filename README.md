# Dukaan

[![CI](https://github.com/AnshGaur28/Dukaan/actions/workflows/ci.yml/badge.svg)](https://github.com/AnshGaur28/Dukaan/actions/workflows/ci.yml)

An online clothes shop with a customer website, an admin panel and a REST API.

**Try it: https://e-dukaan-bice.vercel.app**

- Create an account with email or Google, fill a cart and order with cash on delivery. Emails really arrive, though they may land in spam.
- It runs on free plans (Vercel, Render, MongoDB Atlas, Backblaze B2, Brevo). The API sleeps when nobody uses it, so the first page can take about a minute to load. After that it is fast.
- Online payment with Razorpay and login with X are built in but switched off on this copy, because both cost money to run.
- This is a portfolio project: nothing is sold and no parcel is sent.

![Home page](docs/images/home.png)

| Product | Admin panel |
| --- | --- |
| ![Product page](docs/images/product.png) | ![Admin overview](docs/images/admin.png) |

## What it does

**Customers** search and filter products, fill a cart before they have an account, log in with email, Google or X, pay on delivery or online with Razorpay, follow their order, cancel it, and review what they received. Order news arrives live on the page and by email. A chat bubble connects them to the team.

**The shop team** sees sales and stock at a glance, prepares and ships orders, manages products and photos, blocks accounts, and can look up who changed what.

## How it is built

| Part | Technology |
| --- | --- |
| Website | React 19, React Router, Redux Toolkit (RTK Query), Tailwind CSS, Vite |
| API | Node.js, Express 5, Mongoose, Zod |
| Data | MongoDB (replica set, for transactions and change streams) |
| Cloud | CloudFront, S3, ECS Fargate, SQS, Lambda, SES, Secrets Manager, with Terraform |
| Quality | node:test, Vitest, ESLint, GitHub Actions |

Start with [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). The reasons behind the bigger choices are in [docs/adr](docs/adr), all changes in [CHANGELOG.md](CHANGELOG.md).

```
E-dukaan backend/    API, background jobs, email Lambda, tests
E-Dukaan frontend/   Website and admin panel
infra/               Terraform for AWS
docs/                Architecture and decisions
```

## Run it

**Everything with Docker**, on http://localhost:8080 and with sample products:

```bash
docker compose up --build
```

Create an account in the shop, then make yourself an admin. The panel is at `/admin`.

```bash
docker compose exec api node scripts/makeAdmin.js you@example.com
```

**For development** you need Node.js 22 or newer and a MongoDB replica set, for example `docker compose up mongo`.

```bash
cd "E-dukaan backend"
cp .env.example .env   # Fill in JWT_SECRET. With the Docker database, set
                       # MONGO_URI=mongodb://127.0.0.1:27017/dukaan?directConnection=true
npm install
npm run migrate && npm run seed
npm run dev            # http://localhost:5454
```

```bash
cd "E-Dukaan frontend"
npm install
npm run dev            # http://localhost:5173
```

Google, X, Razorpay, the chat and AWS are optional. [.env.example](E-dukaan%20backend/.env.example) explains every setting. Without them the buttons are hidden, customers pay on delivery, emails are written to the log and photos are stored on disk.

## Test it

```bash
npm run lint && npm test   # In the backend and in the frontend folder
```

The backend tests start a real MongoDB and stand-ins for Razorpay, Google and X, so they need no account anywhere.

## Deploy it

- **AWS:** [infra/README.md](infra/README.md) sets everything up once. After that, the *Deploy* workflow in GitHub Actions releases a new version.
- **For free:** see below.

### Put it online for free

Website and API run together on [Vercel](https://vercel.com/docs/plans/hobby), the database on MongoDB Atlas. Vercel's free plan is for projects that do not earn money.

1. In Atlas, create a free cluster and a database user, and allow access from everywhere (`0.0.0.0/0`), because free services have no fixed address.
2. On your computer, fill in `E-dukaan backend/.env` with that database. Then run `npm run migrate`, `npm run seed` and `node scripts/createFirstAdmin.js` in that folder, with `ADMIN_EMAIL` and `ADMIN_PASSWORD` set.
3. In Vercel, import the repository with `E-Dukaan frontend` as the root directory, and add `MONGO_URI`, `JWT_SECRET` (at least 32 random characters) and `PUBLIC_URL` (the address of the website) under Settings, Environment Variables. [vercel.json](E-Dukaan%20frontend/vercel.json) contains the rest. Change `regions` there if your database is not in Singapore.

Every push to `main` is then released, and every pull request gets an address of its own. Good to know:

- Nothing sleeps for long: the API starts within seconds when a visitor comes.
- The API only runs while it answers. So the shop asks for new notifications once a minute instead of keeping a connection open, and visits set off the cancelling of unpaid orders.
- The limit for logins from one address is counted by each running copy of the API.
- [render.yaml](render.yaml) starts the API on Render instead, where it sleeps after 15 minutes without visitors. For that, let `/api` and `/media` in vercel.json point to its address.
- Add these in Vercel to switch on more, and deploy again. Each one is free:

  | What | Settings |
  | --- | --- |
  | Emails with [Brevo](https://www.brevo.com) | `BREVO_API_KEY`, `EMAIL_FROM` (a sender verified in Brevo) |
  | Photos in [Backblaze B2](https://www.backblaze.com/cloud-storage) | `UPLOADS_BUCKET`, `AWS_REGION`, `AWS_ENDPOINT_URL`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` |
  | Sign in with Google | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` |
  | Chat with [Baatein](https://github.com/AnshGaur28/Baatein) | `BAATEIN_KEY`, `BAATEIN_SECRET`, from its page Admin, Websites. `BAATEIN_URL` if you run your own |

  Uploaded photos are stored as WebP in two sizes (1200 and 400 pixels wide), so lists load the small one. The sample photos are in [E-Dukaan frontend/public/catalog](E-Dukaan%20frontend/public/catalog) and come from Pexels ([credits](E-Dukaan%20frontend/public/catalog/CREDITS.md)), so they load without the API.

  Without a bucket, photos cannot be uploaded on Vercel. Online payment (`RAZORPAY_*`) and X (`X_*`) work the same way, but are not free.

## Contact

Ansh Gaur, ansh28.dinesh30@gmail.com
