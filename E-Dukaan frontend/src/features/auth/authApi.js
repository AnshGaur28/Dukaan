import { api } from '../../app/api';
import { sessionEnded, sessionStarted, userChanged } from './authSlice';

const startSession = async (_, { dispatch, queryFulfilled }) => {
  try {
    const { data } = await queryFulfilled;
    dispatch(sessionStarted(data));
  } catch {
    // The form shows the problem
  }
};

const updateUser = async (_, { dispatch, queryFulfilled }) => {
  try {
    const { data } = await queryFulfilled;
    dispatch(userChanged(data.user));
  } catch {
    // The form shows the problem
  }
};

const forgetSession = async (_, { dispatch, queryFulfilled }) => {
  try {
    await queryFulfilled;
    dispatch(sessionEnded());
    dispatch(api.util.resetApiState()); // The next person must not see this person's orders
  } catch {
    // Still logged in, the page shows the problem
  }
};

const post = (url) => (body) => ({ url, method: 'POST', body });

const authApi = api.injectEndpoints({
  endpoints: (build) => ({
    login: build.mutation({ query: post('/auth/login'), onQueryStarted: startSession }),
    register: build.mutation({ query: post('/auth/register'), onQueryStarted: startSession }),
    logout: build.mutation({
      query: () => ({ url: '/auth/logout', method: 'POST' }),
      onQueryStarted: forgetSession,
    }),
    providers: build.query({ query: () => '/auth/providers', keepUnusedDataFor: 3600 }),
    forgotPassword: build.mutation({ query: post('/auth/forgot-password') }),
    resetPassword: build.mutation({ query: post('/auth/reset-password'), onQueryStarted: forgetSession }),
    verifyEmail: build.mutation({ query: post('/auth/verify-email') }),
    resendVerification: build.mutation({ query: () => ({ url: '/auth/verify-email/resend', method: 'POST' }) }),
    updateProfile: build.mutation({ query: (body) => ({ url: '/me', method: 'PATCH', body }), onQueryStarted: updateUser }),
    hasPassword: build.query({ query: () => '/me/password', transformResponse: ({ isSet }) => isSet, providesTags: ['Password'] }),
    changePassword: build.mutation({ query: (body) => ({ url: '/me/password', method: 'PUT', body }), invalidatesTags: ['Password'] }),
    wishlist: build.query({ query: () => '/me/wishlist', providesTags: ['Wishlist'] }),
    setWishlisted: build.mutation({
      query: ({ id, wishlisted }) => ({ url: `/me/wishlist/${id}`, method: wishlisted ? 'PUT' : 'DELETE' }),
      invalidatesTags: ['Wishlist'],
      onQueryStarted: updateUser,
    }),
    addresses: build.query({ query: () => '/me/addresses', providesTags: ['Address'] }),
    saveAddress: build.mutation({
      query: ({ _id, ...body }) => ({ url: `/me/addresses${_id ? `/${_id}` : ''}`, method: _id ? 'PUT' : 'POST', body }),
      invalidatesTags: (result) => (result ? ['Address'] : []),
    }),
    removeAddress: build.mutation({ query: (id) => ({ url: `/me/addresses/${id}`, method: 'DELETE' }), invalidatesTags: ['Address'] }),
  }),
});

export const {
  useLoginMutation,
  useRegisterMutation,
  useLogoutMutation,
  useProvidersQuery,
  useForgotPasswordMutation,
  useResetPasswordMutation,
  useVerifyEmailMutation,
  useResendVerificationMutation,
  useUpdateProfileMutation,
  useHasPasswordQuery,
  useChangePasswordMutation,
  useWishlistQuery,
  useSetWishlistedMutation,
  useAddressesQuery,
  useSaveAddressMutation,
  useRemoveAddressMutation,
} = authApi;
