import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/**
 * Guards protected routes by role:
 * - Unauthenticated guest -> /login
 * - Regular user attempting to access admin route -> /slots
 * - Admin attempting to access user route -> /admin/dashboard
 * - Authorized -> renders Outlet or children
 */
export function ProtectedRoute({ requiredRole, children }) {
  const { isAuthenticated, user, loading } = useAuth();

  if (loading) {
    return (
      <div style={{ display: 'grid', placeItems: 'center', minHeight: '60vh', color: 'var(--n500)' }}>
        Loading...
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (requiredRole === 'admin' && user?.role !== 'admin') {
    // Non-admin attempting to access /admin/*
    return <Navigate to="/slots" replace />;
  }

  if (requiredRole === 'user' && user?.role !== 'user') {
    // Admin attempting to access user frontend routes
    return <Navigate to="/admin/dashboard" replace />;
  }

  return children ? children : <Outlet />;
}

/**
 * Guards guest-only auth routes (/login, /register):
 * - Logged-in user -> redirected to their respective home (user -> /slots, admin -> /admin/dashboard)
 * - Guest -> renders Outlet or children
 */
export function PublicOnlyRoute({ children }) {
  const { isAuthenticated, user, loading } = useAuth();

  if (loading) {
    return (
      <div style={{ display: 'grid', placeItems: 'center', minHeight: '60vh', color: 'var(--n500)' }}>
        Loading...
      </div>
    );
  }

  if (isAuthenticated && user) {
    const destination = user.role === 'admin' ? '/admin/dashboard' : '/slots';
    return <Navigate to={destination} replace />;
  }

  return children ? children : <Outlet />;
}
