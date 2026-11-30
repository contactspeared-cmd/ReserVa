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
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">User Management</h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Registered students, faculty, and staff campus accounts and access control
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchUsers();
          }}
          className="grid grid-cols-1 sm:grid-cols-3 gap-3"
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

      {/* Users Table */}
      <Table
        isLoading={isLoading}
        columns={[
          {
            key: 'user',
            header: 'User Name & Email',
            render: (u) => (
              <div>
                <span className="font-bold text-sm text-zinc-900 block">{u.fullName}</span>
                <span className="text-xs text-zinc-500">{u.email}</span>
              </div>
            ),
          },
          {
            key: 'memberType',
            header: 'Member Type',
            render: (u) => (
              <span className="inline-block rounded-md bg-zinc-100 px-2 py-0.5 text-xs font-bold uppercase tracking-wider text-zinc-700">
                {u.memberType}
              </span>
            ),
          },
          {
            key: 'college',
            header: 'College / ID',
            render: (u) => (
              <div className="text-xs">
                <span className="font-medium text-zinc-800 block">{u.college || '—'}</span>
                <span className="text-zinc-400 font-mono">{u.idNumber || '—'}</span>
              </div>
            ),
          },
          {
            key: 'role',
            header: 'System Role',
            render: (u) => (
              <span className={`text-xs font-bold uppercase tracking-wider ${u.role === 'admin' ? 'text-[#A6192E]' : 'text-zinc-500'}`}>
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

      {/* Toast */}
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
