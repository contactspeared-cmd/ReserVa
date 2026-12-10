import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Logo } from '../../components/common/Logo';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Button } from '../../components/common/Button';
import {
  WMSU_COLLEGE_OPTIONS,
  NAME_SUFFIX_OPTIONS,
  WMSU_EMAIL_REGEX,
  PH_MOBILE_REGEX,
  getPasswordChecks,
  isStrongPassword,
} from '../../constants/wmsu';

// Order of fields on screen, used to focus the first one with an error.
const FIELD_ORDER = [
  'firstName',
  'lastName',
  'middleInitial',
  'suffix',
  'email',
  'idNumber',
  'phone',
  'college',
  'password',
  'confirmPassword',
];

export const RegisterPage = () => {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    middleInitial: '',
    suffix: '',
    email: '',
    idNumber: '',
    college: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });

  const [error, setError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [isLoading, setIsLoading] = useState(false);

  const passwordChecks = getPasswordChecks(formData.password);

  // Updates one field and clears its error so the red state goes away as the user fixes it.
  const updateField = (name, value) => {
    setFormData((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => {
      if (!prev[name]) return prev;
      const next = { ...prev };
      delete next[name];
      return next;
    });
  };

  // Checks every field and returns { fieldName: message } for each one that is invalid.
  const validateForm = () => {
    const errors = {};
    if (!formData.firstName.trim()) {
      errors.firstName = 'First name is required.';
    }
    if (!formData.lastName.trim()) {
      errors.lastName = 'Last name is required.';
    }
    if (formData.middleInitial && !/^[A-Z]{1,2}$/.test(formData.middleInitial)) {
      errors.middleInitial = 'Middle initial must be 1 to 2 letters only.';
    }
    if (!formData.email.trim()) {
      errors.email = 'WMSU email is required.';
    } else if (!WMSU_EMAIL_REGEX.test(formData.email.trim())) {
      errors.email = 'Please enter a valid WMSU email address ending with @wmsu.edu.ph.';
    }
    if (formData.phone && !PH_MOBILE_REGEX.test(formData.phone)) {
      errors.phone = 'Phone number must be 11 digits starting with 09 (e.g. 09171234567).';
    }
    if (!formData.password) {
      errors.password = 'Password is required.';
    } else if (!isStrongPassword(formData.password)) {
      errors.password = 'Password does not meet all the requirements below.';
    }
    if (!formData.confirmPassword) {
      errors.confirmPassword = 'Please confirm your password.';
    } else if (formData.password !== formData.confirmPassword) {
      errors.confirmPassword = 'Passwords do not match.';
    }
    return errors;
  };

  const focusFirstInvalid = (errors) => {
    const firstField = FIELD_ORDER.find((name) => errors[name]);
    if (firstField) {
      document.getElementById(`register-${firstField}`)?.focus();
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    const errors = validateForm();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      focusFirstInvalid(errors);
      return;
    }

    setIsLoading(true);
    try {
      await register({
        firstName: formData.firstName.trim(),
        lastName: formData.lastName.trim(),
        middleInitial: formData.middleInitial.trim(),
        suffix: formData.suffix,
        email: formData.email.trim(),
        password: formData.password,
        confirmPassword: formData.confirmPassword,
        idNumber: formData.idNumber.trim(),
        college: formData.college,
        phone: formData.phone.trim(),
      });
      navigate('/login', {
        state: { message: 'Account created successfully! Please sign in with your new account.' },
      });
    } catch (err) {
      // Put server-side errors on the field they belong to when we can tell which one it is.
      const serverErrors = {};
      for (const { field, message } of err.fieldErrors || []) {
        if (FIELD_ORDER.includes(field) && !serverErrors[field]) {
          serverErrors[field] = message;
        }
      }
      if (err.status === 409) {
        serverErrors.email = err.message;
      }

      if (Object.keys(serverErrors).length > 0) {
        setFieldErrors(serverErrors);
        focusFirstInvalid(serverErrors);
      } else {
        setError(err.message || 'Registration failed. Please check your information.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="res-auth-page">
      <div className="res-auth-page__panel" style={{ maxWidth: '520px' }}>
        <div className="res-card">
          <div className="res-auth-page__brand" style={{ marginBottom: '24px' }}>
            <div className="res-auth-page__logo">
              <Logo />
            </div>
            <h1 className="res-auth-page__title">Create an Account</h1>
            <p className="res-auth-page__subtitle">
              Join WMSU ReserVa to manage your campus parking reservations
            </p>
          </div>

          {error && (
            <div className="res-auth-alert" role="alert">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
              <Input
                label="First Name *"
                placeholder="e.g. Maria Clara"
                required
                id="register-firstName"
                error={fieldErrors.firstName}
                value={formData.firstName}
                onChange={(e) => updateField('firstName', e.target.value)}
              />

              <Input
                label="Last Name *"
                placeholder="e.g. Santos"
                required
                id="register-lastName"
                error={fieldErrors.lastName}
                value={formData.lastName}
                onChange={(e) => updateField('lastName', e.target.value)}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
              <Input
                label="Middle Initial"
                placeholder="e.g. C"
                maxLength={2}
                helperText="Optional · Letters only (max 2)"
                id="register-middleInitial"
                error={fieldErrors.middleInitial}
                value={formData.middleInitial}
                onChange={(e) =>
                  updateField('middleInitial', e.target.value.replace(/[^a-zA-Z]/g, '').slice(0, 2).toUpperCase())
                }
              />

              <Select
                label="Suffix"
                id="register-suffix"
                error={fieldErrors.suffix}
                value={formData.suffix}
                onChange={(e) => updateField('suffix', e.target.value)}
                options={NAME_SUFFIX_OPTIONS}
              />
            </div>

            <Input
              label="WMSU Email (@wmsu.edu.ph) *"
              type="email"
              placeholder="name@wmsu.edu.ph"
              helperText="Must be an official @wmsu.edu.ph email address"
              required
              id="register-email"
              error={fieldErrors.email}
              value={formData.email}
              onChange={(e) => updateField('email', e.target.value)}
            />

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
              <Input
                label="Student / Employee ID"
                placeholder="e.g. 2022-01458"
                maxLength={20}
                helperText="Letters, numbers, and hyphens only"
                id="register-idNumber"
                error={fieldErrors.idNumber}
                value={formData.idNumber}
                onChange={(e) => updateField('idNumber', e.target.value.replace(/[^a-zA-Z0-9-]/g, '').slice(0, 20))}
              />

              <Input
                label="Phone Number"
                type="tel"
                inputMode="numeric"
                maxLength={11}
                placeholder="e.g. 09171234567"
                helperText="11 digits starting with 09"
                id="register-phone"
                error={fieldErrors.phone}
                value={formData.phone}
                onChange={(e) => updateField('phone', e.target.value.replace(/\D/g, '').slice(0, 11))}
              />
            </div>

            <Select
              label="College / Department"
              id="register-college"
              error={fieldErrors.college}
              value={formData.college}
              onChange={(e) => updateField('college', e.target.value)}
              options={WMSU_COLLEGE_OPTIONS}
            />

            <div>
              <Input
                label="Password *"
                type="password"
                placeholder="Create a strong password"
                required
                id="register-password"
                error={fieldErrors.password}
                value={formData.password}
                onChange={(e) => updateField('password', e.target.value)}
              />

              <ul
                aria-label="Password requirements"
                style={{
                  listStyle: 'none',
                  padding: '8px 10px',
                  margin: '6px 0 0 0',
                  borderRadius: '8px',
                  background: '#FAFAFA',
                  border: '1px solid var(--color-border)',
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                  gap: '4px 12px',
                  fontSize: '11px',
                }}
              >
                {passwordChecks.map((rule) => (
                  <li
                    key={rule.key}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      color: rule.met ? '#15803D' : 'var(--color-text-muted)',
                      fontWeight: rule.met ? 600 : 400,
                    }}
                  >
                    <span aria-hidden="true">{rule.met ? '✓' : '•'}</span>
                    <span>{rule.label}</span>
                  </li>
                ))}
              </ul>
            </div>

            <Input
              label="Confirm Password *"
              type="password"
              placeholder="Re-enter your password"
              required
              id="register-confirmPassword"
              error={fieldErrors.confirmPassword}
              value={formData.confirmPassword}
              onChange={(e) => updateField('confirmPassword', e.target.value)}
            />

            <Button type="submit" variant="primary" style={{ width: '100%', marginTop: '12px' }} isLoading={isLoading}>
              Create Account
            </Button>
          </form>

          <p className="res-auth-page__footer">
            Already registered?{' '}
            <Link to="/login" className="res-auth-page__link">
              Sign in here
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
