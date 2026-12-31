import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Search, MapPin, Bookmark, BookmarkCheck, ExternalLink, Briefcase,
  ShieldCheck, Plus, Trash2, CalendarClock, CheckCircle2, Send,
} from 'lucide-react';
import api, { apiError } from '../../services/api';
import { CAREER_ROLES } from '../../constants/roles';
import { externalSearchLinks } from './externalPortals';

const STATUSES = ['Saved', 'Applied', 'Assessment', 'Interview Scheduled', 'Rejected', 'Selected', 'Offer Received'];
const WORK_MODES = [['', 'Any work mode'], ['remote', 'Remote'], ['hybrid', 'Hybrid'], ['onsite', 'Onsite']];
const LEVELS = [['', 'Any experience'], ['fresher', 'Fresher'], ['0-1 years', '0–1 years'], ['1-2 years', '1–2 years'], ['2+ years', '2+ years']];

const statusStyle = {
  Saved: 'bg-warm text-slate2',
  Applied: 'bg-mint text-teal',
  Assessment: 'bg-amber-50 text-amber-700',
  'Interview Scheduled': 'bg-blue-50 text-blue-700',
  Rejected: 'bg-red-50 text-red-600',
  Selected: 'bg-green-50 text-green-700',
  'Offer Received': 'bg-green-100 text-green-800',
};

function JobCard({ job, saved, onToggleSave, onTrack, match }) {
  const [applyOpen, setApplyOpen] = useState(false);
  const [coverNote, setCoverNote] = useState('');
  const [applying, setApplying] = useState(false);
  const [applied, setApplied] = useState(false);
  const [applyError, setApplyError] = useState('');

  async function applyNow(e) {
    e.preventDefault();
    setApplying(true); setApplyError('');
    try {
      await api.post(`/jobs/${job._id}/apply`, { coverNote: coverNote.trim() });
      setApplied(true); setApplyOpen(false);
    } catch (err) {
      setApplyError(apiError(err, 'Could not submit your application. Please try again.'));
    } finally { setApplying(false); }
  }

  return (
    <article className="card card-hover">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-bold text-navy">{job.title}</h3>
          <p className="mt-0.5 text-sm font-medium">{job.company}</p>
        </div>
        <button type="button" onClick={() => onToggleSave(job)} aria-label={saved ? 'Remove from saved' : 'Save job'}
          className="shrink-0 rounded-lg border border-line p-2 text-teal hover:border-teal">
          {saved ? <BookmarkCheck size={17} /> : <Bookmark size={17} />}
        </button>
      </div>
      <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-slate2">
        {job.location && <span className="inline-flex items-center gap-1"><MapPin size={13} />{job.location}</span>}
        {job.workMode && <span className="capitalize">{job.workMode}</span>}
        {job.experienceLevel && <span>{job.experienceLevel}</span>}
        {job.salary && <span>{job.salary}</span>}
        {job.createdAt && <span>Posted {new Date(job.createdAt).toLocaleDateString()}</span>}
      </p>
      {(job.skills || []).length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {job.skills.map((s) => <span key={s} className="chip !px-2.5 !py-0.5 !text-xs">{s}</span>)}
        </div>
      )}
      {match && (
        <div className="mt-3 rounded-lg bg-mint/60 px-3 py-2 text-[13px] text-charcoal">
          <b>{match.score}% match</b> \u2014 {match.reasons.join(' \u00b7 ')}
        </div>
      )}
      {job.description && <p className="mt-3 line-clamp-3 text-sm text-slate2">{job.description}</p>}

      {applied && (
        <p className="mt-3 flex items-center gap-1.5 rounded-lg bg-mint px-3 py-2 text-sm font-medium text-teal">
          <CheckCircle2 size={15} /> Application submitted. The employer can now review your profile.
        </p>
      )}
      {applyError && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{applyError}</p>}

      <div className="mt-4 flex flex-wrap gap-2">
        {job.applyUrl ? (
          <a href={job.applyUrl} target="_blank" rel="noreferrer" className="btn-teal !px-4 !py-2">
            Apply on employer page <ExternalLink size={14} />
          </a>
        ) : applied ? (
          <span className="btn-teal pointer-events-none !px-4 !py-2 opacity-70">
            <CheckCircle2 size={14} /> Applied
          </span>
        ) : (
          <button type="button" onClick={() => setApplyOpen(!applyOpen)} className="btn-teal !px-4 !py-2">
            Apply now
          </button>
        )}
        <button type="button" onClick={() => onTrack(job)} className="btn-secondary !px-4 !py-2">
          <Plus size={14} /> Track application
        </button>
      </div>

      {applyOpen && !applied && !job.applyUrl && (
        <form onSubmit={applyNow} className="mt-4 rounded-lg border border-line bg-warm/60 p-4">
          <label className="label" htmlFor={`cover-${job._id}`}>Cover note (optional)</label>
          <textarea id={`cover-${job._id}`} rows={3} className="input" value={coverNote}
            placeholder="A line or two on why you fit this role \u2014 your project, your skills."
            onChange={(e) => setCoverNote(e.target.value)} />
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="submit" disabled={applying} className="btn-primary !px-4 !py-2">
              <Send size={14} /> {applying ? 'Submitting\u2026' : 'Submit application'}
            </button>
            <button type="button" onClick={() => setApplyOpen(false)} className="btn-secondary !px-4 !py-2">
              Cancel
            </button>
          </div>
        </form>
      )}
    </article>
  );
}

export default function Jobs() {
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState(params.get('tab') === 'applications' ? 'applications' : 'search');
  const [filters, setFilters] = useState({
    q: params.get('q') || '', location: params.get('location') || '',
    role: '', skill: '', workMode: '', experienceLevel: '',
  });
  const [jobs, setJobs] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [savedIds, setSavedIds] = useState(new Set());
  const [recs, setRecs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    company: '', title: '', jobUrl: '', source: '', status: 'Applied',
    appliedDate: '', followUpDate: '', notes: '', jobId: '',
  });
  const [editingId, setEditingId] = useState('');

  const loadJobs = useCallback(async (f, p = 1) => {
    setLoading(true); setError('');
    try {
      const query = { ...f, page: p, limit: 20 };
      Object.keys(query).forEach((k) => { if (!query[k]) delete query[k]; });
      const [jobsRes, savedRes, recRes] = await Promise.all([
        api.get('/jobs', { params: query }),
        api.get('/jobs/saved'),
        api.get('/jobs/recommendations'),
      ]);
      setJobs(jobsRes.data.jobs); setTotal(jobsRes.data.total);
      setPages(jobsRes.data.pages); setPage(jobsRes.data.page);
      setSavedIds(new Set(savedRes.data.saved.map((j) => j._id)));
      setRecs(recRes.data.recommendations);
    } catch (e) { setError(apiError(e)); } finally { setLoading(false); }
  }, []);

  const loadApplications = useCallback(async () => {
    try {
      const { data } = await api.get('/jobs/applications');
      setApplications(data.applications);
    } catch (e) { setError(apiError(e)); }
  }, []);

  useEffect(() => { loadJobs(filters, 1); loadApplications(); }, []); // eslint-disable-line

  function search(e) {
    e.preventDefault();
    setParams({ q: filters.q, location: filters.location });
    loadJobs(filters, 1);
  }

  async function toggleSave(job) {
    try {
      if (savedIds.has(job._id)) {
        await api.delete(`/jobs/${job._id}/save`);
        setSavedIds((s) => { const n = new Set(s); n.delete(job._id); return n; });
      } else {
        await api.post(`/jobs/${job._id}/save`);
        setSavedIds((s) => new Set(s).add(job._id));
      }
    } catch (e) { setError(apiError(e)); }
  }

  function trackJob(job) {
    setForm({
      company: job.company, title: job.title, jobUrl: job.applyUrl || '',
      source: 'CareerStep', status: 'Applied', appliedDate: '', followUpDate: '', notes: '', jobId: job._id,
    });
    setEditingId(''); setShowForm(true); setTab('applications');
  }

  async function submitApplication(e) {
    e.preventDefault(); setError(''); setNotice('');
    try {
      if (editingId) await api.put(`/jobs/applications/${editingId}`, form);
      else await api.post('/jobs/applications', form);
      setShowForm(false); setEditingId('');
      setForm({ company: '', title: '', jobUrl: '', source: '', status: 'Applied', appliedDate: '', followUpDate: '', notes: '', jobId: '' });
      setNotice('Application saved in your tracker.');
      loadApplications();
    } catch (err) { setError(apiError(err)); }
  }

  async function changeStatus(app, status) {
    try {
      await api.patch(`/jobs/applications/${app._id}/status`, { status });
      loadApplications();
    } catch (e) { setError(apiError(e)); }
  }

  async function removeApplication(app) {
    if (!window.confirm(`Remove ${app.title} at ${app.company} from your tracker?`)) return;
    try { await api.delete(`/jobs/applications/${app._id}`); loadApplications(); }
    catch (e) { setError(apiError(e)); }
  }

  const external = externalSearchLinks({ q: filters.q || filters.role, location: filters.location });

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-bold tracking-tight text-navy sm:text-3xl">Job Assistant</h1>
      <p className="mt-2 max-w-2xl text-slate2">
        Apply directly to jobs posted by employers here, search real portals below,
        and track every application in one place. We never invent jobs.
      </p>

      <div className="mt-6 flex gap-2 border-b border-line">
        {[['search', 'Search jobs'], ['applications', `My Applications (${applications.length})`]].map(([key, label]) => (
          <button key={key} type="button" onClick={() => setTab(key)}
            className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold ${tab === key ? 'border-teal text-navy' : 'border-transparent text-slate2 hover:text-navy'}`}>
            {label}
          </button>
        ))}
      </div>

      {error && <p className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {notice && <p className="mt-4 rounded-lg bg-mint px-4 py-3 text-sm text-teal">{notice}</p>}

      {tab === 'search' && (
        <>
          <form onSubmit={search} className="card mt-6">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="sm:col-span-2">
                <span className="label">Job title, company or skill</span>
                <span className="relative block">
                  <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate2" />
                  <input className="input !pl-9" value={filters.q} placeholder="e.g. Java Developer"
                    onChange={(e) => setFilters({ ...filters, q: e.target.value })} />
                </span>
              </label>
              <label>
                <span className="label">Location</span>
                <input className="input" value={filters.location} placeholder="Hyderabad, Remote…"
                  onChange={(e) => setFilters({ ...filters, location: e.target.value })} />
              </label>
              <label>
                <span className="label">Role</span>
                <select className="input" value={filters.role} onChange={(e) => setFilters({ ...filters, role: e.target.value })}>
                  <option value="">All roles</option>
                  {CAREER_ROLES.map((r) => <option key={r}>{r}</option>)}
                </select>
              </label>
              <label>
                <span className="label">Skill</span>
                <input className="input" value={filters.skill} placeholder="e.g. React"
                  onChange={(e) => setFilters({ ...filters, skill: e.target.value })} />
              </label>
              <label>
                <span className="label">Work mode</span>
                <select className="input" value={filters.workMode} onChange={(e) => setFilters({ ...filters, workMode: e.target.value })}>
                  {WORK_MODES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </label>
              <label>
                <span className="label">Experience</span>
                <select className="input" value={filters.experienceLevel} onChange={(e) => setFilters({ ...filters, experienceLevel: e.target.value })}>
                  {LEVELS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </label>
              <div className="flex items-end">
                <button type="submit" className="btn-primary w-full sm:w-auto">Search</button>
              </div>
            </div>
          </form>

          {recs.length > 0 && (
            <section className="mt-8">
              <h2 className="text-lg font-bold text-navy">Recommended for your profile</h2>
              <div className="mt-4 grid gap-4 lg:grid-cols-2">
                {recs.map(({ job, score, reasons }) => (
                  <JobCard key={job._id} job={job} saved={savedIds.has(job._id)}
                    onToggleSave={toggleSave} onTrack={trackJob} match={{ score, reasons }} />
                ))}
              </div>
            </section>
          )}

          <section className="mt-8">
            <h2 className="text-lg font-bold text-navy">
              Jobs posted here {total > 0 && <span className="text-sm font-medium text-slate2">({total})</span>}
            </h2>
            {loading ? (
              <p className="mt-4 text-slate2">Loading jobs…</p>
            ) : jobs.length === 0 ? (
              <div className="card mt-4 text-center">
                <Briefcase size={28} className="mx-auto text-slate2" />
                <p className="mt-3 font-semibold text-navy">No employer-posted jobs here yet</p>
                <p className="mx-auto mt-1 max-w-md text-sm text-slate2">
                  Companies will post jobs here after verification. We will not show fake
                  listings to fill this page — search real portals below instead.
                </p>
              </div>
            ) : (
              <>
                <div className="mt-4 grid gap-4 lg:grid-cols-2">
                  {jobs.map((job) => (
                    <JobCard key={job._id} job={job} saved={savedIds.has(job._id)}
                      onToggleSave={toggleSave} onTrack={trackJob} />
                  ))}
                </div>
                {pages > 1 && (
                  <div className="mt-5 flex items-center justify-center gap-3 text-sm">
                    <button type="button" className="btn-secondary !px-4 !py-2" disabled={page <= 1}
                      onClick={() => loadJobs(filters, page - 1)}>Previous</button>
                    <span className="text-slate2">Page {page} of {pages}</span>
                    <button type="button" className="btn-secondary !px-4 !py-2" disabled={page >= pages}
                      onClick={() => loadJobs(filters, page + 1)}>Next</button>
                  </div>
                )}
              </>
            )}
          </section>

          <section className="mt-10">
            <h2 className="flex items-center gap-2 text-lg font-bold text-navy">
              <ExternalLink size={18} className="text-teal" /> Search on trusted job portals
            </h2>
            <p className="mt-1.5 flex items-start gap-1.5 text-sm text-slate2">
              <ShieldCheck size={15} className="mt-0.5 shrink-0 text-teal" />
              These links open the portal's own search for your role and location.
              You apply on that portal — then add it to My Applications here to track it.
              Never pay any fee to apply for a job.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {external.map((p) => (
                <a key={p.name} href={p.url} target="_blank" rel="noreferrer" className="card card-hover !p-5">
                  <span className="flex items-center justify-between font-bold text-navy">
                    {p.name} <ExternalLink size={15} className="text-teal" />
                  </span>
                  <span className="mt-1 block text-sm text-slate2">{p.note}</span>
                  <span className="mt-2 block text-[13px] font-medium text-teal">
                    Search “{filters.q || filters.role || 'fresher'}”{filters.location ? ` in ${filters.location}` : ''}
                  </span>
                </a>
              ))}
            </div>
          </section>
        </>
      )}

      {tab === 'applications' && (
        <section className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate2">Every application you send — here or on any portal — tracked in one place.</p>
            <button type="button" className="btn-primary" onClick={() => { setShowForm(!showForm); setEditingId(''); }}>
              <Plus size={15} /> Add application
            </button>
          </div>

          {showForm && (
            <form onSubmit={submitApplication} className="card mt-4">
              <h3 className="font-bold text-navy">{editingId ? 'Edit application' : 'Add an application you sent'}</h3>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <label><span className="label">Company *</span>
                  <input required className="input" value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} /></label>
                <label><span className="label">Job title *</span>
                  <input required className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label>
                <label><span className="label">Status</span>
                  <select className="input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                    {STATUSES.map((s) => <option key={s}>{s}</option>)}
                  </select></label>
                <label><span className="label">Job link</span>
                  <input className="input" placeholder="https://…" value={form.jobUrl} onChange={(e) => setForm({ ...form, jobUrl: e.target.value })} /></label>
                <label><span className="label">Applied on</span>
                  <input type="date" className="input" value={form.appliedDate?.slice(0, 10) || ''} onChange={(e) => setForm({ ...form, appliedDate: e.target.value })} /></label>
                <label><span className="label">Follow up on</span>
                  <input type="date" className="input" value={form.followUpDate?.slice(0, 10) || ''} onChange={(e) => setForm({ ...form, followUpDate: e.target.value })} /></label>
                <label className="sm:col-span-2 lg:col-span-3"><span className="label">Notes</span>
                  <textarea rows={2} className="input" value={form.notes} placeholder="Referral name, assessment date, anything to remember…"
                    onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
              </div>
              <div className="mt-4 flex gap-2">
                <button type="submit" className="btn-primary">{editingId ? 'Save changes' : 'Add to tracker'}</button>
                <button type="button" className="btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
              </div>
            </form>
          )}

          {applications.length === 0 ? (
            <div className="card mt-4 text-center">
              <p className="font-semibold text-navy">No applications tracked yet</p>
              <p className="mx-auto mt-1 max-w-md text-sm text-slate2">
                Apply on a portal, then add it here. You will always know where each
                application stands and when to follow up.
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {applications.map((app) => (
                <article key={app._id} className="card !p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="font-bold text-navy">{app.title}</h3>
                      <p className="text-sm font-medium">{app.company}{app.source ? <span className="text-slate2"> · via {app.source}</span> : null}</p>
                      <p className="mt-1 flex flex-wrap gap-x-3 text-[13px] text-slate2">
                        {app.appliedDate && <span>Applied {new Date(app.appliedDate).toLocaleDateString()}</span>}
                        {app.followUpDate && (
                          <span className="inline-flex items-center gap-1">
                            <CalendarClock size={13} /> Follow up {new Date(app.followUpDate).toLocaleDateString()}
                          </span>
                        )}
                        {app.jobUrl && (
                          <a href={app.jobUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-teal hover:underline">
                            Job link <ExternalLink size={12} />
                          </a>
                        )}
                      </p>
                      {app.notes && <p className="mt-2 text-sm text-slate2">{app.notes}</p>}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`badge ${statusStyle[app.status] || ''}`}>{app.status}</span>
                      <select aria-label="Change status" className="input !w-auto !px-2 !py-1.5 !text-[13px]"
                        value={app.status} onChange={(e) => changeStatus(app, e.target.value)}>
                        {STATUSES.map((s) => <option key={s}>{s}</option>)}
                      </select>
                      <button type="button" className="btn-secondary !px-3 !py-1.5 !text-[13px]"
                        onClick={() => {
                          setForm({
                            company: app.company, title: app.title, jobUrl: app.jobUrl || '',
                            source: app.source || '', status: app.status,
                            appliedDate: app.appliedDate || '', followUpDate: app.followUpDate || '',
                            notes: app.notes || '', jobId: app.job || '',
                          });
                          setEditingId(app._id); setShowForm(true);
                        }}>Edit</button>
                      <button type="button" aria-label="Delete application" onClick={() => removeApplication(app)}
                        className="rounded-lg border border-line p-2 text-red-500 hover:border-red-300">
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
