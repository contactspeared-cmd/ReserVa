import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Field, { PersonIcon, LockIcon } from './Field';
import { validateSignup } from './validation';
import { useAuth } from '../../context/AuthContext';
import { Icon } from '../../components/common/Icons';
import './auth.css';

export default function Signup({ onSwitch }) {
  const navigate = useNavigate();
  const { register } = useAuth();
  const [values, setValues] = useState({
    firstname: '',
    campusId: '',
    email: '',
    password: '',
    repeatPassword: '',
  });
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
    const result = validateSignup(values);
    setErrors(result);
    if (result.messages.length > 0) return;

    if (values.password.length < 8) {
      setServerError('Password must be at least 8 characters long.');
      return;
    }

    if (values.password !== values.repeatPassword) {
      setServerError('Passwords do not match.');
      return;
    }

    setLoading(true);
    setServerError('');
    try {
      await register(values.firstname, values.email, values.password);
      // Success redirect to login per Step 5
      navigate('/login');
    } catch (err) {
      setServerError(err.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="wrapper">
        <h1>ReserVa</h1>
        <p className="auth-subtitle">Create Your Campus Account</p>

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
            id="firstname-input"
            name="firstname"
            placeholder="Full Name"
            icon={<PersonIcon />}
            value={values.firstname}
            onChange={handleChange}
            invalid={errors.invalid.firstname}
          />

          <Field
            id="campusid-input"
            name="campusId"
            placeholder="Campus ID (e.g. 2023-00123)"
            icon={<span>🆔</span>}
            value={values.campusId}
            onChange={handleChange}
            invalid={errors.invalid.campusId}
          />

          <Field
            id="email-input"
            name="email"
            type="email"
            placeholder="Campus Email"
            icon={<span>@</span>}
            value={values.email}
            onChange={handleChange}
            invalid={errors.invalid.email}
          />

          <Field
            id="password-input"
            name="password"
            type="password"
            placeholder="Password (min 8 chars)"
            icon={<LockIcon />}
            value={values.password}
            onChange={handleChange}
            invalid={errors.invalid.password}
          />

          <Field
            id="repeat-password-input"
            name="repeatPassword"
            type="password"
            placeholder="Confirm Password"
            icon={<LockIcon />}
            value={values.repeatPassword}
            onChange={handleChange}
            invalid={errors.invalid.repeatPassword}
          />

          <button type="submit" disabled={loading}>
            {loading ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <p style={{ fontSize: '0.9rem', marginTop: '16px' }}>
          Already have an account?{' '}
          {onSwitch ? (
            <a href="#login" onClick={(e) => { e.preventDefault(); onSwitch(); }}>
              Sign In
            </a>
          ) : (
            <Link to="/login">Sign In</Link>
          )}
        </p>
      </div>
    </div>
  );
}
