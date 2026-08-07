import { createSlice } from '@reduxjs/toolkit';

const getInitialAuthState = () => {
  try {
    const token = localStorage.getItem('dental_token');
    return !!token;
  } catch {
    return false;
  }
};

const getInitialUser = () => {
  try {
    const saved = localStorage.getItem('dental_user');
    if (saved) {
      return JSON.parse(saved);
    }
  } catch {
    /* ignore */
  }
  return null;
};

const initialState = {
  isAuthenticated: getInitialAuthState(),
  user: getInitialUser(),
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials: (state, action) => {
      const { user, token } = action.payload;
      state.isAuthenticated = true;
      state.user = user;
      try {
        localStorage.setItem('dental_token', token);
        localStorage.setItem('dental_user', JSON.stringify(user));
      } catch {
        /* ignore */
      }
    },
    logout: (state) => {
      state.isAuthenticated = false;
      state.user = null;
      try {
        localStorage.removeItem('dental_token');
        localStorage.removeItem('dental_user');
      } catch {
        /* ignore */
      }
    },
  },
});

export const { setCredentials, logout } = authSlice.actions;
export default authSlice.reducer;

