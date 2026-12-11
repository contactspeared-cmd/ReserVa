import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../../services/api';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { Callout } from '../../components/common/Callout';
import { PasswordChecklist, passwordIssues } from '../../components/common/PasswordChecklist';
import { AuthShell } from '../../components/layout/AuthShell';

export const ResetPasswordPage = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token') || '';
  // Sent to newly approved people, who have no password yet.
  const isNew = params.get('new') === '1';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState({});
  const [linkError, setLinkError] = useState(token ? null : 'This reset link is incomplete. Open the link from your email again.');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (passwordIssues(password).length) errs.password = 'Meet every requirement below.';
    if (confirm !== password) errs.confirm = 'The passwords don’t match.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const res = await api.resetPassword(token, password, confirm);
      navigate('/login', { replace: true, state: { message: isNew ? 'You’re all set. Sign in with your new password.' : res.message } });
    } catch (err) {
      if (err.code === 'RESET_LINK_INVALID') setLinkError(err.message);
      else setErrors({ password: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title={isNew ? 'Create your password' : 'Choose a new password'}
      footer={
        <Link to="/login" className="res-auth-page__link">
          Back to sign in
        </Link>
      }
    >
      {linkError ? (
        <div className="res-stack">
          <Callout tone="danger" title="Link not valid">{linkError}</Callout>
          <Link to="/forgot-password" className="res-btn res-btn--primary">Request a new link</Link>
        </div>
      ) : (
        <form onSubmit={submit} noValidate>
          <Input label={isNew ? 'Password' : 'New password'} type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} error={errors.password} />
          <PasswordChecklist password={password} />
          <Input label={isNew ? 'Confirm password' : 'Confirm new password'} type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} error={errors.confirm} />
          <Button type="submit" size="lg" fullWidth isLoading={busy} loadingText="Saving">
            {isNew ? 'Create password' : 'Save new password'}
          </Button>
        </form>
      )}
    </AuthShell>
  );
};
