import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export const ProtectedRoute = ({
  children,
  requireAdmin = false,
  requireStaff = false,
}) => {
  const { isAuthenticated, isAdmin, isStaff, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div style={{ display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center', background: 'var(--color-background)' }}>
        <div style={{ textAlign: 'center' }}>
          <span style={{ display: 'inline-block', width: 32, height: 32, border: '2px solid var(--color-border)', borderTopColor: 'var(--color-primary)', borderRadius: '50%', animation: 'res-spin 0.7s linear infinite' }} />
          <p style={{ marginTop: '8px', fontSize: '12px', fontWeight: 600, color: 'var(--color-text-muted)' }}>Checking campus authorization...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (requireAdmin && !isAdmin) {
    return <Navigate to="/zones" replace />;
  }

  if (requireStaff && !isStaff && !isAdmin) {
    return <Navigate to="/zones" replace />;
  }

  return children;
};
