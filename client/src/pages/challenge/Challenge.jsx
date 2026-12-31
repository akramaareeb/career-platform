import { useCallback, useEffect, useState } from 'react';
import { CalendarCheck, Flame, RotateCcw } from 'lucide-react';
import api, { apiError } from '../../services/api';
import { Alert, PageHeader, ProgressBar } from '../../components/common/ui';
import { CAREER_ROLES } from '../../constants/roles';

export default function Challenge() {
  const [challenge, setChallenge] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [role, setRole] = useState('');
  const [busy, setBusy] = useState(false);
  const [restarting, setRestarting] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/platform/challenge');
      setChallenge(data.challenge || null);
      if (data.challenge?.role) setRole(data.challenge.role);
    } catch (e) { setError(apiError(e, 'Could not load your challenge.')); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function start(e) {
    e.preventDefault();
    if (!role) { setError('Pick your target role first.'); return; }
    if (restarting && !window.confirm('Restart the challenge? Your current 30-day progress will be replaced.')) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const { data } = await api.post('/platform/challenge/start', { role });
      if (data.challenge) setChallenge(data.challenge);
      else await load();
      setRestarting(false);
      setNotice('Your 30-day challenge has started. One task a day — you have got this.');
    } catch (err) { setError(apiError(err, 'Could not start the challenge.')); }
    finally { setBusy(false); }
  }

  async function toggle(task) {
    const done = !task.done;
    setChallenge((c) => (c ? {
      ...c,
      tasks: c.tasks.map((t) => (t.day === task.day ? { ...t, done } : t)),
    } : c));
    try {
      const { data } = await api.post('/platform/challenge/toggle', { day: task.day, done });
      if (data.challenge) setChallenge(data.challenge);
    } catch (e) {
      setError(apiError(e, 'Could not save that task.'));
      load();
    }
  }

  if (loading) {
    return <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6"><p className="text-slate2">Loading your challenge…</p></div>;
  }

  const showPicker = !challenge || restarting;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <PageHeader
        title="30-Day Job Challenge"
        subtitle="One small, real task every day for 30 days — resume, skills, applications and interview practice, in order."
      />
      <Alert>{error}</Alert>
      <Alert type="success">{notice}</Alert>

      {showPicker && (
        <form onSubmit={start} className="card mt-4">
          <div className="flex gap-3">
            <span className="icon-badge"><CalendarCheck size={20} /></span>
            <div>
              <h2 className="font-bold text-navy">
                {restarting ? 'Restart with a role' : 'Start your challenge'}
              </h2>
              <p className="mt-1 text-sm text-slate2">
                Pick the role you are targeting. Your 30 daily tasks will be planned around it.
              </p>
            </div>
          </div>
          <div className="mt-5 grid gap-2 sm:grid-cols-2">
            {CAREER_ROLES.map((r) => (
              <button key={r} type="button" onClick={() => setRole(r)}
                className={`rounded-lg border px-4 py-3 text-left text-sm font-medium transition ${
                  role === r ? 'border-teal bg-mint font-semibold text-teal' : 'border-line bg-white text-charcoal hover:border-teal'}`}>
                {r}
              </button>
            ))}
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <button type="submit" disabled={busy || !role} className="btn-primary">
              {busy ? 'Starting…' : restarting ? 'Restart challenge' : 'Start 30-day challenge'}
            </button>
            {restarting && (
              <button type="button" onClick={() => setRestarting(false)} className="btn-secondary">Keep current challenge</button>
            )}
          </div>
        </form>
      )}

      {challenge && !restarting && (
        <>
          <section className="card mt-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-bold text-navy">{challenge.role}</h2>
                <p className="mt-0.5 text-sm text-slate2">
                  {challenge.completed} of {(challenge.tasks || []).length} tasks done
                  {challenge.startedAt && ` · started ${new Date(challenge.startedAt).toLocaleDateString()}`}
                </p>
              </div>
              <div className="flex items-center gap-4">
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy">
                  <Flame size={17} className="text-accent" />
                  {challenge.streak || 0}-day streak
                </span>
                <span className="text-2xl font-bold text-teal">{challenge.percent || 0}%</span>
              </div>
            </div>
            <div className="mt-3"><ProgressBar value={challenge.percent} /></div>
            {(challenge.percent || 0) >= 100 && (
              <p className="mt-3 rounded-lg bg-mint px-4 py-3 text-sm font-medium text-teal">
                Challenge complete — 30 days of real work done. Keep applying and practising.
              </p>
            )}
            <button type="button" onClick={() => setRestarting(true)} className="btn-secondary mt-4 !px-4 !py-2">
              <RotateCcw size={14} /> Restart challenge
            </button>
          </section>

          <ol className="mt-5 space-y-3">
            {(challenge.tasks || []).map((task) => (
              <li key={task.day} className={`card !p-5 ${task.done ? 'border-teal/40 bg-mint/40' : ''}`}>
                <label className="flex cursor-pointer items-start gap-3">
                  <input type="checkbox" checked={Boolean(task.done)} onChange={() => toggle(task)}
                    className="mt-1 h-5 w-5 shrink-0 rounded border-line accent-[#287C78]"
                    aria-label={`Mark day ${task.day} ${task.done ? 'not done' : 'done'}`} />
                  <span>
                    <span className="badge bg-warm text-slate2">Day {task.day}</span>
                    <span className={`mt-1.5 block font-bold ${task.done ? 'text-slate2 line-through' : 'text-navy'}`}>
                      {task.title}
                    </span>
                    {task.detail && <span className="mt-1 block text-sm text-slate2">{task.detail}</span>}
                  </span>
                </label>
              </li>
            ))}
          </ol>
          {(challenge.tasks || []).length === 0 && (
            <div className="card mt-5 text-center">
              <p className="font-semibold text-navy">No tasks in this challenge yet</p>
              <p className="mx-auto mt-1 max-w-md text-sm text-slate2">Restart the challenge to generate your 30 daily tasks.</p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
