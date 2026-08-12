import { useEffect, useRef, useState, useCallback } from 'react';
import {
  listNotificationsRequest,
  getUnreadCountRequest,
  markNotificationReadRequest,
  markAllNotificationsReadRequest,
} from '../../api/notification.api';

// How often to silently re-check the unread count. A short interval
// keeps the badge feeling "live" without needing websockets for this
// milestone - see the chat writeup for how this would evolve at scale.
const POLL_INTERVAL_MS = 20000;

export default function NotificationBell() {
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const containerRef = useRef(null);

  const refreshCount = useCallback(async () => {
    try {
      const res = await getUnreadCountRequest();
      setUnreadCount(res.data.count);
    } catch {
      // Silent - a failed badge refresh shouldn't interrupt the user.
    }
  }, []);

  useEffect(() => {
    refreshCount();
    const interval = setInterval(refreshCount, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [refreshCount]);

  useEffect(() => {
    function handleClickOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const openDropdown = async () => {
    setIsOpen((v) => !v);
    if (!isOpen) {
      setIsLoading(true);
      try {
        const res = await listNotificationsRequest({ limit: 10 });
        setNotifications(res.data.notifications);
      } finally {
        setIsLoading(false);
      }
    }
  };

  const handleMarkRead = async (id) => {
    await markNotificationReadRequest(id);
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    refreshCount();
  };

  const handleMarkAllRead = async () => {
    await markAllNotificationsReadRequest();
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnreadCount(0);
  };

  return (
    <div className="notification-bell" ref={containerRef}>
      <button className="bell-button" onClick={openDropdown} aria-label="Notifications">
        🔔
        {unreadCount > 0 && <span className="bell-badge">{unreadCount > 9 ? '9+' : unreadCount}</span>}
      </button>

      {isOpen && (
        <div className="notification-dropdown">
          <div className="notification-dropdown-header">
            <span>Notifications</span>
            {unreadCount > 0 && (
              <button className="link-button" onClick={handleMarkAllRead}>Mark all read</button>
            )}
          </div>

          {isLoading && <div className="notification-empty">Loading...</div>}
          {!isLoading && notifications.length === 0 && (
            <div className="notification-empty">No notifications yet.</div>
          )}

          <div className="notification-list">
            {notifications.map((n) => (
              <button
                key={n.id}
                className={`notification-item ${n.is_read ? '' : 'notification-unread'}`}
                onClick={() => !n.is_read && handleMarkRead(n.id)}
              >
                <div className="notification-item-title">{n.title}</div>
                {n.message && <div className="notification-item-message">{n.message}</div>}
                <div className="notification-item-time">{new Date(n.created_at).toLocaleString()}</div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
