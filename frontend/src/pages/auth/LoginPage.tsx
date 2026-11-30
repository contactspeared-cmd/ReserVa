import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Logo } from '../../components/common/Logo';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);
    try {
      const user = await login(email, password);
      if (user.role === 'admin') {
        navigate('/admin');
      } else {
        navigate('/zones');
      }
    } catch (err: any) {
      setError(err.message || 'Failed to log in. Please check your credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  const setDemo = (role: 'student' | 'staff' | 'admin') => {
    const creds = {
      student: { email: 'student@wmsu.edu.ph', password: 'StudentPassword123!' },
      staff: { email: 'staff@wmsu.edu.ph', password: 'StaffPassword123!' },
      admin: { email: 'admin@wmsu.edu.ph', password: 'AdminPassword123!' },
    };
    setEmail(creds[role].email);
    setPassword(creds[role].password);
    setError(null);
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'var(--color-background)', padding: '24px 16px' }}>
      <div style={{ width: '100%', maxWidth: '440px' }}>
        <div style={{ textAlign: 'center', marginBottom: '32px' }}>
          <div style={{ display: 'inline-block', marginBottom: '12px' }}>
            <Logo size="lg" />
          </div>
          <h1 style={{ fontSize: '24px', fontWeight: 800, color: 'var(--color-text)', margin: 0 }}>
            Sign In
          </h1>
          <p style={{ marginTop: '6px', fontSize: '13px', color: 'var(--color-text-muted)' }}>
            Western Mindanao State University · Campus Parking Reservation
          </p>
        </div>

        <div className="res-card">
          {error && (
            <div style={{
              marginBottom: '20px',
              padding: '12px 16px',
              borderRadius: 'var(--radius-input)',
              backgroundColor: 'var(--color-status-rejected-bg)',
              border: '1px solid var(--color-status-rejected-border)',
              color: 'var(--color-status-rejected)',
              fontSize: '13px',
              fontWeight: 500,
            }}>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <Input
              label="WMSU Email Address"
              type="email"
              placeholder="e.g. student@wmsu.edu.ph"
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

          <div style={{ marginTop: '20px', paddingTop: '16px', borderTop: '1px solid var(--color-border)' }}>
            <p style={{ fontSize: '12px', color: 'var(--color-text-muted)', textAlign: 'center', marginBottom: '10px' }}>
              Demo credentials (click to fill):
            </p>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {(['student', 'staff', 'admin'] as const).map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => setDemo(role)}
                  className="res-chip"
                  style={{ flex: 1, justifyContent: 'center' }}
                >
                  {role.charAt(0).toUpperCase() + role.slice(1)}
                </button>
              ))}
            </div>
          </div>

          <p style={{ marginTop: '20px', textAlign: 'center', fontSize: '13px', color: 'var(--color-text-muted)' }}>
            Don't have an account?{' '}
            <Link to="/register" style={{ color: 'var(--color-primary)', fontWeight: 600, textDecoration: 'none' }}>
              Register here
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
