import React, { useState, useEffect } from 'react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../../components/common/Button';
import { Table } from '../../components/common/Table';
import { Badge } from '../../components/common/Badge';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Toast } from '../../components/common/Toast';
import { Modal } from '../../components/common/Modal';
import { ConfirmModal } from '../../components/common/ConfirmModal';

const ROLE_STYLES = {
  admin: { color: 'var(--color-primary)', label: 'Administrator' },
  staff: { color: '#B45309', label: 'Parking Staff' },
  user: { color: 'var(--color-text-muted)', label: 'Student / Employee' },
};

export const AdminUsersPage = () => {
  const { user: currentUser } = useAuth();

  const [users, setUsers] = useState([]);
  const [zones, setZones] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('all');
  const [status, setStatus] = useState('all');

  const [statusTarget, setStatusTarget] = useState(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [detailUser, setDetailUser] = useState(null);

  const [roleTarget, setRoleTarget] = useState(null);
  const [newRole, setNewRole] = useState('user');
  const [newZoneId, setNewZoneId] = useState('');
  const [isUpdatingRole, setIsUpdatingRole] = useState(false);

  const [toastMessage, setToastMessage] = useState(null);
  const [toastType, setToastType] = useState('success');

  const fetchUsers = async () => {
    try {
      setIsLoading(true);
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (role !== 'all') params.role = role;
      if (status !== 'all') params.status = status;

      const res = await api.getAdminUsers(params);
      setUsers(res.users);
    } catch (err) {
      setToastType('error');
      setToastMessage(err.message || 'Failed to fetch users.');
    } finally {
      setIsLoading(false);
    }
  };

  const fetchZones = async () => {
    try {
      const res = await api.getZones();
      setZones(res.zones || []);
    } catch (err) {
      console.warn('Failed to load zones:', err.message);
    }
  };

  useEffect(() => {
    fetchZones();
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [role, status]);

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
    } catch (err) {
      setToastType('error');
      setToastMessage(err.message || 'Failed to update user status.');
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const openRoleModal = (u) => {
    setRoleTarget(u);
    setNewRole(u.role || 'user');
    setNewZoneId(u.assignedZone?.id ? String(u.assignedZone.id) : '');
  };

  const saveRole = async () => {
    if (!roleTarget) return;
    if (newRole === 'staff' && !newZoneId) {
      setToastType('error');
      setToastMessage('Assign a parking zone for staff accounts.');
      return;
    }

    setIsUpdatingRole(true);
    try {
      const res = await api.updateUserRole(roleTarget.id, {
        role: newRole,
        zoneId: (newRole === 'staff' || newRole === 'admin') && newZoneId ? Number(newZoneId) : null,
      });
      setToastType('success');
      setToastMessage(res.message);
      setRoleTarget(null);
      if (detailUser?.id === roleTarget.id) {
        setDetailUser((prev) => ({ ...prev, ...res.user }));
      }
      await fetchUsers();
    } catch (err) {
      setToastType('error');
      setToastMessage(err.message || 'Failed to update user role.');
    } finally {
      setIsUpdatingRole(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 800, color: 'var(--color-text)', margin: 0 }}>User, Staff & Admin Accounts</h1>
          <p style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginTop: '2px' }}>
            Manage account tiers, assign staff to parking zones, and control campus access
          </p>
        </div>
        <div style={{ display: 'flex', gap: '10px', fontSize: '11px', fontWeight: 700 }}>
          <span style={{ padding: '4px 10px', borderRadius: '999px', background: 'var(--color-primary-tint)', color: 'var(--color-primary)' }}>
            {users.filter((u) => u.role === 'admin').length} admins
          </span>
          <span style={{ padding: '4px 10px', borderRadius: '999px', background: '#FEF3C7', color: '#92400E' }}>
            {users.filter((u) => u.role === 'staff').length} staff
          </span>
          <span style={{ padding: '4px 10px', borderRadius: '999px', background: '#F4F4F5', color: '#3F3F46' }}>
            {users.filter((u) => u.role === 'user').length} users
          </span>
        </div>
      </div>

      <div style={{ borderRadius: 'var(--radius-card)', border: '1px solid var(--color-border)', background: '#fff', padding: '16px', boxShadow: 'var(--shadow-card)' }}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchUsers();
          }}
          style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '12px' }}
        >
          <Input
            placeholder="Search name, email, ID, or college..."
            leftIcon="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            options={[
              { value: 'all', label: 'All Roles' },
              { value: 'user', label: 'Users' },
              { value: 'staff', label: 'Staff' },
              { value: 'admin', label: 'Admins' },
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
            key: 'role',
            header: 'Role / Zone',
            render: (u) => (
              <div>
                <span style={{ fontSize: '12px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.5px', color: ROLE_STYLES[u.role]?.color || 'var(--color-text-muted)' }}>
                  {u.role}
                </span>
                {u.role === 'staff' && (
                  <span style={{ display: 'block', fontSize: '11px', color: 'var(--color-text-muted)' }}>
                    {u.assignedZone?.name || 'No zone assigned'}
                  </span>
                )}
              </div>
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
            key: 'status',
            header: 'Status',
            render: (u) => <Badge status={u.status === 'active' ? 'Verified' : 'Rejected'} />,
          },
          {
            key: 'actions',
            header: 'Access Control',
            render: (u) => (
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px' }}>
                <Button variant="outline" size="sm" icon="eye" onClick={() => setDetailUser(u)}>
                  Details
                </Button>
                {u.id !== currentUser?.id && (
                  <Button variant="secondary" size="sm" icon="users" onClick={() => openRoleModal(u)}>
                    Manage Role
                  </Button>
                )}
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
              {detailUser.id !== currentUser?.id && (
                <Button variant="secondary" icon="users" onClick={() => openRoleModal(detailUser)}>
                  Manage Role
                </Button>
              )}
              {detailUser.role !== 'admin' && (
                <Button
                  variant={detailUser.status === 'active' ? 'danger' : 'primary'}
                  onClick={() => setStatusTarget(detailUser)}
                >
                  {detailUser.status === 'active' ? 'Suspend Account' : 'Reactivate Account'}
                </Button>
              )}
              <Button variant="outline" onClick={() => setDetailUser(null)}>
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

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '12px' }}>
              <div>
                <span style={{ display: 'block', fontSize: '11px', color: 'var(--color-text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>System Role</span>
                <span style={{ fontWeight: 600, textTransform: 'uppercase', color: ROLE_STYLES[detailUser.role]?.color || 'var(--color-text)' }}>{detailUser.role}</span>
              </div>
              <div>
                <span style={{ display: 'block', fontSize: '11px', color: 'var(--color-text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>Assigned Zone</span>
                <span style={{ fontWeight: 600, color: 'var(--color-text)' }}>{detailUser.assignedZone?.name || '—'}</span>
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

      <Modal
        isOpen={!!roleTarget}
        onClose={() => setRoleTarget(null)}
        title="Manage Account Role"
        subtitle={roleTarget ? `${roleTarget.fullName} · ${roleTarget.email}` : ''}
        maxWidth="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setRoleTarget(null)}>Cancel</Button>
            <Button variant="primary" icon="check" isLoading={isUpdatingRole} onClick={saveRole}>
              Save Role
            </Button>
          </>
        }
      >
        {roleTarget && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <Select
              label="Account Role"
              value={newRole}
              onChange={(e) => setNewRole(e.target.value)}
              options={[
                { value: 'user', label: 'User (student / employee)' },
                { value: 'staff', label: 'Staff (zone manager)' },
                { value: 'admin', label: 'Administrator (full access)' },
              ]}
            />

            {(newRole === 'staff' || newRole === 'admin') && (
              <Select
                label={newRole === 'staff' ? 'Assigned Parking Zone *' : 'Assigned Parking Zone (optional)'}
                value={newZoneId}
                onChange={(e) => setNewZoneId(e.target.value)}
                options={[
                  { value: '', label: 'Select a zone...' },
                  ...zones.map((z) => ({ value: String(z.id), label: z.name })),
                ]}
                helperText={
                  newRole === 'staff'
                    ? 'Staff can only manage slots and reservations in this zone.'
                    : 'Assigning a zone lets this administrator also use the staff portal for it.'
                }
              />
            )}

            <div style={{ borderRadius: '10px', border: '1px solid var(--color-border)', background: 'var(--color-background)', padding: '12px', fontSize: '12px', color: 'var(--color-text-muted)', lineHeight: 1.5 }}>
              <strong style={{ color: 'var(--color-text)' }}>Role capabilities:</strong>
              <ul style={{ margin: '6px 0 0', paddingLeft: '18px' }}>
                <li>User: book slots and manage their own reservations.</li>
                <li>Staff: check in/out reservations, manage slots and settings for their assigned zone.</li>
                <li>Admin: full access to all zones, accounts, vehicles, and system settings.</li>
              </ul>
            </div>
          </div>
        )}
      </Modal>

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
        <Toast message={toastMessage} type={toastType} onClose={() => setToastMessage(null)} />
      )}
    </div>
  );
};
