export function Alert({ type = 'error', children }) {
  if (!children) return null;
  const styles = type === 'success'
    ? 'border-success/40 bg-success/10 text-success'
    : 'border-red-300 bg-red-50 text-red-700';
  return <div role="alert" className={`rounded-lg border px-4 py-3 text-sm ${styles}`}>{children}</div>;
}

export function PageHeader({ title, subtitle, eyebrow }) {
  return (
    <div className="mb-8">
      {eyebrow && <p className="mb-2 text-xs font-bold uppercase tracking-widest text-teal">{eyebrow}</p>}
      <h1 className="text-2xl font-bold tracking-tight text-navy sm:text-3xl">{title}</h1>
      {subtitle && <p className="mt-2 max-w-2xl text-slate2">{subtitle}</p>}
    </div>
  );
}

export function Avatar({ name, size = 'h-10 w-10 text-sm' }) {
  const initials = (name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || '?';
  return (
    <span className={`flex ${size} shrink-0 items-center justify-center rounded-full bg-navy font-bold text-white`}>
      {initials}
    </span>
  );
}

export function ProgressBar({ value }) {
  const pct = Math.max(0, Math.min(100, Math.round(value || 0)));
  return (
    <div className="progress-track" role="progressbar" aria-valuenow={pct} aria-valuemin="0" aria-valuemax="100">
      <div className="progress-fill" style={{ width: `${pct}%` }} />
    </div>
  );
}
