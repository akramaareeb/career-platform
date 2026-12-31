// Server copy of the client resume-text parser (client/src/pages/resume/
// parseResumeText.js, kept for the paste-text path). Used when a resume
// FILE is analysed: the file is read on the server and only the parsed
// structured resume is returned — never the raw converted text.
// Parse uploaded/pasted resume text into the builder resume shape, so that
// adding a missing skill edits THE UPLOADED resume (same name, projects,
// education) instead of a profile-based one. Pure function, no invention:
// every field comes from the text itself; unknown sections are preserved
// under Achievements with their heading so nothing is silently dropped.

const HEADINGS = [
  ['summary', /^(professional\s+summary|summary|profile|about(\s+me)?|objective|career\s+objective)$/i],
  ['skills', /^(technical\s+skills|skills|core\s+skills|technical\s+expertise|technologies|tech\s+stack)$/i],
  ['projects', /^(projects|personal\s+projects|key\s+projects|academic\s+projects)$/i],
  ['experience', /^(experience|work\s+experience|professional\s+experience|internships?|employment(\s+history)?)$/i],
  ['education', /^(education|educational\s+background|academic\s+background|qualifications)$/i],
  ['certifications', /^(certifications?|certificates?|professional\s+training|training|courses?)$/i],
  ['achievements', /^(achievements?|awards?(\s+(&|and)\s+honou?rs)?|honou?rs|accomplishments)$/i],
  ['languages', /^(languages?)$/i],
];

const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const BULLET_RE = /^[•\-*·▪◦\u2022\uf0b7\uf0a7\uf076]+\s*/;
const stripBullet = (s) => clean(s.replace(BULLET_RE, ''));

function headingOf(line) {
  const t = clean(line).replace(/:$/, '');
  if (t.length > 45) return null;
  for (const [key, re] of HEADINGS) if (re.test(t)) return key;
  return null;
}

const EMAIL_RE = /[\w.+-]+@[\w-]+\.[\w.]+/;
const PHONE_RE = /(\+?\d[\d\s-]{7,}\d)/;
const URL_RE = /((?:https?:\/\/)?(?:www\.)?(?:[\w-]+\.)+(?:com|in|io|dev|app|net|org)(?:\/[\w\-./~]*)?)/gi;

function parseHeader(lines, personal) {
  const rest = [];
  for (const raw of lines) {
    const line = clean(raw);
    if (!line) continue;
    const email = line.match(EMAIL_RE)?.[0];
    if (email && !personal.email) personal.email = email;
    const phone = line.match(PHONE_RE)?.[0];
    // A phone has 10+ digits; years/short numbers don't count.
    if (phone && phone.replace(/\D/g, '').length >= 10 && !personal.phone) {
      personal.phone = clean(phone);
    }
    for (const m of line.matchAll(URL_RE)) {
      const url = m[1];
      if (/@/.test(url) || line[m.index - 1] === '@') continue; // email domain, not a link
      if (/github\.com/i.test(url) && !personal.github) personal.github = url;
      else if (/linkedin\.com/i.test(url) && !personal.linkedin) personal.linkedin = url;
      else if (!personal.portfolio && !/github|linkedin/i.test(url)) personal.portfolio = url;
    }
    rest.push(line);
  }
  // Name: first line that is not contact info. Headline: next such line.
  const nonContact = rest.filter((l) => !EMAIL_RE.test(l) && !/github|linkedin|leetcode/i.test(l)
    && !(PHONE_RE.test(l) && l.replace(/\D/g, '').length >= 10 && l.length < 60));
  if (nonContact[0] && nonContact[0].length <= 60) personal.fullName = nonContact[0];
  const headline = nonContact.find((l, i) => i > 0 && l.length <= 90);
  if (headline) personal.headline = headline;
  // Location: a "City, Country/State" chunk in a contact line.
  for (const line of rest) {
    for (const part of line.split('|').map(clean)) {
      if (/^[A-Za-z .'-]+,\s*[A-Za-z .'-]+$/.test(part) && !EMAIL_RE.test(part)
        && part !== personal.fullName && part !== personal.headline) {
        personal.location = part;
        return;
      }
    }
  }
}

function parseSkills(lines) {
  const skills = [];
  for (const raw of lines) {
    let line = stripBullet(raw);
    if (!line) continue;
    const colon = line.indexOf(':');
    // "Frontend: React, Next.js" -> keep only the list after the category.
    if (colon > 0 && colon < 30) line = line.slice(colon + 1);
    for (const part of line.split(/[,|•·]/)) {
      const s = clean(part);
      if (s && s.length <= 45 && !skills.some((x) => x.toLowerCase() === s.toLowerCase())) skills.push(s);
    }
  }
  return skills;
}

function splitEntries(lines) {
  // Entry title = non-bullet line; bullets / following lines = description.
  // PDF extraction quirks handled: private-use bullet glyphs (\uf0b7 from
  // Word PDFs), "Live:" link lines, and wrapped bullet lines whose
  // continuation starts lowercase or follows a line ending in a comma —
  // those must stay inside the SAME project, never become a fake new one.
  const entries = [];
  let current = null;
  const LINK_LINE = /^(live(\s+demo)?|github|demo|link|url)\s*:/i;
  for (const raw of lines) {
    const trimmed = String(raw || '').trim();
    if (!trimmed) continue;
    const isBullet = BULLET_RE.test(trimmed);
    const line = stripBullet(trimmed);
    if (!line) continue;
    if (LINK_LINE.test(line) && current) { current.links.push(line); continue; }
    const lastDesc = current?.description[current.description.length - 1] || '';
    const isContinuation = Boolean(current && current.description.length > 0
      && (/^[a-z]/.test(line) || /[,;]$/.test(lastDesc)));
    if (!isBullet && !isContinuation && (!current || current.description.length > 0 || current.links.length > 0)
      && line.length <= 110 && !LINK_LINE.test(line)) {
      current = { titleLine: line, links: [], description: [] };
      entries.push(current);
    } else if (current) {
      if (LINK_LINE.test(line)) current.links.push(line);
      else if (isContinuation && lastDesc) {
        current.description[current.description.length - 1] = `${lastDesc} ${line}`;
      } else current.description.push(line);
    } else {
      current = { titleLine: '', links: [], description: [line] };
      entries.push(current);
    }
  }
  return entries;
}

function parseProjects(lines) {
  return splitEntries(lines).filter((e) => e.titleLine || e.description.length).map((e) => {
    const [title, ...tech] = e.titleLine.split('|').map(clean);
    const linkText = e.links.join(' | ');
    const urls = [...linkText.matchAll(URL_RE)].map((m) => m[1]);
    return {
      title: title || 'Project',
      description: e.description.join(' '),
      techStack: tech.join(',').split(',').map(clean).filter(Boolean),
      liveUrl: urls.find((u) => !/github\.com/i.test(u)) || '',
      githubUrl: urls.find((u) => /github\.com/i.test(u)) || '',
    };
  });
}

function parseExperience(lines) {
  return splitEntries(lines).filter((e) => e.titleLine || e.description.length).map((e) => {
    const parts = e.titleLine.split(/\s+[|—–-]\s+/).map(clean).filter(Boolean);
    const duration = e.titleLine.match(/\b(19|20)\d{2}\b.*$/)?.[0] || '';
    return {
      title: parts[0] || '',
      company: parts[1] && !/\b(19|20)\d{2}\b/.test(parts[1]) ? parts[1] : '',
      duration: clean(duration),
      description: [...e.links, ...e.description].join(' '),
    };
  });
}

function parseEducation(lines) {
  const out = [];
  let current = null;
  for (const raw of lines) {
    const line = stripBullet(raw);
    if (!line) continue;
    const year = line.match(/\b(19|20)\d{2}\s*[-–]\s*(19|20)\d{2}\b/)?.[0]?.replace(/\s+/g, '') || line.match(/\b(19|20)\d{2}\b/)?.[0] || '';
    const score = line.match(/(cgpa|gpa|percentage|marks?)\s*[:\-]?\s*[\d.]+\s*(%|\/\s*10)?/i)?.[0]
      || line.match(/\b\d{1,2}(\.\d+)?\s*%/)?.[0] || '';
    const text = clean(line.replace(/\(?\b(19|20)\d{2}(\s*[-–]\s*(19|20)\d{2})?\)?/g, '').replace(score, '').replace(/\|\s*$/, '').replace(/\(\s*\)/g, ''));
    if (!current || (current.institution && text)) {
      const dash = text.split(/\s+[-–]\s+/);
      current = dash.length > 1
        ? { degree: dash[0], institution: dash.slice(1).join(' - '), year, score: clean(score) }
        : { degree: text, institution: '', year, score: clean(score) };
      out.push(current);
    } else {
      if (text && !current.institution) current.institution = text;
      if (year && !current.year) current.year = year;
      if (score && !current.score) current.score = clean(score);
    }
  }
  return out.filter((e) => e.degree || e.institution);
}

function parseResumeText(text) {
  const rawLines = String(text || '').replace(/\r/g, '').split('\n');
  const headerLines = [];
  const sections = {};
  let current = null;
  for (const raw of rawLines) {
    const key = headingOf(raw);
    if (key) { current = key; sections[key] = sections[key] || []; continue; }
    if (current) sections[current].push(raw);
    else headerLines.push(raw);
  }

  const personal = {
    fullName: '', headline: '', email: '', phone: '',
    location: '', linkedin: '', github: '', portfolio: '',
  };
  parseHeader(headerLines, personal);

  const summary = (sections.summary || []).map(stripBullet).filter(Boolean).join(' ');
  const skills = parseSkills(sections.skills || []);
  const projects = parseProjects(sections.projects || []);
  const experience = parseExperience(sections.experience || []);
  const education = parseEducation(sections.education || []);
  const certifications = (sections.certifications || []).map(stripBullet).filter(Boolean);
  const achievements = (sections.achievements || []).map(stripBullet).filter(Boolean);
  if (sections.languages?.length) {
    achievements.push(`Languages: ${sections.languages.map(stripBullet).filter(Boolean).join(', ')}`);
  }

  const sectionsFound = Object.keys(sections).filter((k) => sections[k].some((l) => clean(l)));
  const resume = {
    title: personal.fullName ? `${personal.fullName} Resume (from upload)` : 'Uploaded Resume',
    targetRole: '', template: 'navy',
    personal, summary, skills, education, projects,
    certifications, experience, achievements,
  };
  // Honest fallback signal: almost nothing recognised -> caller shows a note,
  // but name/contact/summary/skills above are still kept from the text.
  const sparse = sectionsFound.length === 0
    || (!personal.fullName && !summary && skills.length === 0);
  return { resume, sectionsFound, sparse };
}

module.exports = { parseResumeText };
