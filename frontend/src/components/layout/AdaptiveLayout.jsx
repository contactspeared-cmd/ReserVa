import React, { Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import { RouteFallback } from './RouteFallback';
import { useAuth } from '../../context/AuthContext';
import { UserLayout } from './UserLayout';
import { PublicShell } from './PublicShell';

/** App chrome for signed-in users, public chrome for everyone else (help, terms, 404). */
export const AdaptiveLayout = () => {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) return null;
  return isAuthenticated ? <UserLayout /> : (
    <PublicShell>
      <Suspense fallback={<RouteFallback />}>
        <Outlet />
      </Suspense>
    </PublicShell>
  );
};
