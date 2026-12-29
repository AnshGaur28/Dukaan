require('dotenv').config({ quiet: true });
const { z } = require('zod');

const optional = z.string().trim().optional().transform((value) => value || undefined);

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().default(5454),
  LOG_LEVEL: z.string().default('info'),
  // Number of proxies in front of the app. CloudFront + ALB = 2.
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),

  // Set by Vercel. The API then only runs while it answers requests, see serverless.js.
  VERCEL: optional,

  // Cancels unpaid orders every 5 minutes inside the API. Off in AWS, where a scheduled task does it.
  RUN_JOBS: z.enum(['true', 'false']).default('true').transform((value) => value === 'true'),

  MONGO_URI: z.string().min(1),
  JWT_SECRET: z.string().min(32, 'must be at least 32 characters'),

  // The public address of the shop. The API is served under the same address at /api.
  PUBLIC_URL: z.url().default('http://localhost:5173').transform((url) => url.replace(/\/$/, '')),

  GOOGLE_CLIENT_ID: optional,
  GOOGLE_CLIENT_SECRET: optional,
  GOOGLE_ISSUER: z.url().default('https://accounts.google.com'),
  X_CLIENT_ID: optional,
  X_CLIENT_SECRET: optional,
  X_AUTHORIZE_URL: z.url().default('https://x.com/i/oauth2/authorize'),
  X_API_URL: z.url().default('https://api.x.com'),

  RAZORPAY_KEY_ID: optional,
  RAZORPAY_KEY_SECRET: optional,
  RAZORPAY_WEBHOOK_SECRET: optional,
  RAZORPAY_API_URL: z.url().default('https://api.razorpay.com'),

  AWS_REGION: z.string().default('ap-south-1'),
  // Emails go to this queue and a Lambda sends them. Without it they are only logged.
  EMAIL_QUEUE_URL: optional,
  // Product images go to this bucket. Without it they are stored in ./uploads.
  UPLOADS_BUCKET: optional,
  // Another storage service that speaks S3, such as Backblaze B2.
  AWS_ENDPOINT_URL: optional,

  // Without the AWS queue, emails can go straight to Brevo (https://www.brevo.com).
  BREVO_API_KEY: optional,
  BREVO_API_URL: z.url().default('https://api.brevo.com'),
  // The sender. Brevo only sends from addresses that are verified there.
  EMAIL_FROM: optional.pipe(z.email().optional()),
  EMAIL_FROM_NAME: z.string().default('Dukaan'),

  // The chat bubble of Baatein. Key and secret are on its page Admin, Websites.
  BAATEIN_URL: z.url().default('https://chatapp-support.onrender.com').transform((url) => url.replace(/\/$/, '')),
  BAATEIN_KEY: optional,
  BAATEIN_SECRET: optional,
}).refine((env) => !env.BREVO_API_KEY || env.EMAIL_FROM, { path: ['EMAIL_FROM'], message: 'is needed to send emails with Brevo' });

const result = schema.safeParse(process.env);

if (!result.success) {
  const problems = result.error.issues.map((issue) => `  ${issue.path.join('.')}: ${issue.message}`);
  console.error(`Invalid environment variables:\n${problems.join('\n')}\nSee .env.example`);
  process.exit(1);
}

const env = result.data;

module.exports = {
  ...env,
  isProduction: env.NODE_ENV === 'production',
  isServerless: Boolean(env.VERCEL),
  // Vercel replaces the header with the visitor's address, so one entry is right there.
  TRUST_PROXY: env.VERCEL ? 1 : env.TRUST_PROXY,
  googleEnabled: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
  xEnabled: Boolean(env.X_CLIENT_ID && env.X_CLIENT_SECRET),
  paymentsEnabled: Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET),
  chatEnabled: Boolean(env.BAATEIN_KEY && env.BAATEIN_SECRET),
};
