import { api } from '../../app/api';

export const { useLazyChatIdentityQuery } = api.injectEndpoints({
  endpoints: (build) => ({
    chatIdentity: build.query({ query: () => '/support/identity', transformResponse: ({ identity }) => identity }),
  }),
});
