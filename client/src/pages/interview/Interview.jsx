import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, RotateCcw, Send } from 'lucide-react';
import api, { apiError } from '../../services/api';
import { Alert, PageHeader, ProgressBar } from '../../components/common/ui';

export default function Interview() {
  const [tab, setTab] = useState('bank');
  const [topics, setTopics] = useState([]);
  const [topic, setTopic] = useState('');
  const [questions, setQuestions] = useState([]);
  const [progress, setProgress] = useState({ practiced: 0, total: 0, percent: 0 });
  const [revealed, setRevealed] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Mock interview state
  const [mockTopic, setMockTopic] = useState('Mixed');
  const [sessionId, setSessionId] = useState('');
  const [total, setTotal] = useState(0);
  const [question, setQuestion] = useState(null);
  const [nextQuestion, setNextQuestion] = useState(null);
  const [answer, setAnswer] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [done, setDone] = useState(false);
  const [summary, setSummary] = useState(null);
  const [mockBusy, setMockBusy] = useState(false);
  const [mockError, setMockError] = useState('');

  const load = useCallback(async (t) => {
    setLoading(true); setError('');
    try {
      const { data } = await api.get('/platform/interview/questions', {
        params: t ? { topic: t } : {},
      });
      setTopics(data.topics || []);
      setQuestions(data.questions || []);
      setProgress(data.progress || { practiced: 0, total: 0, percent: 0 });
    } catch (e) { setError(apiError(e, 'Could not load interview questions.')); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(''); }, [load]);

  function pickTopic(t) { setTopic(t); setRevealed(new Set()); load(t); }

  async function togglePracticed(q) {
    const next = !q.practiced;
    setQuestions((qs) => qs.map((x) => (x.id === q.id ? { ...x, practiced: next } : x)));
    try {
      await api.post('/platform/interview/practiced', { questionId: q.id, practiced: next });
      load(topic);
    } catch (e) {
      setQuestions((qs) => qs.map((x) => (x.id === q.id ? { ...x, practiced: q.practiced } : x)));
      setError(apiError(e, 'Could not save your progress.'));
    }
  }

  function toggleReveal(id) {
    setRevealed((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  }

  async function startMock() {
    setMockBusy(true); setMockError('');
    setFeedback(null); setDone(false); setSummary(null); setAnswer(''); setNextQuestion(null);
    try {
      const { data } = await api.post('/platform/mock/start', { topic: mockTopic || 'Mixed' });
      setSessionId(data.sessionId); setTotal(data.total || 0); setQuestion(data.question || null);
      if (!data.question) setMockError('No questions available for this topic yet.');
    } catch (e) { setMockError(apiError(e, 'Could not start the mock interview.')); }
    finally { setMockBusy(false); }
  }

  async function submitAnswer(e) {
    e.preventDefault();
    if (!answer.trim()) { setMockError('Write your answer first — even a short attempt helps.'); return; }
    setMockBusy(true); setMockError('');
    try {
      const { data } = await api.post(`/platform/mock/${sessionId}/answer`, { answer });
      setFeedback(data.feedback || null);
      setDone(Boolean(data.done));
      setNextQuestion(data.nextQuestion || null);
      setSummary(data.summary || null);
    } catch (err) { setMockError(apiError(err, 'Could not submit your answer.')); }
    finally { setMockBusy(false); }
  }

  function goNext() {
    setQuestion(nextQuestion); setNextQuestion(null);
    setFeedback(null); setAnswer(''); setMockError('');
  }

  function restartMock() {
    setSessionId(''); setQuestion(null); setNextQuestion(null);
    setFeedback(null); setDone(false); setSummary(null); setAnswer(''); setMockError('');
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <PageHeader
        title="Interview Preparation"
        subtitle="Practise real fresher interview questions, reveal model answers when you are ready, and try a mock interview with honest, keyword-based feedback."
      />

      <div className="flex gap-2 border-b border-line">
        {[['bank', 'Question Bank'], ['mock', 'Mock Interview']].map(([key, label]) => (
          <button key={key} type="button" onClick={() => setTab(key)}
            className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold ${tab === key ? 'border-teal text-navy' : 'border-transparent text-slate2 hover:text-navy'}`}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'bank' && (
        <section className="mt-6">
          <Alert>{error}</Alert>
          <div className="card mt-4">
            <div className="flex items-center justify-between text-sm">
              <span className="font-bold text-navy">Your practice progress</span>
              <span className="font-bold text-teal">
                {progress.practiced} of {progress.total} practised ({progress.percent || 0}%)
              </span>
            </div>
            <div className="mt-3"><ProgressBar value={progress.percent} /></div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            <button type="button" onClick={() => pickTopic('')}
              className={`chip ${topic === '' ? '!border-teal !bg-mint font-semibold !text-teal' : ''}`}>
              All topics
            </button>
            {topics.map((t) => (
              <button key={t.topic} type="button" onClick={() => pickTopic(t.topic)}
                className={`chip ${topic === t.topic ? '!border-teal !bg-mint font-semibold !text-teal' : ''}`}>
                {t.topic} <span className="text-slate2">({t.count})</span>
              </button>
            ))}
          </div>

          {loading ? (
            <p className="mt-6 text-slate2">Loading questions…</p>
          ) : questions.length === 0 ? (
            <div className="card mt-6 text-center">
              <p className="font-semibold text-navy">No questions here yet</p>
              <p className="mx-auto mt-1 max-w-md text-sm text-slate2">
                {topic ? `There are no questions for “${topic}” yet. Try another topic.` : 'Questions will appear here soon.'}
              </p>
            </div>
          ) : (
            <div className="mt-5 space-y-4">
              {questions.map((q) => (
                <article key={q.id} className="card">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="badge bg-mint text-teal">{q.topic}</span>
                    {q.difficulty && <span className="badge bg-warm capitalize text-slate2">{q.difficulty}</span>}
                    {q.practiced && (
                      <span className="badge bg-mint text-teal"><CheckCircle2 size={12} /> Practised</span>
                    )}
                  </div>
                  <h3 className="mt-3 font-bold text-navy">{q.question}</h3>

                  {revealed.has(q.id) && (
                    <div className="mt-3 rounded-lg bg-warm px-4 py-3 text-sm">
                      <p className="font-semibold text-navy">Model answer</p>
                      <p className="mt-1 whitespace-pre-line text-charcoal">{q.answer}</p>
                      {(q.keyPoints || []).length > 0 && (
                        <>
                          <p className="mt-3 font-semibold text-navy">Key points to cover</p>
                          <ul className="mt-1 list-disc space-y-1 pl-5 text-charcoal">
                            {q.keyPoints.map((k) => <li key={k}>{k}</li>)}
                          </ul>
                        </>
                      )}
                    </div>
                  )}

                  <div className="mt-4 flex flex-wrap items-center gap-4">
                    <button type="button" onClick={() => toggleReveal(q.id)} className="btn-secondary !px-4 !py-2">
                      {revealed.has(q.id) ? <><EyeOff size={14} /> Hide answer</> : <><Eye size={14} /> Reveal answer</>}
                    </button>
                    <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-charcoal">
                      <input type="checkbox" checked={Boolean(q.practiced)}
                        onChange={() => togglePracticed(q)}
                        className="h-4 w-4 rounded border-line accent-[#287C78]" />
                      Mark as practised
                    </label>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {tab === 'mock' && (
        <section className="mt-6">
          <Alert>{mockError}</Alert>

          {!question && !done && (
            <div className="card mt-4">
              <h2 className="font-bold text-navy">Start a mock interview</h2>
              <p className="mt-1.5 text-sm text-slate2">
                Answer each question in your own words. Feedback checks which key points
                your answer covered — it is a transparent keyword check, not a human interviewer.
              </p>
              <div className="mt-4 flex flex-wrap items-end gap-3">
                <label className="min-w-[220px] flex-1 sm:max-w-xs">
                  <span className="label">Topic</span>
                  <select className="input" value={mockTopic} onChange={(e) => setMockTopic(e.target.value)}>
                    <option value="Mixed">All topics (mixed)</option>
                    {topics.map((t) => <option key={t.topic} value={t.topic}>{t.topic}</option>)}
                  </select>
                </label>
                <button type="button" onClick={startMock} disabled={mockBusy} className="btn-primary">
                  {mockBusy ? 'Starting…' : 'Start mock interview'}
                </button>
              </div>
            </div>
          )}

          {question && !done && (
            <div className="card mt-4">
              <p className="text-sm font-medium text-slate2">
                Question {(question.index ?? 0) + 1}{total ? ` of ${total}` : ''}
                {question.topic ? ` · ${question.topic}` : ''}
              </p>
              <h2 className="mt-2 text-lg font-bold text-navy">{question.question}</h2>

              {!feedback ? (
                <form onSubmit={submitAnswer} className="mt-4">
                  <label className="label" htmlFor="mock-answer">Your answer</label>
                  <textarea id="mock-answer" rows={6} className="input" value={answer}
                    placeholder="Explain it like you would to an interviewer…"
                    onChange={(e) => setAnswer(e.target.value)} />
                  <button type="submit" disabled={mockBusy} className="btn-teal mt-3">
                    <Send size={14} /> {mockBusy ? 'Checking…' : 'Submit answer'}
                  </button>
                </form>
              ) : (
                <div className="mt-4">
                  <div className="rounded-lg bg-warm px-4 py-3 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-navy">Feedback</span>
                      {feedback.label && <span className="badge bg-mint text-teal">{feedback.label}</span>}
                    </div>
                    {feedback.score != null && (
                      <p className="mt-2"><b className="text-teal">{feedback.score}%</b> of the key points covered</p>
                    )}
                    {feedback.message && <p className="mt-1.5 text-charcoal">{feedback.message}</p>}
                    {feedback.lengthNote && <p className="mt-1.5 text-slate2">{feedback.lengthNote}</p>}
                    {(feedback.covered || []).length > 0 && (
                      <p className="mt-3">
                        <span className="font-semibold text-navy">You covered: </span>
                        <span className="mt-1.5 flex flex-wrap gap-1.5">
                          {feedback.covered.map((c) => <span key={c} className="chip !px-2.5 !py-0.5 !text-xs">{c}</span>)}
                        </span>
                      </p>
                    )}
                    {(feedback.missing || []).length > 0 && (
                      <p className="mt-3">
                        <span className="font-semibold text-navy">Try adding: </span>
                        <span className="mt-1.5 flex flex-wrap gap-1.5">
                          {feedback.missing.map((m) => <span key={m} className="chip !px-2.5 !py-0.5 !text-xs">{m}</span>)}
                        </span>
                      </p>
                    )}
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {nextQuestion ? (
                      <button type="button" onClick={goNext} className="btn-primary">Next question</button>
                    ) : (
                      <button type="button" onClick={restartMock} className="btn-primary">
                        <RotateCcw size={14} /> Start again
                      </button>
                    )}
                    <button type="button" onClick={restartMock} className="btn-secondary">End mock</button>
                  </div>
                </div>
              )}
            </div>
          )}

          {done && (
            <div className="card mt-4 text-center">
              <CheckCircle2 size={30} className="mx-auto text-teal" />
              <h2 className="mt-3 text-lg font-bold text-navy">Mock interview complete</h2>
              {summary ? (
                <p className="mx-auto mt-1.5 max-w-md text-sm text-slate2">
                  You answered {summary.answered} question{summary.answered === 1 ? '' : 's'} with an
                  average key-point score of <b className="text-teal">{summary.averageScore}%</b>.
                  Practise the topics you missed in the Question Bank, then try again.
                </p>
              ) : (
                <p className="mx-auto mt-1.5 max-w-md text-sm text-slate2">Well done for finishing. Practise again any time.</p>
              )}
              {feedback && (feedback.missing || []).length > 0 && (
                <p className="mt-3 text-sm text-slate2">
                  Last question — try adding: {feedback.missing.join(', ')}
                </p>
              )}
              <button type="button" onClick={restartMock} className="btn-primary mt-5">
                <RotateCcw size={14} /> Restart mock interview
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
