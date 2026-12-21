import { createContext, useContext, useEffect, useState } from 'react';
import { api } from './api.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!localStorage.getItem('qm_token'));

  useEffect(() => {
    if (!localStorage.getItem('qm_token')) return;
    api('/auth/me')
      .then((d) => setUser(d.user))
      .catch(() => localStorage.removeItem('qm_token'))
      .finally(() => setLoading(false));
  }, []);

  const save = (d) => {
    localStorage.setItem('qm_token', d.token);
    setUser(d.user);
  };
  const login = async (email, password) => save(await api('/auth/login', { method: 'POST', body: { email, password } }));
  const register = async (form) => save(await api('/auth/register', { method: 'POST', body: form }));
  const googleLogin = async (credential) => save(await api('/auth/google', { method: 'POST', body: { credential } }));
  const logout = () => {
    localStorage.removeItem('qm_token');
    setUser(null);
  };

  return <AuthContext.Provider value={{ user, loading, login, register, googleLogin, logout }}>{children}</AuthContext.Provider>;
}
