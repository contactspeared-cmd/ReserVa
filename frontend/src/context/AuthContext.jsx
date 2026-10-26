import { createContext, useContext, useState, useEffect } from 'react';
import { authApi, getToken, getCurrentUser, setCurrentUser, clearAuth } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setTokenState] = useState(() => getToken());
  const [user, setUserState] = useState(() => getCurrentUser());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function initAuth() {
      const storedToken = getToken();
      if (!storedToken) {
        setUserState(null);
        setLoading(false);
        return;
      }

      try {
        const data = await authApi.me();
        if (data.user) {
          setUserState(data.user);
          setCurrentUser(data.user);
        }
      } catch (err) {
        // Token expired or invalid
        clearAuth();
        setTokenState(null);
        setUserState(null);
      } finally {
        setLoading(false);
      }
    }

    initAuth();
  }, []);

  const login = async (email, password) => {
    const data = await authApi.login({ email, password });
    setTokenState(data.token);
    setUserState(data.user);
    return data.user;
  };

  const register = async (name, email, password) => {
    return authApi.register({ name, email, password });
  };

  const logout = () => {
    authApi.logout();
    setTokenState(null);
    setUserState(null);
  };

  const value = {
    token,
    user,
    role: user?.role || "guest",
    isAuthenticated: !!token && !!user,
    loading,
    login,
    register,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
