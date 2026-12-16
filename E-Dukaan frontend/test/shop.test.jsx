import { screen, waitFor, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test } from 'vitest';
import { PRODUCT, USER, fakeApi, renderApp } from './fakeApi';

const LINE = { product: PRODUCT, size: 'M', quantity: 1, maxQuantity: 3, available: true, total: 500 };
const CART = { items: [LINE], count: 1, subtotal: 1500, discount: 1000, total: 500 };
const EMPTY_CART = { items: [], count: 0, subtotal: 0, discount: 0, total: 0 };
const loggedIn = (role = 'customer') => ({ 'POST /auth/refresh': { user: { ...USER, role }, accessToken: 'token-1' }, 'GET /cart': CART });
const productPage = { 'GET /products/p1': PRODUCT, 'GET /products/p1/similar': [], 'GET /products/p1/reviews': { items: [], total: 0, page: 1, pages: 0, ratings: {} } };

describe('cart of a visitor', () => {
  test('asks for a size, keeps the cart in the browser and respects the stock', async () => {
    fakeApi(productPage);
    renderApp('/products/p1');
    const add = await screen.findByRole('button', { name: 'Add to cart' });
    await userEvent.click(add);
    expect(screen.getByText('Choose a size first')).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'L' }).disabled).toBe(true);

    await userEvent.click(screen.getByRole('radio', { name: 'M' }));
    for (let click = 0; click < 4; click += 1) await userEvent.click(add);
    expect(screen.getByRole('link', { name: 'Cart, 3 items' })).toBeTruthy();
    expect(JSON.parse(localStorage.edk_cart)[0].quantity).toBe(3);
  });

  test('moves into the account after the login', async () => {
    localStorage.edk_cart = JSON.stringify([LINE]);
    const { calls } = fakeApi({ ...loggedIn(), 'POST /cart/merge': CART });
    renderApp('/cart');
    expect(await screen.findByText('Cotton kurta')).toBeTruthy();
    expect(calls.find((call) => call.key === 'POST /cart/merge').body).toEqual({ items: [{ product: 'p1', size: 'M', quantity: 1 }] });
    await waitFor(() => expect(localStorage.edk_cart).toBe('[]'));
  });
});

describe('login', () => {
  test('closed pages lead to the login and back', async () => {
    const order = { items: [], total: 0, page: 1, pages: 0 };
    fakeApi({ 'POST /auth/login': { user: USER, accessToken: 'token-1' }, 'GET /cart': EMPTY_CART, 'GET /orders': order });
    const { router } = renderApp('/orders');
    await userEvent.type(await screen.findByLabelText('Email'), 'asha@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'secret-password');
    await userEvent.click(within(screen.getByRole('main')).getByRole('button', { name: 'Log in' }));
    expect(await screen.findByText('No orders yet')).toBeTruthy();
    expect(router.state.location.pathname).toBe('/orders');
  });

  test('never continues to another website', async () => {
    fakeApi(loggedIn());
    const { router } = renderApp('/login?next=//evil.example');
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  });

  test('an expired token is renewed once for all requests', async () => {
    let refreshes = 0;
    const { calls, json } = fakeApi({
      'POST /auth/refresh': () => ({ user: USER, accessToken: `token-${(refreshes += 1)}` }),
      'GET /cart': ({ token }) => (token === 'Bearer token-2' ? CART : json({ error: {} }, 401)),
      'GET /notifications': ({ token }) => (token === 'Bearer token-2' ? { items: [], unread: 4 } : json({ error: {} }, 401)),
    });
    renderApp('/cart');
    expect(await screen.findByText('Cotton kurta')).toBeTruthy();
    expect(await screen.findByRole('button', { name: 'Notifications, 4 new' })).toBeTruthy();
    expect(calls.filter((call) => call.key === 'POST /auth/refresh')).toHaveLength(2); // At the start and once after the 401s
  });

  test('customers cannot open the admin pages', async () => {
    fakeApi(loggedIn());
    renderApp('/admin');
    expect(await screen.findByText('Only for the shop team')).toBeTruthy();
  });
});

describe('checkout', () => {
  test('sends the total that the customer saw and the same id when it is repeated', async () => {
    let attempts = 0;
    const address = { _id: 'a1', firstname: 'Asha', lastname: 'Rao', address: '1 MG Road', city: 'Pune', state: 'Maharashtra', postalcode: '411001', phone_no: '9876543210' };
    const order = { _id: 'o1', orderNumber: 'EDK-1', status: 'PLACED', items: [], history: [{ status: 'PLACED', at: new Date() }], payment: { method: 'cod', status: 'PENDING' }, shippingAddress: address, subtotal: 1500, discount: 1000, total: 500 };
    const { calls, json } = fakeApi({
      ...loggedIn(),
      'GET /me/addresses': [address],
      'GET /config': { onlinePayment: false },
      'POST /orders': () => ((attempts += 1) === 1 ? json({ error: { message: 'Please try again' } }, 503) : order),
      'GET /orders/o1': order,
    });
    renderApp('/checkout');
    const place = await screen.findByRole('button', { name: 'Place order' });
    expect(screen.getByRole('radio', { name: /Pay online/ }).disabled).toBe(true);
    await userEvent.click(place);
    expect(await screen.findByText('Please try again')).toBeTruthy();
    // The message can be there a moment before the button works again.
    await waitFor(() => expect(place.disabled).toBe(false));
    await userEvent.click(place);
    expect(await screen.findByText(/it is ordered/)).toBeTruthy();
    const [first, second] = calls.filter((call) => call.key === 'POST /orders').map((call) => call.body);
    expect(first).toMatchObject({ addressId: 'a1', paymentMethod: 'cod', expectedTotal: 500 });
    expect(second.checkoutId).toBe(first.checkoutId);
  });
});

describe('privacy policy', () => {
  test('is linked from every shop page', async () => {
    fakeApi(productPage);
    const { router } = renderApp('/products/p1');
    await userEvent.click(await screen.findByRole('link', { name: 'Privacy policy' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Privacy policy' })).toBeTruthy();
    expect(router.state.location.pathname).toBe('/privacy');
  });
});
