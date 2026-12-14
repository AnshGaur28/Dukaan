import { createSlice } from '@reduxjs/toolkit';

// The access token only lives in memory. After a reload the httpOnly refresh
// cookie brings the session back, so scripts can never read a lasting login.
const authSlice = createSlice({
  name: 'auth',
  initialState: { ready: false, user: null, accessToken: null },
  reducers: {
    sessionStarted: (state, { payload }) => ({ ready: true, user: payload.user, accessToken: payload.accessToken }),
    sessionEnded: () => ({ ready: true, user: null, accessToken: null }),
    userChanged: (state, { payload }) => {
      if (state.user) state.user = payload;
    },
  },
});

export const { sessionStarted, sessionEnded, userChanged } = authSlice.actions;
export const selectUser = (state) => state.auth.user;
export const selectIsReady = (state) => state.auth.ready;
export default authSlice.reducer;
