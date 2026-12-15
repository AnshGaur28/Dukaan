const ApiError = require('../../lib/apiError');
const env = require('../../config/env');
const logger = require('../../config/logger');

const request = async (method, path, body) => {
  const credentials = Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString('base64');
  let response;
  let data;
  try {
    response = await fetch(`${env.RAZORPAY_API_URL}/v1${path}`, {
      method,
      headers: { authorization: `Basic ${credentials}`, 'content-type': 'application/json' },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
    data = await response.json();
  } catch (error) {
    logger.error({ err: error, path }, 'Razorpay did not answer');
    throw new ApiError(502, 'payment_unavailable', 'The payment service did not answer, please try again');
  }
  if (!response.ok) {
    logger.error({ path, status: response.status, reason: data?.error?.description }, 'Razorpay refused a request');
    throw new ApiError(502, 'payment_unavailable', 'The payment service did not accept this request');
  }
  return data;
};

module.exports = {
  createPaymentLink: (body) => request('POST', '/payment_links', body),
  getPaymentLink: (id) => request('GET', `/payment_links/${id}`),
  cancelPaymentLink: (id) => request('POST', `/payment_links/${id}/cancel`),
  getPayment: (id) => request('GET', `/payments/${id}`),
  refundPayment: (id) => request('POST', `/payments/${id}/refund`, {}),
};
