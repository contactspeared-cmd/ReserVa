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

const REGISTRATION_STEPS = [
  { id: 1, label: 'Personal Info' },
  { id: 2, label: 'Campus Details' },
  { id: 3, label: 'Account Security' },
];

export const RegisterPage = () => {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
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
  const [isLoading, setIsLoading] = useState(false);

  const passwordChecks = getPasswordChecks(formData.password);
  const totalSteps = REGISTRATION_STEPS.length;

  const validateStep = (stepNumber) => {
    if (stepNumber === 1) {
      if (!formData.firstName.trim()) return 'First name is required.';
      if (!formData.lastName.trim()) return 'Last name is required.';
      if (formData.middleInitial && !/^[A-Z]{1,2}$/.test(formData.middleInitial)) {
        return 'Middle initial must be 1 to 2 letters only.';
      }
      return null;
    }

    if (stepNumber === 2) {
      if (!WMSU_EMAIL_REGEX.test(formData.email.trim())) {
        return 'Please enter a valid WMSU email address ending with @wmsu.edu.ph.';
      }
      if (formData.phone && !PH_MOBILE_REGEX.test(formData.phone)) {
        return 'Phone number must be 11 digits starting with 09 (e.g. 09171234567).';
      }
      return null;
    }

    if (!isStrongPassword(formData.password)) {
      return 'Password must be at least 8 characters and include uppercase, lowercase, number, and special character.';
    }
    if (formData.password !== formData.confirmPassword) {
      return 'Passwords do not match.';
    }
    return null;
  };

  const handleNext = () => {
    const validationError = validateStep(step);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    setStep((current) => Math.min(totalSteps, current + 1));
  };

  const handleBack = () => {
    setError(null);
    setStep((current) => Math.max(1, current - 1));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    for (let stepNumber = 1; stepNumber <= totalSteps; stepNumber += 1) {
      const validationError = validateStep(stepNumber);
      if (validationError) {
        setStep(stepNumber);
        setError(validationError);
        return;
      }
    }

    setError(null);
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
      setError(err.message || 'Registration failed. Please check your information.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="res-auth-page">
      <div className="res-auth-page__panel" style={{ maxWidth: '520px' }}>
        <div className="res-card">
          <div className="res-auth-page__brand" style={{ marginBottom: '20px' }}>
            <div className="res-auth-page__logo">
              <Logo />
            </div>
            <h1 className="res-auth-page__title">Create an Account</h1>
            <p className="res-auth-page__subtitle">
              Join WMSU ReserVa to manage your campus parking reservations
            </p>
          </div>

          <div aria-label="Account creation progress" style={{ display: 'flex', alignItems: 'center', marginBottom: '20px' }}>
            {REGISTRATION_STEPS.map((s, index) => (
              <React.Fragment key={s.id}>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
                  <span
                    aria-current={step === s.id ? 'step' : undefined}
                    style={{
                      width: 26,
                      height: 26,
                      borderRadius: '50%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '12px',
                      fontWeight: 800,
                      background: step >= s.id ? 'var(--color-primary)' : '#F4F4F5',
                      color: step >= s.id ? '#FFFFFF' : 'var(--color-text-muted)',
                      border: step === s.id ? '2px solid var(--color-primary)' : '1px solid var(--color-border)',
                    }}
                  >
                    {step > s.id ? '✓' : s.id}
                  </span>
                  <span style={{ fontSize: '10px', fontWeight: 600, color: step === s.id ? 'var(--color-primary)' : 'var(--color-text-muted)', whiteSpace: 'nowrap' }}>
                    {s.label}
                  </span>
                </div>
                {index < REGISTRATION_STEPS.length - 1 && (
                  <div style={{ flex: 1, height: '2px', margin: '0 6px', marginBottom: '16px', background: step > s.id ? 'var(--color-primary)' : 'var(--color-border)' }} />
                )}
              </React.Fragment>
            ))}
          </div>

          {error && (
            <div className="res-auth-alert" role="alert">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {step === 1 && (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
                  <Input
                    label="First Name *"
                    placeholder="e.g. Maria Clara"
                    required
                    value={formData.firstName}
                    onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                  />

                  <Input
                    label="Last Name *"
                    placeholder="e.g. Santos"
                    required
                    value={formData.lastName}
                    onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
                  <Input
                    label="Middle Initial"
                    placeholder="e.g. C"
                    maxLength={2}
                    helperText="Optional · Letters only (max 2)"
                    value={formData.middleInitial}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        middleInitial: e.target.value.replace(/[^a-zA-Z]/g, '').slice(0, 2).toUpperCase(),
                      })
                    }
                  />

                  <Select
                    label="Suffix"
                    value={formData.suffix}
                    onChange={(e) => setFormData({ ...formData, suffix: e.target.value })}
                    options={NAME_SUFFIX_OPTIONS}
                  />
                </div>
              </>
            )}

            {step === 2 && (
              <>
                <Input
                  label="WMSU Email (@wmsu.edu.ph) *"
                  type="email"
                  placeholder="name@wmsu.edu.ph"
                  helperText="Must be an official @wmsu.edu.ph email address"
                  required
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                />

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
                  <Input
                    label="Student / Employee ID"
                    placeholder="e.g. 2022-01458"
                    maxLength={20}
                    helperText="Letters, numbers, and hyphens only"
                    value={formData.idNumber}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        idNumber: e.target.value.replace(/[^a-zA-Z0-9-]/g, '').slice(0, 20),
                      })
                    }
                  />

                  <Input
                    label="Phone Number"
                    type="tel"
                    inputMode="numeric"
                    maxLength={11}
                    placeholder="e.g. 09171234567"
                    helperText="11 digits starting with 09"
                    value={formData.phone}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        phone: e.target.value.replace(/\D/g, '').slice(0, 11),
                      })
                    }
                  />
                </div>

                <Select
                  label="College / Department"
                  value={formData.college}
                  onChange={(e) => setFormData({ ...formData, college: e.target.value })}
                  options={WMSU_COLLEGE_OPTIONS}
                />
              </>
            )}

            {step === 3 && (
              <>
                <div>
                  <Input
                    label="Password *"
                    type="password"
                    placeholder="Create a strong password"
                    required
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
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
                  value={formData.confirmPassword}
                  onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                />
              </>
            )}

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '8px' }}>
              {step > 1 && (
                <Button type="button" variant="secondary" onClick={handleBack} style={{ flex: 1 }}>
                  Back
                </Button>
              )}
              {step < totalSteps ? (
                <Button
                  type="button"
                  variant="primary"
                  icon="arrow"
                  iconPosition="right"
                  onClick={handleNext}
                  style={{ flex: 2 }}
                >
                  Next
                </Button>
              ) : (
                <Button type="submit" variant="primary" isLoading={isLoading} style={{ flex: 2 }}>
                  Create Account
                </Button>
              )}
            </div>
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
