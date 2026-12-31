import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Plus, Copy, Trash2, Save, Printer, SearchCheck, Sparkles, FileText,
  ChevronLeft, ChevronRight, Wand2, PenLine, X, FileUp,
} from 'lucide-react';
import api, { apiError } from '../../services/api';
import { Alert, PageHeader, ProgressBar } from '../../components/common/ui';
import { CAREER_ROLES } from '../../constants/roles';
import SkillAutocomplete from '../../components/common/SkillAutocomplete';
import { useAuth } from '../../context/AuthContext';
import ResumePreview from './ResumePreview';
import AtsPanel from './AtsPanel';
import MissingSkills from './MissingSkills';
import { printResumePdf, downloadResumeWord } from './downloadResume';
import { parseResumeText } from './parseResumeText';
import {
  CONTACT_FIELDS, normalizeContactValue, applyContactToResume, refreshContactCategory,
} from './contactLinks';
import {
  computeAtsScore, composeProjectDescription, composeSummary, hasResumeContent,
} from './atsScore';

// Fresh form: identity only. Do NOT seed skills/projects/education/target
// role from the profile — that resurrected deleted-resume data in the ATS
// Top fixes on every refresh/New even with zero saved resumes.
const blank = (user) => ({
  title: 'My Resume', targetRole: '', template: 'navy',
  personal: {
    fullName: user?.name || '', headline: '', email: user?.email || '', phone: '',
    location: user?.profile?.preferredLocation || '', linkedin: '', github: '', portfolio: '',
  },
  summary: '', skills: [], education: [], projects: [],
  certifications: [], experience: [], achievements: [],
});

const lines = (arr) => (arr || []).join('\n');
const parseLines = (s) => s.split('\n').map((x) => x.trim()).filter(Boolean);

const WIZARD_STEPS = ['Personal', 'Education', 'Skills', 'Projects', 'Summary & finish'];
const SECTION_STEP = { personal: 1, education: 2, skills: 3, projects: 4, summary: 5, experience: 5 };

function Field({ label, children }) {
  return <label className="block"><span className="label">{label}</span>{children}</label>;
}

export default function ResumeStudio() {
  const { user } = useAuth();
  const [tab, setTab] = useState('builder');
  const [mode, setMode] = useState('wizard'); // 'wizard' | 'all'
  const [step, setStep] = useState(1);
  const [resumes, setResumes] = useState([]);
  const [currentId, setCurrentId] = useState(null);
  const [form, setForm] = useState(() => blank(user));
  const [aiConfigured, setAiConfigured] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // ATS before/after: snapshot of the score just before a one-click fix.
  const [snapshot, setSnapshot] = useState(null);
  const [summaryDraft, setSummaryDraft] = useState('');
  const [helpers, setHelpers] = useState({}); // project index -> {open, problem, action, result}

  // Analysis state
  const [resumeText, setResumeText] = useState('');
  const [jd, setJd] = useState('');
  const [analysis, setAnalysis] = useState(null);
  const [addingSkill, setAddingSkill] = useState('');
  const [addingContact, setAddingContact] = useState('');
  const [addedSkills, setAddedSkills] = useState([]); // added this session via missing-skill chips
  const [showDownload, setShowDownload] = useState(false);
  const [aiResult, setAiResult] = useState('');
  // Uploaded/pasted resume parsed into sections: adding a skill edits THIS
  // resume (its own name/projects/education), never the profile-based one.
  const [parsedResume, setParsedResume] = useState(null);
  const [parseInfo, setParseInfo] = useState(null); // {sectionsFound, sparse}
  const [uploadedResumeId, setUploadedResumeId] = useState(null);

  // Live ATS score: identical rule-based logic to the server (atsScore.js).
  const ats = useMemo(
    () => computeAtsScore({ resume: form, targetRole: form.targetRole || '' }),
    [form],
  );

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/resumes');
      setResumes(data.resumes);
      setAiConfigured(Boolean(data.aiConfigured));
      if (data.resumes.length && !currentId) {
        setCurrentId(data.resumes[0]._id);
        setForm({ ...blank(user), ...data.resumes[0] });
      }
    } catch (e) { setError(apiError(e)); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { load(); }, [load]);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const setPersonal = (patch) => setForm((f) => ({ ...f, personal: { ...f.personal, ...patch } }));
  const setItem = (key, i, patch) => setForm((f) => ({
    ...f, [key]: f[key].map((x, j) => (j === i ? { ...x, ...patch } : x)),
  }));
  const addItem = (key, item) => setForm((f) => ({ ...f, [key]: [...f[key], item] }));
  const removeItem = (key, i) => setForm((f) => ({ ...f, [key]: f[key].filter((_, j) => j !== i) }));

  // Run a one-click fix, remembering the score from just before it so the
  // panel can show the change (+X) as the resume updates.
  function applyFix(label, fn) {
    setSnapshot({ before: ats.overall, label });
    fn();
  }

  function jumpTo(section) {
    if (mode === 'wizard' && SECTION_STEP[section]) setStep(SECTION_STEP[section]);
    setTimeout(() => {
      document.getElementById(`resume-section-${section}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  }

  function addProjectEntry() {
    applyFix('added a project entry', () => addItem('projects', {
      title: '', description: '', techStack: [], liveUrl: '', githubUrl: '',
    }));
    jumpTo('projects');
  }

  function addEducationEntry() {
    applyFix('added an education entry', () => addItem('education', {
      degree: '', institution: '', year: '', score: '',
    }));
    jumpTo('education');
  }

  function openProjectHelper() {
    if (!form.projects.length) {
      addProjectEntry();
      setHelpers((h) => ({ ...h, 0: { ...h[0], open: true } }));
      return;
    }
    const idx = Math.max(0, form.projects.findIndex(
      (p) => (p.description || '').trim().length < 120,
    ));
    setHelpers((h) => ({ ...h, [idx]: { ...h[idx], open: true } }));
    jumpTo('projects');
  }

  function generateSummaryDraft() {
    const draft = composeSummary(form);
    if (!draft) {
      setError('Add a target role, a few skills, a project or your education first - the summary draft is composed only from facts already on your resume.');
      return;
    }
    setError('');
    setSummaryDraft(draft);
    jumpTo('summary');
  }

  function fixActionLabel(f) {
    if (f.categoryId === 'sections' && /education/i.test(f.fix)) return 'Add education entry';
    if (f.categoryId === 'sections' && /project/i.test(f.fix)) return 'Add project entry';
    if (f.categoryId === 'sections' && /summary/i.test(f.fix)) return 'Draft my summary';
    if (f.categoryId === 'sections') return 'Go to that section';
    if (f.categoryId === 'skills') return 'Go to skills';
    if (f.categoryId === 'contact') return 'Go to personal details';
    if (f.categoryId === 'projects' || f.categoryId === 'quantified') return 'Open project helper';
    if (f.categoryId === 'keywords') return 'Go to skills';
    if (f.categoryId === 'formatting') return 'Review summary & length';
    return null;
  }

  function onFixAction(f) {
    if (f.categoryId === 'sections' && /education/i.test(f.fix)) {
      if (form.education.some((e) => (e.degree || '').trim())) jumpTo('education');
      else addEducationEntry();
    } else if (f.categoryId === 'sections' && /project/i.test(f.fix)) {
      if (form.projects.some((p) => (p.title || '').trim())) jumpTo('projects');
      else addProjectEntry();
    } else if (f.categoryId === 'sections' && /summary/i.test(f.fix)) {
      generateSummaryDraft();
    } else if (f.categoryId === 'sections' && /skill/i.test(f.fix)) {
      jumpTo('skills');
    } else if (f.categoryId === 'sections') {
      jumpTo('personal');
    } else if (f.categoryId === 'skills' || f.categoryId === 'keywords') {
      jumpTo('skills');
    } else if (f.categoryId === 'contact') {
      jumpTo('personal');
    } else if (f.categoryId === 'projects' || f.categoryId === 'quantified') {
      openProjectHelper();
    } else if (f.categoryId === 'formatting') {
      jumpTo('summary');
    }
  }

  async function persistResume(nextForm, idOverride) {
    const payload = { ...nextForm };
    delete payload._id; delete payload.user; delete payload.createdAt; delete payload.updatedAt; delete payload.__v;
    const id = idOverride === undefined ? currentId : idOverride;
    const { data } = id
      ? await api.put(`/resumes/${id}`, payload)
      : await api.post('/resumes', payload);
    setCurrentId(data.resume._id);
    setResumes((xs) => {
      const rest = xs.filter((x) => x._id !== data.resume._id);
      return [data.resume, ...rest];
    });
    return data.resume;
  }

  // Click a missing skill -> added to the resume and saved automatically,
  // moves from Missing to Matched, download option appears. When the
  // analysis came from an uploaded/pasted resume, the skill goes into THAT
  // parsed resume (its own name/projects/education) and is saved as a new
  // saved resume — the profile-based builder resume is never substituted
  // or overwritten.
  async function addSkill(skill, { fromAnalysis = false } = {}) {
    if (addingSkill) return;
    setAddingSkill(skill); setError('');
    const fromUpload = fromAnalysis && Boolean(parsedResume);
    const base = fromUpload ? parsedResume : form;
    const detected = fromUpload
      ? [...(analysis?.resumeSkills || []), ...(analysis?.matchedSkills || [])]
      : [];
    const skills = [...new Set([...base.skills, ...detected, skill])];
    const nextForm = {
      ...base, skills,
      targetRole: base.targetRole || form.targetRole || '',
      template: form.template || base.template || 'navy',
    };
    setSnapshot({ before: ats.overall, label: `added ${skill}` });
    setForm(nextForm);
    if (fromUpload) setParsedResume(nextForm);
    setAddedSkills((xs) => [...new Set([...xs, skill])]);
    setShowDownload(true);
    if (fromAnalysis) {
      setAnalysis((a) => {
        if (!a) return a;
        const matchedSkills = [...new Set([...a.matchedSkills, skill])];
        const missingSkills = a.missingSkills.filter((s) => s !== skill);
        const wanted = matchedSkills.length + missingSkills.length;
        return {
          ...a, matchedSkills, missingSkills,
          matchPercent: wanted ? Math.round((matchedSkills.length / wanted) * 100) : a.matchPercent,
        };
      });
    }
    try {
      // Uploaded resume saves as its own saved resume (first click creates
      // it, later clicks update it) so an existing builder resume of a
      // different person/profile is never overwritten.
      const saved = await persistResume(nextForm, fromUpload ? uploadedResumeId : undefined);
      if (fromUpload) setUploadedResumeId(saved._id);
      setNotice(`${skill} added to ${nextForm.personal?.fullName ? `${nextForm.personal.fullName}'s` : 'your'} resume and saved. Download the updated resume below.`);
    } catch (e) {
      setError(`${skill} was added on screen, but saving failed: ${apiError(e)} Press Save resume in the builder to retry — the download below still includes ${skill}.`);
    } finally { setAddingSkill(''); }
  }

  // Add/edit a missing contact detail (LinkedIn, GitHub, email, phone)
  // directly from the ATS panel. Same care as addSkill: when the analysis
  // came from an uploaded/pasted resume, the detail goes into THAT parsed
  // resume and saves as its own saved resume — a different builder resume
  // is never overwritten. Returns an error string, or null on success.
  async function addContact(field, rawValue, { fromAnalysis = false } = {}) {
    const checked = normalizeContactValue(field, rawValue);
    if (!checked.ok) return checked.error;
    if (addingContact) return 'Please wait, the previous detail is still being added.';
    const label = CONTACT_FIELDS[field]?.label || field;
    setAddingContact(field); setError('');
    const fromUpload = fromAnalysis && Boolean(parsedResume);
    const base = fromUpload ? parsedResume : form;
    const detected = fromUpload
      ? [...(analysis?.resumeSkills || []), ...(analysis?.matchedSkills || [])]
      : [];
    const nextForm = {
      ...applyContactToResume(base, field, checked.value),
      skills: [...new Set([...(base.skills || []), ...detected])],
      targetRole: base.targetRole || form.targetRole || '',
      template: form.template || base.template || 'navy',
    };
    setSnapshot({
      before: fromAnalysis && analysis?.atsScore ? analysis.atsScore.overall : ats.overall,
      label: `added ${label}`,
    });
    setForm(nextForm);
    if (fromUpload) setParsedResume(nextForm);
    if (fromAnalysis) {
      // Flip the check to ✓ and update the score right away.
      setAnalysis((a) => (a?.atsScore
        ? { ...a, atsScore: refreshContactCategory(a.atsScore, nextForm.personal) }
        : a));
      setShowDownload(true);
    }
    try {
      const saved = await persistResume(nextForm, fromUpload ? uploadedResumeId : undefined);
      if (fromUpload) setUploadedResumeId(saved._id);
      setNotice(`${label} added to ${nextForm.personal?.fullName ? `${nextForm.personal.fullName}'s` : 'your'} resume and saved.${fromAnalysis ? ' Download the updated resume below — it includes the new detail.' : ''}`);
      return null;
    } catch (e) {
      setError(`${label} was added on screen, but saving failed: ${apiError(e)} Press Save resume in the builder to retry — the download still includes it.`);
      return null; // value is on the resume; do not keep the form open
    } finally { setAddingContact(''); }
  }

  async function save() {
    setBusy(true); setError(''); setNotice('');
    try {
      await persistResume(form);
      setNotice('Resume saved.');
    } catch (e) { setError(apiError(e)); } finally { setBusy(false); }
  }

  function resetExtras() {
    setSnapshot(null); setSummaryDraft(''); setHelpers({}); setAddedSkills([]); setShowDownload(false);
    setParsedResume(null); setParseInfo(null); setUploadedResumeId(null);
    setAnalysis(null); setAiResult('');
  }
  function newResume() {
    setCurrentId(null); setForm(blank(user)); setNotice(''); setStep(1); resetExtras();
  }
  function openResume(r) {
    setCurrentId(r._id); setForm({ ...blank(user), ...r }); setTab('builder'); resetExtras();
  }

  async function duplicate(r) {
    try {
      const { data } = await api.post(`/resumes/${r._id}/duplicate`);
      setResumes((xs) => [data.resume, ...xs]);
      openResume(data.resume);
    } catch (e) { setError(apiError(e)); }
  }

  async function remove(r) {
    if (!window.confirm(`Delete "${r.title}"? This cannot be undone.`)) return;
    try {
      await api.delete(`/resumes/${r._id}`);
      setResumes((xs) => xs.filter((x) => x._id !== r._id));
      if (currentId === r._id || uploadedResumeId === r._id) newResume();
      else resetExtras(); // no ATS snapshot/analysis from a deleted resume
    } catch (e) { setError(apiError(e)); }
  }

  async function runAnalysis(useSaved) {
    setBusy(true); setError(''); setAnalysis(null); setAddedSkills([]); setShowDownload(false);
    if (useSaved) {
      setParsedResume(null); setParseInfo(null); setUploadedResumeId(null);
    } else {
      // Parse the uploaded/pasted text now so preview + download later show
      // this same resume with any added skill.
      const { resume, sectionsFound, sparse } = parseResumeText(resumeText);
      setParsedResume(resume); setParseInfo({ sectionsFound, sparse });
      setUploadedResumeId(null);
    }
    try {
      const { data } = await api.post('/resumes/analyze', {
        resumeId: useSaved ? currentId || undefined : undefined,
        resumeText: useSaved ? '' : resumeText,
        jobDescription: jd,
        targetRole: form.targetRole || '',
      });
      setAnalysis(data.analysis);
      setAiConfigured(Boolean(data.aiConfigured));
    } catch (e) { setError(apiError(e)); } finally { setBusy(false); }
  }

  // Resume FILE analysis: the file stays in its own type (PDF/DOCX/photo)
  // and is sent to the server as-is. Converted text is never shown in a
  // text box — the server returns only analysis + parsed resume.
  const [resumeFile, setResumeFile] = useState(null);
  const [fileUrl, setFileUrl] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [showPaste, setShowPaste] = useState(false);

  function selectFile(file) {
    if (!file) return;
    if (!/\.(pdf|docx|txt|jpe?g|png|webp)$/i.test(file.name)) {
      setError('This file type is not supported. Please upload a PDF, DOCX, JPG, PNG, WebP or TXT file.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('This file is too large. Please upload a file smaller than 5 MB.');
      return;
    }
    setError(''); setNotice('');
    setResumeFile(file);
    setFileUrl((old) => { if (old) URL.revokeObjectURL(old); return URL.createObjectURL(file); });
    setAnalysis(null); setParsedResume(null); setParseInfo(null);
    setAddedSkills([]); setShowDownload(false); setUploadedResumeId(null);
  }

  function clearFile() {
    setResumeFile(null);
    setFileUrl((old) => { if (old) URL.revokeObjectURL(old); return ''; });
    setAnalysis(null); setParsedResume(null); setParseInfo(null);
    setAddedSkills([]); setShowDownload(false); setUploadedResumeId(null);
  }

  async function runFileAnalysis() {
    if (!resumeFile) return;
    setBusy(true); setError(''); setNotice('');
    setAnalysis(null); setAddedSkills([]); setShowDownload(false); setUploadedResumeId(null);
    try {
      const formData = new FormData();
      formData.append('file', resumeFile);
      formData.append('jobDescription', jd);
      formData.append('targetRole', form.targetRole || '');
      // Do NOT set Content-Type manually: the browser must add
      // "multipart/form-data; boundary=..." itself. A manual header
      // without the boundary makes the server reject the upload with
      // "Multipart: Boundary not found".
      const { data } = await api.post('/resumes/analyze-file', formData, {
        timeout: 120000, // photo OCR can take a little time
      });
      setAnalysis(data.analysis);
      setParsedResume(data.parsedResume);
      setParseInfo(data.parseInfo);
      setAiConfigured(Boolean(data.aiConfigured));
      setNotice(`Analysed ${resumeFile.name} directly — your file was not stored.`);
    } catch (e) { setError(apiError(e)); } finally { setBusy(false); }
  }

  async function aiImproveSummary() {
    setBusy(true); setError(''); setAiResult('');
    try {
      const { data } = await api.post('/resumes/ai-improve', { section: 'summary', text: form.summary });
      setAiResult(data.improved);
    } catch (e) { setError(apiError(e)); } finally { setBusy(false); }
  }

  const setHelper = (i, patch) => setHelpers((h) => ({ ...h, [i]: { ...h[i], ...patch } }));

  function applyProjectHelper(i, how) {
    const helper = helpers[i] || {};
    const composed = composeProjectDescription(helper);
    if (!composed) return;
    const existing = (form.projects[i]?.description || '').trim();
    const next = how === 'append' && existing ? `${existing} ${composed}` : composed;
    const verb = how === 'append' && existing ? 'append to' : 'replace';
    if (!window.confirm(`${verb === 'replace' ? 'Replace' : 'Append to'} the description of "${form.projects[i]?.title || 'this project'}" with:\n\n${next}`)) return;
    applyFix('used the project helper', () => setItem('projects', i, { description: next }));
  }

  const stepDone = [
    Boolean(form.personal.fullName?.trim() && form.personal.email?.trim()),
    form.education.some((e) => (e.degree || '').trim()),
    form.skills.length >= 5,
    form.projects.some((p) => (p.title || '').trim()),
    form.summary.trim().length >= 80,
  ];

  // ---- Reusable sections (rendered in wizard steps or all at once) --------
  const savedSection = (
    <section className="card">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-bold text-navy">Your saved versions ({resumes.length})</h2>
        <button className="btn-secondary !px-3 !py-1.5" onClick={newResume}><Plus size={15} /> New</button>
      </div>
      {resumes.length === 0
        ? <p className="mt-3 text-sm text-slate2">No saved resume yet. Fill the form and press Save.</p>
        : (
          <ul className="mt-3 divide-y divide-line">
            {resumes.map((r) => (
              <li key={r._id} className="flex items-center gap-2 py-2.5 text-sm">
                <button className={`flex-1 text-left font-medium hover:text-teal ${r._id === currentId ? 'text-teal' : 'text-charcoal'}`}
                  onClick={() => openResume(r)}>
                  <FileText size={15} className="mr-1.5 inline" />{r.title}
                  {r.targetRole && <span className="text-slate2"> · {r.targetRole}</span>}
                </button>
                <button title="Duplicate" className="p-1.5 text-slate2 hover:text-navy" onClick={() => duplicate(r)}><Copy size={15} /></button>
                <button title="Delete" className="p-1.5 text-slate2 hover:text-red-600" onClick={() => remove(r)}><Trash2 size={15} /></button>
              </li>
            ))}
          </ul>
        )}
    </section>
  );

  const detailsSection = (
    <section className="card space-y-4">
      <h2 className="font-bold text-navy">Resume details</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Version name"><input className="input" value={form.title} onChange={(e) => set({ title: e.target.value })} /></Field>
        <Field label="Target role (drives the ATS skill match)">
          <select className="input" value={form.targetRole} onChange={(e) => set({ targetRole: e.target.value })}>
            <option value="">Select role</option>
            {CAREER_ROLES.map((r) => <option key={r}>{r}</option>)}
          </select>
        </Field>
      </div>
    </section>
  );

  const templateSection = (
    <section className="card space-y-4">
      <h2 className="font-bold text-navy">Template</h2>
      <div className="flex flex-wrap gap-2">
        {[['navy', '#172B4D'], ['teal', '#287C78'], ['charcoal', '#242B33']].map(([key, color]) => (
          <button key={key} onClick={() => set({ template: key })}
            className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium capitalize ${form.template === key ? 'border-navy' : 'border-line'}`}>
            <span className="h-3.5 w-3.5 rounded-full" style={{ background: color }} />{key}
          </button>
        ))}
      </div>
      <p className="text-sm text-slate2">All templates are single-column with standard headings, so ATS parsers read them cleanly.</p>
    </section>
  );

  const personalSection = (
    <section id="resume-section-personal" className="card scroll-mt-6 space-y-4">
      <h2 className="font-bold text-navy">Personal information</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        {[['fullName', 'Full name'], ['headline', 'Headline (e.g. Java Developer)'], ['email', 'Email'],
          ['phone', 'Phone'], ['location', 'Location'], ['linkedin', 'LinkedIn URL'],
          ['github', 'GitHub URL'], ['portfolio', 'Portfolio URL']].map(([key, label]) => (
          <Field key={key} label={label}>
            <input className="input" value={form.personal[key] || ''} onChange={(e) => setPersonal({ [key]: e.target.value })} />
          </Field>
        ))}
      </div>
    </section>
  );

  const summarySection = (
    <section id="resume-section-summary" className="card scroll-mt-6 space-y-4">
      <h2 className="font-bold text-navy">Professional summary</h2>
      <Field label="Summary (2-3 lines: who you are, main skills, role you want)">
        <textarea className="input" rows={4} value={form.summary} onChange={(e) => set({ summary: e.target.value })}
          placeholder="BCA graduate (2023) skilled in React and Node.js. Built and deployed a lost-and-found platform. Seeking a Full Stack Developer fresher role." />
      </Field>
      <div className="flex flex-wrap gap-3">
        <button className="btn-teal" onClick={generateSummaryDraft}>
          <Wand2 size={15} /> Draft summary from my facts
        </button>
        <button className="btn-secondary" disabled={busy || form.summary.trim().length < 10} onClick={aiImproveSummary}>
          <Sparkles size={15} /> Improve summary with AI
        </button>
      </div>
      <p className="text-sm text-slate2">
        The draft is composed only from your name, role, skills, projects and education already on
        this resume — nothing invented. You approve or edit it before it is used.
      </p>
      {!aiConfigured && (
        <p className="text-sm text-slate2">
          AI improvement is not configured yet on this site. The rule-based draft and analysis work without AI.
        </p>
      )}
      {summaryDraft && (
        <div className="rounded-lg border border-teal/40 bg-mint p-4 text-sm">
          <p className="font-semibold text-navy">Draft summary — check and edit before using</p>
          <textarea className="input mt-2" rows={3} value={summaryDraft}
            onChange={(e) => setSummaryDraft(e.target.value)} />
          <div className="mt-3 flex flex-wrap gap-3">
            <button className="btn-teal !px-3.5 !py-2"
              onClick={() => applyFix('applied the summary draft', () => { set({ summary: summaryDraft }); setSummaryDraft(''); })}>
              Use this summary
            </button>
            <button className="btn-secondary !px-3.5 !py-2" onClick={() => setSummaryDraft('')}>Discard draft</button>
          </div>
        </div>
      )}
      {aiResult && (
        <div className="rounded-lg border border-line bg-warm p-4 text-sm">
          <p>{aiResult}</p>
          <button className="mt-2 font-semibold text-teal hover:underline"
            onClick={() => applyFix('applied the AI summary', () => { set({ summary: aiResult }); setAiResult(''); })}>
            Use this summary
          </button>
        </div>
      )}
    </section>
  );

  const skillsSection = (
    <section id="resume-section-skills" className="card scroll-mt-6 space-y-4">
      <h2 className="font-bold text-navy">Skills</h2>
      <Field label="Skills (only skills you can explain)">
        <SkillAutocomplete placeholder="Type a skill, e.g. HTML" ariaLabel="Resume skills" value={form.skills}
          onChange={(skills) => set({ skills })} />
      </Field>
      <p className="text-sm text-slate2">
        {form.targetRole
          ? `The ATS panel lists ${form.targetRole} keywords you are missing. Click one there to add it — only if you truly know it.`
          : 'Pick a target role above and the ATS panel will show exactly which keywords you are missing.'}
      </p>
    </section>
  );

  const projectsSection = (
    <section id="resume-section-projects" className="card scroll-mt-6 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-bold text-navy">Projects</h2>
        <button className="btn-secondary !px-3 !py-1.5" onClick={addProjectEntry}><Plus size={15} /> Add</button>
      </div>
      {form.projects.length === 0 && (
        <p className="text-sm text-slate2">No project yet. Add one — for freshers, projects carry the resume.</p>
      )}
      {form.projects.map((p, i) => {
        const helper = helpers[i] || {};
        const composed = composeProjectDescription(helper);
        return (
          <div key={i} className="space-y-3 rounded-lg border border-line p-4">
            <div className="flex gap-2">
              <input className="input" placeholder="Project name" value={p.title} onChange={(e) => setItem('projects', i, { title: e.target.value })} />
              <button className="p-2 text-slate2 hover:text-red-600" onClick={() => removeItem('projects', i)}><Trash2 size={16} /></button>
            </div>
            <textarea className="input" rows={3} placeholder="Problem it solves, what you built, result"
              value={p.description} onChange={(e) => setItem('projects', i, { description: e.target.value })} />
            <button className="btn-secondary !px-3 !py-1.5 !text-[13px]"
              onClick={() => setHelper(i, { open: !helper.open })}>
              <PenLine size={14} /> {helper.open ? 'Hide writing helper' : 'Write with helper (problem / built / result)'}
            </button>
            {helper.open && (
              <div className="space-y-3 rounded-lg bg-warm p-4">
                <p className="text-sm text-slate2">
                  Answer in your own true words — the helper only joins your sentences together.
                  Add a real number if you have one (e.g. “10 categories”, “23 tests”).
                </p>
                <Field label="1. What problem does it solve?">
                  <input className="input" placeholder="Students could not find lost items on campus"
                    value={helper.problem || ''} onChange={(e) => setHelper(i, { problem: e.target.value })} />
                </Field>
                <Field label="2. What did you build?">
                  <input className="input" placeholder="I built and deployed a lost-and-found app with search and photo upload"
                    value={helper.action || ''} onChange={(e) => setHelper(i, { action: e.target.value })} />
                </Field>
                <Field label="3. What was the result?">
                  <input className="input" placeholder="Items are listed in 10 categories with a 0-100 match score"
                    value={helper.result || ''} onChange={(e) => setHelper(i, { result: e.target.value })} />
                </Field>
                {composed && (
                  <>
                    <p className="rounded-lg border border-line bg-white px-3.5 py-3 text-sm text-charcoal">{composed}</p>
                    <div className="flex flex-wrap gap-3">
                      <button className="btn-teal !px-3.5 !py-2" onClick={() => applyProjectHelper(i, 'append')}>
                        Append to description
                      </button>
                      <button className="btn-secondary !px-3.5 !py-2" onClick={() => applyProjectHelper(i, 'replace')}>
                        Replace description
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
            <SkillAutocomplete placeholder="Tech stack — type a technology, e.g. React" ariaLabel="Project tech stack"
              value={p.techStack} onChange={(techStack) => setItem('projects', i, { techStack })} />
            <div className="grid gap-3 sm:grid-cols-2">
              <input className="input" placeholder="Live URL" value={p.liveUrl} onChange={(e) => setItem('projects', i, { liveUrl: e.target.value })} />
              <input className="input" placeholder="GitHub URL" value={p.githubUrl} onChange={(e) => setItem('projects', i, { githubUrl: e.target.value })} />
            </div>
          </div>
        );
      })}
    </section>
  );

  const educationSection = (
    <section id="resume-section-education" className="card scroll-mt-6 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-bold text-navy">Education</h2>
        <button className="btn-secondary !px-3 !py-1.5" onClick={addEducationEntry}><Plus size={15} /> Add</button>
      </div>
      {form.education.length === 0 && (
        <p className="text-sm text-slate2">Add your degree, college and graduation year.</p>
      )}
      {form.education.map((x, i) => (
        <div key={i} className="grid gap-3 rounded-lg border border-line p-4 sm:grid-cols-2">
          <input className="input" placeholder="Degree (BCA / B.Tech)" value={x.degree} onChange={(e) => setItem('education', i, { degree: e.target.value })} />
          <input className="input" placeholder="College / University" value={x.institution} onChange={(e) => setItem('education', i, { institution: e.target.value })} />
          <input className="input" placeholder="Graduation year" value={x.year} onChange={(e) => setItem('education', i, { year: e.target.value })} />
          <div className="flex gap-2">
            <input className="input" placeholder="CGPA / % (optional)" value={x.score} onChange={(e) => setItem('education', i, { score: e.target.value })} />
            <button className="p-2 text-slate2 hover:text-red-600" onClick={() => removeItem('education', i)}><Trash2 size={16} /></button>
          </div>
        </div>
      ))}
    </section>
  );

  const experienceSection = (
    <section id="resume-section-experience" className="card scroll-mt-6 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-bold text-navy">Experience / Internship <span className="text-sm font-medium text-slate2">(optional)</span></h2>
        <button className="btn-secondary !px-3 !py-1.5"
          onClick={() => addItem('experience', { title: '', company: '', duration: '', description: '' })}>
          <Plus size={15} /> Add
        </button>
      </div>
      {form.experience.length === 0 && <p className="text-sm text-slate2">Optional for freshers. Add only real internships or training.</p>}
      {form.experience.map((x, i) => (
        <div key={i} className="space-y-3 rounded-lg border border-line p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <input className="input" placeholder="Role" value={x.title} onChange={(e) => setItem('experience', i, { title: e.target.value })} />
            <input className="input" placeholder="Company" value={x.company} onChange={(e) => setItem('experience', i, { company: e.target.value })} />
          </div>
          <input className="input" placeholder="Duration (Jan 2026 - Jun 2026)" value={x.duration} onChange={(e) => setItem('experience', i, { duration: e.target.value })} />
          <textarea className="input" rows={2} placeholder="What you did" value={x.description} onChange={(e) => setItem('experience', i, { description: e.target.value })} />
          <button className="text-sm font-medium text-red-600 hover:underline" onClick={() => removeItem('experience', i)}>Remove</button>
        </div>
      ))}
      <Field label="Certifications (one per line)">
        <textarea className="input" rows={2} value={lines(form.certifications)} onChange={(e) => set({ certifications: parseLines(e.target.value) })} />
      </Field>
      <Field label="Achievements (one per line)">
        <textarea className="input" rows={2} value={lines(form.achievements)} onChange={(e) => set({ achievements: parseLines(e.target.value) })} />
      </Field>
    </section>
  );

  const finishButtons = (
    <div>
      <div className="flex flex-wrap gap-3">
        <button className="btn-primary" disabled={busy} onClick={save}><Save size={16} /> {busy ? 'Saving…' : 'Save resume'}</button>
        <button className="btn-teal" onClick={() => printResumePdf(form)}><Printer size={16} /> Download PDF</button>
      </div>
      <p className="mt-2 text-sm text-slate2">PDF: choose “Save as PDF” in the print window. Only the resume page prints.</p>
    </div>
  );

  const wizardStepContent = [
    personalSection,
    educationSection,
    skillsSection,
    projectsSection,
    <>
      {summarySection}
      {templateSection}
      {experienceSection}
      <section className="card space-y-3">
        <h2 className="font-bold text-navy">Finish</h2>
        <p className="text-sm text-slate2">
          Your ATS score is {ats.overall}/100 ({ats.grade}) — see the panel on the right for the
          exact remaining fixes. Save this version, then download the PDF.
        </p>
        {finishButtons}
      </section>
    </>,
  ][step - 1];

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="no-print">
        <PageHeader
          eyebrow="Resume Studio"
          title="Build a resume that tells the truth well"
          subtitle="Fill only what is real. We help with structure, keywords and clarity - never invented experience."
        />
        <div className="mb-6 flex gap-2">
          {[['builder', 'Resume Builder'], ['analysis', 'Resume Analysis']].map(([key, label]) => (
            <button key={key} onClick={() => setTab(key)}
              className={tab === key ? 'btn-primary' : 'btn-secondary'}>{label}</button>
          ))}
        </div>
        <Alert>{error}</Alert>
        {notice && <div className="mt-3"><Alert type="success">{notice}</Alert></div>}
      </div>

      {tab === 'builder' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="no-print space-y-5">
            {savedSection}
            {detailsSection}

            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Builder mode">
              {[['wizard', 'Wizard — build from scratch'], ['all', 'All sections']].map(([key, label]) => (
                <button key={key} onClick={() => setMode(key)}
                  className={mode === key ? 'btn-primary !px-4 !py-2' : 'btn-secondary !px-4 !py-2'}>
                  {label}
                </button>
              ))}
            </div>

            {mode === 'wizard' ? (
              <>
                <section className="card">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-bold text-navy">Step {step} of {WIZARD_STEPS.length}: {WIZARD_STEPS[step - 1]}</span>
                    <span className="text-slate2">{Math.round((step / WIZARD_STEPS.length) * 100)}%</span>
                  </div>
                  <div className="mt-2.5"><ProgressBar value={(step / WIZARD_STEPS.length) * 100} /></div>
                  <ol className="mt-4 flex flex-wrap gap-2">
                    {WIZARD_STEPS.map((label, i) => (
                      <li key={label}>
                        <button onClick={() => setStep(i + 1)}
                          className={`rounded-full border px-3 py-1.5 text-[13px] font-medium ${
                            step === i + 1 ? 'border-navy bg-navy text-white'
                              : 'border-line bg-white text-charcoal hover:border-navy'}`}>
                          {stepDone[i] ? '✓ ' : `${i + 1}. `}{label}
                        </button>
                      </li>
                    ))}
                  </ol>
                </section>

                {wizardStepContent}

                <div className="flex items-center justify-between">
                  <button className="btn-secondary" disabled={step === 1} onClick={() => setStep(step - 1)}>
                    <ChevronLeft size={16} /> Back
                  </button>
                  {step < WIZARD_STEPS.length && (
                    <button className="btn-primary" onClick={() => setStep(step + 1)}>
                      Next: {WIZARD_STEPS[step]} <ChevronRight size={16} />
                    </button>
                  )}
                </div>
              </>
            ) : (
              <>
                {templateSection}
                {personalSection}
                {summarySection}
                {skillsSection}
                {projectsSection}
                {educationSection}
                {experienceSection}
                {finishButtons}
              </>
            )}
          </div>

          <div className="space-y-5 lg:sticky lg:top-6 lg:max-h-[calc(100vh-3rem)] lg:self-start lg:overflow-y-auto lg:pr-1 print:max-h-none print:overflow-visible">
            <AtsPanel
              ats={ats}
              empty={!currentId && !hasResumeContent(form)}
              snapshot={snapshot}
              onFixAction={onFixAction}
              fixActionLabel={fixActionLabel}
              missingSkills={form.targetRole && (currentId || hasResumeContent(form)) ? ats.missingSkills : []}
              targetRole={form.targetRole}
              onAddSkill={(s) => addSkill(s)}
              addingSkill={addingSkill}
              addedSkills={addedSkills}
              showDownload={showDownload}
              onDownloadPdf={() => printResumePdf(form)}
              onDownloadWord={() => downloadResumeWord(form)}
              contactValues={form.personal}
              onAddContact={(currentId || hasResumeContent(form))
                ? (field, value) => addContact(field, value) : null}
              addingContact={addingContact}
            />
            <div>
              <p className="no-print mb-3 text-sm font-semibold text-navy">Live preview (ATS single-column)</p>
              <ResumePreview resume={form} />
            </div>
          </div>
        </div>
      )}

      {tab === 'analysis' && (
        <div className="no-print grid gap-6 lg:grid-cols-2">
          <section className="card space-y-4 self-start">
            <h2 className="font-bold text-navy">Analyse your resume</h2>
            <p className="text-sm text-slate2">
              Rule-based check: transparent ATS score, skill matching and section completeness.
              It is not AI and not a hiring guarantee.
            </p>
            <div>
              <span className="label">Upload your resume file</span>
              {!resumeFile ? (
                <label
                  className={`flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed px-4 py-8 text-center transition ${
                    dragOver ? 'border-teal bg-mint' : 'border-line bg-warm hover:border-teal'}`}
                  onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={(e) => { e.preventDefault(); setDragOver(false); selectFile(e.dataTransfer.files?.[0]); }}>
                  <FileUp size={28} className="text-teal" />
                  <span className="font-semibold text-navy">Drag your resume here, or click to choose</span>
                  <span className="text-sm text-slate2">PDF, DOCX, JPG, PNG, WebP or TXT, up to 5 MB</span>
                  <span className="text-xs text-slate2">
                    Your file stays as it is — we read and analyse it directly.
                    It is not converted into a text box and not stored.
                  </span>
                  <input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,.docx,.txt" className="hidden"
                    onChange={(e) => { selectFile(e.target.files?.[0]); e.target.value = ''; }} />
                </label>
              ) : (
                <div className="rounded-xl border border-line bg-warm p-4">
                  <div className="flex items-center gap-3">
                    <FileText size={26} className="shrink-0 text-teal" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-navy">{resumeFile.name}</p>
                      <p className="text-sm text-slate2">
                        {(resumeFile.name.split('.').pop() || '').toUpperCase()} · {(resumeFile.size / 1024).toFixed(0)} KB
                      </p>
                    </div>
                    <label className="btn-secondary cursor-pointer !px-3 !py-1.5">
                      Change
                      <input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,.docx,.txt" className="hidden"
                        onChange={(e) => { selectFile(e.target.files?.[0]); e.target.value = ''; }} />
                    </label>
                    <button type="button" title="Remove file" aria-label="Remove file"
                      className="p-1.5 text-slate2 hover:text-red-600" onClick={clearFile}>
                      <X size={17} />
                    </button>
                  </div>
                  {/\.pdf$/i.test(resumeFile.name) && fileUrl && (
                    <iframe title="Resume preview" src={fileUrl}
                      className="mt-3 h-80 w-full rounded-lg border border-line bg-white" />
                  )}
                  {/\.(jpe?g|png|webp)$/i.test(resumeFile.name) && fileUrl && (
                    <img alt="Resume preview" src={fileUrl}
                      className="mt-3 max-h-80 w-full rounded-lg border border-line bg-white object-contain" />
                  )}
                  <p className="mt-3 text-xs text-slate2">
                    Press Analyse resume below — we read this file directly. Your file is not stored.
                  </p>
                </div>
              )}
            </div>
            <div>
              <button type="button" className="text-sm font-semibold text-teal hover:underline"
                onClick={() => setShowPaste((v) => !v)}>
                {showPaste ? 'Hide paste option' : 'Or paste resume text instead'}
              </button>
              {showPaste && (
                <div className="mt-2">
                  <textarea className="input" rows={8} value={resumeText}
                    onChange={(e) => { setResumeText(e.target.value); setParsedResume(null); setParseInfo(null); }}
                    placeholder="Copy all text from your resume and paste here…" />
                </div>
              )}
            </div>
            <Field label="Paste job description (optional, for skill match)">
              <textarea className="input" rows={6} value={jd} onChange={(e) => setJd(e.target.value)}
                placeholder="Paste the job description here to see matched and missing skills…" />
            </Field>
            <div className="flex flex-wrap gap-3">
              <button className="btn-primary" disabled={busy || !resumeFile} onClick={runFileAnalysis}>
                <SearchCheck size={16} /> {busy ? 'Analysing…' : 'Analyse resume'}
              </button>
              {showPaste && (
                <button className="btn-secondary" disabled={busy || !resumeText.trim()} onClick={() => runAnalysis(false)}>
                  Analyse pasted text
                </button>
              )}
              <button className="btn-secondary" disabled={busy || !currentId} onClick={() => runAnalysis(true)}>
                Analyse saved resume
              </button>
            </div>
            {!currentId && <p className="text-sm text-slate2">Save a resume in the builder to analyse it directly.</p>}
          </section>

          <div className="space-y-6">
            {analysis?.atsScore && (
              <AtsPanel
                ats={analysis.atsScore}
                contactValues={(parsedResume || form).personal}
                onAddContact={(field, value) => addContact(field, value, { fromAnalysis: true })}
                addingContact={addingContact}
              />
            )}
            <section className="card">
              <h2 className="font-bold text-navy">Result</h2>
              {!analysis && <p className="mt-3 text-sm text-slate2">Your result will appear here.</p>}
              {analysis && (
                <div className="mt-4 space-y-5 text-sm">
                  <p className="rounded-lg bg-warm px-3 py-2 text-slate2">{analysis.note}</p>
                  <div>
                    <div className="flex justify-between font-medium"><span>Section completeness</span><span>{analysis.completeness}%</span></div>
                    <div className="mt-2"><ProgressBar value={analysis.completeness} /></div>
                  </div>
                  {analysis.matchPercent !== null && (
                    <div>
                      <div className="flex justify-between font-medium"><span>Skill match with job / role</span><span>{analysis.matchPercent}%</span></div>
                      <div className="mt-2"><ProgressBar value={analysis.matchPercent} /></div>
                    </div>
                  )}
                  <div>
                    <p className="font-semibold text-navy">Matched skills</p>
                    <p className="mt-1.5 flex flex-wrap gap-1.5">
                      {analysis.matchedSkills.length
                        ? analysis.matchedSkills.map((s) => <span key={s} className="badge bg-mint text-teal">{s}</span>)
                        : <span className="text-slate2">None yet - add a job description or target role.</span>}
                    </p>
                  </div>
                  {(analysis.missingSkills.length > 0 || showDownload) && (
                    <MissingSkills
                      skills={analysis.missingSkills}
                      onAddSkill={(s) => addSkill(s, { fromAnalysis: true })}
                      addingSkill={addingSkill}
                      addedSkills={addedSkills}
                      showDownload={showDownload}
                      onDownloadPdf={() => printResumePdf(parsedResume || form)}
                      onDownloadWord={() => downloadResumeWord(parsedResume || form)}
                    />
                  )}
                  <div>
                    <p className="font-semibold text-navy">Section checks</p>
                    <ul className="mt-2 space-y-1.5">
                      {analysis.sectionChecks.map((c) => (
                        <li key={c.section} className={c.ok ? 'text-charcoal' : 'text-slate2'}>
                          {c.ok ? '✓' : '○'} {c.section}{!c.ok && c.hint ? ` — ${c.hint}` : ''}
                        </li>
                      ))}
                    </ul>
                  </div>
                  {analysis.suggestions.length > 0 && (
                    <div>
                      <p className="font-semibold text-navy">Honest suggestions</p>
                      <ul className="mt-2 list-disc space-y-1.5 pl-5 text-slate2">
                        {analysis.suggestions.map((s, i) => <li key={i}>{s}</li>)}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {tab === 'analysis' && (showDownload || parsedResume) && (
        <div className="mt-8">
          <div className="no-print mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-bold text-navy">
              {showDownload ? 'Your updated resume preview' : 'Preview of your uploaded resume'}
            </h2>
            <button className="btn-secondary !px-4 !py-2" onClick={() => setTab('builder')}>
              Open in Resume Builder to edit sections
            </button>
          </div>
          <p className="no-print mb-3 text-sm text-slate2">
            {parsedResume
              ? `This is the resume you uploaded${parsedResume.personal?.fullName ? ` (${parsedResume.personal.fullName})` : ''}, read into sections${parseInfo?.sectionsFound?.length ? `: ${parseInfo.sectionsFound.join(', ')}` : ''}. Adding a missing skill updates this same resume, and the download gives you this resume with the skill added.`
              : 'Built from your saved resume. Check every section in the builder before sending it to a company.'}
            {parseInfo?.sparse && ' We could read only part of this file, so please check every section in the builder and fill anything missing before sending.'}
          </p>
          <ResumePreview resume={parsedResume || form} />
        </div>
      )}
    </div>
  );
}
