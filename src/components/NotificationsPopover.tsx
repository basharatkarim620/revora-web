import { useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import type { UserNotification } from '../types/database';
import { formatDateTime } from '../lib/format';

export function NotificationsPopover() {
  const { user, unreadCount, refreshUnreadCount } = useAuth();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<UserNotification[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const navigate = useNavigate();

  const loadNotifications = async () => {
    if (!user?.id) return;
    setLoading(true);
    setError('');
    const { data, error: fetchErr } = await supabase
      .from('user_notifications')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(20);

    if (fetchErr) {
      setError(fetchErr.message);
    } else {
      setItems((data || []) as UserNotification[]);
    }
    setLoading(false);
  };

  useEffect(() => {
    if (!open) return;
    void loadNotifications();
    const onOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const markRead = async (notif: UserNotification) => {
    if (!notif.is_read) {
      await supabase.rpc('mark_notification_read', { p_notification_id: notif.id });
      setItems((prev) =>
        prev.map((n) => (n.id === notif.id ? { ...n, is_read: true } : n))
      );
      await refreshUnreadCount();
    }

    const dest = (notif.destination || '').toLowerCase();
    setOpen(false);
    if (dest.includes('wallet')) {
      navigate('/wallet');
    } else if (dest.includes('tournament') && notif.entity_id) {
      navigate(`/tournaments/${notif.entity_id}`);
    } else if (dest.includes('championship')) {
      navigate('/championships');
    } else if (dest.includes('profile')) {
      navigate('/profile');
    }
  };

  const markAllRead = async () => {
    await supabase.rpc('mark_all_notifications_read');
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
    await refreshUnreadCount();
  };

  if (!user) return null;

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Notifications"
        className="relative p-2 rounded-control text-ink-secondary hover:text-ink hover:bg-elevated transition-colors"
      >
        <Bell className="w-[18px] h-[18px]" />
        {unreadCount > 0 && (
          <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-accent text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed sm:absolute right-3 left-3 sm:left-auto sm:right-0 top-16 sm:top-full sm:mt-2 sm:w-80 bg-surface border border-line rounded-card z-50 overflow-hidden">
          <div className="px-4 py-3 border-b border-line flex items-center justify-between">
            <span className="text-sm font-semibold text-ink">Notifications</span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="inline-flex items-center gap-1 text-xs text-accent hover:text-accent-hover font-medium"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-line">
            {loading && (
              <div className="px-4 py-8 text-center text-xs text-ink-muted">
                Loading notifications…
              </div>
            )}
            {!loading && error && (
              <div className="px-4 py-6 text-center text-xs text-status-danger">{error}</div>
            )}
            {!loading && !error && items.length === 0 && (
              <div className="px-4 py-8 text-center text-xs text-ink-muted">
                No notifications yet.
              </div>
            )}
            {!loading &&
              !error &&
              items.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => void markRead(n)}
                  className={`w-full text-left px-4 py-3 hover:bg-elevated/70 transition-colors ${
                    !n.is_read ? 'bg-accent/5' : ''
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <span
                      className={`mt-1.5 w-1.5 h-1.5 rounded-full shrink-0 ${
                        !n.is_read ? 'bg-accent' : 'bg-transparent'
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-ink line-clamp-1">{n.title}</p>
                      <p className="mt-0.5 text-xs text-ink-secondary line-clamp-2 leading-relaxed">
                        {n.body}
                      </p>
                      <p className="mt-1 text-[11px] text-ink-muted">
                        {formatDateTime(n.created_at)}
                      </p>
                    </div>
                  </div>
                </button>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
