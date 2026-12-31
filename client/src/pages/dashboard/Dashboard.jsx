import { Link } from 'react-router-dom';
import {
  FileText, Briefcase, MessagesSquare, Sparkles, Map, CalendarCheck, ClipboardCheck,
  UserRound, ArrowRight, CheckCircle2, Circle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ProgressBar } from '../../components/common/ui';

const SECTIONS = [
  { icon: FileText, title: 'Resume Builder', text: 'Build and tailor an ATS-friendly resume.', to: '/resume', openLabel: 'Open Resume Studio' },
  { icon: Briefcase, title: 'Job Assistant', text: 'Matched fresher jobs and application tracking.', to: '/jobs', openLabel: 'Open Job Assistant' },
  { icon: MessagesSquare, title: 'Interview Preparation', text: 'Question bank and mock interviews with honest feedback.', to: '/interview', openLabel: 'Open Interview Prep' },
  { icon: Sparkles, title: 'Career Mentor', text: 'Readiness score and next steps based on your real progress.', to: '/mentor', openLabel: 'Open Career Mentor' },
  { icon: Map, title: 'Career Roadmap', text: 'Step-by-step learning path for your target role.', to: '/roadmap', openLabel: 'Open Career Roadmap' },
  { icon: CalendarCheck, title: '30-Day Job Challenge', text: 'One real task a day towards job-ready.', to: '/challenge', openLabel: 'Open 30-Day Challenge' },
  { icon: ClipboardCheck, title: 'Skills Assessment', text: 'Check your level, topic by topic.', to: '/assessment', openLabel: 'Open Skills Assessment' },
];

function profileCompletion(user, profile) {
  const checks = [
    Boolean(user?.name),
    Boolean(profile.education),
    Boolean(profile.graduationYear),
    (profile.skills || []).length > 0,
    (profile.projects || []).length > 0,
    Boolean(profile.preferredRole),
    Boolean(profile.preferredLocation),
    Boolean(profile.workMode),
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}

export default function Dashboard() {
  const { user } = useAuth();
  const profile = user?.profile || {};
  const complete = profile.onboardingCompleted;
  const pct = profileCompletion(user, profile);
  const firstName = user?.name?.split(' ')[0] || 'there';

  // Progress checklist reflects real profile state only - nothing invented.
  const checklist = [
    { label: 'Account created', done: true },
    { label: 'Target role picked', done: Boolean(profile.preferredRole) },
    { label: 'Skills added', done: (profile.skills || []).length > 0 },
    { label: 'Project added', done: (profile.projects || []).length > 0 },
    { label: 'Profile complete', done: Boolean(complete) },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight text-navy sm:text-3xl">Hello, {firstName}</h1>
        <p className="mt-2 text-slate2">
          {complete
            ? `Targeting ${profile.preferredRole || 'your first IT role'}${profile.preferredLocation ? ` in ${profile.preferredLocation}` : ''}.`
            : 'Finish your profile so the platform can guide you properly.'}
        </p>
      </div>

      <div className="mb-6 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <section className="card">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-navy">Profile strength</h2>
            <span className="font-bold text-teal">{pct}%</span>
          </div>
          <div className="mt-3"><ProgressBar value={pct} /></div>
          <ul className="mt-5 space-y-2.5 text-sm">
            {checklist.map(({ label, done }) => (
              <li key={label} className="flex items-center gap-2.5">
                {done
                  ? <CheckCircle2 size={17} className="shrink-0 text-teal" />
                  : <Circle size={17} className="shrink-0 text-slate2" />}
                <span className={done ? 'text-charcoal' : 'text-slate2'}>{label}</span>
              </li>
            ))}
          </ul>
          <p className="mt-5 border-t border-line pt-4 text-sm text-slate2">
            Build a daily streak with the{' '}
            <Link to="/challenge" className="font-semibold text-teal hover:underline">30-Day Job Challenge</Link>
            {' '}— one task a day.
          </p>
        </section>

        {complete ? (
          <section className="card">
            <h2 className="font-bold text-navy">Your profile snapshot</h2>
            <dl className="mt-3 space-y-3 text-sm">
              <div><dt className="text-slate2">Education</dt><dd className="font-medium">{profile.education || '—'}{profile.graduationYear ? ` (${profile.graduationYear})` : ''}</dd></div>
              <div><dt className="text-slate2">Target role</dt><dd className="font-medium">{profile.preferredRole || '—'}</dd></div>
              <div>
                <dt className="text-slate2">Skills</dt>
                <dd className="mt-1.5 flex flex-wrap gap-1.5">
                  {(profile.skills || []).length
                    ? profile.skills.map((s) => <span key={s} className="chip !px-2.5 !py-0.5 !text-xs">{s}</span>)
                    : '—'}
                </dd>
              </div>
            </dl>
            <Link to="/profile" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-teal hover:underline">
              Edit profile <ArrowRight size={14} />
            </Link>
          </section>
        ) : (
          <section className="card flex flex-col justify-between gap-4">
            <div className="flex gap-3">
              <span className="icon-badge"><UserRound size={20} /></span>
              <div>
                <h2 className="font-bold text-navy">Complete your profile first</h2>
                <p className="mt-1 text-sm text-slate2">Education, skills, projects and your target role — two minutes.</p>
              </div>
            </div>
            <Link to="/profile" className="btn-primary self-start">Complete profile <ArrowRight size={16} /></Link>
          </section>
        )}
      </div>

      <h2 className="mb-4 text-lg font-bold text-navy">Your career tools</h2>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {SECTIONS.map(({ icon: Icon, title, text, to, openLabel }) => (
          <article key={title} className="card card-hover">
            <div className="flex items-start justify-between">
              <span className="icon-badge"><Icon size={20} /></span>
<span className="badge bg-mint text-teal">Open</span>
            </div>
            <h3 className="mt-4 font-bold text-navy">{title}</h3>
            <p className="mt-1.5 text-sm text-slate2">{text}</p>
            <Link to={to} className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-teal hover:underline">
              {openLabel || 'Open'} <ArrowRight size={14} />
            </Link>
          </article>
        ))}
      </div>
    </div>
  );
}
