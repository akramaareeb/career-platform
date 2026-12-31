import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Bell, Compass, Menu, Moon, Sun, X } from 'lucide-react';
import { Avatar } from '../common/ui';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';

const linkClass = ({ isActive }) =>
  `text-sm font-medium transition ${isActive ? 'font-semibold text-teal' : 'text-charcoal hover:text-teal'}`;

const pillClass = ({ isActive }) =>
  `shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-medium transition ${
    isActive ? 'bg-navy font-semibold text-white' : 'text-charcoal hover:bg-mint hover:text-teal'}`;

export default function AppLayout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));

  function toggleDark() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
    try { localStorage.setItem('cp-theme', next ? 'dark' : 'light'); } catch { /* private mode */ }
  }

  const themeButton = (
    <button
      type="button"
      onClick={toggleDark}
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-pressed={dark}
      className="theme-toggle"
    >
      {dark ? <Sun size={17} /> : <Moon size={17} />}
      <span>{dark ? 'Light' : 'Dark'}</span>
    </button>
  );
  const [unread, setUnread] = useState(0);
  const navigate = useNavigate();
  const location = useLocation();

  const isAdmin = Boolean(user?.isAdmin) || user?.role === 'ADMIN';
  const isEmployer = user?.role === 'EMPLOYER' || user?.role === 'ADMIN' || isAdmin;

  // Unread notification badge — refreshed on every route change.
  useEffect(() => {
    if (!user) { setUnread(0); return undefined; }
    let cancelled = false;
    api.get('/notifications')
      .then(({ data }) => {
        if (!cancelled) {
          setUnread(data.unread ?? (data.notifications || []).filter((n) => !n.isRead).length);
        }
      })
      .catch(() => { if (!cancelled) setUnread(0); });
    return () => { cancelled = true; };
  }, [user, location.pathname]);

  async function handleLogout() {
    await logout();
    setOpen(false);
    navigate('/');
  }

  const guestLinks = [['/', 'Home'], ['/about', 'About'], ['/how-it-works', 'How It Works']];
  const appLinks = user ? [
    ['/dashboard', 'Dashboard'],
    ['/resume', 'Resume'],
    ['/jobs', 'Jobs'],
    ['/roadmap', 'Roadmap'],
    ['/interview', 'Interview'],
    ['/mentor', 'Mentor'],
    ['/challenge', 'Challenge'],
    ['/assessment', 'Assessment'],
    ['/profile', 'Profile'],
    ['/settings', 'Settings'],
    ...(isEmployer ? [['/employer', 'Employer']] : []),
    ...(isAdmin ? [['/admin', 'Admin']] : []),
  ] : [];

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-line bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to={user ? '/dashboard' : '/'} className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy text-white">
              <Compass size={19} />
            </span>
            <span className="leading-tight">
              <span className="block font-bold text-navy">Career Platform</span>
              <span className="block text-[11px] text-slate2">For IT freshers</span>
            </span>
          </Link>
          <nav className="hidden items-center gap-7 md:flex">
            {!user && guestLinks.map(([to, label]) => (
              <NavLink key={to} to={to} className={linkClass}>{label}</NavLink>
            ))}
            {themeButton}
            {user ? (
              <>
                <span className="flex items-center gap-2 text-sm font-semibold text-navy"><Avatar name={user.name} size="h-8 w-8 text-xs" />{user.name?.split(' ')[0]}</span>
                <button type="button" onClick={handleLogout} className="btn-secondary !px-4 !py-2">Log out</button>
              </>
            ) : (
              <>
                <Link to="/login" className="text-sm font-semibold text-navy hover:text-teal">Log in</Link>
                <Link to="/register" className="btn-primary !px-4 !py-2">Create free account</Link>
              </>
            )}
          </nav>
          <span className="flex items-center gap-2 md:hidden">
            {themeButton}
            <button type="button" onClick={() => setOpen(!open)} aria-label="Menu">
              {open ? <X size={24} /> : <Menu size={24} />}
            </button>
          </span>
        </div>

        {user && (
          <nav aria-label="Career tools" className="border-t border-line bg-warm/70">
            <div className="mx-auto flex max-w-6xl items-center gap-1 overflow-x-auto px-4 py-2 sm:px-6">
              {appLinks.map(([to, label]) => (
                <NavLink key={to} to={to} className={pillClass}>{label}</NavLink>
              ))}
              <NavLink to="/notifications" className={pillClass}>
                {({ isActive }) => (
                  <span className="inline-flex items-center gap-1.5">
                    <Bell size={14} /> Notifications
                    {unread > 0 && (
                      <span className={`rounded-full px-1.5 py-px text-[10px] font-bold leading-tight ${
                        isActive ? 'bg-white text-navy' : 'bg-red-500 text-white'}`}>
                        {unread > 99 ? '99+' : unread}
                      </span>
                    )}
                  </span>
                )}
              </NavLink>
            </div>
          </nav>
        )}

        {open && (
          <nav className="space-y-3 border-t border-line bg-white px-4 py-4 md:hidden">
            {!user && guestLinks.map(([to, label]) => (
              <NavLink key={to} to={to} className="block" onClick={() => setOpen(false)}>{label}</NavLink>
            ))}
            {user
              ? <button type="button" onClick={handleLogout} className="btn-secondary w-full">Log out</button>
              : <Link to="/register" className="btn-primary w-full" onClick={() => setOpen(false)}>Create free account</Link>}
          </nav>
        )}
      </header>
      <main className="flex-1"><Outlet /></main>
      <footer className="border-t border-line bg-warm">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-sm text-slate2 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>Helping every IT fresher take the next step towards their first job.</p>
          <p>© {new Date().getFullYear()} Career Platform. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
