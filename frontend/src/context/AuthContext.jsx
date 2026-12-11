import React, { createContext, useContext, useState, useEffect } from 'react';
import { io } from 'socket.io-client';
import { setFaculty } from '../utils/rules';
import { api } from '../services/api';

const AuthContext = createContext(undefined);

// Live updates come from the API server unless configured otherwise.
const SOCKET_SERVER_URL =
  import.meta.env.VITE_SOCKET_URL ||
  (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/api\/?$/, '');

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem('reserva_token'));
  const [isLoading, setIsLoading] = useState(true);
  const [socket, setSocket] = useState(null);
  const [socketConnected, setSocketConnected] = useState(false);

  useEffect(() => {
    if (!token) {
      setSocket(null);
      setSocketConnected(false);
      return;
    }

    const s = io(SOCKET_SERVER_URL, {
      transports: ['websocket', 'polling'],
      autoConnect: true,
      auth: { token },
    });

    const handleConnect = () => setSocketConnected(true);
    const handleDisconnect = () => setSocketConnected(false);

    s.on('connect', handleConnect);
    s.on('disconnect', handleDisconnect);
    // An administrator changed this account's role, zone or status.
    s.on('account:updated', () => window.dispatchEvent(new CustomEvent('reserva:forbidden')));
    setSocketConnected(s.connected);
    setSocket(s);

    return () => {
      s.off('connect', handleConnect);
      s.off('disconnect', handleDisconnect);
      s.disconnect();
      setSocket(null);
      setSocketConnected(false);
    };
  }, [token]);

  
  useEffect(() => {
    async function loadUser() {
      if (!token) {
        setUser(null);
        setIsLoading(false);
        return;
      }

      try {
        const res = await api.getMe();
        setUser(res.user);
      } catch (err) {
        console.warn('Failed to load user session:', err);
        // Only a server that rejects the session signs the driver out. A network
        // error (offline, server restarting) keeps the token and retries on reconnect.
        if (err?.status === 401 || err?.status === 403) {
          localStorage.removeItem('reserva_token');
          setToken(null);
        }
        setUser(null);
      } finally {
        setIsLoading(false);
      }
    }

    loadUser();
    window.addEventListener('online', loadUser);
    return () => window.removeEventListener('online', loadUser);
  }, [token]);

  const login = async (email, password) => {
    const res = await api.login({ email, password });
    localStorage.setItem('reserva_token', res.token);
    setToken(res.token);
    setUser(res.user);
    return res.user;
  };

  const register = async (payload) => {
    const res = await api.register(payload);
    return res.user;
  };

  const logout = () => {
    api.logout().catch(() => {});
    if (socket) {
      socket.disconnect();
      setSocket(null);
    }
    setSocketConnected(false);
    localStorage.removeItem('reserva_token');
    setToken(null);
    setUser(null);
  };

  // Replace the stored session token (e.g. after a password change).
  const setSessionToken = (nextToken) => {
    localStorage.setItem('reserva_token', nextToken);
    setToken(nextToken);
  };

  // The API reports a session the server rejects (expired, password changed, suspended).
  useEffect(() => {
    const onUnauthorized = () => {
      localStorage.removeItem('reserva_token');
      setToken(null);
      setUser(null);
    };
    window.addEventListener('reserva:unauthorized', onUnauthorized);
    return () => window.removeEventListener('reserva:unauthorized', onUnauthorized);
  }, []);

  const refreshUser = async () => {
    try {
      const res = await api.getMe();
      setUser(res.user);
    } catch (err) {
      console.warn('Failed to refresh user:', err);
    }
  };

  useEffect(() => setFaculty(user?.isFaculty), [user?.isFaculty]);

  // A 403 can mean the server-side role or zone changed under a cached session.
  // Re-read the account so the portal guards react (they redirect from the role).
  useEffect(() => {
    const onForbidden = () => {
      api
        .getMe()
        .then((res) => setUser(res.user))
        .catch((err) => {
          // The account itself is blocked (suspended): end the session.
          if (err?.status === 403) {
            localStorage.removeItem('reserva_token');
            setToken(null);
            setUser(null);
          }
        });
    };
    window.addEventListener('reserva:forbidden', onForbidden);
    return () => window.removeEventListener('reserva:forbidden', onForbidden);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        isAuthenticated: !!user,
        isAdmin: user?.role === 'admin',
        isStaff: user?.role === 'staff',
        login,
        register,
        logout,
        refreshUser,
        setSessionToken,
        socket,
        socketConnected,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
