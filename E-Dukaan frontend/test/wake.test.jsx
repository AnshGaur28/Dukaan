import { screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { PRODUCT, fakeApi, renderApp } from './fakeApi';

const CONFIG = { onlinePayment: false, chat: { url: 'https://chat.example', key: 'shop' } };
const refused = () => new Response('Too Many Requests', { status: 429 });
const script = () => document.querySelector('script[data-website]');

/** Refuses everything until `/config` was asked `tries` times on its own, like the free server. */
const sleepingApi = (tries, answers) => {
  let left = tries;
  const whenAwake = (answer) => () => (left > 0 ? refused() : answer);
  return fakeApi({
    ...Object.fromEntries(Object.entries(answers).map(([key, answer]) => [key, whenAwake(answer)])),
    'GET /config': () => {
      left -= 1;
      return left > 0 ? refused() : CONFIG;
    },
  });
};
const answers = {
  'POST /auth/refresh': { user: null, accessToken: null },
  'GET /categories': [],
  'GET /products': { items: [PRODUCT], total: 1, page: 1, pages: 1 },
};
const count = (calls, key) => calls.filter((call) => call.key === key).length;

afterEach(() => {
  vi.useRealTimers();
  script()?.remove();
  delete window.Baatein;
});

test('a sleeping API is woken once, then everything loads by itself', async () => {
  const { calls } = sleepingApi(3, answers);
  vi.useFakeTimers({ shouldAdvanceTime: true });
  renderApp('/');
  expect(await screen.findByText('Opening the shop. This can take a minute.')).toBeTruthy();
  await vi.advanceTimersByTimeAsync(6000);
  expect((await screen.findAllByText('Cotton kurta')).length).toBeGreaterThan(0);
  await waitFor(() => expect(script()).toBeTruthy());
  // Three rows, asked for once while asleep and once after
  expect(count(calls, 'GET /products')).toBe(6);
  expect(count(calls, 'POST /auth/refresh')).toBe(2);
  expect(screen.queryByText('This did not load')).toBeNull();
});

test('an API that stays asleep ends in a message, not in endless requests', async () => {
  const { calls } = sleepingApi(1000, answers);
  vi.useFakeTimers({ shouldAdvanceTime: true });
  renderApp('/');
  await vi.advanceTimersByTimeAsync(115_000);
  expect((await screen.findAllByText(/taking longer than usual to open/)).length).toBeGreaterThan(0);
  const before = calls.length;
  await vi.advanceTimersByTimeAsync(300_000);
  expect(calls.length).toBe(before);
});

test('the limit of the API itself is not mistaken for sleep', async () => {
  const { calls, json } = fakeApi({ 'GET /config': CONFIG, 'GET /products': () => json({ error: { message: 'Too many requests' } }, 429) });
  renderApp('/products');
  expect(await screen.findByText('Too many requests')).toBeTruthy();
  expect(count(calls, 'GET /products')).toBe(1);
  expect(count(calls, 'GET /config')).toBe(1);
});

test('the chat bubble is asked for again when Baatein sleeps', async () => {
  fakeApi({ 'GET /config': CONFIG });
  vi.useFakeTimers({ shouldAdvanceTime: true });
  renderApp('/');
  await waitFor(() => expect(script()).toBeTruthy());
  const first = script();
  first.dispatchEvent(new Event('error'));
  await vi.advanceTimersByTimeAsync(10_000);
  expect(script()).toBeTruthy();
  expect(script()).not.toBe(first);
});
