import { screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { USER, fakeApi, renderApp } from './fakeApi';

const EMPTY_CART = { items: [], count: 0, subtotal: 0, discount: 0, total: 0 };
const news = (title, createdAt) => ({ _id: title, title, body: 'On its way.', link: '/orders/o1', createdAt });
const count = (calls, key) => calls.filter((call) => call.key === key).length;

afterEach(() => vi.useRealTimers());

test('without a live connection the shop asks for news once a minute', async () => {
  const old = news('Order placed', '2026-12-29T06:00:00.000Z');
  let items = [old];
  const { calls } = fakeApi({
    'POST /auth/refresh': { user: { ...USER, role: 'customer' }, accessToken: 'token-1' },
    'GET /cart': EMPTY_CART,
    'GET /notifications': () => ({ items, unread: items.length }),
    'GET /notifications/stream': () => new Response(null, { status: 204 }),
  });
  vi.useFakeTimers({ shouldAdvanceTime: true });
  renderApp('/');
  await waitFor(() => expect(count(calls, 'GET /notifications/stream')).toBe(1));
  await vi.advanceTimersByTimeAsync(1000);
  expect(screen.queryByText('Order placed')).toBeNull();

  items = [news('Order shipped', '2026-12-29T06:05:00.000Z'), old];
  await vi.advanceTimersByTimeAsync(60_000);
  expect(await screen.findByText('Order shipped')).toBeTruthy();
  expect(screen.queryByText('Order placed')).toBeNull();
  expect(count(calls, 'GET /notifications/stream')).toBe(1);
});
