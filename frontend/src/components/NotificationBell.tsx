import React, { useState, useEffect, useRef } from 'react';
import { Bell, CheckCheck, Clock } from 'lucide-react';
import { api } from '../lib/api';
import { getSocket } from '../lib/socket';
import { formatRelativeTime } from '../lib/format';
import { playTokenAlertChime, shouldFireTokenAlert, showBrowserNotification } from '../lib/alertSound';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { AppNotification } from '../types';

export const NotificationBell: React.FC = () => {
  const { user } = useAuth();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AppNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const ref = useRef<HTMLDivElement>(null);

  const loadNotifications = async () => {
    if (!user) return;
    try {
      const res = await api.get('/notifications');
      setItems(res.data.data.notifications || []);
      setUnread(res.data.data.unreadCount || 0);
    } catch {
      // ignore silently
    }
  };

  useEffect(() => {
    loadNotifications();
  }, [user?._id]);

  useEffect(() => {
    if (!user) return;
    const socket = getSocket();
    const handler = (notif: AppNotification) => {
      setItems((prev) => [notif, ...prev].slice(0, 30));
      setUnread((c) => c + 1);
      if (notif.type === 'turn') {
        if (shouldFireTokenAlert(notif.appointmentId, 'your_turn')) {
          playTokenAlertChime('your_turn');
          showBrowserNotification(notif.title, notif.message);
          toast.success(notif.title, notif.message, 8000);
        }
      } else if (notif.type === 'upcoming') {
        if (shouldFireTokenAlert(notif.appointmentId, 'one_away')) {
          playTokenAlertChime('one_away');
          showBrowserNotification(notif.title, notif.message);
          toast.warning(notif.title, notif.message, 8000);
        }
      } else {
        toast.info(notif.title, notif.message);
      }
    };
    socket.on('notification:new', handler);
    return () => {
      socket.off('notification:new', handler);
    };
  }, [user?._id, toast]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const markAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnread(0);
    } catch {
      // ignore
    }
  };

  if (!user) return null;

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:border-medical-300 hover:bg-medical-50 hover:text-medical-600"
        aria-label="Notifications"
      >
        <Bell className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-care-600 px-1 text-[10px] font-bold text-white shadow">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl sm:w-96 animate-slide-up z-50">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <span className="text-sm font-bold text-slate-900">Notifications</span>
            {unread > 0 && (
              <button
                onClick={markAllRead}
                className="inline-flex items-center gap-1 text-xs font-semibold text-medical-600 hover:text-medical-700"
              >
                <CheckCheck className="h-3.5 w-3.5" /> Mark all read
              </button>
            )}
          </div>
          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
            {items.length === 0 ? (
              <div className="px-4 py-8 text-center text-sm text-slate-500">No notifications yet.</div>
            ) : (
              items.map((n) => (
                <div
                  key={n.notificationId}
                  className={`px-4 py-3 transition ${
                    n.isRead
                      ? 'bg-white'
                      : n.type === 'turn'
                        ? 'bg-care-50'
                        : n.type === 'upcoming'
                          ? 'bg-amber-50'
                          : 'bg-medical-50/60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-bold text-slate-900">{n.title}</p>
                    <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-slate-400">
                      <Clock className="h-3 w-3" />
                      {formatRelativeTime(n.createdAt)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600">{n.message}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
