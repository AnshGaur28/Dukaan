// Small local servers that answer like Razorpay, Google and X.
const http = require('http');
const { randomUUID } = require('crypto');
const { SignJWT, exportJWK, generateKeyPair } = require('jose');

const listen = (handler) =>
  new Promise((resolve) => {
    const server = http.createServer(async (req, res) => {
      let body = '';
      for await (const chunk of req) body += chunk;
      const url = new URL(req.url, 'http://fake');
      const answer = await handler({ method: req.method, path: url.pathname, query: url.searchParams, headers: req.headers, body });
      const { status = 200, ...data } = answer ?? { status: 404, error: { description: 'Unknown path' } };
      res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(data.json ?? data));
    });
    server.unref();
    server.listen(0, '127.0.0.1', () => resolve({ server, url: `http://127.0.0.1:${server.address().port}` }));
  });

const startRazorpay = async () => {
  const links = new Map();
  const payments = new Map();
  const state = { links, payments, down: false };

  state.pay = (linkId) => {
    const link = links.get(linkId);
    const payment = { id: `pay_${randomUUID()}`, status: 'captured', amount: link.amount };
    payments.set(payment.id, payment);
    link.status = 'paid';
    link.payments = [{ payment_id: payment.id, status: 'captured', method: 'upi' }];
  };

  const { url } = await listen(({ method, path, body }) => {
    if (state.down) return { status: 500, json: {} };
    const [, , resource, id, action] = path.split('/');
    if (resource === 'payment_links' && method === 'POST' && !id) {
      const request = JSON.parse(body);
      if ([...links.values()].some((link) => link.reference_id === request.reference_id)) {
        return { status: 400, json: { error: { description: 'reference_id already exists' } } };
      }
      const link = { ...request, id: `plink_${randomUUID()}`, status: 'created', payments: [] };
      link.short_url = `https://rzp.test/${link.id}`;
      links.set(link.id, link);
      return { json: link };
    }
    if (resource === 'payment_links' && action === 'cancel') {
      const link = links.get(id);
      if (link.status !== 'created') return { status: 400, json: { error: { description: 'Cannot be cancelled' } } };
      link.status = 'cancelled';
      return { json: link };
    }
    if (resource === 'payment_links') return { json: links.get(id) };
    if (resource === 'payments' && action === 'refund') {
      const payment = payments.get(id);
      if (payment.status === 'refunded') return { status: 400, json: { error: { description: 'Already refunded' } } };
      payment.status = 'refunded';
      return { json: { id: `rfnd_${randomUUID()}` } };
    }
    if (resource === 'payments') return { json: payments.get(id) };
  });
  return { ...state, url, setDown: (down) => (state.down = down) };
};

const startGoogle = async (clientId) => {
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const state = { profile: {}, nonce: undefined, tokenRequest: undefined };
  const { url } = await listen(async ({ path, body }) => {
    if (path === '/.well-known/openid-configuration') {
      return { json: { issuer: state.url, authorization_endpoint: `${state.url}/auth`, token_endpoint: `${state.url}/token`, jwks_uri: `${state.url}/keys` } };
    }
    if (path === '/keys') return { json: { keys: [{ ...(await exportJWK(publicKey)), kid: 'test', alg: 'RS256' }] } };
    if (path === '/token') {
      state.tokenRequest = Object.fromEntries(new URLSearchParams(body));
      const id_token = await new SignJWT({ ...state.profile, nonce: state.nonce })
        .setProtectedHeader({ alg: 'RS256', kid: 'test' })
        .setIssuer(state.url)
        .setAudience(clientId)
        .setExpirationTime('5m')
        .sign(privateKey);
      return { json: { id_token } };
    }
  });
  state.url = url;
  return state;
};

const startX = async () => {
  const state = { profile: {} };
  const { url } = await listen(({ path }) => {
    if (path === '/2/oauth2/token') return { json: { access_token: 'x-token' } };
    if (path === '/2/users/me') return { json: { data: state.profile } };
  });
  state.url = url;
  return state;
};

// Keeps objects in memory and answers the few S3 calls the API makes, like Backblaze B2 would.
const startS3 = () =>
  new Promise((resolve) => {
    const objects = new Map();
    const server = http.createServer(async (req, res) => {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const key = decodeURIComponent(new URL(req.url, 'http://fake').pathname);
      if (req.method === 'PUT') {
        objects.set(key, { body: Buffer.concat(chunks), type: req.headers['content-type'] });
        return res.writeHead(200, { etag: '"1"' }).end();
      }
      const object = objects.get(key);
      if (!object) return res.writeHead(404, { 'content-type': 'application/xml' }).end('<Error><Code>NoSuchKey</Code></Error>');
      return res.writeHead(200, { 'content-type': object.type, 'content-length': object.body.length }).end(object.body);
    });
    server.unref();
    server.listen(0, '127.0.0.1', () => resolve({ objects, url: `http://127.0.0.1:${server.address().port}` }));
  });

const startBrevo = async () => {
  const sent = [];
  const state = { sent, failNext: 0 };
  const { url } = await listen(({ method, path, headers, body }) => {
    if (method !== 'POST' || path !== '/v3/smtp/email') return undefined;
    if (headers['api-key'] !== 'brevo-key') return { status: 401, message: 'Key not found' };
    if (state.failNext > 0) {
      state.failNext -= 1;
      return { status: 502, message: 'Try again' };
    }
    sent.push(JSON.parse(body));
    return { status: 201, messageId: `<${randomUUID()}@brevo>` };
  });
  return Object.assign(state, { url });
};

module.exports = { startRazorpay, startGoogle, startX, startS3, startBrevo };
