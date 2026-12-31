import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, CheckCircle2, ClipboardCheck, RotateCcw, XCircle } from 'lucide-react';
import api, { apiError } from '../../services/api';
import { Alert, PageHeader, ProgressBar } from '../../components/common/ui';

export default function Assessment() {
  const [skills, setSkills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [activeSkill, setActiveSkill] = useState('');
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState([]);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [missingIndex, setMissingIndex] = useState(-1);
  const questionRefs = useRef([]);

  function loadSkills() {
    setLoading(true);
    api.get('/platform/assessments')
      .then(({ data }) => setSkills(data.skills || []))
      .catch((e) => setError(apiError(e, 'Could not load assessments.')))
      .finally(() => setLoading(false));
  }

  useEffect(loadSkills, []);

  async function startQuiz(skill) {
    setBusy(true); setError(''); setResult(null); setMissingIndex(-1);
    try {
      const { data } = await api.get(`/platform/assessments/${encodeURIComponent(skill)}`);
      setActiveSkill(data.skill || skill);
      setQuestions(data.questions || []);
      setAnswers(new Array((data.questions || []).length).fill(-1));
    } catch (e) { setError(apiError(e, 'Could not start this assessment.')); }
    finally { setBusy(false); }
  }

  async function submit(e) {
    e.preventDefault();
    const unanswered = answers.filter((a) => a < 0).length;
    if (unanswered > 0) {
      setError(`Please answer every question — ${unanswered} still blank. Guessing is fine; skipping hides what to practise.`);
      const first = answers.findIndex((a) => a < 0);
      setMissingIndex(first);
      const el = questionRefs.current[first];
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        const radio = el.querySelector('input[type="radio"]');
        if (radio) setTimeout(() => radio.focus({ preventScroll: true }), 450);
      }
      return;
    }
    setMissingIndex(-1);
    setBusy(true); setError('');
    try {
      const { data } = await api.post(
        `/platform/assessments/${encodeURIComponent(activeSkill)}/submit`, { answers });
      setResult(data);
    } catch (err) { setError(apiError(err, 'Could not submit your answers.')); }
    finally { setBusy(false); }
  }

  function backToList() {
    setActiveSkill(''); setQuestions([]); setAnswers([]); setResult(null); setError(''); setMissingIndex(-1);
    loadSkills();
  }

  if (loading) {
    return <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6"><p className="text-slate2">Loading assessments…</p></div>;
  }

  // ---- Results ----
  if (result) {
    const byId = new Map((result.results || []).map((r) => [r.id, r]));
    return (
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <PageHeader title={`${activeSkill} — your result`} />
        <section className="card text-center">
          <p className="text-4xl font-bold text-teal">{result.percent}%</p>
          <p className="mt-1.5 text-sm text-slate2">
            You scored {result.score} out of {result.total}. This is a practice check, not a certificate.
          </p>
          <div className="mx-auto mt-4 max-w-md"><ProgressBar value={result.percent} /></div>
          {(result.weakTopics || []).length > 0 ? (
            <div className="mt-5">
              <p className="text-sm font-semibold text-navy">Topics to practise next</p>
              <div className="mt-2 flex flex-wrap justify-center gap-1.5">
                {result.weakTopics.map((t) => <span key={t} className="chip !px-2.5 !py-0.5 !text-xs">{t}</span>)}
              </div>
            </div>
          ) : (
            <p className="mt-4 text-sm font-medium text-teal">No weak topics this time — strong work.</p>
          )}
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <button type="button" onClick={() => startQuiz(activeSkill)} disabled={busy} className="btn-primary">
              <RotateCcw size={14} /> Retake
            </button>
            <button type="button" onClick={backToList} className="btn-secondary">
              <ArrowLeft size={14} /> All assessments
            </button>
          </div>
        </section>

        <h2 className="mb-4 mt-8 text-lg font-bold text-navy">Review your answers</h2>
        <div className="space-y-4">
          {questions.map((q, i) => {
            const r = byId.get(q.id);
            if (!r) return null;
            return (
              <article key={q.id} className="card">
                <div className="flex items-start gap-2.5">
                  {r.correct
                    ? <CheckCircle2 size={19} className="mt-0.5 shrink-0 text-teal" />
                    : <XCircle size={19} className="mt-0.5 shrink-0 text-red-500" />}
                  <div>
                    <h3 className="font-bold text-navy">{i + 1}. {q.question}</h3>
                    {q.topic && <span className="badge mt-1.5 bg-warm text-slate2">{q.topic}</span>}
                  </div>
                </div>
                <ul className="mt-3 space-y-1.5 text-sm">
                  {(q.options || []).map((opt, oi) => (
                    <li key={oi} className={`rounded-lg px-3 py-2 ${
                      oi === r.correctIndex ? 'bg-mint font-semibold text-teal'
                        : oi === answers[i] ? 'bg-red-50 text-red-700' : 'bg-warm text-charcoal'}`}>
                      {opt}
                      {oi === r.correctIndex && ' — correct answer'}
                      {oi === answers[i] && oi !== r.correctIndex && ' — your answer'}
                    </li>
                  ))}
                </ul>
                {r.explanation && <p className="mt-3 text-sm text-slate2">{r.explanation}</p>}
              </article>
            );
          })}
        </div>
      </div>
    );
  }

  // ---- Quiz ----
  if (activeSkill) {
    const answered = answers.filter((a) => a >= 0).length;
    return (
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <button type="button" onClick={backToList}
          className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-teal hover:underline">
          <ArrowLeft size={14} /> All assessments
        </button>
        <PageHeader
          title={`${activeSkill} assessment`}
          subtitle={`${questions.length} questions. Answer honestly — the result only helps if it shows your real level.`}
        />
        <Alert>{error}</Alert>
        {questions.length === 0 ? (
          <div className="card mt-4 text-center">
            <p className="font-semibold text-navy">No questions for this skill yet</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-slate2">Try another skill, or check back later.</p>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-4 space-y-4">
            <div className="card !py-4">
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold text-navy">Progress</span>
                <span className="text-slate2">{answered} of {questions.length} answered</span>
              </div>
              <div className="mt-2"><ProgressBar value={questions.length ? (answered / questions.length) * 100 : 0} /></div>
            </div>
            {questions.map((q, i) => (
              <fieldset key={q.id}
                ref={(el) => { questionRefs.current[i] = el; }}
                id={`assessment-question-${i}`}
                aria-invalid={i === missingIndex || undefined}
                className={`card scroll-mt-24 ${i === missingIndex ? 'question-missing' : ''}`}>
                <legend className="sr-only">Question {i + 1}</legend>
                <h3 className="font-bold text-navy">{i + 1}. {q.question}
                  {i === missingIndex && (
                    <span className="badge ml-2 bg-amber-100 text-amber-800">Please answer this one</span>
                  )}
                </h3>
                {q.topic && <span className="badge mt-1.5 bg-warm text-slate2">{q.topic}</span>}
                <div className="mt-3 space-y-2">
                  {(q.options || []).map((opt, oi) => (
                    <label key={oi} className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm transition ${
                      answers[i] === oi ? 'border-teal bg-mint font-medium text-navy' : 'border-line hover:border-teal'}`}>
                      <input type="radio" name={`q-${q.id}`} checked={answers[i] === oi}
                        onChange={() => {
                          setAnswers((a) => a.map((v, vi) => (vi === i ? oi : v)));
                          if (missingIndex === i) setMissingIndex(-1);
                        }}
                        className="h-4 w-4 accent-[#287C78]" />
                      {opt}
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
            <div className="flex flex-wrap items-center gap-3">
              <button type="submit" disabled={busy} className="btn-primary">
                {busy ? 'Checking…' : 'Submit answers'}
              </button>
              {answered < questions.length && (
                <span className="text-sm font-medium text-amber-700">
                  {questions.length - answered} question{questions.length - answered === 1 ? '' : 's'} still blank
                </span>
              )}
            </div>
          </form>
        )}
      </div>
    );
  }

  // ---- Skill list ----
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <PageHeader
        title="Skills Assessment"
        subtitle="Short practice quizzes that show your real level, topic by topic — so you know exactly what to study next."
      />
      <Alert>{error}</Alert>
      {skills.length === 0 ? (
        <div className="card mt-4 text-center">
          <ClipboardCheck size={28} className="mx-auto text-slate2" />
          <p className="mt-3 font-semibold text-navy">No assessments available yet</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate2">Skill quizzes will appear here soon.</p>
        </div>
      ) : (
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {skills.map((s) => (
            <article key={s.skill} className="card card-hover">
              <span className="icon-badge"><ClipboardCheck size={20} /></span>
              <h3 className="mt-4 font-bold text-navy">{s.skill}</h3>
              <p className="mt-1 text-sm text-slate2">{s.count} question{s.count === 1 ? '' : 's'}</p>
              {s.lastResult ? (
                <p className="mt-2 text-sm">
                  Last score: <b className="text-teal">{s.lastResult.percent}%</b>
                  {s.lastResult.createdAt && (
                    <span className="text-slate2"> · {new Date(s.lastResult.createdAt).toLocaleDateString()}</span>
                  )}
                </p>
              ) : (
                <p className="mt-2 text-sm text-slate2">Not attempted yet</p>
              )}
              <button type="button" disabled={busy} onClick={() => startQuiz(s.skill)} className="btn-teal mt-4 !px-4 !py-2">
                {s.lastResult ? 'Retake quiz' : 'Take quiz'}
              </button>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
