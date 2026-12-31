import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api, { apiError } from '../../services/api';
import { Alert, PageHeader } from '../../components/common/ui';
import { CAREER_ROLES } from '../../constants/roles';
import SkillAutocomplete from '../../components/common/SkillAutocomplete';
import { CERTIFICATION_SUGGESTIONS } from '../../constants/skills';

const splitList = (value) => value.split(',').map((s) => s.trim()).filter(Boolean);

export default function Profile() {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '', education: '', graduationYear: '', skills: '', certifications: '',
    experience: '', preferredRole: '', preferredLocation: '', workMode: '',
    projectTitle: '', projectDescription: '', projectTech: '', projectLive: '', projectGithub: '',
  });
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user) return;
    const p = user.profile || {};
    const project = (p.projects || [])[0] || {};
    setForm({
      name: user.name || '',
      education: p.education || '',
      graduationYear: p.graduationYear || '',
      skills: (p.skills || []).join(', '),
      certifications: (p.certifications || []).join(', '),
      experience: p.experience || '',
      preferredRole: p.preferredRole || '',
      preferredLocation: p.preferredLocation || '',
      workMode: p.workMode || '',
      projectTitle: project.title || '',
      projectDescription: project.description || '',
      projectTech: (project.techStack || []).join(', '),
      projectLive: project.liveUrl || '',
      projectGithub: project.githubUrl || '',
    });
  }, [user]);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError(''); setMessage('');
    const payload = {
      name: form.name,
      education: form.education,
      skills: splitList(form.skills),
      certifications: splitList(form.certifications),
      experience: form.experience,
      preferredRole: form.preferredRole,
      preferredLocation: form.preferredLocation,
      workMode: form.workMode,
      projects: form.projectTitle.trim() ? [{
        title: form.projectTitle,
        description: form.projectDescription,
        techStack: splitList(form.projectTech),
        liveUrl: form.projectLive,
        githubUrl: form.projectGithub,
      }] : [],
    };
    if (form.graduationYear) payload.graduationYear = Number(form.graduationYear);
    try {
      const res = await api.post('/profile/onboarding', payload);
      setUser(res.data.user);
      setMessage('Profile saved.');
      navigate('/dashboard');
    } catch (err) {
      setError(apiError(err, 'Could not save your profile.'));
    } finally { setBusy(false); }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <PageHeader
        title="Your career profile"
        subtitle="Only your real education, skills and projects — the platform never invents qualifications for you."
      />
      <form onSubmit={submit} className="card space-y-6">
        <Alert>{error}</Alert>
        <Alert type="success">{message}</Alert>
        <section className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="name">Full name</label>
            <input id="name" required className="input" value={form.name} onChange={set('name')} />
          </div>
          <div>
            <label className="label" htmlFor="education">Education</label>
            <input id="education" className="input" placeholder="BCA, SRTM University" value={form.education} onChange={set('education')} />
          </div>
          <div>
            <label className="label" htmlFor="graduationYear">Graduation year</label>
            <input id="graduationYear" type="number" min="1990" max="2100" className="input" placeholder="2023" value={form.graduationYear} onChange={set('graduationYear')} />
          </div>
          <div>
            <label className="label" htmlFor="preferredRole">Preferred job role</label>
            <select id="preferredRole" className="input" value={form.preferredRole} onChange={set('preferredRole')}>
              <option value="">Select a role</option>
              {CAREER_ROLES.map((role) => <option key={role} value={role}>{role}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="preferredLocation">Preferred location</label>
            <input id="preferredLocation" className="input" placeholder="Hyderabad" value={form.preferredLocation} onChange={set('preferredLocation')} />
          </div>
          <div>
            <label className="label" htmlFor="workMode">Work preference</label>
            <select id="workMode" className="input" value={form.workMode} onChange={set('workMode')}>
              <option value="">Select</option>
              <option value="remote">Remote</option>
              <option value="hybrid">Hybrid</option>
              <option value="onsite">Onsite</option>
              <option value="any">Any</option>
            </select>
          </div>
        </section>
        <div>
          <label className="label" htmlFor="skills">Technical skills</label>
          <SkillAutocomplete id="skills" placeholder="Type a skill, e.g. HTML" value={form.skills}
            onChange={(skills) => setForm({ ...form, skills })} />
          <p className="mt-1 text-[13px] text-slate2">Start typing and pick from suggestions, or press Enter to add your own.</p>
        </div>
        <div>
          <label className="label" htmlFor="certifications">Certifications / training</label>
          <SkillAutocomplete id="certifications" placeholder="Type a certification, e.g. AWS" suggestions={CERTIFICATION_SUGGESTIONS}
            value={form.certifications} onChange={(certifications) => setForm({ ...form, certifications })} />
        </div>
        <fieldset className="space-y-4 rounded-xl border border-line bg-warm/60 p-5">
          <legend className="px-1 text-sm font-bold text-navy">Your main project</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="projectTitle">Project title</label>
              <input id="projectTitle" className="input" placeholder="FindIt - Lost & Found Platform" value={form.projectTitle} onChange={set('projectTitle')} />
            </div>
            <div>
              <label className="label" htmlFor="projectTech">Tech stack</label>
              <SkillAutocomplete id="projectTech" placeholder="Type a technology, e.g. React" value={form.projectTech}
                onChange={(projectTech) => setForm({ ...form, projectTech })} />
            </div>
            <div>
              <label className="label" htmlFor="projectLive">Live link</label>
              <input id="projectLive" className="input" placeholder="https://…" value={form.projectLive} onChange={set('projectLive')} />
            </div>
            <div>
              <label className="label" htmlFor="projectGithub">GitHub link</label>
              <input id="projectGithub" className="input" placeholder="https://github.com/…" value={form.projectGithub} onChange={set('projectGithub')} />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="projectDescription">What problem does it solve?</label>
            <textarea id="projectDescription" rows="3" className="input" value={form.projectDescription} onChange={set('projectDescription')} />
          </div>
        </fieldset>
        <div>
          <label className="label" htmlFor="experience">Experience / internship (if any)</label>
          <textarea id="experience" rows="2" className="input" value={form.experience} onChange={set('experience')} />
        </div>
        <button type="submit" className="btn-primary" disabled={busy}>
          {busy ? 'Saving…' : 'Save profile'}
        </button>
      </form>
    </div>
  );
}
