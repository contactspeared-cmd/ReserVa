import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { Card } from '../../components/common/Card';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { Toast } from '../../components/common/Toast';
import { Icon } from '../../components/common/Icon';

export const ProfilePage: React.FC = () => {
  const { user, refreshUser } = useAuth();

  const [phone, setPhone] = useState(user?.phone || '');
  const [college, setCollege] = useState(user?.college || '');
  const [isUpdating, setIsUpdating] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsUpdating(true);
    try {
      await api.updateMe({ phone, college });
      await refreshUser();
      setToastMessage('Profile updated successfully.');
    } catch (err: any) {
      setToastMessage(err.message || 'Failed to update profile.');
    } finally {
      setIsUpdating(false);
    }
  };

  if (!user) return null;

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">User Profile</h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Manage your personal details and university department credentials
          </p>
        </div>
        <Badge status={user.status === 'active' ? 'Verified' : 'Rejected'} />
      </div>

      <Card title="Account Overview" subtitle="Western Mindanao State University Verified Identity">
        <div className="space-y-4 pt-2">
          <div className="flex items-center gap-4 pb-4 border-b border-zinc-100">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#FDECEE] text-2xl font-black text-[#A6192E]">
              {user.fullName.charAt(0)}
            </div>
            <div>
              <h2 className="text-lg font-bold text-zinc-900 leading-snug">{user.fullName}</h2>
              <span className="text-xs text-zinc-500 block">{user.email}</span>
              <div className="mt-1 flex items-center gap-2">
                <span className="inline-block rounded-md bg-zinc-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-zinc-700">
                  {user.memberType}
                </span>
                {user.idNumber && (
                  <span className="text-xs text-zinc-400 font-mono">ID: {user.idNumber}</span>
                )}
              </div>
            </div>
          </div>

          <form onSubmit={handleUpdate} className="space-y-4 pt-2">
            <Input
              label="College / Department"
              placeholder="e.g. College of Nursing"
              value={college}
              onChange={(e) => setCollege(e.target.value)}
            />

            <Input
              label="Contact Phone"
              placeholder="e.g. 09171234567"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />

            <div className="pt-2">
              <Button type="submit" variant="primary" isLoading={isUpdating}>
                Save Changes
              </Button>
            </div>
          </form>
        </div>
      </Card>

      <div className="rounded-2xl border border-zinc-200 bg-white p-5 text-xs text-zinc-500 flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-2">
          <Icon name="shield" className="h-4 w-4 text-[#A6192E]" />
          <span>Role: <strong className="capitalize text-zinc-800">{user.role}</strong></span>
        </div>
        <span>Joined {user.createdAt ? new Date(user.createdAt).toLocaleDateString() : '2026'}</span>
      </div>

      {toastMessage && (
        <Toast
          message={toastMessage}
          onClose={() => setToastMessage(null)}
        />
      )}
    </div>
  );
};
