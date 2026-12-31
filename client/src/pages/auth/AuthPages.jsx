import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api, { apiError } from '../../services/api';
import { CheckCircle2 } from 'lucide-react';
import { Alert } from '../../components/common/ui';

function AuthCard({ title, subtitle, children }) {
  return (
    <div className="bg-warm">
      <div className="mx-auto grid max-w-5xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1fr_420px] lg:py-16">
        <div className="hidden lg:block">
          <h2 className="max-w-md text-3xl font-bold leading-tight tracking-tight text-navy">
            One account for your resume, preparation and job applications.
          </h2>
          <ul className="mt-8 space-y-4 text-[15px] text-charcoal">
            {[
              'Build an ATS-friendly resume from your real projects',
              'Prepare topic by topic, at your own pace',
              'Track every application in one place',
              'Free for freshers — no registration fees, ever',
            ].map((item) => (
              <li key={item} className="flex items-start gap-3">
                <CheckCircle2 size={19} className="mt-0.5 shrink-0 text-teal" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="card self-start shadow-[0_4px_20px_rgba(23,43,77,0.06)]">
          <h1 className="text-2xl font-bold tracking-tight text-navy">{title}</h1>
          <p className="mt-1.5 text-sm text-slate2">{subtitle}</p>
          <div className="mt-6">{children}</div>
        </div>
      </div>
    </div>
  );
}

export function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const user = await login(form.email, form.password);
      navigate(user.profile?.onboardingCompleted ? '/dashboard' : '/profile');
    } catch (err) {
      setError(apiError(err, 'Could not log in. Please try again.'));
    } finally { setBusy(false); }
  }

  return (
    <AuthCard title="Welcome back" subtitle="Log in to continue your job preparation.">
      <form onSubmit={submit} className="space-y-4">
        <Alert>{error}</Alert>
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" type="email" required className="input" autoComplete="email"
            value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <input id="password" type="password" required className="input" autoComplete="current-password"
            value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </div>
        <button type="submit" className="btn-primary w-full" disabled={busy}>
          {busy ? 'Logging in…' : 'Log in'}
        </button>
        <div className="flex justify-between text-sm">
          <Link to="/forgot-password" className="font-medium text-teal hover:underline">Forgot password?</Link>
          <Link to="/register" className="font-medium text-teal hover:underline">Create account</Link>
        </div>
      </form>
    </AuthCard>
  );
}

export function Register() {
  const { register, verifyRegistration, resendRegistrationOtp } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'USER' });
  const [step, setStep] = useState('form'); // 'form' | 'otp'
  const [digits, setDigits] = useState(['', '', '', '', '', '']);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const otpRefs = useRef([]);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(timer);
  }, [cooldown > 0]);

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const data = await register(form);
      setNotice(data.message);
      setCooldown(data.resendCooldownSeconds || 60);
      setDigits(['', '', '', '', '', '']);
      setStep('otp');
      setTimeout(() => otpRefs.current[0]?.focus(), 50);
    } catch (err) {
      setError(apiError(err, 'Could not send the verification code. Please try again.'));
    } finally { setBusy(false); }
  }

  function setDigit(index, value) {
    const clean = value.replace(/\D/g, '');
    if (!clean) {
      setDigits((d) => d.map((x, i) => (i === index ? '' : x)));
      return;
    }
    // Typing or pasting: fill this box and the following ones.
    setDigits((d) => {
      const next = [...d];
      clean.slice(0, 6 - index).split('').forEach((ch, offset) => { next[index + offset] = ch; });
      return next;
    });
    const nextIndex = Math.min(5, index + clean.length);
    otpRefs.current[nextIndex]?.focus();
  }

  function otpKeyDown(index, e) {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  }

  async function verify(e) {
    e.preventDefault();
    const otp = digits.join('');
    if (otp.length !== 6) {
      setError('Enter the full 6-digit code from your email.');
      return;
    }
    setBusy(true); setError('');
    try {
      await verifyRegistration(form.email.trim().toLowerCase(), otp);
      navigate('/profile');
    } catch (err) {
      setError(apiError(err, 'Could not verify the code. Please try again.'));
    } finally { setBusy(false); }
  }

  async function resend() {
    setBusy(true); setError('');
    try {
      const data = await resendRegistrationOtp(form.email.trim().toLowerCase());
      setNotice(data.message);
      setCooldown(data.resendCooldownSeconds || 60);
      setDigits(['', '', '', '', '', '']);
      otpRefs.current[0]?.focus();
    } catch (err) {
      const retry = err?.response?.data?.retryAfterSeconds;
      if (retry) setCooldown(retry);
      setError(apiError(err, 'Could not resend the code. Please try again.'));
    } finally { setBusy(false); }
  }

  if (step === 'otp') {
    return (
      <AuthCard
        title="Check your email"
        subtitle={`We sent a 6-digit verification code to ${form.email}. It is valid for 10 minutes.`}
      >
        <form onSubmit={verify} className="space-y-4">
          <Alert>{error}</Alert>
          <Alert type="success">{notice}</Alert>
          <div>
            <label className="label" htmlFor="otp-0">Verification code</label>
            <div className="flex gap-2">
              {digits.map((digit, index) => (
                <input
                  key={index}
                  id={`otp-${index}`}
                  ref={(el) => { otpRefs.current[index] = el; }}
                  className="input text-center text-lg font-bold tracking-widest"
                  inputMode="numeric"
                  autoComplete={index === 0 ? 'one-time-code' : 'off'}
                  maxLength={6}
                  aria-label={`Digit ${index + 1} of 6`}
                  value={digit}
                  onChange={(e) => setDigit(index, e.target.value)}
                  onKeyDown={(e) => otpKeyDown(index, e)}
                />
              ))}
            </div>
            <p className="mt-1 text-xs text-slate2">
              Your account is created only after the correct code. Check spam/junk if you do not see it.
            </p>
          </div>
          <button type="submit" className="btn-primary w-full" disabled={busy}>
            {busy ? 'Verifying…' : 'Verify and create account'}
          </button>
          <div className="flex justify-between text-sm">
            <button
              type="button"
              className="font-medium text-teal hover:underline disabled:text-slate2 disabled:no-underline"
              onClick={resend}
              disabled={busy || cooldown > 0}
            >
              {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
            </button>
            <button
              type="button"
              className="font-medium text-teal hover:underline"
              onClick={() => { setStep('form'); setError(''); setNotice(''); }}
            >
              Change email
            </button>
          </div>
        </form>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Create your free account" subtitle="Two minutes now, a clear plan after. We will email you a verification code.">
      <form onSubmit={submit} className="space-y-4">
        <Alert>{error}</Alert>
        <div>
          <label className="label" htmlFor="name">Full name</label>
          <input id="name" required className="input" autoComplete="name"
            value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" type="email" required className="input" autoComplete="email"
            value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <input id="password" type="password" required className="input" autoComplete="new-password"
            value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          <p className="mt-1 text-xs text-slate2">At least 8 characters with uppercase, lowercase and a number.</p>
        </div>
        <div>
          <label className="label" htmlFor="role">I am joining as</label>
          <select id="role" className="input" value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}>
            <option value="USER">Job seeker / fresher</option>
            <option value="EMPLOYER">Employer</option>
          </select>
        </div>
        <button type="submit" className="btn-primary w-full" disabled={busy}>
          {busy ? 'Sending code…' : 'Send verification code'}
        </button>
        <p className="text-center text-sm text-slate2">
          Already have an account? <Link to="/login" className="font-medium text-teal hover:underline">Log in</Link>
        </p>
      </form>
    </AuthCard>
  );
}

export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const res = await api.post('/auth/forgot-password', { email });
      setMessage(res.data.message);
    } catch (err) {
      setError(apiError(err));
    } finally { setBusy(false); }
  }

  return (
    <AuthCard title="Forgot password" subtitle="We will email you a reset link if an account exists.">
      <form onSubmit={submit} className="space-y-4">
        <Alert>{error}</Alert>
        <Alert type="success">{message}</Alert>
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" type="email" required className="input" autoComplete="email"
            value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <button type="submit" className="btn-primary w-full" disabled={busy}>
          {busy ? 'Sending…' : 'Send reset link'}
        </button>
        <p className="text-center text-sm"><Link to="/login" className="font-medium text-teal hover:underline">Back to log in</Link></p>
      </form>
    </AuthCard>
  );
}

export function ResetPassword() {
  const { token } = useParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      await api.post('/auth/reset-password', { token, password });
      navigate('/login');
    } catch (err) {
      setError(apiError(err, 'Reset link is invalid or has expired.'));
    } finally { setBusy(false); }
  }

  return (
    <AuthCard title="Set a new password" subtitle="At least 8 characters with uppercase, lowercase and a number.">
      <form onSubmit={submit} className="space-y-4">
        <Alert>{error}</Alert>
        <div>
          <label className="label" htmlFor="password">New password</label>
          <input id="password" type="password" required className="input" autoComplete="new-password"
            value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <button type="submit" className="btn-primary w-full" disabled={busy}>
          {busy ? 'Saving…' : 'Reset password'}
        </button>
      </form>
    </AuthCard>
  );
}

export function VerifyEmail() {
  const { token } = useParams();
  const [state, setState] = useState('idle');
  const [error, setError] = useState('');

  async function verify() {
    setState('busy'); setError('');
    try {
      await api.post('/auth/verify-email', { token });
      setState('done');
    } catch (err) {
      setState('idle');
      setError(apiError(err, 'Verification link is invalid or has expired.'));
    }
  }

  return (
    <AuthCard title="Verify your email" subtitle="One click and your account email is confirmed.">
      <div className="space-y-4">
        <Alert>{error}</Alert>
        <Alert type="success">{state === 'done' ? 'Email verified. You can continue to your dashboard.' : ''}</Alert>
        {state !== 'done' && (
          <button type="button" onClick={verify} className="btn-primary w-full" disabled={state === 'busy'}>
            {state === 'busy' ? 'Verifying…' : 'Verify email'}
          </button>
        )}
        <p className="text-center text-sm"><Link to="/dashboard" className="font-medium text-teal hover:underline">Go to dashboard</Link></p>
      </div>
    </AuthCard>
  );
}
