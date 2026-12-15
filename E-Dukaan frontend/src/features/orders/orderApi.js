import { api } from '../../app/api';

const changesOrder = { invalidatesTags: ['Order'] };

export const {
  useOrdersQuery,
  useOrderQuery,
  usePlaceOrderMutation,
  useCancelOrderMutation,
  useStartPaymentMutation,
  useCheckPaymentMutation,
} = api.injectEndpoints({
  endpoints: (build) => ({
    orders: build.query({ query: (page) => ({ url: '/orders', params: { page, limit: 10 } }), providesTags: ['Order'] }),
    order: build.query({ query: (id) => `/orders/${id}`, providesTags: ['Order'] }),
    placeOrder: build.mutation({
      query: (body) => ({ url: '/orders', method: 'POST', body }),
      // After an error too, because then prices or stock have changed
      invalidatesTags: ['Order', 'Cart', 'Product'],
    }),
    cancelOrder: build.mutation({ query: (id) => ({ url: `/orders/${id}/cancel`, method: 'POST' }), ...changesOrder }),
    startPayment: build.mutation({ query: (id) => ({ url: `/orders/${id}/pay`, method: 'POST' }) }),
    checkPayment: build.mutation({ query: (id) => ({ url: `/orders/${id}/pay/check`, method: 'POST' }), ...changesOrder }),
  }),
});
