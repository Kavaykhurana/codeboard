import { createContext, useContext, useMemo, useState } from 'react';
import client from '../api/client';

const AuthContext = createContext(null);

function readStoredUser() {
  try {
    return JSON.parse(localStorage.getItem('cb_user'));
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readStoredUser);

  async function login(email, password) {
    const res = await client.post('/auth/login', { email, password });
    localStorage.setItem('cb_token', res.data.token);
    localStorage.setItem('cb_user', JSON.stringify(res.data.user));
    setUser(res.data.user);
  }

  async function register(username, email, password) {
    const res = await client.post('/auth/register', { username, email, password });
    localStorage.setItem('cb_token', res.data.token);
    localStorage.setItem('cb_user', JSON.stringify(res.data.user));
    setUser(res.data.user);
  }

  function logout() {
    localStorage.removeItem('cb_token');
    localStorage.removeItem('cb_user');
    setUser(null);
  }

  const value = useMemo(() => ({ user, login, register, logout }), [user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}

