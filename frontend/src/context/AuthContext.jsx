import { createContext, useContext, useState } from 'react';
import { authApi, getCurrentUser, setCurrentUser, clearAuth } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  // Initialize user synchronously from localStorage ('reserva_user')
  const [user, setUserState] = useState(() => getCurrentUser());

  const login = async (email, password) => {
    const userData = await authApi.login({ email, password });
    setUserState(userData);
    setCurrentUser(userData);
    return userData;
  };

  const register = async (name, email, password) => {
    return authApi.register({ name, email, password });
  };

  const logout = () => {
    authApi.logout();
    setUserState(null);
  };

  const value = {
    user,
    role: user?.role || "guest",
    isAuthenticated: !!user,
    loading: false,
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
