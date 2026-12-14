import { api } from '../../app/api';

export const { useReviewsQuery, useOwnReviewQuery, useSaveReviewMutation } = api.injectEndpoints({
  endpoints: (build) => ({
    reviews: build.query({ query: ({ productId, page }) => ({ url: `/products/${productId}/reviews`, params: { page, limit: 5 } }), providesTags: ['Review'] }),
    ownReview: build.query({ query: (productId) => `/products/${productId}/reviews/mine`, providesTags: ['Review'] }),
    saveReview: build.mutation({
      query: ({ productId, ...body }) => ({ url: `/products/${productId}/reviews/mine`, method: 'PUT', body }),
      invalidatesTags: (result, error, { productId }) => (result ? ['Review', { type: 'Product', id: productId }] : []),
    }),
  }),
});
