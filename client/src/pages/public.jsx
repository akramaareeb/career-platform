import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  FileText, Briefcase, MessagesSquare, Map, CalendarCheck, ClipboardCheck, ArrowRight,
  Search, MapPin, ShieldCheck, GraduationCap,
} from 'lucide-react';
import { PageHeader } from '../components/common/ui';
import { CAREER_ROLES } from '../constants/roles';

const CATEGORIES = [
  { icon: Briefcase, label: 'Fresher Jobs' },
  { icon: GraduationCap, label: 'Internships' },
  { icon: FileText, label: 'Resume Builder' },
  { icon: MessagesSquare, label: 'Interview Prep' },
  { icon: Map, label: 'Career Roadmap' },
  { icon: CalendarCheck, label: '30-Day Challenge' },
];

const FEATURES = [
  { icon: FileText, title: 'Resume that reads well', text: 'Build a clean, ATS-friendly resume from your real skills and projects. Nothing invented, ever.' },
  { icon: Briefcase, title: 'Jobs without the noise', text: 'Fresher roles matched to your profile, with an honest tracker for every application you send.' },
  { icon: MessagesSquare, title: 'Interview practice', text: 'Topic-wise questions with clear answers, plus mock interviews with practical feedback.' },
  { icon: Map, title: 'A roadmap you can follow', text: 'See your skill gaps and exactly what to learn next for the role you want.' },
  { icon: CalendarCheck, title: '30-day job challenge', text: 'Small daily tasks that turn "I should prepare" into steady, visible progress.' },
  { icon: ClipboardCheck, title: 'Know where you stand', text: 'A transparent readiness score that explains itself — no false promises, no guaranteed jobs.' },
];

const JOURNEY = [
  ['Just graduated', 'Degree in hand, many open tabs, no clear direction. That is where most freshers start.'],
  ['Week 1–2: Get clear', 'Set your target role, complete your profile and build a resume that shows your projects properly.'],
  ['Week 3–4: Get ready', 'Daily tasks, interview questions and mock practice. Small steps, done consistently.'],
  ['Apply with confidence', 'Matched fresher roles, every application tracked, and a clear view of what is next.'],
];

export function Landing() {
  const navigate = useNavigate();
  const [role, setRole] = useState('');
  const [location, setLocation] = useState('');

  function search(e) {
    e.preventDefault();
    const qs = new URLSearchParams();
    if (role.trim()) qs.set('q', role.trim());
    if (location.trim()) qs.set('location', location.trim());
    navigate(`/jobs${qs.toString() ? `?${qs}` : ''}`);
  }

  return (
    <div>
      {/* Search-first hero, like established job platforms */}
      <section className="border-b border-line bg-warm">
        <div className="mx-auto max-w-4xl px-4 py-14 text-center sm:px-6 lg:py-20">
          <h1 className="text-4xl font-bold leading-tight tracking-tight text-navy sm:text-5xl">
            Find your first IT job,<br />step by step
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-slate2">
            Resume building, interview preparation and genuine fresher jobs — in one place, free for freshers.
          </p>

          <form
            onSubmit={search}
            className="mx-auto mt-9 flex max-w-3xl flex-col gap-2 rounded-xl border border-line bg-white p-2 text-left shadow-[0_4px_20px_rgba(23,43,77,0.08)] sm:flex-row sm:items-center"
          >
            <label className="flex flex-1 items-center gap-2 px-3">
              <Search size={18} className="shrink-0 text-slate2" />
              <span className="sr-only">Job role or skill</span>
              <input
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="Job role or skill — e.g. React Developer"
                className="w-full py-2.5 text-sm outline-none placeholder:text-slate2"
              />
            </label>
            <label className="flex flex-1 items-center gap-2 border-t border-line px-3 sm:border-l sm:border-t-0">
              <MapPin size={18} className="shrink-0 text-slate2" />
              <span className="sr-only">Location</span>
              <input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Location — e.g. Hyderabad, Remote"
                className="w-full py-2.5 text-sm outline-none placeholder:text-slate2"
              />
            </label>
            <button type="submit" className="btn-primary shrink-0 !px-7 !py-3">Search jobs</button>
          </form>
          <p className="mt-3 flex items-center justify-center gap-1.5 text-[13px] text-slate2">
            <ShieldCheck size={14} className="text-teal" />
            Free for freshers. No fake jobs, no registration fees, no false promises.
          </p>

          <div className="mt-8 flex flex-wrap justify-center gap-2.5">
            {CATEGORIES.map(({ icon: Icon, label }) => (
              <Link key={label} to="/register" className="chip !px-4 !py-2 !text-sm">
                <Icon size={15} className="text-teal" /> {label}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Roles */}
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <h2 className="text-xl font-bold text-navy">Roles we prepare you for</h2>
        <div className="mt-4 flex flex-wrap gap-2">
          {CAREER_ROLES.map((r) => (
            <span key={r} className="chip">{r}</span>
          ))}
        </div>
        <dl className="mt-10 grid grid-cols-2 gap-6 border-y border-line py-7 text-center lg:grid-cols-4">
          {[
            ['30', 'day job challenge'],
            ['10', 'career roles covered'],
            ['7', 'career tools in one place'],
            ['₹0', 'for freshers, always'],
          ].map(([value, label]) => (
            <div key={label}>
              <dt className="sr-only">{label}</dt>
              <dd className="text-3xl font-bold text-navy">{value}</dd>
              <dd className="mt-1 text-sm text-slate2">{label}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-6xl px-4 pb-14 sm:px-6">
        <h2 className="text-2xl font-bold tracking-tight text-navy">Everything a fresher needs, nothing they don&apos;t</h2>
        <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <article key={title} className="card card-hover">
              <span className="icon-badge"><Icon size={20} /></span>
              <h3 className="mt-4 font-bold text-navy">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate2">{text}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Journey */}
      <section className="border-t border-line bg-warm">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <h2 className="text-2xl font-bold tracking-tight text-navy">How a fresher moves forward here</h2>
          <ol className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {JOURNEY.map(([step, text], i) => (
              <li key={step} className="card card-hover">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-navy text-sm font-bold text-white">{i + 1}</span>
                <h3 className="mt-4 font-bold text-navy">{step}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate2">{text}</p>
              </li>
            ))}
          </ol>
          <div className="mt-10 flex flex-col items-start justify-between gap-4 rounded-xl border border-line bg-white p-6 sm:flex-row sm:items-center">
            <div>
              <h3 className="text-lg font-bold text-navy">Start with your profile. It takes two minutes.</h3>
              <p className="mt-1 text-sm text-slate2">Then follow a clear plan instead of guessing what to do next.</p>
            </div>
            <Link to="/register" className="btn-primary shrink-0">Create free account <ArrowRight size={16} /></Link>
          </div>
        </div>
      </section>
    </div>
  );
}

export function About() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <PageHeader title="About us" subtitle="A career-support platform built for IT freshers and entry-level job seekers." />
      <div className="card space-y-4 leading-relaxed text-slate2">
        <p>
          Thousands of BCA, BTech and MCA graduates finish college with skills but no clear next step:
          the resume is weak, the job search is scattered, and interview preparation has no order.
        </p>
        <p>
          Career Platform brings those pieces together — resume building, skill-gap guidance, interview
          preparation, job discovery and application tracking — and keeps the core free for freshers.
        </p>
        <p className="border-l-4 border-teal bg-warm px-4 py-3 font-medium text-charcoal">
          Our mission: helping every IT fresher take the next step towards their first job.
        </p>
        <p>
          We will never promise guaranteed jobs or interview calls. What we promise is honest tools,
          real data and a plan you can actually follow.
        </p>
      </div>
    </div>
  );
}

export function HowItWorks() {
  const steps = [
    ['Tell us about yourself', 'Add your education, skills and projects — or upload your resume and confirm what we extract.'],
    ['Build a strong resume', 'Create an ATS-friendly resume, tailor it to a job description and see which skills are missing.'],
    ['Close your skill gaps', 'Follow a personal roadmap and daily tasks instead of guessing what to learn next.'],
    ['Practise interviews', 'Work through topic-wise questions and mock interviews with constructive feedback.'],
    ['Apply and track', 'Find genuine fresher roles, apply on the employer page and track every status here.'],
  ];
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <PageHeader title="How it works" subtitle="Five honest steps from graduation to job-ready." />
      <div className="space-y-4">
        {steps.map(([title, text], i) => (
          <article key={title} className="card card-hover flex gap-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-navy font-bold text-white">{i + 1}</span>
            <div>
              <h2 className="font-bold text-navy">{title}</h2>
              <p className="mt-1 text-sm leading-relaxed text-slate2">{text}</p>
            </div>
          </article>
        ))}
      </div>
      <Link to="/register" className="btn-primary mt-8">Create your free account <ArrowRight size={16} /></Link>
    </div>
  );
}
