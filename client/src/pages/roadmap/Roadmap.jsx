import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Monitor, Server, Layers, Coffee, Terminal, Atom, Hexagon, Braces, Bug, BarChart3,
  Map, Flag, Target, Hammer, Briefcase, MessagesSquare, Clock, Check,
  GraduationCap, Save,
} from 'lucide-react';
import api, { apiError } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Alert, PageHeader, ProgressBar } from '../../components/common/ui';
import SkillAutocomplete from '../../components/common/SkillAutocomplete';

const ROLE_ICONS = {
  'Frontend Developer': Monitor,
  'Backend Developer': Server,
  'Full Stack Developer': Layers,
  'Java Developer': Coffee,
  'Python Developer': Terminal,
  'React Developer': Atom,
  'Node.js Developer': Hexagon,
  'Software Engineer': Braces,
  'QA Tester': Bug,
  'Data Analyst': BarChart3,
};

const LEVELS = [
  {
    value: 'student', label: 'Student', icon: GraduationCap,
    text: 'Still studying - fit this around classes and aim first for internships.',
  },
  {
    value: 'fresher', label: 'Fresher', icon: Briefcase,
    text: 'Graduated - treat this like a job and start applying from the marked phase.',
  },
];

const normalize = (skill) => String(skill || '').trim().toLowerCase().replace(/\s+/g, ' ');

export default function Roadmap() {
  const { user } = useAuth();
  const profile = user?.profile || {};
  const profileSkills = useMemo(() => profile.skills || [], [profile.skills]);

  const [roles, setRoles] = useState([]);
  const [selectedRole, setSelectedRole] = useState('');
  const [roadmap, setRoadmap] = useState(null);
  const [level, setLevel] = useState('fresher');
  const [knownSkills, setKnownSkills] = useState(profileSkills);
  const [completed, setCompleted] = useState([]);
  const [loadingRoles, setLoadingRoles] = useState(true);
  const [loadingRoadmap, setLoadingRoadmap] = useState(false);
  const [error, setError] = useState('');
  const [saveState, setSaveState] = useState('');

  const dirtyRef = useRef(false);
  const choicesTouchedRef = useRef(false);
  const loadSeqRef = useRef(0);
  const latestRef = useRef({});
  latestRef.current = { selectedRole, level, knownSkills, completed };

  const saveProgress = useCallback(async (snapshot) => {
    const { selectedRole: role, level: lvl, knownSkills: skills, completed: done } = snapshot;
    if (!role) return;
    setSaveState('Saving…');
    try {
      const { data } = await api.put(`/roadmap/${encodeURIComponent(role)}/progress`, {
        level: lvl, knownSkills: skills, completedTopicIds: done,
      });
      setRoles((prev) => prev.map((item) => (
        item.role === role ? { ...item, progress: data.progress } : item
      )));
      const latest = latestRef.current;
      if (latest.selectedRole === role
        && JSON.stringify([latest.level, latest.knownSkills, latest.completed])
          === JSON.stringify([lvl, skills, done])) {
        dirtyRef.current = false;
        setSaveState('Progress saved');
      }
    } catch (e) {
      setSaveState('');
      setError(apiError(e, 'Could not save your progress. Please try again.'));
    }
  }, []);

  // Auto-save shortly after any user change (never on initial load).
  useEffect(() => {
    if (!dirtyRef.current || !roadmap || !selectedRole) return undefined;
    const timer = setTimeout(() => saveProgress(latestRef.current), 800);
    return () => clearTimeout(timer);
  }, [completed, knownSkills, level, roadmap, selectedRole, saveProgress]);

  const loadRoadmap = useCallback(async (role) => {
    const seq = ++loadSeqRef.current;
    setLoadingRoadmap(true);
    setError('');
    try {
      const { data } = await api.get(`/roadmap/${encodeURIComponent(role)}`);
      if (seq !== loadSeqRef.current) return;
      setRoadmap(data.roadmap);
      setCompleted(data.progress.completedTopicIds || []);
      if (choicesTouchedRef.current) {
        // User set level/skills before picking a role: keep those choices,
        // merge with any saved skills, and let auto-save persist them.
        choicesTouchedRef.current = false;
        const merged = [...(data.progress.knownSkills || [])];
        for (const skill of latestRef.current.knownSkills) {
          if (!merged.some((item) => normalize(item) === normalize(skill))) merged.push(skill);
        }
        setKnownSkills(merged.slice(0, 50));
        dirtyRef.current = true;
        setSaveState('Unsaved changes');
      } else if (data.progress.saved) {
        dirtyRef.current = false;
        setLevel(data.progress.level);
        setKnownSkills(data.progress.knownSkills || []);
        setSaveState('Saved progress loaded');
      } else {
        // New roadmap: prefill skills from the profile, keep chosen level.
        dirtyRef.current = false;
        setKnownSkills(profileSkills);
        setSaveState('');
      }
    } catch (e) {
      if (seq === loadSeqRef.current) setError(apiError(e, 'Could not load this roadmap.'));
    } finally {
      if (seq === loadSeqRef.current) setLoadingRoadmap(false);
    }
  }, [profileSkills]);

  useEffect(() => {
    api.get('/roadmap')
      .then(({ data }) => {
        setRoles(data.roles);
        const preferred = profile.preferredRole;
        const initial = data.roles.some((item) => item.role === preferred)
          ? preferred
          : (data.progress[0]?.role || '');
        if (initial) {
          setSelectedRole(initial);
          loadRoadmap(initial);
        }
      })
      .catch((e) => setError(apiError(e, 'Could not load roadmaps.')))
      .finally(() => setLoadingRoles(false));
    // Run once on mount; profile values are the prefill source.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function selectRole(role) {
    if (role === selectedRole) return;
    if (dirtyRef.current) await saveProgress(latestRef.current);
    setSelectedRole(role);
    setRoadmap(null);
    loadRoadmap(role);
  }

  function markDirty() {
    dirtyRef.current = true;
    if (!latestRef.current.selectedRole) choicesTouchedRef.current = true;
    setSaveState('Unsaved changes');
  }

  function toggleTopic(topicId) {
    markDirty();
    setCompleted((prev) => (
      prev.includes(topicId) ? prev.filter((id) => id !== topicId) : [...prev, topicId]
    ));
  }

  function addSkills(raw) {
    const additions = String(raw).split(',').map((s) => s.trim()).filter(Boolean);
    if (!additions.length) return;
    const existing = new Set(knownSkills.map(normalize));
    const fresh = additions.filter((skill) => !existing.has(normalize(skill)));
    if (fresh.length) {
      markDirty();
      setKnownSkills((prev) => [...prev, ...fresh].slice(0, 50));
    }
  }

  const knownSet = useMemo(() => new Set(knownSkills.map(normalize)), [knownSkills]);
  const totalTopics = roadmap?.totalTopics || 0;
  const percent = totalTopics ? Math.round((completed.length / totalTopics) * 100) : 0;
  const profileSkillsToAdd = profileSkills.filter((skill) => !knownSet.has(normalize(skill)));

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <PageHeader
        eyebrow="Career Roadmap"
        title="Your step-by-step learning roadmap"
        subtitle="Pick your field, tell us what you already know, then work through the phases in order. Tick topics only when you have genuinely learned them - your progress is saved to your account."
      />
      <div className="mb-6"><Alert>{error}</Alert></div>

      <h2 className="mb-1 text-lg font-bold text-navy">1. Choose your field</h2>
      <p className="mb-4 text-sm text-slate2">
        {profile.preferredRole
          ? `Prefilled from your profile: ${profile.preferredRole}. You can switch any time - progress is saved per role.`
          : 'Choose the role you want to prepare for. You can switch any time - progress is saved per role.'}
      </p>
      {loadingRoles ? (
        <p className="py-10 text-center text-slate2">Loading roadmaps…</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {roles.map((item) => {
            const Icon = ROLE_ICONS[item.role] || Map;
            const selected = item.role === selectedRole;
            return (
              <button
                key={item.role}
                type="button"
                aria-pressed={selected}
                onClick={() => selectRole(item.role)}
                className={`card card-hover text-left ${selected ? '!border-teal bg-mint/50' : ''}`}
              >
                <span className="flex items-start justify-between gap-3">
                  <span className="icon-badge"><Icon size={20} /></span>
                  {item.progress && (
                    <span className="badge bg-mint text-teal">{item.progress.percent}% complete</span>
                  )}
                </span>
                <span className="mt-3 block font-bold text-navy">{item.role}</span>
                <span className="mt-1 block text-sm text-slate2">{item.summary}</span>
                <span className="mt-3 flex items-center gap-1.5 text-[13px] font-medium text-charcoal">
                  <Clock size={14} className="text-teal" />
                  {item.totalPhases} phases · {item.totalTopics} topics · about {item.totalDurationWeeks} weeks (estimate)
                </span>
              </button>
            );
          })}
        </div>
      )}

      <h2 className="mb-1 mt-10 text-lg font-bold text-navy">2. Your level and skills you already know</h2>
      <p className="mb-4 text-sm text-slate2">
        Topics matching your skills are flagged below - nothing is ticked for you.
      </p>
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="card">
          <h3 className="font-bold text-navy">Are you a student or a fresher?</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {LEVELS.map(({ value, label, icon: Icon, text }) => (
              <button
                key={value}
                type="button"
                aria-pressed={level === value}
                onClick={() => { if (level !== value) { markDirty(); setLevel(value); } }}
                className={`rounded-lg border p-4 text-left transition ${
                  level === value ? 'border-teal bg-mint/50' : 'border-line bg-white hover:border-navy/30'
                }`}
              >
                <span className="flex items-center gap-2 font-semibold text-navy">
                  <Icon size={17} className="text-teal" /> {label}
                </span>
                <span className="mt-1 block text-[13px] text-slate2">{text}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="card">
          <h3 className="font-bold text-navy">Skills you already know</h3>
          <p className="mt-1 text-[13px] text-slate2">
            Prefilled from your profile. Add or remove skills, then tick flagged topics only if they are true for you.
          </p>
          <div className="mt-3">
            <SkillAutocomplete
              placeholder="Type a skill, e.g. Java"
              ariaLabel="Add a skill you already know"
              value={knownSkills}
              onChange={(skills) => { markDirty(); setKnownSkills(skills.slice(0, 50)); }}
            />
          </div>
          {profileSkillsToAdd.length > 0 && (
            <p className="mt-3 text-[13px] text-slate2">
              From your profile:{' '}
              {profileSkillsToAdd.map((skill) => (
                <button
                  key={skill}
                  type="button"
                  onClick={() => addSkills(skill)}
                  className="mr-1.5 font-semibold text-teal hover:underline"
                >
                  + {skill}
                </button>
              ))}
            </p>
          )}
        </section>
      </div>

      <h2 className="mb-4 mt-10 text-lg font-bold text-navy">3. Follow your roadmap</h2>
      {!selectedRole && !loadingRoles && (
        <section className="card py-12 text-center">
          <span className="icon-badge mx-auto"><Map size={20} /></span>
          <p className="mt-3 font-semibold text-navy">Pick a field above to see your roadmap</p>
          <p className="mt-1 text-sm text-slate2">Each roadmap is a clear order of phases, topics and mini projects.</p>
        </section>
      )}
      {selectedRole && loadingRoadmap && (
        <p className="py-10 text-center text-slate2">Loading your {selectedRole} roadmap…</p>
      )}

      {roadmap && !loadingRoadmap && (
        <>
          <section className="card mb-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h3 className="text-xl font-bold text-navy">{roadmap.role} roadmap</h3>
                <p className="mt-1 max-w-2xl text-sm text-slate2">{roadmap.summary}</p>
                <p className="mt-2 flex items-center gap-1.5 text-[13px] font-medium text-charcoal">
                  <Clock size={14} className="text-teal" />
                  About {roadmap.totalDurationWeeks} weeks in total (estimate) · {roadmap.durationNote}
                </p>
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold text-teal">{percent}%</p>
                <p className="text-[13px] text-slate2">{completed.length} of {totalTopics} topics done</p>
              </div>
            </div>
            <div className="mt-4"><ProgressBar value={percent} /></div>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                className="btn-primary !px-4 !py-2"
                onClick={() => saveProgress(latestRef.current)}
              >
                <Save size={15} /> Save progress
              </button>
              <span className="text-[13px] text-slate2" role="status">
                {saveState || 'Ticks save automatically as you go.'}
              </span>
            </div>
          </section>

          <div className="grid items-start gap-6 lg:grid-cols-[1fr_320px]">
            <div className="relative">
              <span aria-hidden="true" className="absolute bottom-6 left-[19px] top-6 w-px bg-line" />
              <div className="space-y-6">
                {roadmap.phases.map((phase) => {
                  const doneInPhase = phase.topics.filter((topic) => completed.includes(topic.id)).length;
                  const phaseDone = doneInPhase === phase.topics.length;
                  return (
                    <div key={phase.phaseNumber} className="relative flex gap-4">
                      <span
                        className={`z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold ${
                          phaseDone
                            ? 'border-teal bg-teal text-white'
                            : 'border-navy bg-white text-navy'
                        }`}
                      >
                        {phaseDone ? <Check size={17} /> : phase.phaseNumber}
                      </span>
                      <div className="min-w-0 flex-1">
                        {phase.isApplyFromPhase && (
                          <div className="mb-3 flex gap-2.5 rounded-lg border border-teal/40 bg-mint px-4 py-3 text-sm">
                            <Flag size={17} className="mt-0.5 shrink-0 text-teal" />
                            <p>
                              <b className="text-navy">Start applying from this phase.</b>{' '}
                              <span className="text-charcoal">{roadmap.whenToStartApplying}</span>
                            </p>
                          </div>
                        )}
                        <article className="card">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <p className="text-xs font-bold uppercase tracking-widest text-teal">
                                Phase {phase.phaseNumber}
                              </p>
                              <h4 className="mt-1 font-bold text-navy">{phase.title}</h4>
                            </div>
                            <span className="badge bg-warm text-slate2">
                              About {phase.durationWeeks} {phase.durationWeeks === 1 ? 'week' : 'weeks'} (estimate)
                            </span>
                          </div>
                          <p className="mt-2 flex gap-1.5 text-sm text-slate2">
                            <Target size={15} className="mt-0.5 shrink-0 text-teal" />
                            <span><b className="text-charcoal">Milestone:</b> {phase.milestone}</span>
                          </p>
                          <p className="mt-1 text-[13px] font-medium text-slate2">
                            {doneInPhase} of {phase.topics.length} topics done
                          </p>

                          <ul className="mt-2 divide-y divide-line">
                            {phase.topics.map((topic) => {
                              const done = completed.includes(topic.id);
                              const maybeKnown = !done
                                && (topic.skills || []).some((skill) => knownSet.has(normalize(skill)));
                              return (
                                <li key={topic.id}>
                                  <label className="flex cursor-pointer gap-3 py-3">
                                    <input
                                      type="checkbox"
                                      checked={done}
                                      onChange={() => toggleTopic(topic.id)}
                                      className="mt-0.5 h-5 w-5 shrink-0 accent-[#287C78]"
                                    />
                                    <span className="min-w-0">
                                      <span className={`block text-sm font-semibold ${done ? 'text-slate2 line-through' : 'text-charcoal'}`}>
                                        {topic.title}
                                      </span>
                                      <span className="mt-0.5 block text-sm text-slate2">{topic.whatToLearn}</span>
                                      {maybeKnown && (
                                        <span className="badge mt-1.5 bg-[#FFF4E5] text-[#8A5A12]">
                                          You may already know this - tick it only if it is true
                                        </span>
                                      )}
                                    </span>
                                  </label>
                                </li>
                              );
                            })}
                          </ul>

                          <div className="mt-3 flex gap-2.5 rounded-lg border border-line bg-warm px-4 py-3 text-sm">
                            <Hammer size={16} className="mt-0.5 shrink-0 text-teal" />
                            <p>
                              <b className="text-navy">Mini project:</b>{' '}
                              <span className="text-charcoal">{phase.miniProject}</span>
                            </p>
                          </div>
                        </article>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <aside className="space-y-5 lg:sticky lg:top-24">
              <section className="card">
                <h4 className="flex items-center gap-2 font-bold text-navy">
                  <Flag size={17} className="text-teal" /> When to start applying
                </h4>
                <p className="mt-2 text-sm text-slate2">{roadmap.whenToStartApplying}</p>
              </section>
              <section className="card">
                <h4 className="flex items-center gap-2 font-bold text-navy">
                  <Briefcase size={17} className="text-teal" /> Jobs this prepares you for
                </h4>
                <ul className="mt-2 space-y-1.5 text-sm text-charcoal">
                  {roadmap.targetJobTypes.map((job) => <li key={job}>{job}</li>)}
                </ul>
              </section>
              <section className="card">
                <h4 className="flex items-center gap-2 font-bold text-navy">
                  <MessagesSquare size={17} className="text-teal" /> Interview preparation focus
                </h4>
                <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-charcoal">
                  {roadmap.interviewPrepFocus.map((item) => <li key={item}>{item}</li>)}
                </ul>
              </section>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
