import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Icon } from '../common/Icon';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';

const parseNotificationData = (raw) => {
  if (!raw) return null;
  try {
    return typeof raw === 'string' ? JSON.parse(raw) : raw;
  } catch {
    return null;
  }
};

const formatWhen = (iso) =>
  new Date(iso).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

const pad = (n) => String(n).padStart(2, '0');

export const NotificationBell = () => {
  const { user, socket } = useAuth();
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [confirmNotification, setConfirmNotification] = useState(null);
  const containerRef = useRef(null);

  const loadNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const res = await api.getNotifications();
      setNotifications(res.notifications || []);
      setUnreadCount(res.unreadCount || 0);
    } catch (err) {
      console.warn('Failed to load notifications:', err.message);
    }
  }, [user]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    if (!socket) return;

    const handleNewNotification = (notification) => {
      if (!notification?.id) return;
      setNotifications((prev) => [notification, ...prev.filter((n) => n.id !== notification.id)].slice(0, 30));
      setUnreadCount((count) => count + 1);
    };

    socket.on('notification:new', handleNewNotification);
    return () => socket.off('notification:new', handleNewNotification);
  }, [socket]);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) setIsOpen(false);
    };
    const handleEscape = (e) => {
      if (e.key === 'Escape') setIsOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen]);

  if (!user) return null;

  const markReadLocally = (notificationId) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === notificationId ? { ...n, isRead: true } : n))
    );
    setUnreadCount((count) => Math.max(0, count - 1));
  };

  const handleNotificationClick = (notification) => {
    if (!notification.isRead) {
      markReadLocally(notification.id);
      api.markNotificationRead(notification.id).catch(() => {});
    }

    const data = parseNotificationData(notification.data);
    if (notification.type === 'waitlist_slot_available' && data) {
      setIsOpen(false);
      setConfirmNotification({ notification, data });
    }
  };

  const handleMarkAllRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    try {
      await api.markAllNotificationsRead();
    } catch (err) {
      console.warn('Failed to mark notifications read:', err.message);
    }
  };

  const handleContinueBooking = () => {
    if (!confirmNotification) return;
    const { data } = confirmNotification;
    const start = new Date(data.startTime);
    const end = new Date(data.endTime);

    const date = `${start.getFullYear()}-${pad(start.getMonth() + 1)}-${pad(start.getDate())}`;
    const startTime = `${pad(start.getHours())}:${pad(start.getMinutes())}`;
    const duration = Math.max(1, Math.round((end.getTime() - start.getTime()) / (60 * 60 * 1000)));

    setConfirmNotification(null);
    navigate(
      `/reserve?zoneId=${data.zoneId ?? ''}&slotId=${data.slotId ?? ''}&date=${date}&startTime=${startTime}&duration=${duration}`
    );
  };

  return (
    <div ref={containerRef} style={{ position: 'relative' }}>
      <button
        type="button"
        aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'}
        aria-haspopup="true"
        aria-expanded={isOpen}
        title="Notifications"
        onClick={() => setIsOpen((open) => !open)}
        style={{
          position: 'relative',
          width: 36,
          height: 36,
          borderRadius: '50%',
          border: '1px solid var(--color-border)',
          background: 'var(--color-surface)',
          color: 'var(--color-text)',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name="bell" size={18} />
        {unreadCount > 0 && (
          <span
            style={{
              position: 'absolute',
              top: -4,
              right: -4,
              minWidth: 16,
              height: 16,
              borderRadius: '999px',
              background: 'var(--color-primary)',
              color: '#fff',
              fontSize: '10px',
              fontWeight: 800,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '0 4px',
            }}
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label="Notifications"
          style={{
            position: 'absolute',
            right: 0,
            top: 'calc(100% + 8px)',
            width: 'min(340px, calc(100vw - 32px))',
            background: 'var(--color-surface)',
            border: '1px solid var(--color-border)',
            borderRadius: '12px',
            boxShadow: 'var(--shadow-lg)',
            zIndex: 200,
            overflow: 'hidden',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px', borderBottom: '1px solid var(--color-border-light)' }}>
            <span style={{ fontSize: '13px', fontWeight: 800, color: 'var(--color-text)' }}>Notifications</span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                style={{ border: 'none', background: 'transparent', color: 'var(--color-primary)', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}
              >
                Mark all read
              </button>
            )}
          </div>

          <div style={{ maxHeight: '360px', overflowY: 'auto' }}>
            {notifications.length === 0 ? (
              <div style={{ padding: '28px 16px', textAlign: 'center', fontSize: '12px', color: 'var(--color-text-muted)' }}>
                No notifications yet.
              </div>
            ) : (
              notifications.map((notification) => (
                <button
                  key={notification.id}
                  type="button"
                  onClick={() => handleNotificationClick(notification)}
                  style={{
                    display: 'block',
                    width: '100%',
                    textAlign: 'left',
                    padding: '12px 14px',
                    border: 'none',
                    borderBottom: '1px solid var(--color-border-light)',
                    background: notification.isRead ? 'transparent' : 'var(--color-primary-tint)',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                    <div style={{ marginTop: '1px', color: notification.isRead ? 'var(--color-text-muted)' : 'var(--color-primary)' }}>
                      <Icon name={notification.type === 'waitlist_slot_available' ? 'ticket' : 'bell'} size={16} />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <span style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: 'var(--color-text)' }}>
                        {notification.title}
                      </span>
                      <span style={{ display: 'block', fontSize: '11px', color: 'var(--color-text-muted)', marginTop: '2px', lineHeight: 1.4 }}>
                        {notification.message}
                      </span>
                      <span style={{ display: 'block', fontSize: '10px', color: 'var(--color-text-muted)', marginTop: '4px' }}>
                        {formatWhen(notification.createdAt)}
                      </span>
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}

      <Modal
        isOpen={!!confirmNotification}
        onClose={() => setConfirmNotification(null)}
        title="A slot is available!"
        subtitle="Your pre-booked parking window can now be booked"
        maxWidth="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmNotification(null)}>
              Not Now
            </Button>
            <Button variant="primary" icon="check" onClick={handleContinueBooking}>
              Continue to Book
            </Button>
          </>
        }
      >
        {confirmNotification && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '13px', color: 'var(--color-text)' }}>
            <p style={{ margin: 0, color: 'var(--color-text-muted)', lineHeight: 1.5 }}>
              Do you want to continue and fully book this slot? It will be held for you only while you complete the
              booking flow.
            </p>
            <div style={{ borderRadius: '10px', border: '1px solid var(--color-border)', background: 'var(--color-background)', padding: '12px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--color-text-muted)' }}>Slot:</span>
                <span style={{ fontWeight: 800 }}>{confirmNotification.data.slotNumber}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--color-text-muted)' }}>Zone:</span>
                <span style={{ fontWeight: 600 }}>{confirmNotification.data.zoneName || 'Campus Parking'}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--color-text-muted)' }}>Vehicle:</span>
                <span style={{ fontWeight: 600 }}>{confirmNotification.data.plateNumber}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--color-text-muted)' }}>Window:</span>
                <span style={{ fontWeight: 600 }}>
                  {new Date(confirmNotification.data.startTime).toLocaleString([], {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}{' '}
                  –{' '}
                  {new Date(confirmNotification.data.endTime).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
