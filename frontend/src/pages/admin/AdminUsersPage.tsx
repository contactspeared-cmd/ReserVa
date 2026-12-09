import React, { useState, useEffect } from 'react';
import { api, User } from '../../services/api';
import { Button } from '../../components/common/Button';
import { Table } from '../../components/common/Table';
import { Badge } from '../../components/common/Badge';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Toast } from '../../components/common/Toast';
import { Modal } from '../../components/common/Modal';
import { ConfirmModal } from '../../components/common/ConfirmModal';

export const AdminUsersPage: React.FC = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [memberType, setMemberType] = useState('all');
  const [status, setStatus] = useState('all');

  const [statusTarget, setStatusTarget] = useState<User | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [detailUser, setDetailUser] = useState<User | null>(null);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastType, setToastType] = useState<'success' | 'error'>('success');

  const fetchUsers = async () => {
    try {
      setIsLoading(true);
      const params: any = {};
      if (search.trim()) params.search = search.trim();
      if (memberType !== 'all') params.memberType = memberType;
      if (status !== 'all') params.status = status;

      const res = await api.getAdminUsers(params);
      setUsers(res.users);
    } catch (err: any) {
      setToastType('error');
      setToastMessage(err.message || 'Failed to fetch users.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [memberType, status]);

  const confirmToggleStatus = async () => {
    if (!statusTarget) return;
    const nextStatus = statusTarget.status === 'active' ? 'suspended' : 'active';
    setIsUpdatingStatus(true);

    try {
      const res = await api.updateUserStatus(statusTarget.id, nextStatus);
      setToastType('success');
      setToastMessage(res.message);
      setStatusTarget(null);
      if (detailUser?.id === statusTarget.id) {
        setDetailUser(res.user);
      }
      await fetchUsers();
    } catch (err: any) {
      setToastType('error');
      setToastMessage(err.message || 'Failed to update user status.');
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 800, color: 'var(--color-text)', margin: 0 }}>User Management</h1>
          <p style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginTop: '2px' }}>
            Registered students, faculty, and staff campus accounts and access control
          </p>
        </div>
      </div>

      <div style={{ borderRadius: 'var(--radius-card)', border: '1px solid var(--color-border)', background: '#fff', padding: '16px', boxShadow: 'var(--shadow-card)' }}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchUsers();
          }}
          style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}
        >
          <Input
            placeholder="Search name, email, or ID..."
            leftIcon="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Select
            value={memberType}
            onChange={(e) => setMemberType(e.target.value)}
            options={[
              { value: 'all', label: 'All Member Types' },
              { value: 'student', label: 'Students' },
              { value: 'staff', label: 'Faculty / Staff' },
            ]}
          />
          <Select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            options={[
              { value: 'all', label: 'All Statuses' },
              { value: 'active', label: 'Active Only' },
              { value: 'suspended', label: 'Suspended Only' },
            ]}
          />
        </form>
      </div>

      <Table
        isLoading={isLoading}
        columns={[
          {
            key: 'user',
            header: 'User Name & Email',
            render: (u) => (
              <div>
                <span style={{ fontWeight: 700, fontSize: '14px', color: 'var(--color-text)', display: 'block' }}>{u.fullName}</span>
                <span style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>{u.email}</span>
              </div>
            ),
          },
          {
            key: 'memberType',
            header: 'Member Type',
            render: (u) => (
              <span style={{ display: 'inline-block', borderRadius: '6px', background: '#F4F4F5', padding: '2px 8px', fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: '#3F3F46' }}>
                {u.memberType}
              </span>
            ),
          },
          {
            key: 'college',
            header: 'College / ID',
            render: (u) => (
              <div style={{ fontSize: '12px' }}>
                <span style={{ fontWeight: 500, color: '#3F3F46', display: 'block' }}>{u.college || '—'}</span>
                <span style={{ color: 'var(--color-text-muted)', fontFamily: 'monospace' }}>{u.idNumber || '—'}</span>
              </div>
            ),
          },
          {
            key: 'role',
            header: 'System Role',
            render: (u) => (
              <span style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: u.role === 'admin' ? 'var(--color-primary)' : 'var(--color-text-muted)' }}>
                {u.role}
              </span>
            ),
          },
          {
            key: 'status',
            header: 'Status',
            render: (u) => (
              <Badge status={u.status === 'active' ? 'Verified' : 'Rejected'} />
            ),
          },
          {
            key: 'actions',
            header: 'Access Control',
            render: (u) => (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Button
                  variant="outline"
                  size="sm"
                  icon="eye"
                  onClick={() => setDetailUser(u)}
                >
                  Details
                </Button>
                {u.role !== 'admin' && (
                  <Button
                    variant={u.status === 'active' ? 'danger' : 'primary'}
                    size="sm"
                    onClick={() => setStatusTarget(u)}
                  >
                    {u.status === 'active' ? 'Suspend' : 'Reactivate'}
                  </Button>
                )}
              </div>
            ),
          },
        ]}
        data={users}
        keyExtractor={(u) => String(u.id)}
      />

      
      {detailUser && (
        <Modal
          isOpen={!!detailUser}
          onClose={() => setDetailUser(null)}
          title="User Account Details"
          subtitle={detailUser.email}
          footer={
            <>
              {detailUser.role !== 'admin' && (
                <Button
                  variant={detailUser.status === 'active' ? 'danger' : 'primary'}
                  onClick={() => setStatusTarget(detailUser)}
                >
                  {detailUser.status === 'active' ? 'Suspend Account' : 'Reactivate Account'}
                </Button>
              )}
              <Button variant="secondary" onClick={() => setDetailUser(null)}>
                Close
              </Button>
            </>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', fontSize: '13px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px', borderRadius: '12px', background: '#FAFAFA', border: '1px solid #F4F4F5' }}>
              <div>
                <div style={{ fontWeight: 800, fontSize: '16px', color: 'var(--color-text)' }}>{detailUser.fullName}</div>
                <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>{detailUser.email}</div>
              </div>
              <Badge status={detailUser.status === 'active' ? 'Verified' : 'Rejected'} />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <span style={{ display: 'block', fontSize: '11px', color: 'var(--color-text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>Member Type</span>
                <span style={{ fontWeight: 600, textTransform: 'capitalize', color: 'var(--color-text)' }}>{detailUser.memberType}</span>
              </div>
              <div>
                <span style={{ display: 'block', fontSize: '11px', color: 'var(--color-text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>System Role</span>
                <span style={{ fontWeight: 600, textTransform: 'uppercase', color: detailUser.role === 'admin' ? 'var(--color-primary)' : 'var(--color-text)' }}>{detailUser.role}</span>
              </div>
              <div>
                <span style={{ display: 'block', fontSize: '11px', color: 'var(--color-text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>ID Number</span>
                <span style={{ fontWeight: 600, fontFamily: 'monospace', color: 'var(--color-text)' }}>{detailUser.idNumber || '—'}</span>
              </div>
              <div>
                <span style={{ display: 'block', fontSize: '11px', color: 'var(--color-text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>College / Unit</span>
                <span style={{ fontWeight: 600, color: 'var(--color-text)' }}>{detailUser.college || '—'}</span>
              </div>
              <div>
                <span style={{ display: 'block', fontSize: '11px', color: 'var(--color-text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>Phone Number</span>
                <span style={{ fontWeight: 600, color: 'var(--color-text)' }}>{detailUser.phone || '—'}</span>
              </div>
              <div>
                <span style={{ display: 'block', fontSize: '11px', color: 'var(--color-text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>Registered</span>
                <span style={{ fontWeight: 600, color: 'var(--color-text)' }}>
                  {detailUser.createdAt ? new Date(detailUser.createdAt).toLocaleDateString() : '—'}
                </span>
              </div>
            </div>
          </div>
        </Modal>
      )}

      <ConfirmModal
        isOpen={!!statusTarget}
        onClose={() => setStatusTarget(null)}
        onConfirm={confirmToggleStatus}
        title={statusTarget?.status === 'active' ? 'Suspend User Account' : 'Reactivate User Account'}
        message={
          <>
            Are you sure you want to {statusTarget?.status === 'active' ? 'suspend' : 'reactivate'} the account for <strong>{statusTarget?.fullName}</strong> ({statusTarget?.email})?
          </>
        }
        confirmLabel={statusTarget?.status === 'active' ? 'Suspend Account' : 'Reactivate Account'}
        variant={statusTarget?.status === 'active' ? 'danger' : 'primary'}
        isLoading={isUpdatingStatus}
      />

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
