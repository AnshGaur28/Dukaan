import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { sessionEnded, sessionStarted } from '../features/auth/authSlice';
import { isAsleep, wakeApi } from './wake';

const send = fetchBaseQuery({
  baseUrl: '/api/v1',
  prepareHeaders: (headers, { getState }) => {
    const { accessToken } = getState().auth;
    if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  },
});

const request = async (args, store, options) => {
  const result = await send(args, store, options);
  if (!isAsleep(result.error)) return result;
  const awake = await wakeApi();
  // Only a refused request (429) certainly did nothing, so only that is safe to repeat for changes.
  const repeatable = (args.method ?? 'GET') === 'GET' || result.error.originalStatus === 429;
  return awake && repeatable ? send(args, store, options) : result;
};

let refreshing = null;

/** Gets a new access token. Calls at the same moment share one request. */
export const refreshSession = () => (dispatch, getState) => {
  refreshing ??= (async () => {
    try {
      const { data, error } = await request({ url: '/auth/refresh', method: 'POST' }, { dispatch, getState }, {});
      if (data?.user) {
        dispatch(sessionStarted(data));
        return true;
      }
      // Only end the session when the API says so, not because the network is down
      if (data || error?.status === 401 || error?.status === 403 || !getState().auth.ready) dispatch(sessionEnded());
      return false;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
};

const requestWithRefresh = async (args, store, options) => {
  const result = await request(args, store, options);
  const wasLoggedIn = Boolean(store.getState().auth.accessToken);
  if (result.error?.status === 401 && wasLoggedIn && (await store.dispatch(refreshSession()))) {
    return request(args, store, options);
  }
  return result;
};

// The features add their own endpoints with injectEndpoints
export const api = createApi({
  reducerPath: 'api',
  baseQuery: requestWithRefresh,
  tagTypes: ['Product', 'Category', 'Review', 'Cart', 'Address', 'Wishlist', 'Password', 'Order', 'Notification', 'Admin'],
  endpoints: () => ({}),
});
