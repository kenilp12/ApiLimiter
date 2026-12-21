import React, { createContext, useContext, useState, useEffect } from 'react';
import { authService } from '../services/authService';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('arl_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('arl_token') || null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const verifySession = async () => {
      if (token) {
        try {
          const profile = await authService.getMe();
          setUser(profile);
          localStorage.setItem('arl_user', JSON.stringify(profile));
        } catch (err) {
          const status = err.response?.status;
          // Only clear the session on genuine HTTP 401 (expired/invalid JWT).
          // Keep the user signed in during transient cold-starts or 5xx/network errors.
          if (status === 401) {
            console.warn('Session expired or invalid token:', err.message);
            logout();
          } else {
            console.warn('Transient error verifying session (preserving login state):', err.message);
          }
        }
      }
      setLoading(false);
    };

    verifySession();
  }, [token]);

  const login = async (username, password) => {
    const res = await authService.login(username, password);
    setToken(res.token);
    setUser(res.user);
    localStorage.setItem('arl_token', res.token);
    localStorage.setItem('arl_user', JSON.stringify(res.user));
    return res;
  };

  const register = async (username, email, password) => {
    const res = await authService.register(username, email, password);
    return res;
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('arl_token');
    localStorage.removeItem('arl_user');
  };

  const isAdmin = user?.role === 'ROLE_ADMIN';
  const isAuthenticated = !!token;

  return (
    <AuthContext.Provider value={{ user, token, isAuthenticated, isAdmin, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
