import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Icon } from '../common/Icon';
import { formatRelative } from '../../utils/format';
import { notificationTarget, NOTIFICATION_ICON } from '../../utils/notifications';

export const NotificationBell = () => {
  const { user, socket } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const res = await api.getNotifications({ pageSize: 8 });
      setItems(res.notifications || []);
      setUnread(res.unreadCount || 0);
    } catch {
      /* the bell stays quiet on failure; the notifications page shows errors */
    }
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!socket) return undefined;
    const onNew = (n) => {
      if (n?.title) toast.info(n.title);
      load();
    };
    socket.on('notification:new', onNew);
    return () => socket.off('notification:new', onNew);
  }, [socket, load, toast]);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const openItem = async (n) => {
    setOpen(false);
    if (!n.isRead) {
      api.markNotificationRead(n.id).catch(() => {});
      setItems((list) => list.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)));
      setUnread((c) => Math.max(0, c - 1));
    }
    const to = notificationTarget(n);
    if (to) navigate(to);
  };

  const markAll = async () => {
    try {
      await api.markAllNotificationsRead();
      setItems((list) => list.map((x) => ({ ...x, isRead: true })));
      setUnread(0);
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button
        type="button"
        className="res-btn res-btn--ghost res-btn--icon"
        aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((v) => !v)}
        style={{ position: 'relative' }}
      >
        <Icon name="bell" size={19} />
        {unread > 0 && <span className="res-bell__count" aria-hidden="true">{unread > 9 ? '9+' : unread}</span>}
      </button>

      {open && (
        <div className="res-menu res-bell__panel" role="dialog" aria-label="Notifications">
          <div className="res-cluster res-cluster--between res-menu__header">
            <strong>Notifications</strong>
            {unread > 0 && (
              <button type="button" className="res-link-button res-text-xs" onClick={markAll}>
                Mark all as read
              </button>
            )}
          </div>
          {items.length === 0 ? (
            <p className="res-text-sm res-text-muted" style={{ padding: 'var(--space-4) var(--space-3)' }}>
              You’re all caught up.
            </p>
          ) : (
            <ul style={{ listStyle: 'none', maxHeight: 360, overflowY: 'auto' }}>
              {items.map((n) => (
                <li key={n.id}>
                  <button type="button" className={`res-menu__item res-bell__item ${n.isRead ? '' : 'res-bell__item--unread'}`} onClick={() => openItem(n)}>
                    <Icon name={NOTIFICATION_ICON[n.type] || 'bell'} size={16} />
                    <span style={{ minWidth: 0 }}>
                      <span className="res-cell-primary">{n.title}</span>
                      <span className="res-cell-secondary" style={{ whiteSpace: 'normal' }}>{n.message}</span>
                      <span className="res-cell-secondary">{formatRelative(n.createdAt)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="res-menu__sep" />
          <Link to="/notifications" className="res-menu__item" onClick={() => setOpen(false)}>
            See all notifications
          </Link>
        </div>
      )}
    </div>
  );
};
