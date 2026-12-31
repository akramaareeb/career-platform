import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/auth/me')
      .then((res) => setUser(res.data.user))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    setUser(res.data.user);
    return res.data.user;
  }, []);

  // Step 1 of registration: sends the email OTP. No account/session yet.
  const register = useCallback(async (payload) => {
    const res = await api.post('/auth/register', payload);
    return res.data;
  }, []);

  // Step 2: correct OTP creates the account and logs the user in.
  const verifyRegistration = useCallback(async (email, otp) => {
    const res = await api.post('/auth/register/verify', { email, otp });
    setUser(res.data.user);
    return res.data.user;
  }, []);

  const resendRegistrationOtp = useCallback(async (email) => {
    const res = await api.post('/auth/register/resend', { email });
    return res.data;
  }, []);

  const logout = useCallback(async () => {
    try { await api.post('/auth/logout'); } finally { setUser(null); }
  }, []);

  return (
    <AuthContext.Provider value={{
      user, setUser, loading, login, register, verifyRegistration, resendRegistrationOtp, logout,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
