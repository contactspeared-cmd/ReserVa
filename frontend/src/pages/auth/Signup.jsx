import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Field, { PersonIcon, LockIcon, EmailIcon, IdIcon, CalendarIcon } from './Field';
import { validateSignup } from './validation';
import { useAuth } from '../../context/AuthContext';
import { Icon } from '../../components/common/Icons';
import './auth.css';

const MONTHS = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December'
];
const DAYS   = Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, '0'));
const currentYear = new Date().getFullYear();
const YEARS  = Array.from({ length: 100 }, (_, i) => String(currentYear - i));

export default function Signup({ onSwitch }) {
  const navigate = useNavigate();
  const { register } = useAuth();
  const [values, setValues] = useState({
    firstName: '',
    middleInitial: '',
    lastName: '',
    email: '',
    idNumber: '',
    dobMonth: '',
    dobDay: '',
    dobYear: '',
    password: '',
    repeatPassword: '',
  });
  const [errors, setErrors] = useState({ messages: [], invalid: {} });
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    let { name, value } = e.target;

    // ── Real-time input filtering ──────────────────────────
    // Name fields: strip anything that isn't a letter, space, hyphen, or apostrophe
    if (['firstName', 'middleInitial', 'lastName'].includes(name)) {
      value = value.replace(/[^a-zA-ZÀ-ÿ\s'\-]/g, '');
    }
    // ID number: strip anything that isn't a digit or hyphen
    if (name === 'idNumber') {
      value = value.replace(/[^\d\-]/g, '');
    }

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

    if (values.password !== values.repeatPassword) {
      setServerError('Passwords do not match.');
      return;
    }

    setLoading(true);
    setServerError('');
    try {
      const fullName = [values.firstName.trim(), values.middleInitial.trim(), values.lastName.trim()]
        .filter(Boolean)
        .join(' ');
      await register(fullName, values.email, values.password);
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
            Create Your Campus Account
          </p>
        </div>

        {serverError && (
          <div className="alert alert-error" style={{ marginBottom: '14px', width: 'min(380px,100%)', boxSizing: 'border-box' }}>
            <Icon name="x" size={16} />
            <span>{serverError}</span>
          </div>
        )}

        {errors.messages.length > 0 && (
          <p id="error-message">{errors.messages.join('. ')}</p>
        )}

        <form id="form" onSubmit={handleSubmit} noValidate>

          {/* ── Full Name ── */}
          <div className="field-group-label">Full Name <span className="req">*</span></div>
          <div className="field-row three-col">
            <div className={`field-inline ${errors.invalid.firstName ? 'incorrect' : ''}`}>
              <label><PersonIcon /></label>
              <input
                name="firstName"
                placeholder="First Name *"
                value={values.firstName}
                onChange={handleChange}
                maxLength={50}
                required
              />
            </div>
            <div className={`field-inline mid-initial ${errors.invalid.middleInitial ? 'incorrect' : ''}`}>
              <input
                className="standalone-input"
                name="middleInitial"
                placeholder="M.I."
                maxLength={3}
                value={values.middleInitial}
                onChange={handleChange}
              />
            </div>
            <div className={`field-inline ${errors.invalid.lastName ? 'incorrect' : ''}`}>
              <label><PersonIcon /></label>
              <input
                name="lastName"
                placeholder="Last Name *"
                value={values.lastName}
                onChange={handleChange}
                maxLength={50}
                required
              />
            </div>
          </div>
          <p className="field-hint">Letters only — no numbers or special characters</p>

          {/* ── E-mail ── */}
          <Field
            id="email-input"
            name="email"
            type="email"
            placeholder="E-mail (e.g. name@wmsu.edu.ph)"
            icon={<EmailIcon />}
            value={values.email}
            onChange={handleChange}
            invalid={errors.invalid.email}
            required
          />

          {/* ── ID Number ── */}
          <Field
            id="idnumber-input"
            name="idNumber"
            placeholder="ID Number (numbers only)"
            inputMode="numeric"
            icon={<IdIcon />}
            value={values.idNumber}
            onChange={handleChange}
            invalid={errors.invalid.idNumber}
            required
          />

          {/* ── Date of Birth ── */}
          <div className="field-group-label">Date of Birth <span className="req">*</span></div>
          <div className="field-row three-col">
            <div className={`field-inline ${errors.invalid.dobMonth ? 'incorrect' : ''}`}>
              <label><CalendarIcon /></label>
              <select name="dobMonth" value={values.dobMonth} onChange={handleChange}>
                <option value="">Month</option>
                {MONTHS.map((m, i) => (
                  <option key={m} value={String(i + 1).padStart(2, '0')}>{m}</option>
                ))}
              </select>
            </div>
            <div className={`field-inline ${errors.invalid.dobDay ? 'incorrect' : ''}`}>
              <label><CalendarIcon /></label>
              <select name="dobDay" value={values.dobDay} onChange={handleChange}>
                <option value="">Day</option>
                {DAYS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
            <div className={`field-inline ${errors.invalid.dobYear ? 'incorrect' : ''}`}>
              <label><CalendarIcon /></label>
              <select name="dobYear" value={values.dobYear} onChange={handleChange}>
                <option value="">Year</option>
                {YEARS.map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>
          </div>

          {/* ── Password ── */}
          <Field
            id="password-input"
            name="password"
            type="password"
            placeholder="Password (min 8 chars)"
            icon={<LockIcon />}
            value={values.password}
            onChange={handleChange}
            invalid={errors.invalid.password}
            required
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
            required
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
