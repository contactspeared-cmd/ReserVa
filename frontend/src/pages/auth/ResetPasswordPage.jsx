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
      navigate('/login', { replace: true, state: { message: res.message } });
    } catch (err) {
      if (err.code === 'RESET_LINK_INVALID') setLinkError(err.message);
      else setErrors({ password: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Choose a new password"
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
          <Input label="New password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} error={errors.password} />
          <PasswordChecklist password={password} />
          <Input label="Confirm new password" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} error={errors.confirm} />
          <Button type="submit" size="lg" fullWidth isLoading={busy} loadingText="Saving">
            Save new password
          </Button>
        </form>
      )}
    </AuthShell>
  );
};
