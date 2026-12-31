import { useCallback, useEffect, useState } from 'react';
import { Briefcase, Building2, FileText, ShieldCheck, Users } from 'lucide-react';
import api, { apiError } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Alert, PageHeader } from '../../components/common/ui';

const asArray = (data, key) => (Array.isArray(data) ? data : data?.[key] || []);
const asCount = (v) => (typeof v === 'number' ? v : v?.count ?? v?.total ?? '—');

export default function Admin() {
  const { user } = useAuth();
  const allowed = Boolean(user?.isAdmin) || user?.role === 'ADMIN';

  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [query, setQuery] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    const [o, u, j] = await Promise.allSettled([
      api.get('/admin/overview'),
      api.get('/admin/users'),
      api.get('/admin/jobs'),
    ]);
    if (o.status === 'fulfilled') setOverview(o.value.data.overview || o.value.data);
    if (u.status === 'fulfilled') setUsers(asArray(u.value.data, 'users'));
    if (j.status === 'fulfilled') setJobs(asArray(j.value.data, 'jobs'));
    const failed = [o, u, j].find((r) => r.status === 'rejected');
    if (failed) setError(apiError(failed.reason, 'Some admin data could not be loaded.'));
    setLoading(false);
  }, []);

  useEffect(() => { if (allowed) load(); else setLoading(false); }, [allowed, load]);

  if (!allowed) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <PageHeader title="Admin" />
        <div className="card text-center">
          <ShieldCheck size={28} className="mx-auto text-slate2" />
          <p className="mt-3 font-semibold text-navy">Admin access only</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate2">
            Your account does not have admin access, so platform users and jobs
            cannot be managed from here.
          </p>
        </div>
      </div>
    );
  }

  async function toggleUser(u) {
    setBusy(u._id); setError('');
    try {
      await api.patch(`/admin/users/${u._id}`, { isActive: !u.isActive });
      setUsers((us) => us.map((x) => (x._id === u._id ? { ...x, isActive: !x.isActive } : x)));
    } catch (e) { setError(apiError(e, 'Could not update this user.')); }
    finally { setBusy(''); }
  }

  async function toggleJob(job) {
    setBusy(job._id); setError('');
    try {
      await api.patch(`/admin/jobs/${job._id}`, { isActive: !job.isActive });
      setJobs((js) => js.map((x) => (x._id === job._id ? { ...x, isActive: !x.isActive } : x)));
    } catch (e) { setError(apiError(e, 'Could not update this job.')); }
    finally { setBusy(''); }
  }

  const stats = overview ? [
    { icon: Users, label: 'Users', value: asCount(overview.users) },
    { icon: Building2, label: 'Employers', value: asCount(overview.employers) },
    { icon: Briefcase, label: 'Jobs', value: asCount(overview.jobs) },
    { icon: FileText, label: 'Applications', value: asCount(overview.applications) },
  ] : [];

  const q = query.trim().toLowerCase();
  const visibleUsers = q
    ? users.filter((u) => `${u.name || ''} ${u.email || ''} ${u.role || ''}`.toLowerCase().includes(q))
    : users;
  const visibleJobs = q
    ? jobs.filter((j) => `${j.title || ''} ${j.company || ''} ${j.location || ''}`.toLowerCase().includes(q))
    : jobs;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <PageHeader
        title="Admin"
        subtitle="Platform overview, user accounts and job listings. Deactivating hides an account or job without deleting it."
      />
      <Alert>{error}</Alert>

      {loading ? <p className="mt-6 text-slate2">Loading admin data…</p> : (
        <>
          {stats.length > 0 && (
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {stats.map(({ icon: Icon, label, value }) => (
                <section key={label} className="card">
                  <span className="icon-badge"><Icon size={20} /></span>
                  <p className="mt-3 text-2xl font-bold text-navy">{value}</p>
                  <p className="text-sm text-slate2">{label}</p>
                </section>
              ))}
            </div>
          )}

          <div className="mt-6 max-w-sm">
            <label className="label" htmlFor="admin-search">Search users and jobs</label>
            <input id="admin-search" className="input" placeholder="Name, email, company…"
              value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>

          <section className="card mt-6 overflow-x-auto">
            <h2 className="font-bold text-navy">Users ({visibleUsers.length})</h2>
            {visibleUsers.length === 0 ? (
              <p className="mt-3 text-sm text-slate2">No users found.</p>
            ) : (
              <table className="mt-4 w-full min-w-[640px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-slate2">
                    <th className="py-2 pr-4 font-semibold">Name</th>
                    <th className="py-2 pr-4 font-semibold">Email</th>
                    <th className="py-2 pr-4 font-semibold">Role</th>
                    <th className="py-2 pr-4 font-semibold">Status</th>
                    <th className="py-2 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleUsers.map((u) => (
                    <tr key={u._id} className="border-b border-line/60">
                      <td className="py-2.5 pr-4 font-medium text-navy">{u.name || '—'}</td>
                      <td className="py-2.5 pr-4">{u.email || '—'}</td>
                      <td className="py-2.5 pr-4">
                        <span className="badge bg-warm text-slate2">{u.role || 'USER'}{u.isAdmin ? ' · Admin' : ''}</span>
                      </td>
                      <td className="py-2.5 pr-4">
                        <span className={`badge ${u.isActive === false ? 'bg-red-50 text-red-600' : 'bg-mint text-teal'}`}>
                          {u.isActive === false ? 'Deactivated' : 'Active'}
                        </span>
                      </td>
                      <td className="py-2.5">
                        <button type="button" disabled={busy === u._id} onClick={() => toggleUser(u)}
                          className="btn-secondary !px-3.5 !py-1.5 !text-[13px]">
                          {u.isActive === false ? 'Activate' : 'Deactivate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <section className="card mt-6 overflow-x-auto">
            <h2 className="font-bold text-navy">Jobs ({visibleJobs.length})</h2>
            {visibleJobs.length === 0 ? (
              <p className="mt-3 text-sm text-slate2">No jobs found.</p>
            ) : (
              <table className="mt-4 w-full min-w-[640px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-slate2">
                    <th className="py-2 pr-4 font-semibold">Title</th>
                    <th className="py-2 pr-4 font-semibold">Company</th>
                    <th className="py-2 pr-4 font-semibold">Location</th>
                    <th className="py-2 pr-4 font-semibold">Status</th>
                    <th className="py-2 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleJobs.map((job) => (
                    <tr key={job._id} className="border-b border-line/60">
                      <td className="py-2.5 pr-4 font-medium text-navy">{job.title || '—'}</td>
                      <td className="py-2.5 pr-4">{job.company || '—'}</td>
                      <td className="py-2.5 pr-4">{job.location || '—'}</td>
                      <td className="py-2.5 pr-4">
                        <span className={`badge ${job.isActive === false ? 'bg-warm text-slate2' : 'bg-mint text-teal'}`}>
                          {job.isActive === false ? 'Inactive' : 'Live'}
                        </span>
                      </td>
                      <td className="py-2.5">
                        <button type="button" disabled={busy === job._id} onClick={() => toggleJob(job)}
                          className="btn-secondary !px-3.5 !py-1.5 !text-[13px]">
                          {job.isActive === false ? 'Activate' : 'Deactivate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </>
      )}
    </div>
  );
}
