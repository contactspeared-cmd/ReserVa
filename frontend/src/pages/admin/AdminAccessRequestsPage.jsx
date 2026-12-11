import React, { useCallback, useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { useLiveRefresh } from '../../hooks/useLiveRefresh';
import { PageHeader } from '../../components/common/PageHeader';
import { Tabs } from '../../components/common/Tabs';
import { Table } from '../../components/common/Table';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { Callout } from '../../components/common/Callout';
import { Modal } from '../../components/common/Modal';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { Pagination } from '../../components/common/Pagination';
import { ErrorState, EmptyState } from '../../components/common/EmptyState';
import { formatDateTime, toCampusDateString } from '../../utils/format';

const PAGE_SIZE = 20;
const TYPE_LABEL = { student: 'Student', faculty: 'Faculty', staff: 'Non-teaching staff' };
const STATUS_LABEL = { pending: 'Waiting', approved: 'Approved', declined: 'Declined' };

export const AdminAccessRequestsPage = () => {
  const toast = useToast();
  const { refreshCounts } = useOutletContext() || {};
  const [status, setStatus] = useState('pending');
  const [search, setSearch] = useState('');
  const debounced = useDebouncedValue(search.trim(), 350);
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState([]);
  const [counts, setCounts] = useState({});
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const [detail, setDetail] = useState(null);
  const [declining, setDeclining] = useState(null);
  const [permitUntil, setPermitUntil] = useState('');
  const [isFaculty, setIsFaculty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState(null); // { setupLink, email }: only when email isn't set up

  const load = useCallback(
    async ({ quiet } = {}) => {
      if (!quiet) setIsLoading(true);
      try {
        setError(null);
        const res = await api.getAccessRequests({ status, search: debounced, page, pageSize: PAGE_SIZE });
        setRows(res.requests);
        setCounts(res.counts);
        setPagination(res.pagination);
      } catch (err) {
        setError(err.message);
      } finally {
        setIsLoading(false);
      }
    },
    [status, debounced, page]
  );
  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => setPage(1), [status, debounced]);
  useLiveRefresh(['notification:new'], () => load({ quiet: true }));

  const open = (r) => {
    setPermitUntil('');
    setIsFaculty(false);
    setDetail(r);
  };

  const act = async (fn) => {
    setBusy(true);
    try {
      const res = await fn();
      toast.success(res.message);
      setDetail(null);
      setDeclining(null);
      if (res.setupLink) setLink(res);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
      await load({ quiet: true });
      refreshCounts?.();
    }
  };

  const isStudent = detail?.applicantType === 'student';
  const columns = [
    {
      key: 'name',
      header: 'Person',
      render: (r) => (
        <div>
          <span className="res-cell-primary">{r.fullName}</span>
          <span className="res-cell-secondary">{r.email}</span>
        </div>
      ),
    },
    { key: 'type', header: 'Type', render: (r) => TYPE_LABEL[r.applicantType] },
    {
      key: 'reason',
      header: 'Reason',
      render: (r) => (
        <div>
          <span className="res-cell-primary">{r.reason}</span>
          {r.permittedBy && <span className="res-cell-secondary">Permitted by {r.permittedBy}</span>}
        </div>
      ),
    },
    { key: 'createdAt', header: 'Asked', render: (r) => formatDateTime(r.createdAt) },
    {
      key: 'status',
      header: 'Status',
      render: (r) => (
        <div>
          <span className="res-cell-primary">{STATUS_LABEL[r.status]}</span>
          {r.awaitingPassword && <span className="res-cell-secondary">No password yet</span>}
        </div>
      ),
    },
    {
      key: 'actions',
      header: '',
      label: 'Actions',
      align: 'right',
      render: (r) => (
        <Button size="sm" variant={r.status === 'pending' ? 'primary' : 'outline'} onClick={() => open(r)}>
          {r.status === 'pending' ? 'Review' : 'View'}
        </Button>
      ),
    },
  ];

  return (
    <div className="res-page">
      <PageHeader title="Access requests" description="People asking to park on campus. Nobody can sign in until you approve them." />
      <Tabs
        tabs={[
          { id: 'pending', label: 'Waiting', count: counts.pending || 0 },
          { id: 'approved', label: 'Approved', count: counts.approved || 0 },
          { id: 'declined', label: 'Declined', count: counts.declined || 0 },
        ]}
        activeTab={status}
        onChange={setStatus}
        label="Filter by decision"
      />
      <div className="res-filter-bar">
        <Input
          groupClassName="res-filter-bar__search res-form-group--flush"
          label="Search"
          type="search"
          leftIcon="search"
          placeholder="Name, email or ID number"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => load()} />
      ) : (
        <>
          <Table
            caption="Access requests"
            columns={columns}
            data={rows}
            isLoading={isLoading}
            keyExtractor={(r) => r.id}
            onRowClick={open}
            empty={
              <EmptyState
                icon="users"
                title={debounced ? 'No requests match' : status === 'pending' ? 'No requests waiting' : 'Nothing here yet'}
                description={status === 'declined' ? 'Declined requests are deleted after 30 days.' : 'New requests appear here as people ask to park.'}
              />
            }
          />
          <Pagination currentPage={page} totalPages={pagination.totalPages} total={pagination.total} pageSize={PAGE_SIZE} noun="request" onPageChange={setPage} />
        </>
      )}

      <Modal
        isOpen={Boolean(detail) && !declining}
        onClose={() => setDetail(null)}
        maxWidth="sm"
        title={detail?.fullName}
        subtitle={detail && TYPE_LABEL[detail.applicantType]}
        footer={
          detail?.status === 'pending' ? (
            <>
              <Button variant="outline" disabled={busy} onClick={() => setDeclining(detail)}>Decline</Button>
              <Button
                isLoading={busy}
                disabled={isStudent && !permitUntil}
                onClick={() => act(() => api.approveAccess(detail.id, { ...(permitUntil ? { permitUntil } : {}), isFaculty }))}
              >
                Approve
              </Button>
            </>
          ) : detail?.awaitingPassword ? (
            <Button isLoading={busy} onClick={() => act(() => api.resendAccessLink(detail.id))}>Send the link again</Button>
          ) : undefined
        }
      >
        {detail && (
          <div className="res-stack res-stack--sm">
            <dl className="res-dl">
              <div className="res-dl__row"><dt>Email</dt><dd>{detail.email}</dd></div>
              <div className="res-dl__row"><dt>Phone</dt><dd><a href={`tel:${detail.phone}`}>{detail.phone}</a></dd></div>
              <div className="res-dl__row"><dt>ID number</dt><dd>{detail.idNumber}</dd></div>
              {detail.college && <div className="res-dl__row"><dt>College</dt><dd>{detail.college}</dd></div>}
              {detail.permittedBy && <div className="res-dl__row"><dt>Permitted by</dt><dd>{detail.permittedBy}</dd></div>}
              {detail.decidedAt && (
                <div className="res-dl__row">
                  <dt>{STATUS_LABEL[detail.status]}</dt>
                  <dd>{formatDateTime(detail.decidedAt)}{detail.decidedByName ? ` by ${detail.decidedByName}` : ''}</dd>
                </div>
              )}
            </dl>
            <Callout tone="info" title="Why they need to park">{detail.reason}</Callout>
            {detail.declineReason && <Callout tone="danger" title="Why it was declined">{detail.declineReason}</Callout>}
            {detail.status === 'pending' && isStudent && (
              <>
                <p className="res-text-sm">Check with {detail.permittedBy} before approving.</p>
                <Input
                  label="Permission ends on"
                  type="date"
                  required
                  min={toCampusDateString()}
                  value={permitUntil}
                  onChange={(e) => setPermitUntil(e.target.value)}
                  helperText="Usually the end of the semester. You can renew it later in Accounts."
                />
              </>
            )}
            {detail.status === 'pending' && detail.applicantType === 'faculty' && (
              <label className="res-checkbox">
                <input type="checkbox" checked={isFaculty} onChange={(e) => setIsFaculty(e.target.checked)} />
                Also allow faculty parking until campus closes
              </label>
            )}
          </div>
        )}
      </Modal>

      <ConfirmModal
        isOpen={Boolean(declining)}
        onClose={() => setDeclining(null)}
        onConfirm={(reason) => act(() => api.declineAccess(declining.id, reason))}
        isLoading={busy}
        variant="danger"
        title={`Decline ${declining?.fullName}?`}
        message="They can send a new request later."
        reasonLabel="Reason (they’ll be emailed this)"
        reasonRequired
        confirmLabel="Decline"
      />

      <Modal
        isOpen={Boolean(link)}
        onClose={() => setLink(null)}
        maxWidth="sm"
        title="Send this link yourself"
        footer={<Button onClick={() => setLink(null)}>Done</Button>}
      >
        {link && (
          <div className="res-stack res-stack--sm">
            <Callout tone="warning" title={`Only send it to ${link.email}`}>
              Email isn’t set up yet. Receiving this link in that inbox is what proves they’re really from WMSU, so don’t send it by chat or text.
            </Callout>
            <Input label="Set-password link" readOnly value={link.setupLink} onFocus={(e) => e.target.select()} />
            <Button
              variant="outline"
              icon="copy"
              onClick={() =>
                navigator.clipboard
                  ?.writeText(link.setupLink)
                  .then(() => toast.success('Link copied.'))
                  .catch(() => toast.error('Couldn’t copy. Select the link instead.'))
              }
            >
              Copy link
            </Button>
          </div>
        )}
      </Modal>
    </div>
  );
};
