import { useState } from 'react';
import { Check, Pencil, Plus, X } from 'lucide-react';
import { CONTACT_FIELDS, normalizeContactValue } from './contactLinks';

// Inline add/edit for one contact detail, shown right under the ATS check
// or top fix that says it is missing ("Add your LinkedIn profile link").
// onSubmit(field, normalisedValue) must return an error string, or null
// when the value was added to the resume and saved.
export default function ContactInline({
  field, currentValue = '', onSubmit, adding = false,
}) {
  const meta = CONTACT_FIELDS[field];
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (!meta || !onSubmit) return null;

  const present = Boolean(String(currentValue || '').trim());
  const showForm = !present || editing;

  async function submit() {
    const checked = normalizeContactValue(field, value);
    if (!checked.ok) { setError(checked.error); return; }
    setError(''); setBusy(true);
    try {
      const problem = await onSubmit(field, checked.value);
      if (problem) { setError(problem); return; }
      setValue(''); setEditing(false);
    } catch {
      setError(`Could not add your ${meta.label}. Please try again.`);
    } finally { setBusy(false); }
  }

  if (!showForm) {
    return (
      <span className="ml-5 mt-1 flex flex-wrap items-center gap-2 text-[13px] text-slate2">
        <span className="break-all">{currentValue}</span>
        <button
          type="button"
          className="inline-flex items-center gap-1 font-semibold text-teal hover:underline"
          onClick={() => { setValue(currentValue); setError(''); setEditing(true); }}
        >
          <Pencil size={13} /> Edit
        </button>
      </span>
    );
  }

  return (
    <span className="ml-5 mt-2 block">
      <span className="flex flex-wrap items-center gap-2">
        <input
          className="input min-w-[220px] flex-1 !py-2"
          type={meta.inputType}
          value={value}
          placeholder={meta.placeholder}
          aria-label={`Your ${meta.label}`}
          aria-invalid={Boolean(error)}
          disabled={busy || adding}
          onChange={(e) => { setValue(e.target.value); if (error) setError(''); }}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); submit(); } }}
        />
        <button
          type="button"
          className="btn-teal !px-3.5 !py-2 !text-[13px]"
          disabled={busy || adding || !value.trim()}
          onClick={submit}
        >
          {present ? <Check size={14} /> : <Plus size={14} />}
          {busy || adding ? 'Adding…' : present ? `Save ${meta.label}` : meta.addLabel}
        </button>
        {present && (
          <button
            type="button"
            className="btn-secondary !px-3 !py-2 !text-[13px]"
            disabled={busy}
            onClick={() => { setEditing(false); setValue(''); setError(''); }}
          >
            <X size={14} /> Cancel
          </button>
        )}
      </span>
      {error
        ? <span role="alert" className="mt-1.5 block text-[13px] font-medium text-red-600">{error}</span>
        : (
          <span className="mt-1.5 block text-[12px] text-slate2">
            {field === 'linkedin' || field === 'github'
              ? 'Paste the full link or just your username — adding it updates this resume, saves it, and refreshes the score.'
              : 'Adding it updates this resume, saves it, and refreshes the score.'}
          </span>
        )}
    </span>
  );
}
