import { useState } from 'react';
import { ChevronDown, ChevronUp, Gauge, Wrench } from 'lucide-react';
import { ProgressBar } from '../../components/common/ui';
import MissingSkills from './MissingSkills';
import ContactInline from './ContactInline';
import { contactFieldForText } from './contactLinks';

// Live, transparent ATS-style score panel. The score is computed in the
// browser with the exact same rule-based logic as the server
// (atsScore.js), so it updates as the user types and every point is
// explained: category, checks passed/failed, and the exact fix.

function GaugeRing({ value }) {
  const r = 34;
  const circumference = 2 * Math.PI * r;
  const filled = (Math.max(0, Math.min(100, value)) / 100) * circumference;
  return (
    <svg width="88" height="88" viewBox="0 0 88 88" role="img" aria-label={`ATS score ${value} out of 100`}>
      <circle cx="44" cy="44" r={r} fill="none" stroke="#E5E9E7" strokeWidth="9" />
      <circle
        cx="44" cy="44" r={r} fill="none" stroke="#287C78" strokeWidth="9"
        strokeLinecap="round" strokeDasharray={`${filled} ${circumference}`}
        transform="rotate(-90 44 44)" style={{ transition: 'stroke-dasharray 0.5s ease' }}
      />
      <text x="44" y="42" textAnchor="middle" fontSize="24" fontWeight="700" fill="#172B4D">{value}</text>
      <text x="44" y="58" textAnchor="middle" fontSize="11" fill="#687482">/ 100</text>
    </svg>
  );
}

export default function AtsPanel({
  ats, empty = false, snapshot = null, onFixAction = null, fixActionLabel = null,
  missingSkills = [], targetRole = '', onAddSkill = null, addingSkill = '',
  addedSkills = [], showDownload = false, onDownloadPdf = null, onDownloadWord = null,
  contactValues = null, onAddContact = null, addingContact = '',
}) {
  const [open, setOpen] = useState({});
  if (!ats) return null;
  const delta = snapshot ? ats.overall - snapshot.before : null;

  return (
    <section className="card no-print" aria-label="ATS score">
      <div className="flex items-start gap-4">
        <GaugeRing value={ats.overall} />
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-2 font-bold text-navy">
            <Gauge size={17} className="text-teal" /> ATS score · {ats.grade}
          </h2>
          <div className="mt-2"><ProgressBar value={ats.overall} /></div>
          {!empty && snapshot && delta !== null && (
            <p className={`mt-2 text-sm font-semibold ${delta > 0 ? 'text-success' : 'text-slate2'}`}>
              {delta > 0 ? `+${delta}` : delta} since “{snapshot.label}” (was {snapshot.before})
              {delta === 0 && ' — fill in the new part to gain points'}
            </p>
          )}
          <p className="mt-2 text-[13px] leading-relaxed text-slate2">{ats.note}</p>
        </div>
      </div>

      {empty ? (
        <div className="mt-5">
          <h3 className="flex items-center gap-2 text-sm font-bold text-navy">
            <Wrench size={15} className="text-teal" /> Top fixes
          </h3>
          <p className="mt-2.5 rounded-lg border border-line bg-warm px-3.5 py-3 text-sm text-slate2">
            Add your details or upload a resume to see fixes here.
          </p>
        </div>
      ) : ats.topFixes.length > 0 && (
        <div className="mt-5">
          <h3 className="flex items-center gap-2 text-sm font-bold text-navy">
            <Wrench size={15} className="text-teal" /> Top fixes
          </h3>
          <ul className="mt-2.5 space-y-2.5">
            {ats.topFixes.slice(0, 5).map((f, i) => {
              // Contact fixes get an inline add form right here instead of
              // sending the user off to find the field somewhere else.
              const contactField = f.categoryId === 'contact' && onAddContact
                ? contactFieldForText(f.fix) : null;
              const label = contactField ? null : (fixActionLabel ? fixActionLabel(f) : null);
              return (
                <li key={i} className="rounded-lg border border-line bg-warm px-3.5 py-3 text-sm">
                  <p className="text-charcoal">{f.fix}</p>
                  <p className="mt-1 text-[12px] font-medium text-slate2">
                    {f.category} · up to +{f.potentialPoints} points
                  </p>
                  {contactField && (
                    <ContactInline
                      field={contactField}
                      currentValue={contactValues?.[contactField] || ''}
                      onSubmit={onAddContact}
                      adding={addingContact === contactField}
                    />
                  )}
                  {label && onFixAction && (
                    <button className="btn-teal mt-2 !px-3 !py-1.5 !text-[13px]" onClick={() => onFixAction(f)}>
                      {label}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {!empty && targetRole && onAddSkill && (missingSkills.length > 0 || showDownload) && (
        <div className="mt-5 rounded-lg border border-line p-4 text-sm">
          <MissingSkills
            skills={missingSkills}
            heading={`Missing ${targetRole} keywords — click one to add it`}
            onAddSkill={onAddSkill}
            addingSkill={addingSkill}
            addedSkills={addedSkills}
            showDownload={showDownload}
            onDownloadPdf={onDownloadPdf}
            onDownloadWord={onDownloadWord}
          />
        </div>
      )}

      <div className="mt-5">
        <h3 className="text-sm font-bold text-navy">How the score is calculated</h3>
        <ul className="mt-2 divide-y divide-line">
          {ats.categories.map((c) => (
            <li key={c.id} className="py-2.5">
              <button
                className="flex w-full items-center gap-3 text-left text-sm"
                onClick={() => setOpen((o) => ({ ...o, [c.id]: !o[c.id] }))}
                aria-expanded={Boolean(open[c.id])}
              >
                <span className="flex-1 font-medium text-charcoal">{c.label}</span>
                <span className="font-semibold text-navy">{c.score} / {c.max}</span>
                {open[c.id] ? <ChevronUp size={16} className="text-slate2" /> : <ChevronDown size={16} className="text-slate2" />}
              </button>
              <div className="mt-2"><ProgressBar value={c.max ? (c.score / c.max) * 100 : 0} /></div>
              {open[c.id] && (
                <div className="mt-2.5 space-y-2 text-sm">
                  <ul className="space-y-1.5">
                    {c.checks.map((x, i) => {
                      const contactField = c.id === 'contact' && onAddContact
                        ? contactFieldForText(x.label) : null;
                      const currentValue = contactField ? (contactValues?.[contactField] || '') : '';
                      return (
                        <li key={i} className={x.ok ? 'text-charcoal' : 'text-slate2'}>
                          <span className={x.ok ? 'font-semibold text-success' : ''}>{x.ok ? '✓' : '○'}</span> {x.label}
                          {/* Missing contact detail: add it right here.
                              Present one: show it with a small Edit option. */}
                          {contactField && (!x.ok || currentValue) && (
                            <ContactInline
                              field={contactField}
                              currentValue={currentValue}
                              onSubmit={onAddContact}
                              adding={addingContact === contactField}
                            />
                          )}
                        </li>
                      );
                    })}
                  </ul>
                  {c.fixes.length > 0 && (
                    <ul className="list-disc space-y-1.5 pl-5 text-slate2">
                      {c.fixes.map((f, i) => <li key={i}>{f}</li>)}
                    </ul>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[13px] text-slate2">
          Weights: sections 20 · skills vs role/JD 25 · projects 20 · quantified points 10 ·
          contact &amp; links 10 · formatting 5 · keywords 10 = 100.
        </p>
      </div>
    </section>
  );
}
