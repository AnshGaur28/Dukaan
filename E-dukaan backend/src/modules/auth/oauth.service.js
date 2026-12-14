const ApiError = require('../../lib/apiError');
const env = require('../../config/env');
const jwt = require('../../lib/jwt');
const { randomToken, safeEqual } = require('../../lib/crypto');
const User = require('../users/user.model');
const providers = require('./oauth.providers');
const sessionService = require('./session.service');

const getProvider = (name) => {
  const provider = Object.hasOwn(providers, name) && providers[name];
  if (!provider?.enabled) throw ApiError.notFound('Login provider');
  return provider;
};

const getRedirectUri = (name) => `${env.PUBLIC_URL}/api/v1/auth/oauth/${name}/callback`;

// Only paths inside the shop, so a crafted link cannot send people to another site.
const toSafePath = (path) => (/^\/(?![/\\])/.test(path || '') ? path : '/');

const listEnabled = () => Object.keys(providers).filter((name) => providers[name].enabled);

/** Returns where to send the browser and what to remember in a signed cookie. */
const start = async (name, redirectPath) => {
  const provider = getProvider(name);
  const attempt = { state: randomToken(), nonce: randomToken(), codeVerifier: randomToken(48) };
  return {
    url: await provider.getLoginUrl({ ...attempt, redirectUri: getRedirectUri(name) }),
    cookie: await jwt.sign(
      { ...attempt, provider: name, redirectPath: toSafePath(redirectPath) },
      { audience: 'oauth', expiresIn: '10m' },
    ),
  };
};

const findOrCreateUser = async (provider, profile) => {
  const identity = { provider, providerId: profile.providerId };
  const known = await User.findOne({ identities: { $elemMatch: identity } });
  if (known) return known;

  const sameEmail = profile.email && (await User.findOne({ email: profile.email }).select('+password'));
  if (sameEmail) {
    if (!profile.emailVerified) {
      throw ApiError.conflict('An account with this email already exists. Log in with your password.');
    }
    if (!sameEmail.emailVerified) {
      // Anyone could have registered this address. Now that its real owner is
      // here, the old password and sessions must stop working.
      sameEmail.password = undefined;
      sameEmail.emailVerified = true;
      await sessionService.endAllSessions(sameEmail._id);
    }
    sameEmail.identities.push(identity);
    sameEmail.avatarUrl ||= profile.avatarUrl;
    return sameEmail.save();
  }

  return User.create({
    firstName: profile.firstName.slice(0, 60),
    lastName: profile.lastName.slice(0, 60),
    email: profile.email,
    emailVerified: profile.emailVerified,
    avatarUrl: profile.avatarUrl,
    identities: [identity],
  });
};

const finish = async (name, { code, state, cookie }, userAgent) => {
  const provider = getProvider(name);
  let attempt;
  try {
    attempt = await jwt.verify(cookie || '', { audience: 'oauth' });
  } catch {
    throw ApiError.badRequest('This login attempt has expired, please try again');
  }
  if (attempt.provider !== name || !code || !state || !safeEqual(state, attempt.state)) {
    throw ApiError.badRequest('This login attempt is not valid, please try again');
  }

  const profile = await provider.getProfile({
    code,
    nonce: attempt.nonce,
    codeVerifier: attempt.codeVerifier,
    redirectUri: getRedirectUri(name),
  });
  const user = await findOrCreateUser(name, profile);
  if (user.disabled) throw ApiError.forbidden('This account has been disabled');
  return { session: await sessionService.startSession(user, userAgent), redirectPath: attempt.redirectPath };
};

module.exports = { listEnabled, start, finish, toSafePath };
