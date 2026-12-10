import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useLiveRefresh } from '../../hooks/useLiveRefresh';
import { PageHeader } from '../../components/common/PageHeader';
import { Button } from '../../components/common/Button';
import { Tabs } from '../../components/common/Tabs';
import { Icon } from '../../components/common/Icon';
import { Pagination } from '../../components/common/Pagination';
import { EmptyState, ErrorState } from '../../components/common/EmptyState';
import { SkeletonRows } from '../../components/common/Skeleton';
import { formatDateTime, formatRelative } from '../../utils/format';
import { notificationTarget, NOTIFICATION_ICON } from '../../utils/notifications';

const PAGE_SIZE = 20;

export const NotificationsPage = () => {
  const toast = useToast();
  const navigate = useNavigate();
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      setData(await api.getNotifications({ page, pageSize: PAGE_SIZE, unread: filter === 'unread' ? 'true' : undefined }));
    } catch (err) {
      setError(err.message);
    }
  }, [page, filter]);

  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => setPage(1), [filter]);
  useLiveRefresh(['notification:new'], load);

  const act = async (fn, msg) => {
    try {
      const res = await fn();
      if (msg || res?.message) toast.success(msg || res.message);
      await load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const open = async (n) => {
    if (!n.isRead) await api.markNotificationRead(n.id).catch(() => {});
    const to = notificationTarget(n);
    if (to) navigate(to);
    else load();
  };

  const items = data?.notifications || [];

  return (
    <div className="res-page" style={{ maxWidth: 760 }}>
      <PageHeader
        title="Notifications"
        description="Booking confirmations, reminders, waitlist offers and vehicle checks."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => act(() => api.markAllNotificationsRead(), 'All marked as read.')} disabled={!data?.unreadCount}>
              Mark all as read
            </Button>
            <Button variant="ghost" size="sm" icon="trash" onClick={() => act(() => api.clearReadNotifications())}>
              Clear read
            </Button>
          </>
        }
      />
      <Tabs
        tabs={[
          { id: 'all', label: 'All' },
          { id: 'unread', label: 'Unread', count: data?.unreadCount },
        ]}
        activeTab={filter}
        onChange={setFilter}
        label="Filter notifications"
      />

      {error && !data ? (
        <ErrorState message={error} onRetry={load} />
      ) : !data ? (
        <SkeletonRows rows={5} height={64} />
      ) : items.length === 0 ? (
        <EmptyState bordered icon="bell" title={filter === 'unread' ? 'Nothing unread' : 'No notifications yet'} description="We’ll let you know about bookings, reminders and vehicle checks here." />
      ) : (
        <>
          <ul className="res-booking-list">
            {items.map((n) => (
              <li key={n.id} className={`res-notice ${n.isRead ? '' : 'res-notice--unread'}`}>
                <span className="res-notice__icon" aria-hidden="true">
                  <Icon name={NOTIFICATION_ICON[n.type] || 'bell'} size={18} />
                </span>
                <button type="button" className="res-notice__body" onClick={() => open(n)}>
                  <span className="res-cell-primary">
                    {!n.isRead && <span className="sr-only">Unread: </span>}
                    {n.title}
                  </span>
                  <span className="res-text-sm res-text-muted">{n.message}</span>
                  <span className="res-cell-secondary" title={formatDateTime(n.createdAt)}>
                    {formatRelative(n.createdAt)}
                  </span>
                </button>
                <Button size="sm" variant="ghost" icon="close" aria-label="Remove notification" onClick={() => act(() => api.deleteNotification(n.id), 'Removed.')} />
              </li>
            ))}
          </ul>
          <Pagination currentPage={page} totalPages={data.pagination?.totalPages || 1} total={data.pagination?.total} pageSize={PAGE_SIZE} noun="notification" onPageChange={setPage} />
        </>
      )}
    </div>
  );
};
