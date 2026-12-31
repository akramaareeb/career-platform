import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Info, Send } from 'lucide-react';
import api, { apiError } from '../../services/api';
import { Alert, PageHeader, ProgressBar } from '../../components/common/ui';

export default function Mentor() {
  const [guidance, setGuidance] = useState([]);
  const [readiness, setReadiness] = useState(null);
  const [aiConfigured, setAiConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [chatBusy, setChatBusy] = useState(false);
  const [chatNotice, setChatNotice] = useState('');
  const bottomRef = useRef(null);

  useEffect(() => {
    api.get('/platform/mentor')
      .then(({ data }) => {
        setGuidance(data.guidance || []);
        setReadiness(data.readiness || null);
        setAiConfigured(Boolean(data.aiConfigured));
      })
      .catch((e) => setError(apiError(e, 'Could not load your mentor guidance.')))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, chatBusy]);

  async function sendChat(e) {
    e.preventDefault();
    const message = input.trim();
    if (!message || chatBusy) return;
    setMessages((m) => [...m, { role: 'you', text: message }]);
    setInput(''); setChatBusy(true); setChatNotice('');
    try {
      const { data } = await api.post('/platform/mentor/chat', { message });
      if (data.configured === false) {
        setAiConfigured(false);
        setChatNotice(data.message || 'AI chat is not set up on this platform yet.');
      } else if (data.reply) {
        setMessages((m) => [...m, { role: 'mentor', text: data.reply }]);
      } else {
        setChatNotice(data.message || 'No reply came back. Please try again.');
      }
    } catch (err) {
      setChatNotice(apiError(err, 'Could not send your message. Please try again.'));
    } finally { setChatBusy(false); }
  }

  if (loading) {
    return <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6"><p className="text-slate2">Loading your mentor…</p></div>;
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <PageHeader
        title="Career Mentor"
        subtitle="Honest guidance based on what you have actually done on the platform — your readiness score shows exactly how it is calculated."
      />
      <Alert>{error}</Alert>

      {readiness && (
        <section className="card mt-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-navy">Job readiness score</h2>
              <p className="mt-0.5 text-sm text-slate2">Built from the parts below — nothing hidden, nothing inflated.</p>
            </div>
            <span className="text-3xl font-bold text-teal">{readiness.score}<span className="text-base text-slate2">/100</span></span>
          </div>
          <div className="mt-3"><ProgressBar value={readiness.score} /></div>

          {(readiness.breakdown || []).length > 0 && (
            <ul className="mt-6 space-y-4">
              {readiness.breakdown.map((part) => {
                const pct = part.max ? Math.round((part.score / part.max) * 100) : 0;
                return (
                  <li key={part.label}>
                    <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                      <span className="font-semibold text-navy">{part.label}</span>
                      <span className="text-slate2">{part.score} / {part.max} points</span>
                    </div>
                    <div className="mt-1.5"><ProgressBar value={pct} /></div>
                    {part.detail && <p className="mt-1 text-[13px] text-slate2">{part.detail}</p>}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      <h2 className="mb-4 mt-8 text-lg font-bold text-navy">What to do next</h2>
      {guidance.length === 0 ? (
        <div className="card text-center">
          <p className="font-semibold text-navy">No guidance yet</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate2">
            Complete your profile first, and personal next steps will appear here.
          </p>
          <Link to="/profile" className="btn-primary mt-4">Complete profile</Link>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {guidance.map((g) => (
            <article key={g.title} className="card card-hover">
              <h3 className="font-bold text-navy">{g.title}</h3>
              <p className="mt-1.5 text-sm text-slate2">{g.text}</p>
              {g.to && g.to.startsWith('/') && (
                <Link to={g.to} className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-teal hover:underline">
                  Open <ArrowRight size={14} />
                </Link>
              )}
            </article>
          ))}
        </div>
      )}

      <section className="card mt-8">
        <h2 className="font-bold text-navy">Ask the mentor</h2>
        {!aiConfigured ? (
          <div className="mt-3 flex items-start gap-2.5 rounded-lg bg-warm px-4 py-3 text-sm text-charcoal">
            <Info size={17} className="mt-0.5 shrink-0 text-teal" />
            <p>
              AI chat is <b>not set up yet</b> on this platform, so there is no chat to talk to —
              we will not pretend otherwise. The readiness score and guidance above are calculated
              from your real profile and activity, and they work without AI.
              {chatNotice && <span className="mt-1 block text-slate2">{chatNotice}</span>}
            </p>
          </div>
        ) : (
          <>
            <p className="mt-1 text-sm text-slate2">
              Ask about your preparation, resume or job search. Answers are general guidance,
              not a guarantee of a job.
            </p>
            <div className="mt-4 max-h-96 space-y-3 overflow-y-auto rounded-lg border border-line bg-warm/60 p-4">
              {messages.length === 0 && (
                <p className="text-sm text-slate2">No messages yet. Try: “What should I practise this week?”</p>
              )}
              {messages.map((m, i) => (
                <div key={i} className={`flex ${m.role === 'you' ? 'justify-end' : 'justify-start'}`}>
                  <p className={`max-w-[85%] whitespace-pre-line rounded-xl px-3.5 py-2.5 text-sm ${
                    m.role === 'you' ? 'bg-navy text-white' : 'border border-line bg-white text-charcoal'}`}>
                    {m.text}
                  </p>
                </div>
              ))}
              {chatBusy && <p className="text-sm text-slate2">Mentor is typing…</p>}
              <div ref={bottomRef} />
            </div>
            {chatNotice && <p className="mt-3 rounded-lg bg-warm px-4 py-3 text-sm text-charcoal">{chatNotice}</p>}
            <form onSubmit={sendChat} className="mt-3 flex gap-2">
              <input className="input flex-1" value={input} placeholder="Ask a question…"
                onChange={(e) => setInput(e.target.value)} aria-label="Ask the mentor" />
              <button type="submit" disabled={chatBusy || !input.trim()} className="btn-teal shrink-0">
                <Send size={14} /> Send
              </button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
