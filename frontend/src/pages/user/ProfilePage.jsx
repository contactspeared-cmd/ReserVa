import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Tabs } from '../../components/common/Tabs';
import { PasswordChecklist, passwordIssues } from '../../components/common/PasswordChecklist';
import { getThemePreference, applyTheme } from '../../utils/theme';
import { formatDate, initialsOf, ROLE_LABEL } from '../../utils/format';

function ChangePasswordCard() {
  const toast = useToast();
  const { setSessionToken } = useAuth();
  const [form, setForm] = useState({ current: '', next: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.current) errs.current = 'Enter your current password.';
    if (passwordIssues(form.next).length) errs.next = 'Meet every requirement below.';
    else if (form.next === form.current) errs.next = 'Choose a password you haven’t been using.';
    if (form.confirm !== form.next) errs.confirm = 'The passwords don’t match.';
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    try {
      const res = await api.changePassword(form.current, form.next);
      if (res.token) setSessionToken(res.token);
      toast.success(res.message);
      setForm({ current: '', next: '', confirm: '' });
    } catch (err) {
      if (err.status === 401) setErrors({ current: err.message });
      else toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="Password" subtitle="Changing it signs you out on your other devices.">
      <form onSubmit={submit} noValidate>
        <Input label="Current password" type="password" autoComplete="current-password" value={form.current} onChange={(e) => setForm({ ...form, current: e.target.value })} error={errors.current} />
        <Input label="New password" type="password" autoComplete="new-password" value={form.next} onChange={(e) => setForm({ ...form, next: e.target.value })} error={errors.next} />
        <PasswordChecklist password={form.next} />
        <Input label="Confirm new password" type="password" autoComplete="new-password" value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} error={errors.confirm} />
        <Button type="submit" isLoading={busy}>Change password</Button>
      </form>
    </Card>
  );
}

export const ProfilePage = () => {
  const { user, refreshUser } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ phone: '', college: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [theme, setTheme] = useState(() => getThemePreference() || 'system');

  useEffect(() => {
    if (user) setForm({ phone: user.phone || '', college: user.college || '' });
  }, [user]);

  if (!user) return null;

  const dirty = form.phone !== (user.phone || '') || form.college !== (user.college || '');

  const save = async (e) => {
    e.preventDefault();
    const errs = {};
    if (form.phone && !/^\d{10,11}$/.test(form.phone)) errs.phone = 'Use 10 or 11 digits, e.g. 09171234567.';
    if (!form.college.trim()) errs.college = 'Enter your college or office.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const res = await api.updateMe({ phone: form.phone, college: form.college.trim() });
      await refreshUser();
      toast.success(res.message);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const chooseTheme = (value) => {
    setTheme(value);
    applyTheme(value === 'system' ? null : value);
  };

  return (
    <div className="res-page" style={{ maxWidth: 880 }}>
      <PageHeader title="Profile" description="Your account details, password and display preferences." />

      <Card>
        <div className="res-cluster" style={{ gap: 'var(--space-4)' }}>
          <span className="res-avatar res-avatar--lg" aria-hidden="true">{initialsOf(user.fullName)}</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h2 className="res-section-title" style={{ fontSize: 'var(--font-size-md)' }}>{user.fullName}</h2>
            <p className="res-text-sm res-text-muted">{user.email}</p>
          </div>
          <Badge status={user.status || 'active'} />
        </div>
        <hr className="res-divider" />
        <dl className="res-dl">
          <div className="res-dl__row"><dt>Account type</dt><dd>{ROLE_LABEL[user.role]}</dd></div>
          <div className="res-dl__row"><dt>Student or employee ID</dt><dd>{user.idNumber || '—'}</dd></div>
          {user.createdAt && <div className="res-dl__row"><dt>Member since</dt><dd>{formatDate(user.createdAt, { withYear: true })}</dd></div>}
        </dl>
        <p className="res-helper-text" style={{ marginTop: 'var(--space-3)' }}>To correct your name, email or ID, contact the campus parking office.</p>
      </Card>

      <div className="res-grid-2" style={{ alignItems: 'start' }}>
        <Card title="Contact details">
          <form onSubmit={save} noValidate>
            <Input label="Mobile number" inputMode="numeric" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, '').slice(0, 11) })} error={errors.phone} helperText="Staff may call this if there’s a problem with your vehicle." />
            <Input label="College or office" value={form.college} onChange={(e) => setForm({ ...form, college: e.target.value })} error={errors.college} />
            <Button type="submit" isLoading={busy} disabled={!dirty}>Save details</Button>
          </form>
        </Card>
        <ChangePasswordCard />
      </div>

      <Card title="Appearance">
        <Tabs
          variant="segmented"
          tabs={[
            { id: 'system', label: 'Match device' },
            { id: 'light', label: 'Light', icon: 'sun' },
            { id: 'dark', label: 'Dark', icon: 'moon' },
          ]}
          activeTab={theme}
          onChange={chooseTheme}
          label="Theme"
        />
      </Card>
    </div>
  );
};
