import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/**
 * Guards protected routes:
 * - Unauthenticated guest -> /login
 * - Authenticated user accessing admin route -> /slots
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

  if (requiredRole && user?.role !== requiredRole) {
    // If regular user attempts to access /admin/*, redirect to /slots
    return <Navigate to="/slots" replace />;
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
