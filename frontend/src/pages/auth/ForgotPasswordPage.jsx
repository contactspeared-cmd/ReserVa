import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { Callout } from '../../components/common/Callout';
import { AuthShell } from '../../components/layout/AuthShell';

export const ForgotPasswordPage = () => {
  const [email, setEmail] = useState('');
  const [error, setError] = useState(null);
  const [sent, setSent] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError('Enter the email you registered with.');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const res = await api.forgotPassword(email.trim());
      setSent(res.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Reset your password"
      subtitle="We’ll email you a link to choose a new one."
      footer={
        <Link to="/login" className="res-auth-page__link">
          Back to sign in
        </Link>
      }
    >
      {sent ? (
        <Callout tone="success" title="Check your inbox">
          {sent} If it doesn’t arrive, check your spam folder or try again.
        </Callout>
      ) : (
        <form onSubmit={submit} noValidate>
          <Input label="WMSU email" type="email" autoComplete="email" placeholder="name@wmsu.edu.ph" value={email} onChange={(e) => setEmail(e.target.value)} error={error} />
          <Button type="submit" size="lg" fullWidth isLoading={busy} loadingText="Sending link">
            Send reset link
          </Button>
        </form>
      )}
    </AuthShell>
  );
};
