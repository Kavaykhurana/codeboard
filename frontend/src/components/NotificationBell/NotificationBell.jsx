import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useNotifications } from '../../context/NotificationContext';
import styles from './NotificationBell.module.css';

const TYPE_LABELS = {
  review_assigned: 'assigned you as reviewer',
  comment_added: 'left a comment',
  comment_replied: 'replied to a thread',
  thread_resolved: 'resolved a thread',
  verdict_submitted: 'submitted a verdict',
  status_changed: 'changed review status'
};

function relativeTime(value) {
  const date = new Date(value);
  const diff = Date.now() - date.getTime();
  const minutes = Math.max(1, Math.floor(diff / 60000));
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

function BellIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.icon}>
      <path d="M15.5 18a3.5 3.5 0 0 1-7 0" />
      <path d="M18 9.7V13l1.7 3H4.3L6 13V9.7a6 6 0 0 1 12 0Z" />
    </svg>
  );
}

export default function NotificationBell() {
  const navigate = useNavigate();
  const { notifications, unreadCount, markRead, markAllRead } = useNotifications();
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    function handleClick(event) {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        setOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  async function openNotification(notification) {
    if (!notification.read) {
      await markRead(notification.id);
    }
    setOpen(false);
    navigate(`/snippets/${notification.snippet_id}`);
  }

  return (
    <div className={styles.root} ref={rootRef}>
      <button
        className={styles.bellButton}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label="Open notifications"
      >
        <BellIcon />
        {unreadCount > 0 && <span className={styles.badge}>{unreadCount}</span>}
      </button>

      {open && (
        <div className={styles.dropdown}>
          <div className={styles.dropdownHeader}>
            <strong>Notifications</strong>
            <button type="button" onClick={markAllRead} disabled={unreadCount === 0}>
              Mark all read
            </button>
          </div>

          <div className={styles.list}>
            {notifications.slice(0, 10).length === 0 ? (
              <div className={styles.empty}>No notifications yet.</div>
            ) : (
              notifications.slice(0, 10).map((notification) => (
                <button
                  key={notification.id}
                  type="button"
                  className={`${styles.item} ${notification.read ? '' : styles.unread}`}
                  onClick={() => openNotification(notification)}
                >
                  <span>
                    <strong>@{notification.actor_username || 'Someone'}</strong>{' '}
                    {TYPE_LABELS[notification.type] || notification.type}
                  </span>
                  <span className={styles.snippet}>{notification.snippet_title || 'Snippet'}</span>
                  <span className={styles.time}>{relativeTime(notification.created_at)}</span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

