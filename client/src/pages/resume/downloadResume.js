// Resume download helpers. PDF uses the browser print window (the existing
// #resume-print sheet is the only thing that prints, so "Save as PDF" gives
// a clean ATS single-column file). Word is a .doc (HTML) blob generated
// locally — no extra dependency, opens in Word/Google Docs.

const esc = (s) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

export function resumeFileBase(resume) {
  const name = (resume?.personal?.fullName || 'My').trim().replace(/[^\w]+/g, '_');
  return `${name}_Resume`;
}

export function printResumePdf(resume) {
  const previousTitle = document.title;
  document.title = resumeFileBase(resume); // browsers use this as PDF filename
  const restore = () => { document.title = previousTitle; };
  window.addEventListener('afterprint', restore, { once: true });
  window.print();
  setTimeout(restore, 1000);
}

function section(title, bodyHtml) {
  if (!bodyHtml) return '';
  return `<h2 style="color:#172B4D;border-bottom:2px solid #172B4D;padding-bottom:4px;font-size:13pt;text-transform:uppercase;letter-spacing:1px;">${esc(title)}</h2>${bodyHtml}`;
}

export function buildResumeWordHtml(resume) {
  const p = resume.personal || {};
  const contact = [p.location, p.phone, p.email, p.linkedin, p.github, p.portfolio]
    .filter(Boolean).join(' | ');
  const projects = (resume.projects || []).filter((x) => x.title || x.description)
    .map((x) => `<p><b>${esc(x.title)}</b>${x.techStack?.length ? ` — ${esc(x.techStack.join(', '))}` : ''}`
      + `${x.description ? `<br/>${esc(x.description)}` : ''}`
      + `${(x.liveUrl || x.githubUrl) ? `<br/>${esc([x.liveUrl, x.githubUrl].filter(Boolean).join(' | '))}` : ''}</p>`)
    .join('');
  const experience = (resume.experience || []).filter((x) => x.title || x.company)
    .map((x) => `<p><b>${esc(x.title)}</b>${x.company ? ` — ${esc(x.company)}` : ''}`
      + `${x.duration ? ` (${esc(x.duration)})` : ''}`
      + `${x.description ? `<br/>${esc(x.description)}` : ''}</p>`)
    .join('');
  const education = (resume.education || []).filter((x) => x.degree || x.institution)
    .map((x) => `<p><b>${esc(x.degree)}</b>${x.institution ? `, ${esc(x.institution)}` : ''}`
      + `${x.year ? ` (${esc(x.year)})` : ''}${x.score ? ` — ${esc(x.score)}` : ''}</p>`)
    .join('');
  const list = (items) => (items?.length
    ? `<ul>${items.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>` : '');

  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
<head><meta charset="utf-8"><title>${esc(resumeFileBase(resume))}</title></head>
<body style="font-family:Calibri,Arial,sans-serif;color:#242B33;font-size:11pt;line-height:1.5;">
<div style="text-align:center;">
<h1 style="color:#172B4D;margin-bottom:2px;">${esc(p.fullName || 'Your Name')}</h1>
${(p.headline || resume.targetRole) ? `<p style="font-weight:bold;color:#687482;margin:2px 0;">${esc(p.headline || resume.targetRole)}</p>` : ''}
${contact ? `<p style="color:#687482;font-size:10pt;">${esc(contact)}</p>` : ''}
</div>
${section('Professional Summary', resume.summary ? `<p>${esc(resume.summary)}</p>` : '')}
${section('Technical Skills', resume.skills?.length ? `<p>${esc(resume.skills.join(', '))}</p>` : '')}
${section('Projects', projects)}
${section('Experience', experience)}
${section('Education', education)}
${section('Certifications', list(resume.certifications))}
${section('Achievements', list(resume.achievements))}
</body></html>`;
  return html;
}

export function downloadResumeWord(resume) {
  const blob = new Blob(['\ufeff', buildResumeWordHtml(resume)], { type: 'application/msword' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${resumeFileBase(resume)}.doc`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
