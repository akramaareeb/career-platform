import { useCallback, useEffect, useState } from 'react';
import { Briefcase, Building2, Check, Plus, X } from 'lucide-react';
import api, { apiError } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Alert, Avatar, PageHeader } from '../../components/common/ui';
import { CAREER_ROLES } from '../../constants/roles';
import SkillAutocomplete from '../../components/common/SkillAutocomplete';

const splitList = (v) => v.split(',').map((s) => s.trim()).filter(Boolean);
const asArray = (data, key) => (Array.isArray(data) ? data : data?.[key] || []);

export default function Employer() {
  const { user } = useAuth();
  const allowed = user?.role === 'EMPLOYER' || user?.role === 'ADMIN' || user?.isAdmin;

  const [company, setCompany] = useState({ name: '', website: '', location: '', description: '', industry: '' });
  const [jobs, setJobs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState('');
  const [jobForm, setJobForm] = useState({
    title: '', role: '', skills: '', location: '', workMode: 'onsite',
    experienceLevel: 'fresher', salary: '', description: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    const [c, j, a] = await Promise.allSettled([
      api.get('/employer/company'),
      api.get('/employer/jobs'),
      api.get('/employer/applications'),
    ]);
    if (c.status === 'fulfilled') {
      const co = c.value.data.company || c.value.data || {};
      setCompany({
        name: co.name || '', website: co.website || '', location: co.location || '',
        description: co.description || '', industry: co.industry || '',
      });
    }
    if (j.status === 'fulfilled') setJobs(asArray(j.value.data, 'jobs'));
    if (a.status === 'fulfilled') setApplications(asArray(a.value.data, 'applications'));
    const failed = [c, j, a].find((r) => r.status === 'rejected');
    if (failed) setError(apiError(failed.reason, 'Some employer data could not be loaded.'));
    setLoading(false);
  }, []);

  useEffect(() => { if (allowed) load(); else setLoading(false); }, [allowed, load]);

  if (!allowed) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <PageHeader title="Employer Portal" />
        <div className="card text-center">
          <Building2 size={28} className="mx-auto text-slate2" />
          <p className="mt-3 font-semibold text-navy">This area is for employer accounts</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate2">
            Your account is a job-seeker account, so you cannot post jobs or review
            applications here. If you hire for a company, register with an employer
            account or contact the platform team to change your account type.
          </p>
        </div>
      </div>
    );
  }

  async function saveCompany(e) {
    e.preventDefault(); setBusy('company'); setError(''); setNotice('');
    try {
      const { data } = await api.put('/employer/company', company);
      const co = data.company || data;
      if (co && co.name !== undefined) {
        setCompany({
          name: co.name || '', website: co.website || '', location: co.location || '',
          description: co.description || '', industry: co.industry || '',
        });
      }
      setNotice('Company profile saved.');
    } catch (err) { setError(apiError(err, 'Could not save your company profile.')); }
    finally { setBusy(''); }
  }

  async function postJob(e) {
    e.preventDefault(); setBusy('job'); setError(''); setNotice('');
    try {
      await api.post('/employer/jobs', { ...jobForm, skills: splitList(jobForm.skills) });
      setJobForm({
        title: '', role: '', skills: '', location: '', workMode: 'onsite',
        experienceLevel: 'fresher', salary: '', description: '',
      });
      setNotice('Job posted. Candidates can now see and apply to it.');
      load();
    } catch (err) { setError(apiError(err, 'Could not post this job.')); }
    finally { setBusy(''); }
  }

  async function toggleJob(job) {
    setBusy(job._id); setError('');
    try {
      await api.patch(`/employer/jobs/${job._id}`, { isActive: !job.isActive });
      setJobs((js) => js.map((j) => (j._id === job._id ? { ...j, isActive: !j.isActive } : j)));
    } catch (err) { setError(apiError(err, 'Could not update this job.')); }
    finally { setBusy(''); }
  }

  async function decide(app, decision) {
    setBusy(app._id); setError(''); setNotice('');
    try {
      await api.patch(`/employer/applications/${app._id}`, { decision });
      setApplications((apps) => apps.map((a) => (a._id === app._id
        ? { ...a, employerDecision: decision, status: decision } : a)));
      setNotice(decision === 'shortlisted' ? 'Candidate shortlisted.' : 'Candidate rejected.');
    } catch (err) { setError(apiError(err, 'Could not save your decision.')); }
    finally { setBusy(''); }
  }

  const setC = (k) => (e) => setCompany({ ...company, [k]: e.target.value });
  const setJ = (k) => (e) => setJobForm({ ...jobForm, [k]: e.target.value });

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <PageHeader
        title="Employer Portal"
        subtitle="Set up your company, post fresher jobs, and review the candidates who apply."
      />
      <Alert>{error}</Alert>
      <Alert type="success">{notice}</Alert>

      {loading ? <p className="mt-6 text-slate2">Loading your employer portal…</p> : (
        <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
          <div className="space-y-6">
            <form onSubmit={saveCompany} className="card">
              <h2 className="flex items-center gap-2 font-bold text-navy">
                <Building2 size={18} className="text-teal" /> Company profile
              </h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <label><span className="label">Company name *</span>
                  <input required className="input" value={company.name} onChange={setC('name')} /></label>
                <label><span className="label">Industry</span>
                  <input className="input" placeholder="Software / IT services" value={company.industry} onChange={setC('industry')} /></label>
                <label><span className="label">Website</span>
                  <input className="input" placeholder="https://…" value={company.website} onChange={setC('website')} /></label>
                <label><span className="label">Location</span>
                  <input className="input" placeholder="Hyderabad" value={company.location} onChange={setC('location')} /></label>
                <label className="sm:col-span-2"><span className="label">About the company</span>
                  <textarea rows={3} className="input" value={company.description} onChange={setC('description')} /></label>
              </div>
              <button type="submit" disabled={busy === 'company'} className="btn-primary mt-4">
                {busy === 'company' ? 'Saving…' : 'Save company profile'}
              </button>
            </form>

            <form onSubmit={postJob} className="card">
              <h2 className="flex items-center gap-2 font-bold text-navy">
                <Plus size={18} className="text-teal" /> Post a job
              </h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <label><span className="label">Job title *</span>
                  <input required className="input" placeholder="Junior Java Developer" value={jobForm.title} onChange={setJ('title')} /></label>
                <label><span className="label">Role</span>
                  <select className="input" value={jobForm.role} onChange={setJ('role')}>
                    <option value="">Select a role</option>
                    {CAREER_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                  </select></label>
                <div className="sm:col-span-2"><span className="label">Skills needed</span>
                  <SkillAutocomplete placeholder="Type a skill, e.g. Java" ariaLabel="Skills needed" value={jobForm.skills}
                    onChange={(skills) => setJobForm({ ...jobForm, skills })} /></div>
                <label><span className="label">Location</span>
                  <input className="input" placeholder="Pune / Remote" value={jobForm.location} onChange={setJ('location')} /></label>
                <label><span className="label">Work mode</span>
                  <select className="input" value={jobForm.workMode} onChange={setJ('workMode')}>
                    <option value="onsite">Onsite</option>
                    <option value="hybrid">Hybrid</option>
                    <option value="remote">Remote</option>
                  </select></label>
                <label><span className="label">Experience</span>
                  <select className="input" value={jobForm.experienceLevel} onChange={setJ('experienceLevel')}>
                    <option value="fresher">Fresher</option>
                    <option value="0-1 years">0–1 years</option>
                    <option value="1-2 years">1–2 years</option>
                    <option value="2+ years">2+ years</option>
                  </select></label>
                <label><span className="label">Salary</span>
                  <input className="input" placeholder="₹3–5 LPA" value={jobForm.salary} onChange={setJ('salary')} /></label>
                <label className="sm:col-span-2"><span className="label">Job description</span>
                  <textarea rows={4} className="input" value={jobForm.description} onChange={setJ('description')}
                    placeholder="What will they work on? What must they already know?" /></label>
              </div>
              <button type="submit" disabled={busy === 'job'} className="btn-teal mt-4">
                {busy === 'job' ? 'Posting…' : 'Post job'}
              </button>
            </form>
          </div>

          <div className="space-y-6">
            <section className="card">
              <h2 className="flex items-center gap-2 font-bold text-navy">
                <Briefcase size={18} className="text-teal" /> My jobs ({jobs.length})
              </h2>
              {jobs.length === 0 ? (
                <p className="mt-3 text-sm text-slate2">No jobs posted yet. Post your first job using the form.</p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {jobs.map((job) => (
                    <li key={job._id} className="rounded-lg border border-line px-4 py-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="font-bold text-navy">{job.title}</p>
                          <p className="text-[13px] text-slate2">
                            {[job.location, job.workMode, job.experienceLevel, job.salary].filter(Boolean).join(' · ')}
                          </p>
                        </div>
                        <span className={`badge ${job.isActive ? 'bg-mint text-teal' : 'bg-warm text-slate2'}`}>
                          {job.isActive ? 'Live' : 'Paused'}
                        </span>
                      </div>
                      <button type="button" disabled={busy === job._id} onClick={() => toggleJob(job)}
                        className="btn-secondary mt-3 !px-3.5 !py-1.5 !text-[13px]">
                        {job.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="card">
              <h2 className="font-bold text-navy">Applications received ({applications.length})</h2>
              {applications.length === 0 ? (
                <p className="mt-3 text-sm text-slate2">
                  No applications yet. When candidates apply to your jobs, they will appear here.
                </p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {applications.map((app) => {
                    const candidate = app.user || {};
                    const profile = candidate.profile || {};
                    const jobTitle = app.job?.title || app.title || 'Job';
                    const companyName = app.job?.company || app.company || '';
                    const decision = app.employerDecision || app.status || '';
                    return (
                      <li key={app._id} className="rounded-lg border border-line px-4 py-3">
                        <div className="flex items-start gap-3">
                          <Avatar name={candidate.name} size="h-10 w-10 text-sm" />
                          <div className="min-w-0 flex-1">
                            <p className="font-bold text-navy">{candidate.name || 'Candidate'}</p>
                            <p className="truncate text-[13px] text-slate2">{candidate.email || ''}</p>
                            <p className="mt-1 text-sm">
                              Applied for <b>{jobTitle}</b>{companyName ? ` at ${companyName}` : ''}
                              {app.createdAt && <span className="text-slate2"> · {new Date(app.createdAt).toLocaleDateString()}</span>}
                            </p>
                            {(profile.skills || []).length > 0 && (
                              <div className="mt-2 flex flex-wrap gap-1.5">
                                {profile.skills.map((s) => <span key={s} className="chip !px-2.5 !py-0.5 !text-xs">{s}</span>)}
                              </div>
                            )}
                            {profile.education && <p className="mt-2 text-[13px] text-slate2">{profile.education}</p>}
                            {app.coverNote && (
                              <p className="mt-2 rounded-lg bg-warm px-3 py-2 text-sm text-charcoal">{app.coverNote}</p>
                            )}
                            <div className="mt-3 flex flex-wrap items-center gap-2">
                              {decision && decision !== 'Applied' && (
                                <span className={`badge capitalize ${decision === 'shortlisted' ? 'bg-mint text-teal' : decision === 'rejected' ? 'bg-red-50 text-red-600' : 'bg-warm text-slate2'}`}>
                                  {decision}
                                </span>
                              )}
                              <button type="button" disabled={busy === app._id || decision === 'shortlisted'}
                                onClick={() => decide(app, 'shortlisted')} className="btn-teal !px-3.5 !py-1.5 !text-[13px]">
                                <Check size={13} /> Shortlist
                              </button>
                              <button type="button" disabled={busy === app._id || decision === 'rejected'}
                                onClick={() => decide(app, 'rejected')} className="btn-secondary !px-3.5 !py-1.5 !text-[13px]">
                                <X size={13} /> Reject
                              </button>
                            </div>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
