import { api } from '../../app/api';

export const { useCategoriesQuery, useProductsQuery, useFacetsQuery, useProductQuery, useSimilarProductsQuery, useShopConfigQuery } = api.injectEndpoints({
  endpoints: (build) => ({
    shopConfig: build.query({ query: () => '/config', keepUnusedDataFor: 3600 }),
    categories: build.query({ query: () => '/categories', providesTags: ['Category'] }),
    products: build.query({ query: (params) => ({ url: '/products', params }), providesTags: ['Product'] }),
    facets: build.query({ query: (params) => ({ url: '/products/facets', params }), providesTags: ['Product'] }),
    product: build.query({ query: (id) => `/products/${id}`, providesTags: (result, error, id) => ['Product', { type: 'Product', id }] }),
    similarProducts: build.query({ query: (id) => `/products/${id}/similar`, providesTags: ['Product'] }),
  }),
});
