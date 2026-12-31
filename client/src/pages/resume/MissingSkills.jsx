import { Check, Download, FileDown, Plus } from 'lucide-react';

// Missing skills as click-to-add chips. Clicking a chip adds that skill to
// the user's resume immediately (and saves it — see ResumeStudio.addSkill).
// The honest warning stays prominent: only add a skill you truly know.
// After the first skill is added, a clear "Download updated resume" option
// appears right here.
export default function MissingSkills({
  skills = [],
  heading = 'Missing skills — click one to add it to your resume',
  onAddSkill,
  addingSkill = '',
  addedSkills = [],
  showDownload = false,
  onDownloadPdf,
  onDownloadWord,
}) {
  if (!skills.length && !showDownload) return null;
  return (
    <div>
      {skills.length > 0 && (
        <>
          <p className="font-semibold text-navy">{heading}</p>
          <p className="mt-1 text-[13px] text-slate2">
            Click a skill only if you truly know it and can explain it in an interview.
            Clicking adds it to your resume and saves it automatically.
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {skills.map((s) => (
              <button
                key={s}
                type="button"
                disabled={Boolean(addingSkill)}
                onClick={() => onAddSkill(s)}
                title={`Add ${s} to my resume`}
                className="chip hover:!border-teal hover:!bg-mint disabled:opacity-60"
              >
                <Plus size={14} className="text-teal" />
                {addingSkill === s ? `Adding ${s}…` : s}
              </button>
            ))}
          </div>
        </>
      )}

      {addedSkills.length > 0 && (
        <p className="mt-3 flex items-start gap-1.5 text-sm font-medium text-success">
          <Check size={16} className="mt-0.5 shrink-0" />
          <span>
            Added to your resume: {addedSkills.join(', ')}. It now shows under matched skills.
          </span>
        </p>
      )}

      {showDownload && (
        <div className="mt-4 rounded-lg border border-teal/40 bg-mint p-4">
          <p className="font-semibold text-navy">Your resume is updated</p>
          <p className="mt-1 text-[13px] text-slate2">
            Download the updated resume — it includes the skill(s) you just added.
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            <button type="button" className="btn-teal !px-4 !py-2" onClick={onDownloadPdf}>
              <Download size={15} /> Download updated resume (PDF)
            </button>
            {onDownloadWord && (
              <button type="button" className="btn-secondary !px-4 !py-2" onClick={onDownloadWord}>
                <FileDown size={15} /> Word (.doc)
              </button>
            )}
          </div>
          <p className="mt-2 text-[12px] text-slate2">
            PDF: choose “Save as PDF” in the print window. Only the resume page prints.
          </p>
        </div>
      )}
    </div>
  );
}
