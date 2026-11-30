import React, { useState, useEffect } from 'react';
import { api, User } from '../../services/api';
import { Button } from '../../components/common/Button';
import { Table } from '../../components/common/Table';
import { Badge } from '../../components/common/Badge';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Toast } from '../../components/common/Toast';

export const AdminUsersPage: React.FC = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [memberType, setMemberType] = useState('all');
  const [status, setStatus] = useState('all');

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

  const handleToggleStatus = async (user: User) => {
    const nextStatus = user.status === 'active' ? 'suspended' : 'active';
    const actionWord = nextStatus === 'suspended' ? 'suspend' : 'reactivate';

    if (!window.confirm(`Are you sure you want to ${actionWord} account for ${user.fullName}?`)) {
      return;
    }

    try {
      const res = await api.updateUserStatus(user.id, nextStatus);
      setToastType('success');
      setToastMessage(res.message);
      await fetchUsers();
    } catch (err: any) {
      setToastType('error');
      setToastMessage(err.message || 'Failed to update user status.');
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
              <div>
                {u.role !== 'admin' && (
                  <Button
                    variant={u.status === 'active' ? 'danger' : 'primary'}
                    size="sm"
                    onClick={() => handleToggleStatus(u)}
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
