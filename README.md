# E-dukaan

[![CI](https://github.com/AnshGaur28/E-dukaan/actions/workflows/ci.yml/badge.svg)](https://github.com/AnshGaur28/E-dukaan/actions/workflows/ci.yml)

An online clothes shop with a customer website, an admin panel and a REST API. Live: https://e-dukaan-bice.vercel.app

![Home page](docs/images/home.png)

| Product | Admin panel |
| --- | --- |
| ![Product page](docs/images/product.png) | ![Admin overview](docs/images/admin.png) |

## What it does

**Customers** search and filter products, fill a cart before they have an account, log in with email, Google or X, pay on delivery or online with Razorpay, follow their order, cancel it, and review what they received. Order news arrives live on the page and by email.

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
                       # MONGO_URI=mongodb://127.0.0.1:27017/e-dukaan?directConnection=true
npm install
npm run migrate && npm run seed
npm run dev            # http://localhost:5454
```

```bash
cd "E-Dukaan frontend"
npm install
npm run dev            # http://localhost:5173
```

Google, X, Razorpay and AWS are optional. [.env.example](E-dukaan%20backend/.env.example) explains every setting. Without them the buttons are hidden, customers pay on delivery, emails are written to the log and photos are stored on disk.

## Test it

```bash
npm run lint && npm test   # In the backend and in the frontend folder
```

The backend tests start a real MongoDB and stand-ins for Razorpay, Google and X, so they need no account anywhere.

## Deploy it

- **AWS:** [infra/README.md](infra/README.md) sets everything up once. After that, the *Deploy* workflow in GitHub Actions releases a new version.
- **Render and Vercel:** the API runs on Render and the website on Vercel, which forwards `/api` and `/media` to the API ([vercel.json](E-Dukaan%20frontend/vercel.json)). Run `npm run migrate` before a new version starts. Photos need an S3 bucket here, because Render deletes local files on every deploy.

## Contact

Ansh Gaur, ansh28.dinesh30@gmail.com
