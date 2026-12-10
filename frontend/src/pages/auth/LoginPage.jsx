import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Logo } from '../../components/common/Logo';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';

export const LoginPage = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const successMessage = location.state?.message;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);
    try {
      const user = await login(email, password);
      if (user.role === 'admin') {
        navigate('/admin');
      } else if (user.role === 'staff') {
        navigate('/staff');
      } else {
        navigate('/zones');
      }
    } catch (err) {
      setError(err.message || 'Failed to log in. Please check your credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="res-auth-page">
      <div className="res-auth-page__panel">
        <div className="res-auth-page__brand">
          <div className="res-auth-page__logo">
            <Logo size="lg" />
          </div>
          <h1 className="res-auth-page__title">Sign In</h1>
          <p className="res-auth-page__subtitle">
            Western Mindanao State University · Campus Parking Reservation
          </p>
        </div>

        <div className="res-card">
          {successMessage && (
            <div className="res-auth-alert res-auth-alert--success" role="status">
              {successMessage}
            </div>
          )}
          {error && (
            <div className="res-auth-alert" role="alert">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <Input
              label="WMSU Email Address"
              type="email"
              placeholder="e.g. juan.delacruz@wmsu.edu.ph"
              leftIcon="user"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Input
              label="Password"
              type="password"
              placeholder="••••••••"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <Button
              type="submit"
              variant="primary"
              size="lg"
              isLoading={isLoading}
              style={{ width: '100%', marginTop: '8px' }}
            >
              Sign In to ReserVa
            </Button>
          </form>

          <p className="res-auth-page__footer">
            Don't have an account?{' '}
            <Link to="/register" className="res-auth-page__link">
              Register here
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
