import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test } from 'vitest';
import { USER, fakeApi, renderApp } from './fakeApi';

const CONFIG = { onlinePayment: false, chat: { url: 'https://chat.example', key: 'shop' } };
const EMPTY_CART = { items: [], count: 0, subtotal: 0, discount: 0, total: 0 };
const loggedIn = (role = 'customer') => ({
  'GET /config': CONFIG,
  'GET /cart': EMPTY_CART,
  'POST /auth/refresh': { user: { ...USER, role }, accessToken: 'token-1' },
  'GET /support/identity': { identity: 'signed' },
});
const script = () => document.querySelector('script[data-website]');

afterEach(() => {
  script()?.remove();
  delete window.Baatein;
});

test('visitors get the chat without an identity', async () => {
  const { calls } = fakeApi({ 'GET /config': CONFIG });
  renderApp('/');
  await userEvent.click(await screen.findByRole('button', { name: 'Chat with us' }));
  expect(script().src).toBe('https://chat.example/widget.js');
  expect(script().dataset.website).toBe('shop');
  expect(window.Baatein).toContainEqual(['setUser', null]);
  expect(window.Baatein.at(-1)).toEqual(['open']);
  expect(calls.some((call) => call.key === 'GET /support/identity')).toBe(false);
});

test('the chat knows who is logged in, and forgets it after the logout', async () => {
  fakeApi({ ...loggedIn(), 'POST /auth/logout': new Response(null, { status: 204 }) });
  renderApp('/');
  await waitFor(() => expect(window.Baatein).toContainEqual(['setUser', 'signed']));
  await userEvent.click(screen.getByRole('button', { name: 'Your account' }));
  await userEvent.click(await screen.findByRole('menuitem', { name: 'Log out' }));
  await waitFor(() => expect(window.Baatein.at(-1)).toEqual(['setUser', null]));
});

test('the admin area has no bubble', async () => {
  fakeApi(loggedIn('admin'));
  const { router } = renderApp('/admin/unknown');
  await waitFor(() => expect(window.Baatein).toContainEqual(['setUser', 'signed']));
  expect(script()).toBeNull();
  await router.navigate('/');
  await waitFor(() => expect(script()).toBeTruthy());
  expect(window.Baatein).toContainEqual(['show']);
});

test('without Baatein there is no chat', async () => {
  fakeApi({ 'GET /config': { onlinePayment: false, chat: null } });
  renderApp('/');
  await screen.findByRole('link', { name: 'Privacy policy' });
  expect(screen.queryByRole('button', { name: 'Chat with us' })).toBeNull();
  expect(script()).toBeNull();
});
