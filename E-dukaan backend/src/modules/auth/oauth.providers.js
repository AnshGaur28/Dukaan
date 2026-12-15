const { createRemoteJWKSet, jwtVerify } = require('jose');
const env = require('../../config/env');
const { sha256Base64Url } = require('../../lib/crypto');

const request = async (url, options) => {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(8000) });
  if (!response.ok) {
    throw new Error(`${new URL(url).host} answered ${response.status}`);
  }
  return response.json();
};

const withQuery = (url, params) => `${url}?${new URLSearchParams(params)}`;

let googleConfig;
const getGoogleConfig = async () => {
  if (!googleConfig) {
    const metadata = await request(`${env.GOOGLE_ISSUER}/.well-known/openid-configuration`);
    googleConfig = { ...metadata, jwks: createRemoteJWKSet(new URL(metadata.jwks_uri)) };
  }
  return googleConfig;
};

/**
 * Each provider builds the login address and turns the returned code into
 * { providerId, email, emailVerified, firstName, lastName, avatarUrl }.
 */
const providers = {
  google: {
    enabled: env.googleEnabled,

    async getLoginUrl({ state, nonce, codeVerifier, redirectUri }) {
      const { authorization_endpoint } = await getGoogleConfig();
      return withQuery(authorization_endpoint, {
        client_id: env.GOOGLE_CLIENT_ID,
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: 'openid email profile',
        state,
        nonce,
        code_challenge: sha256Base64Url(codeVerifier),
        code_challenge_method: 'S256',
      });
    },

    async getProfile({ code, nonce, codeVerifier, redirectUri }) {
      const { token_endpoint, issuer, jwks } = await getGoogleConfig();
      const { id_token } = await request(token_endpoint, {
        method: 'POST',
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          code,
          client_id: env.GOOGLE_CLIENT_ID,
          client_secret: env.GOOGLE_CLIENT_SECRET,
          redirect_uri: redirectUri,
          code_verifier: codeVerifier,
        }),
      });
      const { payload } = await jwtVerify(id_token, jwks, { issuer, audience: env.GOOGLE_CLIENT_ID });
      if (payload.nonce !== nonce) throw new Error('The nonce does not match');
      return {
        providerId: payload.sub,
        email: payload.email?.toLowerCase(),
        emailVerified: payload.email_verified === true,
        firstName: payload.given_name || payload.name || 'Customer',
        lastName: payload.family_name || '',
        avatarUrl: payload.picture,
      };
    },
  },

  x: {
    enabled: env.xEnabled,

    async getLoginUrl({ state, codeVerifier, redirectUri }) {
      return withQuery(env.X_AUTHORIZE_URL, {
        client_id: env.X_CLIENT_ID,
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: 'tweet.read users.read users.email',
        state,
        code_challenge: sha256Base64Url(codeVerifier),
        code_challenge_method: 'S256',
      });
    },

    async getProfile({ code, codeVerifier, redirectUri }) {
      const credentials = Buffer.from(`${env.X_CLIENT_ID}:${env.X_CLIENT_SECRET}`).toString('base64');
      const { access_token } = await request(`${env.X_API_URL}/2/oauth2/token`, {
        method: 'POST',
        headers: { authorization: `Basic ${credentials}` },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          code,
          redirect_uri: redirectUri,
          code_verifier: codeVerifier,
        }),
      });
      const { data } = await request(withQuery(`${env.X_API_URL}/2/users/me`, { 'user.fields': 'profile_image_url,confirmed_email' }), {
        headers: { authorization: `Bearer ${access_token}` },
      });
      const [firstName, ...rest] = (data.name || data.username).trim().split(/\s+/);
      return {
        providerId: data.id,
        // X only returns an email that the user has confirmed.
        email: data.confirmed_email?.toLowerCase(),
        emailVerified: Boolean(data.confirmed_email),
        firstName,
        lastName: rest.join(' '),
        avatarUrl: data.profile_image_url,
      };
    },
  },
};

module.exports = providers;
