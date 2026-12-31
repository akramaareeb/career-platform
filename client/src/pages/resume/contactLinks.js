// Inline "add the missing contact detail" helpers for Resume Analysis.
//
// The analysis result used to only *tell* the user "Add your LinkedIn
// profile link" with nowhere to add it. These pure helpers validate and
// normalise what the user types right there (full URL or just the
// username/handle), apply it to the resume being analysed, and refresh
// the Contact & links category of the ATS score so the check flips to ✓
// and the score updates immediately — without re-analysing (and possibly
// re-scoring differently) the whole resume.

export const CONTACT_FIELDS = {
  email: {
    label: 'Email', placeholder: 'you@example.com', inputType: 'email',
    addLabel: 'Add email',
  },
  phone: {
    label: 'Phone', placeholder: '+91 98765 43210', inputType: 'tel',
    addLabel: 'Add phone',
  },
  location: {
    label: 'Location', placeholder: 'Nanded, Maharashtra', inputType: 'text',
    addLabel: 'Add location',
  },
  linkedin: {
    label: 'LinkedIn', placeholder: 'linkedin.com/in/your-name or just your-name',
    inputType: 'text', addLabel: 'Add LinkedIn',
  },
  github: {
    label: 'GitHub', placeholder: 'github.com/yourname or just yourname',
    inputType: 'text', addLabel: 'Add GitHub',
  },
};

const fail = (error) => ({ ok: false, error });
const pass = (value) => ({ ok: true, value });

// Strip scheme/www/query/trailing slash so "https://www.linkedin.com/in/x/"
// and "linkedin.com/in/x" are handled the same way.
function stripUrl(raw) {
  return String(raw || '').trim()
    .replace(/^https?:\/\//i, '')
    .replace(/^www\./i, '')
    .replace(/[?#].*$/, '')
    .replace(/\/+$/, '');
}

function normalizeLinkedin(raw) {
  const s = stripUrl(raw).replace(/^@/, '');
  if (!s) return fail('Please paste your LinkedIn profile link or type your LinkedIn username.');
  let handle = s;
  if (/linkedin\.com/i.test(s)) {
    const m = s.match(/linkedin\.com\/in\/([^/]+)/i);
    if (!m) {
      return fail('That looks like a LinkedIn link, but not a profile link. It should look like linkedin.com/in/your-name.');
    }
    handle = m[1];
  } else if (s.includes('.') || s.includes('/')) {
    // Some other website, or "in/your-name" without the domain.
    const m = s.match(/^in\/([^/]+)$/i);
    if (!m) return fail('Please paste your LinkedIn profile link (linkedin.com/in/your-name) or just type your LinkedIn username.');
    handle = m[1];
  }
  handle = decodeURIComponent(handle).trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{1,99}$/.test(handle)) {
    return fail('That LinkedIn username does not look right. Use letters, numbers and hyphens, e.g. inam-ul-haq-osmani.');
  }
  return pass(`https://www.linkedin.com/in/${handle}`);
}

function normalizeGithub(raw) {
  const s = stripUrl(raw).replace(/^@/, '');
  if (!s) return fail('Please paste your GitHub profile link or type your GitHub username.');
  let handle = s;
  if (/github\.com/i.test(s)) {
    const m = s.match(/github\.com\/([^/]+)/i);
    if (!m) return fail('That GitHub link has no username in it. It should look like github.com/yourname.');
    handle = m[1]; // a repo link still identifies the profile owner
  } else if (s.includes('.') || s.includes('/')) {
    return fail('Please paste your GitHub profile link (github.com/yourname) or just type your GitHub username.');
  }
  handle = decodeURIComponent(handle).trim();
  if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/.test(handle)) {
    return fail('That GitHub username does not look right. Use letters, numbers and hyphens, e.g. Osmani-inam.');
  }
  return pass(`https://github.com/${handle}`);
}

export function normalizeContactValue(field, raw) {
  const value = String(raw || '').trim();
  if (!value) return fail(`Please enter your ${CONTACT_FIELDS[field]?.label || field} first.`);
  switch (field) {
    case 'email': {
      const email = value.replace(/\s+/g, '');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
        return fail('That email does not look complete. It should look like you@example.com.');
      }
      return pass(email);
    }
    case 'phone': {
      const cleaned = value.replace(/[\s()-]+/g, '');
      if (!/^\+?\d+$/.test(cleaned)) {
        return fail('Phone number should contain only digits (and + at the start for the country code).');
      }
      const digits = cleaned.replace(/\D/g, '');
      if (digits.length < 10 || digits.length > 15) {
        return fail('That phone number looks too short or too long. Please enter your full number, e.g. +91 98765 43210.');
      }
      // Keep the user's own grouping if they typed one; otherwise as typed.
      return pass(value.replace(/\s+/g, ' '));
    }
    case 'location': {
      if (value.length < 2) return fail('Please enter your city, e.g. Nanded, Maharashtra.');
      return pass(value.replace(/\s+/g, ' '));
    }
    case 'linkedin': return normalizeLinkedin(value);
    case 'github': return normalizeGithub(value);
    default: return fail('Unknown contact field.');
  }
}

// Which contact field (if any) an ATS check label or fix text refers to.
export function contactFieldForText(text) {
  const t = String(text || '');
  if (/linkedin/i.test(t)) return 'linkedin';
  if (/github|portfolio/i.test(t)) return 'github';
  if (/e-?mail/i.test(t)) return 'email';
  if (/phone/i.test(t)) return 'phone';
  if (/location/i.test(t)) return 'location';
  return null;
}

export function isContactPresent(personal, field) {
  const p = personal || {};
  switch (field) {
    case 'email': return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((p.email || '').trim());
    case 'phone': return (p.phone || '').replace(/\D/g, '').length >= 10;
    case 'location': return Boolean((p.location || '').trim());
    case 'linkedin': return /linkedin\.com/i.test(p.linkedin || '');
    case 'github': return Boolean((p.github || '').trim() || (p.portfolio || '').trim());
    default: return false;
  }
}

// Return a NEW resume object with the contact field set. The original is
// untouched, so callers decide which resume (uploaded vs builder) it is.
export function applyContactToResume(resume, field, value) {
  const base = resume || {};
  return {
    ...base,
    personal: { ...(base.personal || {}), [field]: value },
  };
}

const round1 = (n) => Math.round(n * 10) / 10;

// Recompute ONLY the Contact & links category of an existing ATS result
// from the resume's personal details, keeping every other category (and
// its scoring mode) exactly as analysed. A check that already passed in
// the analysed file stays passed even if the parser did not capture the
// value into the structured resume.
export function refreshContactCategory(ats, personal) {
  if (!ats?.categories) return ats;
  const p = personal || {};
  const categories = ats.categories.map((c) => {
    if (c.id !== 'contact') return c;
    const textMode = c.checks.some((x) => /found/i.test(x.label));
    const wasOk = (re) => c.checks.some((x) => re.test(x.label) && x.ok);
    const emailOk = wasOk(/e-?mail/i) || isContactPresent(p, 'email');
    const phoneOk = wasOk(/phone/i) || isContactPresent(p, 'phone');
    const linkedinOk = wasOk(/linkedin/i) || isContactPresent(p, 'linkedin');
    const githubOk = wasOk(/github/i) || Boolean((p.github || '').trim());
    const anyLinkOk = wasOk(/http/i)
      || [p.linkedin, p.github, p.portfolio].some((v) => /^https?:\/\//i.test((v || '').trim()));
    const locationOk = wasOk(/location/i) || isContactPresent(p, 'location');
    const codeOk = githubOk || Boolean((p.portfolio || '').trim());

    let score; let checks; const fixes = [];
    if (textMode) {
      score = (emailOk ? 3 : 0) + (phoneOk ? 2 : 0) + (linkedinOk ? 2 : 0)
        + (githubOk ? 2 : 0) + (anyLinkOk ? 1 : 0);
      checks = [
        { label: 'Email address found', ok: emailOk },
        { label: 'Phone number found', ok: phoneOk },
        { label: 'LinkedIn link found', ok: linkedinOk },
        { label: 'GitHub link found', ok: githubOk },
        { label: 'At least one full http(s) link', ok: anyLinkOk },
      ];
      if (!emailOk) fixes.push('Put your email address at the top of the resume.');
      if (!phoneOk) fixes.push('Put your phone number at the top of the resume.');
      if (!linkedinOk) fixes.push('Add your LinkedIn profile link.');
      if (!githubOk) fixes.push('Add your GitHub profile link.');
      if (!anyLinkOk) fixes.push('Write links in full, e.g. https://github.com/yourname.');
    } else {
      score = (emailOk ? 3 : 0) + (phoneOk ? 2 : 0) + (locationOk ? 1 : 0)
        + (linkedinOk ? 2 : 0) + (codeOk ? 2 : 0);
      checks = [
        { label: 'Valid email address', ok: emailOk },
        { label: 'Phone number (10+ digits)', ok: phoneOk },
        { label: 'Location stated', ok: locationOk },
        { label: 'LinkedIn profile link', ok: linkedinOk },
        { label: 'GitHub or portfolio link', ok: codeOk },
      ];
      if (!emailOk) fixes.push('Add a valid professional email address.');
      if (!phoneOk) fixes.push('Add your phone number so recruiters can call you.');
      if (!locationOk) fixes.push('Add your location, e.g. "Nanded, Maharashtra".');
      if (!linkedinOk) fixes.push('Add your LinkedIn profile link.');
      if (!codeOk) fixes.push('Add your GitHub or portfolio link.');
    }
    return { ...c, score: round1(Math.max(0, Math.min(c.max, score))), checks, fixes };
  });

  const contact = categories.find((c) => c.id === 'contact');
  const stillMissing = new Set(contact.fixes.map((f) => contactFieldForText(f)).filter(Boolean));
  const topFixes = (ats.topFixes || [])
    .filter((f) => {
      if (f.categoryId !== 'contact') return true;
      const field = contactFieldForText(f.fix);
      // Drop contact fixes that are now satisfied (incl. the generic
      // "write links in full" once a full link exists).
      if (!field) return contact.fixes.includes(f.fix);
      return stillMissing.has(field);
    })
    .map((f) => (f.categoryId === 'contact'
      ? { ...f, potentialPoints: round1(contact.max - contact.score) }
      : f));

  const overall = Math.round(Math.max(0, Math.min(100,
    categories.reduce((a, c) => a + c.score, 0))));
  const grade = overall >= 85 ? 'Strong' : overall >= 70 ? 'Good' : overall >= 50 ? 'Fair' : 'Needs work';
  return { ...ats, categories, topFixes, overall, grade };
}
