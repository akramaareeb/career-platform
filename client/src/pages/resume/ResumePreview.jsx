const ACCENTS = { navy: '#172B4D', teal: '#287C78', charcoal: '#242B33' };

function Section({ title, accent, children }) {
  if (!children) return null;
  return (
    <section className="mt-5">
      <h2 className="border-b-2 pb-1 text-[13px] font-bold uppercase tracking-widest" style={{ color: accent, borderColor: accent }}>
        {title}
      </h2>
      <div className="mt-2.5 space-y-3 text-[13.5px] leading-relaxed text-charcoal">{children}</div>
    </section>
  );
}

// ATS single-column preview; also the exact node printed to PDF.
export default function ResumePreview({ resume }) {
  const accent = ACCENTS[resume.template] || ACCENTS.navy;
  const p = resume.personal || {};
  const contact = [p.location, p.phone, p.email, p.linkedin, p.github, p.portfolio].filter(Boolean).join('  |  ');
  return (
    <div id="resume-print" className="mx-auto w-full max-w-[820px] bg-white p-8 shadow-[0_2px_16px_rgba(23,43,77,0.10)] sm:p-10">
      <header className="text-center">
        <h1 className="text-[28px] font-bold leading-tight" style={{ color: accent }}>{p.fullName || 'Your Name'}</h1>
        {(p.headline || resume.targetRole) && (
          <p className="mt-1 text-[15px] font-semibold text-slate2">{p.headline || resume.targetRole}</p>
        )}
        {contact && <p className="mt-2 break-words text-[12.5px] text-slate2">{contact}</p>}
      </header>

      <Section title="Professional Summary" accent={accent}>
        {resume.summary ? <p>{resume.summary}</p> : null}
      </Section>

      <Section title="Technical Skills" accent={accent}>
        {resume.skills?.length ? <p>{resume.skills.join(', ')}</p> : null}
      </Section>

      <Section title="Projects" accent={accent}>
        {resume.projects?.length ? resume.projects.map((x, i) => (
          <div key={i}>
            <p className="font-bold text-charcoal">
              {x.title}
              {x.techStack?.length ? <span className="font-medium text-slate2"> — {x.techStack.join(', ')}</span> : null}
            </p>
            {x.description && <p>{x.description}</p>}
            {(x.liveUrl || x.githubUrl) && (
              <p className="text-[12.5px]" style={{ color: accent }}>{[x.liveUrl, x.githubUrl].filter(Boolean).join('  |  ')}</p>
            )}
          </div>
        )) : null}
      </Section>

      <Section title="Experience" accent={accent}>
        {resume.experience?.length ? resume.experience.map((x, i) => (
          <div key={i}>
            <p className="font-bold text-charcoal">{x.title}{x.company ? ` — ${x.company}` : ''}{x.duration ? <span className="font-medium text-slate2"> ({x.duration})</span> : null}</p>
            {x.description && <p>{x.description}</p>}
          </div>
        )) : null}
      </Section>

      <Section title="Education" accent={accent}>
        {resume.education?.length ? resume.education.map((x, i) => (
          <p key={i}><span className="font-bold">{x.degree}</span>{x.institution ? `, ${x.institution}` : ''}{x.year ? ` (${x.year})` : ''}{x.score ? ` — ${x.score}` : ''}</p>
        )) : null}
      </Section>

      <Section title="Certifications" accent={accent}>
        {resume.certifications?.length ? (
          <ul className="list-disc space-y-1 pl-5">{resume.certifications.map((c, i) => <li key={i}>{c}</li>)}</ul>
        ) : null}
      </Section>

      <Section title="Achievements" accent={accent}>
        {resume.achievements?.length ? (
          <ul className="list-disc space-y-1 pl-5">{resume.achievements.map((c, i) => <li key={i}>{c}</li>)}</ul>
        ) : null}
      </Section>
    </div>
  );
}
