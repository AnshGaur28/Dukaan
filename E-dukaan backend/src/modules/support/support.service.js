const { SignJWT } = require('jose');
const env = require('../../config/env');

const publicSettings = () => (env.chatEnabled ? { url: env.BAATEIN_URL, key: env.BAATEIN_KEY } : null);

/** Tells the chat who is logged in here, so the team sees a name and the chat follows the account. */
const signIdentity = (user) =>
  new SignJWT({
    name: `${user.firstName} ${user.lastName ?? ''}`.trim().slice(0, 80),
    // Baatein trusts this address and sends missed answers to it, so it has to be confirmed.
    ...(user.email && user.emailVerified && { email: user.email }),
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime('24h') // The page keeps it for as long as it is open
    .sign(new TextEncoder().encode(env.BAATEIN_SECRET));

module.exports = { publicSettings, signIdentity };
