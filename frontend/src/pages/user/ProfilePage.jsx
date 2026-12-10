import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { Card } from '../../components/common/Card';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { Toast } from '../../components/common/Toast';
import { Icon } from '../../components/common/Icon';
import { WMSU_COLLEGES, WMSU_COLLEGE_OPTIONS, PH_MOBILE_REGEX } from '../../constants/wmsu';

export const ProfilePage = () => {
  const { user, refreshUser } = useAuth();

  const [phone, setPhone] = useState(user?.phone || '');
  const [college, setCollege] = useState(user?.college || '');
  const [isUpdating, setIsUpdating] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);
  const [toastType, setToastType] = useState('success');

  const collegeOptions =
    user?.college && !WMSU_COLLEGES.includes(user.college)
      ? [...WMSU_COLLEGE_OPTIONS, { value: user.college, label: user.college }]
      : WMSU_COLLEGE_OPTIONS;

  const handleUpdate = async (e) => {
    e.preventDefault();

    if (phone && !PH_MOBILE_REGEX.test(phone)) {
      setToastType('error');
      setToastMessage('Phone number must be 11 digits starting with 09 (e.g. 09171234567).');
      return;
    }

    setIsUpdating(true);
    try {
      await api.updateMe({ phone, college });
      await refreshUser();
      setToastType('success');
      setToastMessage('Profile updated successfully.');
    } catch (err) {
      setToastType('error');
      setToastMessage(err.message || 'Failed to update profile.');
    } finally {
      setIsUpdating(false);
    }
  };

  if (!user) return null;

  return (
    <div style={{ maxWidth: '640px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 800, color: 'var(--color-text)', margin: 0 }}>User Profile</h1>
          <p style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginTop: '2px' }}>
            Manage your personal details and university department credentials
          </p>
        </div>
        <Badge status={user.status === 'active' ? 'Verified' : 'Rejected'} />
      </div>

      <Card title="Account Overview" subtitle="Western Mindanao State University Verified Identity">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', paddingTop: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', paddingBottom: '16px', borderBottom: '1px solid #F4F4F5' }}>
            <div style={{ display: 'flex', height: '64px', width: '64px', alignItems: 'center', justifyContent: 'center', borderRadius: '16px', background: 'var(--color-primary-tint)', fontSize: '24px', fontWeight: 900, color: 'var(--color-primary)' }}>
              {user.fullName.charAt(0)}
            </div>
            <div>
              <h2 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--color-text)', margin: 0, lineHeight: 1.3 }}>{user.fullName}</h2>
              <span style={{ fontSize: '12px', color: 'var(--color-text-muted)', display: 'block' }}>{user.email}</span>
              <div style={{ marginTop: '4px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ display: 'inline-block', borderRadius: '6px', background: '#F4F4F5', padding: '2px 8px', fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: '#3F3F46' }}>
                  {user.memberType}
                </span>
                {user.idNumber && (
                  <span style={{ fontSize: '12px', color: 'var(--color-text-muted)', fontFamily: 'monospace' }}>ID: {user.idNumber}</span>
                )}
              </div>
            </div>
          </div>

          <form onSubmit={handleUpdate} style={{ display: 'flex', flexDirection: 'column', gap: '16px', paddingTop: '8px' }}>
            <Select
              label="College / Department"
              value={college}
              onChange={(e) => setCollege(e.target.value)}
              options={collegeOptions}
            />

            <Input
              label="Contact Phone"
              type="tel"
              inputMode="numeric"
              maxLength={11}
              placeholder="e.g. 09171234567"
              helperText="11 digits starting with 09"
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 11))}
            />

            <div style={{ paddingTop: '8px' }}>
              <Button type="submit" variant="primary" isLoading={isUpdating}>
                Save Changes
              </Button>
            </div>
          </form>
        </div>
      </Card>

      <div style={{ borderRadius: 'var(--radius-card)', border: '1px solid var(--color-border)', background: '#fff', padding: '20px', fontSize: '12px', color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', boxShadow: 'var(--shadow-card)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Icon name="shield" size={16} />
          <span>Role: <strong style={{ textTransform: 'capitalize', color: 'var(--color-text)' }}>{user.role}</strong></span>
        </div>
        <span>Joined {user.createdAt ? new Date(user.createdAt).toLocaleDateString() : '2026'}</span>
      </div>

      {toastMessage && (
        <Toast
          message={toastMessage}
          type={toastType}
          onClose={() => setToastMessage(null)}
        />
      )}
    </div>
  );
};
