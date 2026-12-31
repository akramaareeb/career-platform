import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Bell, CheckCheck } from 'lucide-react';
import api, { apiError } from '../../services/api';
import { Alert, PageHeader } from '../../components/common/ui';

export default function Notifications() {
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/notifications');
      const list = data.notifications || [];
      setItems(list);
      setUnread(data.unread ?? list.filter((n) => !n.isRead).length);
    } catch (e) { setError(apiError(e, 'Could not load your notifications.')); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function markRead(item) {
    if (item.isRead) return;
    setItems((ns) => ns.map((n) => (n._id === item._id ? { ...n, isRead: true } : n)));
    setUnread((u) => Math.max(0, u - 1));
    try { await api.patch(`/notifications/${item._id}/read`); }
    catch (e) { setError(apiError(e, 'Could not mark that as read.')); load(); }
  }

  async function readAll() {
    setBusy(true); setError('');
    try {
      await api.post('/notifications/read-all');
      setItems((ns) => ns.map((n) => ({ ...n, isRead: true })));
      setUnread(0);
    } catch (e) { setError(apiError(e, 'Could not mark all as read.')); }
    finally { setBusy(false); }
  }

  function open(item) {
    markRead(item);
    if (!item.link) return;
    if (item.link.startsWith('/')) navigate(item.link);
    else window.open(item.link, '_blank', 'noreferrer');
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageHeader
          title="Notifications"
          subtitle={unread > 0 ? `You have ${unread} unread notification${unread === 1 ? '' : 's'}.` : 'You are all caught up.'}
        />
        {unread > 0 && (
          <button type="button" onClick={readAll} disabled={busy} className="btn-secondary mt-1">
            <CheckCheck size={15} /> {busy ? 'Marking…' : 'Mark all read'}
          </button>
        )}
      </div>

      <Alert>{error}</Alert>

      {loading ? (
        <p className="mt-4 text-slate2">Loading notifications…</p>
      ) : items.length === 0 ? (
        <div className="card mt-4 text-center">
          <Bell size={28} className="mx-auto text-slate2" />
          <p className="mt-3 font-semibold text-navy">No notifications yet</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate2">
            Application updates and platform news will appear here.
          </p>
          <Link to="/jobs" className="btn-primary mt-4">Browse jobs</Link>
        </div>
      ) : (
        <ul className="mt-4 space-y-3">
          {items.map((item) => (
            <li key={item._id}
              className={`card !p-5 ${item.isRead ? '' : 'border-teal/50 bg-mint/40'}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 font-bold text-navy">
                    {item.title}
                    {!item.isRead && <span className="badge bg-teal text-white">New</span>}
                    {item.type && <span className="badge bg-warm capitalize text-slate2">{String(item.type).replace(/[_-]/g, ' ')}</span>}
                  </p>
                  {item.message && <p className="mt-1 text-sm text-charcoal">{item.message}</p>}
                  {item.createdAt && (
                    <p className="mt-1.5 text-[13px] text-slate2">
                      {new Date(item.createdAt).toLocaleString()}
                    </p>
                  )}
                </div>
                {!item.isRead && <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-teal" aria-label="Unread" />}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {item.link && (
                  <button type="button" onClick={() => open(item)} className="btn-teal !px-3.5 !py-1.5 !text-[13px]">
                    Open <ArrowRight size={13} />
                  </button>
                )}
                {!item.isRead && (
                  <button type="button" onClick={() => markRead(item)} className="btn-secondary !px-3.5 !py-1.5 !text-[13px]">
                    Mark as read
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
