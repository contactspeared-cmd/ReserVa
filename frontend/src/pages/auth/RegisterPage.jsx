import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { AuthBackdrop } from '../../components/auth/AuthBackdrop';
import { Logo } from '../../components/common/Logo';
import { Input } from '../../components/common/Input';
import { PasswordInput } from '../../components/common/PasswordInput';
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
    <main className="res-auth-centered">
      <AuthBackdrop />

      <div className="res-card res-auth-card">
        <header className="res-auth-card__header">
          <div>
            <h1 className="res-auth-card__title">Create your account</h1>
            <p className="res-auth-card__subtitle">
              Reserve and manage your campus parking.
            </p>
          </div>
          <Logo size="md" />
        </header>

        {error && (
          <div className="res-auth-alert" role="alert">
            {error}
          </div>
        )}

        <form className="res-auth-form" onSubmit={handleSubmit} noValidate>
          {/* Names: one line on wide screens; First/Last over Initial/Suffix on smaller ones */}
          <div className="res-form-row res-form-row--keep res-form-row--names">
            <Input
              label="First Name *"
              placeholder="e.g. Maria Clara"
              autoComplete="given-name"
              required
              id="register-firstName"
              error={fieldErrors.firstName}
              value={formData.firstName}
              onChange={(e) => updateField('firstName', e.target.value)}
            />

            <Input
              label="Last Name *"
              placeholder="e.g. Santos"
              autoComplete="family-name"
              required
              id="register-lastName"
              error={fieldErrors.lastName}
              value={formData.lastName}
              onChange={(e) => updateField('lastName', e.target.value)}
            />

            <Input
              label="Middle Initial"
              placeholder="Optional"
              maxLength={2}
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

          <div className="res-form-row res-form-row--wide-first">
            <Input
              label="WMSU Email (@wmsu.edu.ph) *"
              type="email"
              placeholder="name@wmsu.edu.ph"
              autoComplete="email"
              helperText="Must be an official @wmsu.edu.ph email"
              required
              id="register-email"
              error={fieldErrors.email}
              value={formData.email}
              onChange={(e) => updateField('email', e.target.value)}
            />

            <Input
              label="Phone Number"
              type="tel"
              inputMode="numeric"
              autoComplete="tel"
              maxLength={11}
              placeholder="e.g. 09171234567"
              helperText="11 digits starting with 09"
              id="register-phone"
              error={fieldErrors.phone}
              value={formData.phone}
              onChange={(e) => updateField('phone', e.target.value.replace(/\D/g, '').slice(0, 11))}
            />
          </div>

          <div className="res-form-row res-form-row--wide-last">
            <Input
              label="Student / Employee ID"
              placeholder="e.g. 2022-01458"
              maxLength={20}
              helperText="Letters, numbers, and hyphens"
              id="register-idNumber"
              error={fieldErrors.idNumber}
              value={formData.idNumber}
              onChange={(e) => updateField('idNumber', e.target.value.replace(/[^a-zA-Z0-9-]/g, '').slice(0, 20))}
            />

            <Select
              label="College / Department"
              id="register-college"
              error={fieldErrors.college}
              value={formData.college}
              onChange={(e) => updateField('college', e.target.value)}
              options={WMSU_COLLEGE_OPTIONS}
            />
          </div>

          <div className="res-form-row">
            <PasswordInput
              label="Password *"
              placeholder="Create a strong password"
              autoComplete="new-password"
              required
              id="register-password"
              error={fieldErrors.password}
              value={formData.password}
              onChange={(e) => updateField('password', e.target.value)}
            />

            <PasswordInput
              label="Confirm Password *"
              placeholder="Re-enter your password"
              autoComplete="new-password"
              required
              id="register-confirmPassword"
              error={fieldErrors.confirmPassword}
              value={formData.confirmPassword}
              onChange={(e) => updateField('confirmPassword', e.target.value)}
            />
          </div>

          <ul className="res-password-checks" aria-label="Password requirements">
            {passwordChecks.map((rule) => (
              <li
                key={rule.key}
                className={`res-password-checks__item ${rule.met ? 'res-password-checks__item--met' : ''}`}
              >
                <span aria-hidden="true">{rule.met ? '✓' : '•'}</span>
                <span>{rule.label}</span>
              </li>
            ))}
          </ul>

          <Button type="submit" variant="primary" className="res-auth-form__submit" isLoading={isLoading}>
            Create Account

          </Button>
        </form>

        <p className="res-auth-page__footer">
          Already have an account?{' '}
          <Link to="/login" className="res-auth-page__link">
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
};
