import { createSlice } from '@reduxjs/toolkit'

const authSlice = createSlice({
  name: 'auth',
  initialState: { user: null, accessToken: null, loading: true },
  reducers: {
    setSession(state, action) {
      state.user = action.payload.user
      state.accessToken = action.payload.accessToken
      state.loading = false
    },
    clearSession(state) {
      state.user = null
      state.accessToken = null
      state.loading = false
    },
  },
})

export const { setSession, clearSession } = authSlice.actions
export default authSlice.reducer
