import { configureStore } from '@reduxjs/toolkit';
import { setupListeners } from '@reduxjs/toolkit/query';
import auth from '../features/auth/authSlice';
import guestCart, { loadGuestCart, saveGuestCart } from '../features/cart/guestCartSlice';
import { api } from './api';

export const createStore = () => {
  const store = configureStore({
    reducer: { auth, guestCart, [api.reducerPath]: api.reducer },
    preloadedState: { guestCart: loadGuestCart() },
    middleware: (getDefault) => getDefault().concat(api.middleware),
  });
  setupListeners(store.dispatch); // Lets data refresh when the tab gets focus again

  let saved = store.getState().guestCart;
  store.subscribe(() => {
    const { guestCart: current } = store.getState();
    if (current !== saved) saveGuestCart((saved = current));
  });
  return store;
};
