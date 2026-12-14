import { render } from '@testing-library/react';
import { Suspense } from 'react';
import { Provider } from 'react-redux';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { vi } from 'vitest';
import { routes } from '../src/app/router';
import { createStore } from '../src/app/store';

const json = (body, status = 200) => new Response(status === 204 ? null : JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

/** Answers requests from a table like { 'GET /cart': cart }. A function gets the body and headers. */
export const fakeApi = (answers) => {
  const calls = [];
  const table = {
    'POST /auth/refresh': { user: null, accessToken: null },
    'GET /categories': [],
    'GET /auth/providers': { providers: [] },
    'GET /notifications': { items: [], unread: 0 },
    'GET /notifications/stream': () => new Promise(() => {}),
    'GET /products': { items: [], total: 0, page: 1, pages: 0 },
    ...answers,
  };
  // jsdom has no base address for fetch
  const RealRequest = globalThis.Request;
  vi.stubGlobal('Request', class extends RealRequest {
    constructor(url, options) {
      super(new URL(url, 'http://localhost'), { ...options, signal: undefined });
    }
  });
  vi.stubGlobal('fetch', async (input, options) => {
    const request = input instanceof RealRequest ? input.clone() : new Request(input, options);
    const key = `${request.method} ${new URL(request.url).pathname.replace('/api/v1', '')}`;
    const text = await request.text();
    const call = { key, body: text ? JSON.parse(text) : undefined, token: request.headers.get('authorization') };
    calls.push(call);
    const answer = typeof table[key] === 'function' ? await table[key](call) : table[key];
    if (answer === undefined) return json({ error: { message: `No answer for ${key}` } }, 404);
    return answer instanceof Response ? answer : json(answer);
  });
  return { calls, json };
};

export const renderApp = (path) => {
  const store = createStore();
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<Provider store={store}><Suspense fallback="Loading"><RouterProvider router={router} /></Suspense></Provider>);
  return { store, router };
};

export const USER = { id: 'u1', firstName: 'Asha', lastName: 'Rao', email: 'asha@example.com', emailVerified: true, role: 'customer', wishlist: [] };

export const PRODUCT = {
  _id: 'p1',
  title: 'Cotton kurta',
  brand: 'Majestic',
  color: 'green',
  description: 'Soft cotton',
  price: 1500,
  discountedPrice: 500,
  imageUrl: 'https://example.com/kurta.jpg',
  sizes: [{ name: 'M', quantity: 3 }, { name: 'L', quantity: 0 }],
  category: { name: 'mens_kurta', label: 'Kurtas' },
  ratingAverage: 0,
  numRatings: 0,
};
