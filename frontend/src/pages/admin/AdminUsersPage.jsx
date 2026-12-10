import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { Tabs } from '../../components/common/Tabs';
import { Table } from '../../components/common/Table';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Modal } from '../../components/common/Modal';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { Pagination } from '../../components/common/Pagination';
import { Callout } from '../../components/common/Callout';
import { ErrorState, EmptyState } from '../../components/common/EmptyState';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { formatDate, initialsOf, ROLE_LABEL } from '../../utils/format';

const PAGE_SIZE = 25;

export const AdminUsersPage = () => {
  const toast = useToast();
  const { user: me } = useAuth();
  const [role, setRole] = useState('all');
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const debounced = useDebouncedValue(search.trim(), 350);
  const [page, setPage] = useState(1);

  const [rows, setRows] = useState([]);
  const [counts, setCounts] = useState({});
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [zones, setZones] = useState([]);

  const [detail, setDetail] = useState(null);
  const [roleEdit, setRoleEdit] = useState(null); // { user, role, zoneId }
  const [statusTarget, setStatusTarget] = useState(null);
  const [suspendReason, setSuspendReason] = useState('');
  const [busy, setBusy] = useState(false);

  const emptyCreateForm = { firstName: '', lastName: '', email: '', role: 'user', zoneId: '', idNumber: '', college: '', phone: '' };
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState(emptyCreateForm);
  const [createResult, setCreateResult] = useState(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    api.getZones().then((res) => setZones(res.zones || [])).catch(() => {});
  }, []);

  const load = useCallback(
    async ({ quiet } = {}) => {
      if (!quiet) setIsLoading(true);
      try {
        setError(null);
        const res = await api.getAdminUsers({ role, status, search: debounced, page, pageSize: PAGE_SIZE });
        setRows(res.users);
        setCounts(res.counts || {});
        setPagination(res.pagination);
      } catch (err) {
        setError(err.message);
      } finally {
        setIsLoading(false);
      }
    },
    [role, status, debounced, page]
  );

  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => setPage(1), [role, status, debounced]);

  const saveRole = async () => {
    setBusy(true);
    try {
      const res = await api.updateUserRole(roleEdit.user.id, {
        role: roleEdit.role,
        zoneId: roleEdit.zoneId ? Number(roleEdit.zoneId) : null,
      });
      toast.success(res.message);
      setRoleEdit(null);
      setDetail(null);
      await load({ quiet: true });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const saveStatus = async () => {
    setBusy(true);
    const next = statusTarget.status === 'active' ? 'suspended' : 'active';
    try {
      const res = await api.updateUserStatus(statusTarget.id, next, next === 'suspended' ? suspendReason.trim() : undefined);
      toast.success(res.message);
      setStatusTarget(null);
      setSuspendReason('');
      setDetail(null);
      await load({ quiet: true });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const createAccount = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await api.createAdminUser({
        firstName: createForm.firstName.trim(),
        lastName: createForm.lastName.trim(),
        email: createForm.email.trim(),
        role: createForm.role,
        zoneId: createForm.role !== 'user' && createForm.zoneId ? Number(createForm.zoneId) : null,
        idNumber: createForm.idNumber.trim() || undefined,
        college: createForm.college.trim() || undefined,
        phone: createForm.phone.trim() || undefined,
      });
      setCreateResult({ message: res.message, setupLink: res.setupLink });
      await load({ quiet: true });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setCreating(false);
    }
  };

  const columns = [
    {
      key: 'fullName',
      header: 'Name',
      sortable: true,
      render: (u) => (
        <div className="res-cluster" style={{ flexWrap: 'nowrap' }}>
          <span className="res-avatar" aria-hidden="true">{initialsOf(u.fullName)}</span>
          <div style={{ minWidth: 0 }}>
            <span className="res-cell-primary res-truncate">
              {u.fullName}
              {u.id === me?.id && <span className="res-text-muted"> (you)</span>}
            </span>
            <span className="res-cell-secondary res-truncate">{u.email}</span>
          </div>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      sortable: true,
      render: (u) => (
        <div>
          <span className="res-cell-primary">{ROLE_LABEL[u.role] || u.role}</span>
          {u.assignedZone && <span className="res-cell-secondary">{u.assignedZone.name}</span>}
        </div>
      ),
    },
    {
      key: 'activity',
      header: 'Vehicles · bookings',
      sortable: true,
      sortValue: (u) => u._count?.reservations ?? 0,
      render: (u) => (
        <span className="res-nums">
          {u._count?.vehicles ?? 0} · {u._count?.reservations ?? 0}
        </span>
      ),
    },
    { key: 'createdAt', header: 'Joined', sortable: true, sortValue: (u) => new Date(u.createdAt).getTime(), render: (u) => formatDate(u.createdAt, { withYear: true }) },
    { key: 'status', header: 'Status', sortable: true, render: (u) => <Badge status={u.status} size="sm" /> },
    {
      key: 'actions',
      header: '',
      label: 'Actions',
      align: 'right',
      render: (u) => (
        <div className="res-table__actions">
          <Button size="sm" variant="outline" onClick={() => setDetail(u)}>
            Manage
          </Button>
        </div>
      ),
    },
  ];

  const tabs = [
    { id: 'all', label: 'Everyone', count: counts.all },
    { id: 'user', label: 'Drivers', count: counts.user },
    { id: 'staff', label: 'Staff', count: counts.staff },
    { id: 'admin', label: 'Administrators', count: counts.admin },
  ];

  const isSelf = detail && detail.id === me?.id;

  return (
    <div className="res-page">
      <PageHeader
        title="Accounts"
        description="Drivers, parking staff and administrators. Assign staff to a zone or suspend an account."
        actions={
          <Button
            variant="primary"
            icon="plus"
            onClick={() => {
              setCreateForm(emptyCreateForm);
              setCreateResult(null);
              setCreateOpen(true);
            }}
          >
            New account
          </Button>
        }
      />

      <Tabs tabs={tabs} activeTab={role} onChange={setRole} label="Filter by role" />

      <div className="res-filter-bar">
        <Input
          groupClassName="res-filter-bar__search res-form-group--flush"
          label="Search"
          type="search"
          leftIcon="search"
          placeholder="Name, email, ID number or college"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Select
          label="Account status"
          groupClassName="res-form-group--flush"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          options={[
            { value: 'all', label: 'Any status' },
            { value: 'active', label: 'Active' },
            { value: 'suspended', label: 'Suspended' },
          ]}
        />
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => load()} />
      ) : (
        <>
          <Table
            columns={columns}
            data={rows}
            isLoading={isLoading}
            keyExtractor={(u) => u.id}
            onRowClick={setDetail}
            caption="Accounts"
            empty={<EmptyState icon="users" title="No accounts match" description="Try another role, status or search term." />}
          />
          <Pagination currentPage={page} totalPages={pagination.totalPages} total={pagination.total} pageSize={PAGE_SIZE} noun="account" onPageChange={setPage} />
        </>
      )}

      <Modal
        isOpen={Boolean(detail) && !roleEdit && !statusTarget}
        onClose={() => setDetail(null)}
        title={detail?.fullName}
        subtitle={detail?.email}
        footer={
          detail && !isSelf ? (
            <>
              <Button variant={detail.status === 'active' ? 'danger' : 'outline'} onClick={() => setStatusTarget(detail)}>
                {detail.status === 'active' ? 'Suspend account' : 'Reactivate account'}
              </Button>
              <Button onClick={() => setRoleEdit({ user: detail, role: detail.role, zoneId: detail.assignedZone?.id ? String(detail.assignedZone.id) : '' })}>
                Change role
              </Button>
            </>
          ) : undefined
        }
      >
        {detail && (
          <div className="res-stack">
            {isSelf && <Callout tone="info">You can’t change your own role or status. Ask another administrator.</Callout>}
            <dl className="res-dl">
              <div className="res-dl__row"><dt>Role</dt><dd>{ROLE_LABEL[detail.role]}</dd></div>
              {detail.assignedZone && <div className="res-dl__row"><dt>Zone</dt><dd>{detail.assignedZone.name}</dd></div>}
              <div className="res-dl__row"><dt>Status</dt><dd><Badge status={detail.status} size="sm" /></dd></div>
              <div className="res-dl__row"><dt>ID number</dt><dd>{detail.idNumber || '—'}</dd></div>
              <div className="res-dl__row"><dt>College or office</dt><dd>{detail.college || '—'}</dd></div>
              <div className="res-dl__row"><dt>Phone</dt><dd>{detail.phone || '—'}</dd></div>
              <div className="res-dl__row"><dt>Vehicles</dt><dd className="res-nums">{detail._count?.vehicles ?? 0}</dd></div>
              <div className="res-dl__row"><dt>Bookings</dt><dd className="res-nums">{detail._count?.reservations ?? 0}</dd></div>
              <div className="res-dl__row"><dt>Joined</dt><dd>{formatDate(detail.createdAt, { withYear: true })}</dd></div>
            </dl>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={Boolean(roleEdit)}
        onClose={() => setRoleEdit(null)}
        title={`Change role for ${roleEdit?.user.fullName}`}
        maxWidth="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setRoleEdit(null)} disabled={busy}>
              Cancel
            </Button>
            <Button onClick={saveRole} isLoading={busy} disabled={roleEdit?.role === 'staff' && !roleEdit?.zoneId}>
              Save role
            </Button>
          </>
        }
      >
        {roleEdit && (
          <div className="res-stack res-stack--sm">
            <Select
              label="Role"
              value={roleEdit.role}
              onChange={(e) => setRoleEdit({ ...roleEdit, role: e.target.value })}
              options={[
                { value: 'user', label: 'Driver: books parking' },
                { value: 'staff', label: 'Parking staff: runs one zone' },
                { value: 'admin', label: 'Administrator: full access' },
              ]}
            />
            {roleEdit.role !== 'user' && (
              <Select
                label={roleEdit.role === 'staff' ? 'Assigned zone' : 'Home zone'}
                optional={roleEdit.role === 'admin'}
                value={roleEdit.zoneId}
                onChange={(e) => setRoleEdit({ ...roleEdit, zoneId: e.target.value })}
                options={[{ value: '', label: roleEdit.role === 'staff' ? 'Choose a zone' : 'None' }, ...zones.map((z) => ({ value: String(z.id), label: z.name }))]}
                helperText={roleEdit.role === 'staff' ? 'Staff only see and manage this zone.' : undefined}
              />
            )}
          </div>
        )}
      </Modal>

      <ConfirmModal
        isOpen={Boolean(statusTarget)}
        onClose={() => setStatusTarget(null)}
        onConfirm={saveStatus}
        isLoading={busy}
        variant={statusTarget?.status === 'active' ? 'danger' : 'primary'}
        title={statusTarget?.status === 'active' ? `Suspend ${statusTarget?.fullName}?` : `Reactivate ${statusTarget?.fullName}?`}
        message={
          statusTarget?.status === 'active' ? (
            <div className="res-stack res-stack--sm">
              <p style={{ margin: 0 }}>
                They are signed out and can’t sign in or book until you reactivate the account. Existing bookings stay as they are.
              </p>
              <div className="res-form-group" style={{ margin: 0 }}>
                <label htmlFor="suspend-reason" className="res-label">
                  Reason (shown to the account owner)
                </label>
                <textarea
                  id="suspend-reason"
                  className="res-input-field"
                  rows={2}
                  maxLength={200}
                  placeholder="e.g. Repeated no-shows or an unpaid violation"
                  value={suspendReason}
                  onChange={(e) => setSuspendReason(e.target.value)}
                />
              </div>
            </div>
          ) : (
            'They can sign in and book again straight away.'
          )
        }
        confirmLabel={statusTarget?.status === 'active' ? 'Suspend account' : 'Reactivate'}
      />

      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create an account"
        subtitle="For a driver, parking staff member or administrator"
        maxWidth="md"
        footer={
          createResult ? (
            <Button onClick={() => setCreateOpen(false)}>Done</Button>
          ) : (
            <>
              <Button variant="outline" onClick={() => setCreateOpen(false)} disabled={creating}>
                Cancel
              </Button>
              <Button type="submit" form="create-account-form" isLoading={creating}>
                Create account
              </Button>
            </>
          )
        }
      >
        {createResult ? (
          <div className="res-stack res-stack--sm">
            <Callout tone="success" title="Account created">
              {createResult.message}
            </Callout>
            {createResult.setupLink && (
              <div className="res-form-group">
                <label className="res-label" htmlFor="setup-link">
                  Set-password link
                </label>
                <div className="res-cluster" style={{ flexWrap: 'nowrap' }}>
                  <input id="setup-link" className="res-input-field" readOnly value={createResult.setupLink} />
                  <Button
                    variant="outline"
                    onClick={() => {
                      navigator.clipboard?.writeText(createResult.setupLink);
                      toast.success('Link copied.');
                    }}
                  >
                    Copy
                  </Button>
                </div>
                <p className="res-helper-text">Valid for 72 hours. Share it only with the account owner.</p>
              </div>
            )}
          </div>
        ) : (
          <form id="create-account-form" onSubmit={createAccount} className="res-stack res-stack--sm">
            <div className="res-grid-2">
              <Input
                label="First name"
                required
                value={createForm.firstName}
                onChange={(e) => setCreateForm({ ...createForm, firstName: e.target.value })}
              />
              <Input
                label="Last name"
                required
                value={createForm.lastName}
                onChange={(e) => setCreateForm({ ...createForm, lastName: e.target.value })}
              />
            </div>
            <Input
              label="WMSU email"
              type="email"
              required
              placeholder="name@wmsu.edu.ph"
              value={createForm.email}
              onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
            />
            <div className="res-grid-2">
              <Select
                label="Role"
                value={createForm.role}
                onChange={(e) => setCreateForm({ ...createForm, role: e.target.value })}
                options={[
                  { value: 'user', label: 'Driver' },
                  { value: 'staff', label: 'Parking staff' },
                  { value: 'admin', label: 'Administrator' },
                ]}
              />
              {createForm.role !== 'user' && (
                <Select
                  label={createForm.role === 'staff' ? 'Assigned zone *' : 'Home zone'}
                  optional={createForm.role === 'admin'}
                  value={createForm.zoneId}
                  onChange={(e) => setCreateForm({ ...createForm, zoneId: e.target.value })}
                  options={[
                    { value: '', label: 'Choose a zone' },
                    ...zones.map((z) => ({ value: String(z.id), label: z.name })),
                  ]}
                />
              )}
            </div>
            <div className="res-grid-2">
              <Input
                label="ID number"
                value={createForm.idNumber}
                onChange={(e) => setCreateForm({ ...createForm, idNumber: e.target.value })}
              />
              <Input
                label="Phone"
                type="tel"
                value={createForm.phone}
                onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })}
              />
            </div>
            <Input
              label="College or office"
              value={createForm.college}
              onChange={(e) => setCreateForm({ ...createForm, college: e.target.value })}
            />
            <p className="res-helper-text" style={{ margin: 0 }}>
              They receive an email to set their own password. If email isn’t configured, you’ll get a link to share.
            </p>
          </form>
        )}
      </Modal>
    </div>
  );
};
