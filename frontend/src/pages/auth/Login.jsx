import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Field, { LockIcon, EmailIcon } from './Field';
import { validateLogin } from './validation';
import { useAuth } from '../../context/AuthContext';
import { Icon } from '../../components/common/Icons';
import './auth.css';

export default function Login({ onSwitch }) {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [values, setValues] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({ messages: [], invalid: {} });
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setValues((v) => ({ ...v, [name]: value }));
    setServerError('');
    if (errors.invalid[name]) {
      setErrors({ messages: [], invalid: { ...errors.invalid, [name]: false } });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const result = validateLogin(values);
    setErrors(result);
    if (result.messages.length > 0) return;

    setLoading(true);
    setServerError('');
    try {
      const loggedUser = await login(values.email, values.password);
      if (loggedUser.role === 'admin') {
        navigate('/admin/dashboard');
      } else {
        navigate('/slots');
      }
    } catch (err) {
      setServerError(err.message || 'Invalid email or password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="wrapper">
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: '16px' }}>
          <img
            src="/wmsu-seal.png"
            alt="Western Mindanao State University Seal"
            style={{
              width: '84px',
              height: '84px',
              objectFit: 'contain',
              marginBottom: '12px',
              filter: 'drop-shadow(0 4px 10px rgba(0,0,0,0.15))'
            }}
          />
          <h1 style={{ margin: 0, fontSize: '1.9rem', fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--accent-color, #b91c1c)' }}>
            WMSU ReserVa
          </h1>
          <p className="auth-subtitle" style={{ margin: '4px 0 0 0', fontSize: '0.88rem', color: '#64748b' }}>
            Campus Parking Slot Reservation
          </p>
        </div>

        {serverError && (
          <div className="alert alert-error" style={{ marginBottom: '14px', width: '100%', boxSizing: 'border-box' }}>
            <Icon name="x" size={16} />
            <span>{serverError}</span>
          </div>
        )}

        {errors.messages.length > 0 && (
          <p id="error-message">{errors.messages.join('. ')}</p>
        )}

        <form id="form" onSubmit={handleSubmit} noValidate>
          <Field
            id="email-input"
            name="email"
            type="email"
            placeholder="E-mail"
            icon={<EmailIcon />}
            value={values.email}
            onChange={handleChange}
            invalid={errors.invalid.email}
          />
          <Field
            id="password-input"
            name="password"
            type="password"
            placeholder="Password"
            icon={<LockIcon />}
            value={values.password}
            onChange={handleChange}
            invalid={errors.invalid.password}
          />
          <button type="submit" disabled={loading}>
            {loading ? 'Signing In...' : 'Sign In'}
          </button>
        </form>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.9rem', marginTop: '16px' }}>
          <p>
            Don't have an account?{' '}
            {onSwitch ? (
              <a href="#signup" onClick={(e) => { e.preventDefault(); onSwitch(); }}>
                Create an Account
              </a>
            ) : (
              <Link to="/register">Create an Account</Link>
            )}
          </p>
          <p>
            <Link to="/forgot-password" style={{ color: 'var(--muted-color)', fontSize: '0.85rem' }}>
              Forgot password?
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
