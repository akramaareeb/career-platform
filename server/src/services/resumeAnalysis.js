// Rule-based resume analysis. This is NOT AI: it matches a known skill
// dictionary and checks section completeness, and says so in its output.

// Skill dictionary, role skills and the transparent ATS score live in
// atsScore.js (mirrored on the client for live scoring).
const {
  SKILL_DICTIONARY, ROLE_SKILLS, extractSkills, resumeToText, computeAtsScore,
} = require('./atsScore');

function sectionChecks(r, text) {
  const has = (cond) => Boolean(cond);
  if (r) {
    return [
      { section: 'Contact details', ok: has(r.personal?.fullName && r.personal?.email), hint: 'Add your name and a professional email.' },
      { section: 'Professional summary', ok: has((r.summary || '').trim().length >= 80), hint: 'Write 2-3 lines: who you are, your main skills, the role you want.' },
      { section: 'Skills', ok: has((r.skills || []).length >= 5), hint: 'List at least 5 skills you can honestly explain in an interview.' },
      { section: 'Education', ok: has((r.education || []).length > 0), hint: 'Add your degree, college and graduation year.' },
      { section: 'Projects', ok: has((r.projects || []).length > 0), hint: 'Add at least one project with what problem it solves and a live/GitHub link.' },
      { section: 'Project links', ok: has((r.projects || []).some((x) => x.liveUrl || x.githubUrl)), hint: 'Add a live demo or GitHub link so recruiters can see your work.' },
      { section: 'Experience / internship', ok: has((r.experience || []).length > 0), hint: 'Optional for freshers. Add internships or training only if real.' },
      { section: 'Certifications / achievements', ok: has((r.certifications || []).length + (r.achievements || []).length > 0), hint: 'Optional. Add only certificates you actually earned.' },
    ];
  }
  const t = (text || '').toLowerCase();
  return [
    { section: 'Contact details', ok: /@/.test(t), hint: 'Make sure your email is on the resume.' },
    { section: 'Professional summary', ok: t.includes('summary') || t.includes('objective'), hint: 'Add a short summary section.' },
    { section: 'Skills', ok: t.includes('skill'), hint: 'Add a clear skills section.' },
    { section: 'Education', ok: t.includes('education') || t.includes('b.tech') || t.includes('bca'), hint: 'Add your education.' },
    { section: 'Projects', ok: t.includes('project'), hint: 'Add a projects section with links.' },
    { section: 'Project links', ok: t.includes('github.com') || t.includes('http'), hint: 'Add live/GitHub links.' },
    { section: 'Experience / internship', ok: t.includes('intern') || t.includes('experience'), hint: 'Optional for freshers.' },
    { section: 'Certifications / achievements', ok: t.includes('certif') || t.includes('achievement'), hint: 'Optional.' },
  ];
}

function analyze({ resume = null, resumeText = '', jobDescription = '', targetRole = '' }) {
  const text = resume ? resumeToText(resume) : resumeText;
  const resumeSkills = extractSkills(text);
  // Skills the user explicitly listed count even if not in dictionary.
  const listed = resume?.skills || [];
  const jdSkills = jobDescription ? extractSkills(jobDescription) : [];
  const roleSkills = ROLE_SKILLS[targetRole || resume?.targetRole] || [];
  const wanted = [...new Set([...jdSkills, ...roleSkills])];
  const have = new Set([...resumeSkills, ...listed.map((s) => Object.keys(SKILL_DICTIONARY).find((k) => k.toLowerCase() === s.toLowerCase()) || s)]);
  const matched = wanted.filter((s) => have.has(s));
  const missing = wanted.filter((s) => !have.has(s));
  const matchPercent = wanted.length ? Math.round((matched.length / wanted.length) * 100) : null;
  const checks = sectionChecks(resume, text);
  const completeness = Math.round((checks.filter((c) => c.ok).length / checks.length) * 100);
  const suggestions = checks.filter((c) => !c.ok).map((c) => c.hint);
  if (missing.length) {
    suggestions.push(`Job asks for ${missing.slice(0, 5).join(', ')}. Add a skill only if you truly know it - otherwise learn it first, then add.`);
  }
  if (text && text.length < 600) suggestions.push('Resume looks very short. Add project details: problem, what you built, tools used.');
  const atsScore = computeAtsScore({ resume, resumeText, jobDescription, targetRole });
  return {
    method: 'rule-based',
    atsScore,
    note: 'Rule-based analysis (skill matching + section checks). This is not AI and not a hiring guarantee.',
    resumeSkills, matchedSkills: matched, missingSkills: missing,
    matchPercent, completeness, sectionChecks: checks, suggestions,
  };
}

module.exports = { analyze, extractSkills, resumeToText, SKILL_DICTIONARY, ROLE_SKILLS, computeAtsScore };
