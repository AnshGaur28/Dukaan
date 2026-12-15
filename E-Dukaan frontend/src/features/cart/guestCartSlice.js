import { createSlice } from '@reduxjs/toolkit';

const STORAGE_KEY = 'edk_cart';
export const MAX_PER_ITEM = 10;

const isSame = (a, b) => a.product._id === b.product._id && a.size === b.size;

// What a visitor collects before logging in. It moves to the account after the login.
const guestCartSlice = createSlice({
  name: 'guestCart',
  initialState: [],
  reducers: {
    guestItemAdded: (items, { payload }) => {
      const existing = items.find((item) => isSame(item, payload));
      if (existing) {
        Object.assign(existing, payload, { quantity: Math.min(existing.quantity + payload.quantity, payload.maxQuantity) });
      } else {
        items.push(payload);
      }
    },
    guestItemChanged: (items, { payload }) => {
      const existing = items.find((item) => isSame(item, payload));
      if (existing) existing.quantity = Math.min(payload.quantity, existing.maxQuantity);
    },
    guestItemRemoved: (items, { payload }) => items.filter((item) => !isSame(item, payload)),
    guestCartCleared: () => [],
  },
});

export const { guestItemAdded, guestItemChanged, guestItemRemoved, guestCartCleared } = guestCartSlice.actions;

/** The same shape as the cart from the API, so pages do not need to know the difference. */
export const summarize = (items) => {
  const sum = (getValue) => items.reduce((total, item) => total + getValue(item) * item.quantity, 0);
  const subtotal = sum((item) => item.product.price);
  const total = sum((item) => item.product.discountedPrice);
  return {
    items: items.map((item) => ({ ...item, available: true, total: item.product.discountedPrice * item.quantity })),
    count: sum(() => 1),
    subtotal,
    discount: subtotal - total,
    total,
  };
};

export const loadGuestCart = () => {
  try {
    const items = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(items) ? items.filter((item) => item?.product?._id && item.size && item.quantity > 0) : [];
  } catch {
    return [];
  }
};

export const saveGuestCart = (items) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Private windows can refuse storage. The cart then lasts until the tab closes.
  }
};

export default guestCartSlice.reducer;
