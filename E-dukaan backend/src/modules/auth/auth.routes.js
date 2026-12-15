const { Router } = require('express');
const { z } = require('zod');
const ApiError = require('../../lib/apiError');
const env = require('../../config/env');
const { validate } = require('../../lib/validate');
const { authenticate } = require('../../middleware/auth');
const { authLimiter } = require('../../middleware/rateLimits');
const schemas = require('./auth.schemas');
const authService = require('./auth.service');
const oauthService = require('./oauth.service');
const sessionService = require('./session.service');
const verificationService = require('./verification.service');

const router = Router();

const REFRESH_COOKIE = 'edk_refresh';
const OAUTH_COOKIE = 'edk_oauth';
const cookieOptions = { httpOnly: true, secure: env.PUBLIC_URL.startsWith('https://'), sameSite: 'lax', path: '/api/v1/auth' };

const setRefreshCookie = (res, token) =>
  res.cookie(REFRESH_COOKIE, token, { ...cookieOptions, maxAge: sessionService.SESSION_MS });

const sendSession = (res, { user, accessToken, refreshToken }, status = 200) => {
  if (refreshToken) setRefreshCookie(res, refreshToken);
  res.status(status).json({ user, accessToken });
};

router.post('/register', authLimiter, validate({ body: schemas.register }), async (req, res) => {
  sendSession(res, await authService.register(req.valid.body, req.get('user-agent')), 201);
});

router.post('/login', authLimiter, validate({ body: schemas.login }), async (req, res) => {
  sendSession(res, await authService.login(req.valid.body, req.get('user-agent')));
});

// Called when the shop opens. Without a cookie the visitor is simply logged out.
router.post('/refresh', async (req, res) => {
  const token = req.cookies[REFRESH_COOKIE];
  if (!token) return res.json({ user: null, accessToken: null });
  try {
    sendSession(res, await sessionService.refreshSession(token));
  } catch (error) {
    if (error.status === 401) res.clearCookie(REFRESH_COOKIE, cookieOptions);
    throw error;
  }
});

router.post('/logout', async (req, res) => {
  await sessionService.endSession(req.cookies[REFRESH_COOKIE]);
  res.clearCookie(REFRESH_COOKIE, cookieOptions).status(204).end();
});

router.post('/forgot-password', authLimiter, validate({ body: z.object({ email: schemas.email }) }), async (req, res) => {
  await authService.requestPasswordReset(req.valid.body.email);
  res.status(202).json({ message: 'If this email has an account, a reset link is on its way' });
});

router.post('/reset-password', authLimiter, validate({ body: schemas.resetPassword }), async (req, res) => {
  await authService.resetPassword(req.valid.body);
  res.status(204).end();
});

router.post('/verify-email', authLimiter, validate({ body: schemas.tokenBody }), async (req, res) => {
  await verificationService.verifyEmail(req.valid.body.token);
  res.status(204).end();
});

router.post('/verify-email/resend', authLimiter, authenticate, async (req, res) => {
  await verificationService.sendVerificationEmail(req.user);
  res.status(202).end();
});

router.get('/providers', (req, res) => res.json({ providers: oauthService.listEnabled() }));

router.get('/oauth/:provider', authLimiter, async (req, res) => {
  const { url, cookie } = await oauthService.start(req.params.provider, String(req.query.redirect || '/'));
  res.cookie(OAUTH_COOKIE, cookie, { ...cookieOptions, maxAge: 10 * 60 * 1000 }).redirect(url);
});

// The browser is on this address itself, so problems are shown by the shop and not as JSON.
router.get('/oauth/:provider/callback', async (req, res) => {
  res.clearCookie(OAUTH_COOKIE, cookieOptions);
  try {
    if (req.query.error) throw ApiError.badRequest('The login was cancelled');
    const { session, redirectPath } = await oauthService.finish(
      req.params.provider,
      { code: String(req.query.code || ''), state: String(req.query.state || ''), cookie: req.cookies[OAUTH_COOKIE] },
      req.get('user-agent'),
    );
    setRefreshCookie(res, session.refreshToken);
    res.redirect(env.PUBLIC_URL + redirectPath);
  } catch (error) {
    const isExpected = error instanceof ApiError;
    if (!isExpected) req.log.error({ err: error }, 'Social login failed');
    const message = isExpected ? error.message : 'The login did not work, please try again';
    res.redirect(`${env.PUBLIC_URL}/login?error=${encodeURIComponent(message)}`);
  }
});

module.exports = router;
