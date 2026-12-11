import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Button } from '../../components/common/Button';
import { Icon } from '../../components/common/Icon';
import { PasswordChecklist } from '../../components/common/PasswordChecklist';
import { AuthShell } from '../../components/layout/AuthShell';
import { WMSU_COLLEGE_OPTIONS, NAME_SUFFIX_OPTIONS, WMSU_EMAIL_REGEX, PH_MOBILE_REGEX, isStrongPassword } from '../../constants/wmsu';

const STEPS = ['About you', 'Campus details', 'Password'];

export const REGISTERED_MESSAGE = 'Account created. Sign in with your new password.';

/** Returns { field: message } for the first problem in a step (one at a time keeps it calm). */
function validateStep(step, f) {
  if (step === 0) {
    if (!f.firstName.trim()) return { firstName: 'First name is required.' };
    if (!f.lastName.trim()) return { lastName: 'Last name is required.' };
    if (f.middleInitial && !/^[A-Z]{1,2}$/.test(f.middleInitial)) return { middleInitial: 'Use one or two letters.' };
    return {};
  }
  if (step === 1) {
    if (!WMSU_EMAIL_REGEX.test(f.email.trim())) return { email: 'Use your official address ending in @wmsu.edu.ph.' };
    if (f.phone && !PH_MOBILE_REGEX.test(f.phone)) return { phone: 'Use 11 digits starting with 09, e.g. 09171234567.' };
    return {};
  }
  if (!isStrongPassword(f.password)) return { password: 'Meet every requirement below.' };
  if (f.password !== f.confirmPassword) return { confirmPassword: 'Passwords do not match.' };
  return {};
}

export const RegisterPage = () => {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState({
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
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  const set = (key, transform = (v) => v) => (e) => setForm({ ...form, [key]: transform(e.target.value) });

  const next = () => {
    const errs = validateStep(step, form);
    setErrors(errs);
    if (Object.keys(errs).length === 0) setStep((s) => s + 1);
  };

  const back = () => {
    setErrors({});
    setFormError(null);
    setStep((s) => s - 1);
  };

  const submit = async (e) => {
    e.preventDefault();
    for (let s = 0; s < STEPS.length; s += 1) {
      const errs = validateStep(s, form);
      if (Object.keys(errs).length) {
        setStep(s);
        setErrors(errs);
        return;
      }
    }
    setErrors({});
    setFormError(null);
    setIsLoading(true);
    try {
      await register({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        middleInitial: form.middleInitial.trim(),
        suffix: form.suffix,
        email: form.email.trim(),
        password: form.password,
        confirmPassword: form.confirmPassword,
        idNumber: form.idNumber.trim(),
        college: form.college,
        phone: form.phone.trim(),
      });
      navigate('/login', { state: { message: REGISTERED_MESSAGE } });
    } catch (err) {
      if (err.status === 409) {
        setStep(1);
        setErrors({ email: err.message });
      } else {
        setFormError(err.message || 'We couldn’t create your account. Check your details and try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthShell
      wide
      title="Create your account"
      subtitle="For WMSU students, faculty and staff with an @wmsu.edu.ph email."
      footer={
        <>
          Already registered?{' '}
          <Link to="/login" className="res-auth-page__link">
            Sign in
          </Link>
        </>
      }
    >
      <ol className="res-steps" aria-label="Registration progress" style={{ marginBottom: 'var(--space-6)' }}>
        {STEPS.map((label, i) => {
          const state = i < step ? 'done' : i === step ? 'current' : 'todo';
          return (
            <li key={label} className={`res-steps__item res-steps__item--${state}`} aria-current={state === 'current' ? 'step' : undefined}>
              <span className="res-steps__bar" />
              <span className="res-steps__label">{label}</span>
            </li>
          );
        })}
      </ol>

      {formError && (
        <div className="res-auth-alert" role="alert">
          <Icon name="warning" size={16} />
          {formError}
        </div>
      )}

      <form onSubmit={submit} noValidate>
        <div hidden={step !== 0}>
          <>
            <div className="res-grid-2" style={{ gap: 'var(--space-3)' }}>
              <Input label="First name" required autoComplete="given-name" value={form.firstName} onChange={set('firstName')} error={errors.firstName} />
              <Input label="Last name" required autoComplete="family-name" value={form.lastName} onChange={set('lastName')} error={errors.lastName} />
            </div>
            <div className="res-grid-2" style={{ gap: 'var(--space-3)' }}>
              <Input
                label="Middle initial"
                optional
                maxLength={2}
                value={form.middleInitial}
                onChange={set('middleInitial', (v) => v.replace(/[^a-zA-Z]/g, '').slice(0, 2).toUpperCase())}
                error={errors.middleInitial}
              />
              <Select label="Suffix" optional value={form.suffix} onChange={set('suffix')} options={NAME_SUFFIX_OPTIONS} />
            </div>
          </>
        </div>

        <div hidden={step !== 1}>
          <>
            <Input label="WMSU email" type="email" required autoComplete="email" placeholder="name@wmsu.edu.ph" value={form.email} onChange={set('email')} error={errors.email} />
            <div className="res-grid-2" style={{ gap: 'var(--space-3)' }}>
              <Input
                label="Student / Employee ID"
                optional
                maxLength={20}
                placeholder="2022-01458"
                value={form.idNumber}
                onChange={set('idNumber', (v) => v.replace(/[^a-zA-Z0-9-]/g, '').slice(0, 20))}
              />
              <Input
                label="Phone number"
                optional
                type="tel"
                inputMode="numeric"
                autoComplete="tel"
                maxLength={11}
                placeholder="09171234567"
                value={form.phone}
                onChange={set('phone', (v) => v.replace(/\D/g, '').slice(0, 11))}
                error={errors.phone}
              />
            </div>
            <Select label="College / Department" optional value={form.college} onChange={set('college')} options={WMSU_COLLEGE_OPTIONS} />
          </>
        </div>

        <div hidden={step !== 2}>
          <>
            <Input label="Password" required type="password" autoComplete="new-password" value={form.password} onChange={set('password')} error={errors.password} />
            <PasswordChecklist password={form.password} />
            <Input
              label="Confirm password"
              required
              type="password"
              autoComplete="new-password"
              value={form.confirmPassword}
              onChange={set('confirmPassword')}
              error={errors.confirmPassword}
            />
          </>
        </div>

        <div className="res-cluster" style={{ marginTop: 'var(--space-2)', flexWrap: 'nowrap' }}>
          {step > 0 && (
            <Button type="button" variant="outline" size="lg" onClick={back}>
              Back
            </Button>
          )}
          {step < STEPS.length - 1 ? (
            <Button type="button" size="lg" fullWidth icon="chevronRight" iconPosition="right" onClick={next}>
              Next
            </Button>
          ) : (
            <Button type="submit" size="lg" fullWidth isLoading={isLoading} loadingText="Creating account">
              Create account
            </Button>
          )}
        </div>
      </form>
    </AuthShell>
  );
};
