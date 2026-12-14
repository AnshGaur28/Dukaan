import { api } from '../../app/api';

export const { useNotificationsQuery, useMarkAllReadMutation } = api.injectEndpoints({
  endpoints: (build) => ({
    notifications: build.query({ query: () => '/notifications', providesTags: ['Notification'] }),
    markAllRead: build.mutation({ query: () => ({ url: '/notifications/read', method: 'POST' }), invalidatesTags: ['Notification'] }),
  }),
});
