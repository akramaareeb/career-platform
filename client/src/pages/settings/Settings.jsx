import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { KeyRound, UserRound } from 'lucide-react';
import api, { apiError } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Alert, PageHeader } from '../../components/common/ui';
import { CAREER_ROLES } from '../../constants/roles';
import SkillAutocomplete from '../../components/common/SkillAutocomplete';

const splitList = (v) => v.split(',').map((s) => s.trim()).filter(Boolean);

export default function Settings() {
  const { user, setUser } = useAuth();
  const [form, setForm] = useState({ name: '', preferredRole: '', skills: '' });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [pwError, setPwError] = useState('');
  const [pwNotice, setPwNotice] = useState('');
  const [pwBusy, setPwBusy] = useState(false);

  useEffect(() => {
    if (!user) return;
    setForm({
      name: user.name || '',
      preferredRole: user.profile?.preferredRole || '',
      skills: (user.profile?.skills || []).join(', '),
    });
  }, [user]);

  async function saveProfile(e) {
    e.preventDefault(); setBusy(true); setError(''); setNotice('');
    // Preserve every existing profile field — only name, target role and
    // skills change here, so nothing from the Profile page is lost.
    const p = user?.profile || {};
    const payload = {
      name: form.name,
      education: p.education || '',
      skills: splitList(form.skills),
      certifications: p.certifications || [],
      experience: p.experience || '',
      preferredRole: form.preferredRole,
      preferredLocation: p.preferredLocation || '',
      workMode: p.workMode || '',
      projects: p.projects || [],
    };
    if (p.graduationYear) payload.graduationYear = p.graduationYear;
    try {
      let data;
      try {
        ({ data } = await api.put('/profile', payload));
      } catch (err) {
        // Older backend shape: profile saving lives on the onboarding route.
        if (err.response?.status === 404 || err.response?.status === 405) {
          ({ data } = await api.post('/profile/onboarding', payload));
        } else throw err;
      }
      if (data?.user) setUser(data.user);
      else setUser({ ...user, name: form.name, profile: { ...p, preferredRole: form.preferredRole, skills: payload.skills } });
      setNotice('Settings saved.');
    } catch (err) { setError(apiError(err, 'Could not save your settings.')); }
    finally { setBusy(false); }
  }

  async function changePassword(e) {
    e.preventDefault(); setPwError(''); setPwNotice('');
    if (!pw.currentPassword || !pw.newPassword) { setPwError('Enter your current and new password.'); return; }
    if (pw.newPassword !== pw.confirm) { setPwError('New password and confirmation do not match.'); return; }
    if (pw.newPassword === pw.currentPassword) { setPwError('New password must be different from your current password.'); return; }
    setPwBusy(true);
    try {
      await api.post('/profile/change-password', {
        currentPassword: pw.currentPassword,
        newPassword: pw.newPassword,
      });
      setPw({ currentPassword: '', newPassword: '', confirm: '' });
      setPwNotice('Password changed. Use your new password next time you log in.');
    } catch (err) { setPwError(apiError(err, 'Could not change your password.')); }
    finally { setPwBusy(false); }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <PageHeader
        title="Settings"
        subtitle="Your account basics and password. Education, projects and preferences live on your profile page."
      />

      <form onSubmit={saveProfile} className="card">
        <h2 className="flex items-center gap-2 font-bold text-navy">
          <UserRound size={18} className="text-teal" /> Account
        </h2>
        <div className="mt-4"><Alert>{error}</Alert></div>
        <div className="mt-2"><Alert type="success">{notice}</Alert></div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="settings-name">Full name</label>
            <input id="settings-name" required className="input" value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor="settings-email">Email</label>
            <input id="settings-email" className="input bg-warm text-slate2" value={user?.email || ''} disabled />
            <p className="mt-1 text-[13px] text-slate2">Email is your login ID and cannot be changed here.</p>
          </div>
          <div>
            <label className="label" htmlFor="settings-role">Target role</label>
            <select id="settings-role" className="input" value={form.preferredRole}
              onChange={(e) => setForm({ ...form, preferredRole: e.target.value })}>
              <option value="">Select a role</option>
              {CAREER_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="settings-skills">Skills</label>
            <SkillAutocomplete id="settings-skills" placeholder="Type a skill, e.g. Java" value={form.skills}
              onChange={(skills) => setForm({ ...form, skills })} />
          </div>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button type="submit" disabled={busy} className="btn-primary">
            {busy ? 'Saving…' : 'Save settings'}
          </button>
          <Link to="/profile" className="text-sm font-semibold text-teal hover:underline">
            Edit full profile
          </Link>
        </div>
      </form>

      <form onSubmit={changePassword} className="card mt-6">
        <h2 className="flex items-center gap-2 font-bold text-navy">
          <KeyRound size={18} className="text-teal" /> Change password
        </h2>
        <div className="mt-4"><Alert>{pwError}</Alert></div>
        <div className="mt-2"><Alert type="success">{pwNotice}</Alert></div>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <div>
            <label className="label" htmlFor="current-password">Current password</label>
            <input id="current-password" type="password" required autoComplete="current-password" className="input"
              value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor="new-password">New password</label>
            <input id="new-password" type="password" required autoComplete="new-password" className="input"
              value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor="confirm-password">Confirm new password</label>
            <input id="confirm-password" type="password" required autoComplete="new-password" className="input"
              value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
          </div>
        </div>
        <button type="submit" disabled={pwBusy} className="btn-primary mt-5">
          {pwBusy ? 'Changing…' : 'Change password'}
        </button>
      </form>
    </div>
  );
}
