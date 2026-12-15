import { api } from '../../app/api';

const list = (url) => ({ query: (params) => ({ url, params }), providesTags: ['Admin'] });
// The shop shows the same data, so its lists are refreshed as well
const change = (query, tags = []) => ({ query, invalidatesTags: (result) => (result ? ['Admin', ...tags] : []) });

export const {
  useStatsQuery,
  useAdminProductsQuery,
  useAdminProductQuery,
  useSaveProductMutation,
  useSetArchivedMutation,
  useUploadImageMutation,
  useAdminOrdersQuery,
  useAdminOrderQuery,
  useSetOrderStatusMutation,
  useUsersQuery,
  useUpdateUserMutation,
  useAuditQuery,
} = api.injectEndpoints({
  endpoints: (build) => ({
    stats: build.query({ query: (days) => ({ url: '/admin/stats', params: { days } }), providesTags: ['Admin'] }),
    adminProducts: build.query(list('/admin/products')),
    adminProduct: build.query({ query: (id) => `/admin/products/${id}`, providesTags: ['Admin'] }),
    saveProduct: build.mutation(
      change(({ id, ...body }) => ({ url: `/admin/products${id ? `/${id}` : ''}`, method: id ? 'PUT' : 'POST', body }), ['Product', 'Category']),
    ),
    setArchived: build.mutation(
      change(({ id, archived }) => ({ url: `/admin/products/${id}/archived`, method: 'PUT', body: { archived } }), ['Product', 'Category']),
    ),
    uploadImage: build.mutation({
      query: (file) => {
        const body = new FormData();
        body.append('image', file);
        return { url: '/admin/images', method: 'POST', body };
      },
    }),
    adminOrders: build.query(list('/admin/orders')),
    adminOrder: build.query({ query: (id) => `/admin/orders/${id}`, providesTags: ['Admin'] }),
    setOrderStatus: build.mutation(
      change(({ id, ...body }) => ({ url: `/admin/orders/${id}/status`, method: 'PUT', body }), ['Order', 'Product']),
    ),
    users: build.query(list('/admin/users')),
    updateUser: build.mutation(change(({ id, ...body }) => ({ url: `/admin/users/${id}`, method: 'PATCH', body }))),
    audit: build.query(list('/admin/audit')),
  }),
});
