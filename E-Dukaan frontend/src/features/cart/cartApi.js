import { api } from '../../app/api';

// Every change answers with the whole cart, which replaces the one on screen
const showCart = async (_, { dispatch, queryFulfilled }) => {
  try {
    const { data } = await queryFulfilled;
    dispatch(cartApi.util.upsertQueryData('cart', undefined, data));
  } catch {
    dispatch(api.util.invalidateTags(['Cart'])); // Something is out of date, for example the stock
  }
};

export const cartApi = api.injectEndpoints({
  endpoints: (build) => ({
    cart: build.query({ query: () => '/cart', providesTags: ['Cart'] }),
    addToCart: build.mutation({ query: (body) => ({ url: '/cart/items', method: 'POST', body }), onQueryStarted: showCart }),
    setCartItem: build.mutation({ query: (body) => ({ url: '/cart/items', method: 'PUT', body }), onQueryStarted: showCart }),
    removeCartItem: build.mutation({ query: (params) => ({ url: '/cart/items', method: 'DELETE', params }), onQueryStarted: showCart }),
    mergeCart: build.mutation({ query: (items) => ({ url: '/cart/merge', method: 'POST', body: { items } }), onQueryStarted: showCart }),
  }),
});
