import React, { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { Icon } from '../../components/common/Icon';
import { AuthShell } from '../../components/layout/AuthShell';

export function homeFor(user) {
  if (user?.role === 'admin') return '/admin';
  if (user?.role === 'staff') return '/staff';
  return '/home';
}

export const LoginPage = () => {
  const { login, user, isLoading: authLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  const from = location.state?.from?.pathname ? `${location.state.from.pathname}${location.state.from.search || ''}` : null;
  const notice = location.state?.message;

  if (!authLoading && user) return <Navigate to={from || homeFor(user)} replace />;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Enter your WMSU email and password.');
      return;
    }
    setError(null);
    setIsLoading(true);
    try {
      const signedIn = await login(email.trim(), password);
      navigate(from || homeFor(signedIn), { replace: true });
    } catch (err) {
      setError(err.message || 'Sign-in failed. Check your email and password.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthShell
      title="Sign in"
      subtitle="Use your @wmsu.edu.ph account."
      footer={
        <>
          New to ReserVa?{' '}
          <Link to="/register" className="res-auth-page__link">
            Request parking access
          </Link>
        </>
      }
    >
      {notice && !error && (
        <div className="res-auth-alert res-auth-alert--success" role="status">
          <Icon name="check" size={16} />
          {notice}
        </div>
      )}
      {error && (
        <div className="res-auth-alert" role="alert">
          <Icon name="warning" size={16} />
          {error}
        </div>
      )}
      <form onSubmit={handleSubmit} noValidate>
        <Input label="WMSU email" type="email" autoComplete="email" placeholder="name@wmsu.edu.ph" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Input label="Password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <p style={{ textAlign: 'right', marginTop: 'calc(var(--space-2) * -1)', marginBottom: 'var(--space-5)' }}>
          <Link to="/forgot-password" className="res-auth-page__link res-text-sm">
            Forgot your password?
          </Link>
        </p>
        <Button type="submit" size="lg" fullWidth isLoading={isLoading} loadingText="Signing in">
          Sign in
        </Button>
      </form>
    </AuthShell>
  );
};
