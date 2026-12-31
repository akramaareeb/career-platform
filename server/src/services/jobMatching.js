// Transparent, rule-based matching. Reasons are always shown; no fake scores.
function norm(s) { return String(s || '').trim().toLowerCase(); }

function matchJob(job, profile = {}) {
  const reasons = [];
  const userSkills = (profile.skills || []).map(norm);
  const jobSkills = job.skills || [];
  const matchedSkills = jobSkills.filter((s) => userSkills.includes(norm(s)));
  if (matchedSkills.length) reasons.push(`Matches your skills: ${matchedSkills.join(', ')}`);
  if (profile.preferredRole && job.role && norm(job.role) === norm(profile.preferredRole)) {
    reasons.push(`Matches your target role: ${job.role}`);
  }
  if (profile.workMode && profile.workMode !== 'any' && job.workMode === profile.workMode) {
    reasons.push(`Work mode you prefer: ${job.workMode}`);
  }
  if (profile.preferredLocation && job.location
    && norm(job.location).includes(norm(profile.preferredLocation))) {
    reasons.push(`In your preferred location: ${job.location}`);
  }
  const skillScore = jobSkills.length ? matchedSkills.length / jobSkills.length : 0;
  const score = Math.round(skillScore * 70
    + (reasons.some((r) => r.startsWith('Matches your target role')) ? 20 : 0)
    + (reasons.some((r) => r.startsWith('Work mode')) ? 5 : 0)
    + (reasons.some((r) => r.startsWith('In your preferred')) ? 5 : 0));
  return { score, matchedSkills, reasons };
}

function recommend(jobs, profile, limit = 10) {
  return jobs
    .map((job) => ({ job, ...matchJob(job, profile) }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

function escapeRegex(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

// Build a Mongo filter for approved, active jobs only. Pure function,
// unit-tested. isActive $ne false also covers older docs without the field.
function buildJobFilter(query = {}) {
  const filter = { status: 'approved', isActive: { $ne: false } };
  if (query.role) filter.role = query.role;
  if (query.workMode) filter.workMode = query.workMode;
  if (query.experienceLevel) filter.experienceLevel = query.experienceLevel;
  if (query.location) filter.location = new RegExp(escapeRegex(query.location), 'i');
  if (query.skill) filter.skills = new RegExp(`^${escapeRegex(query.skill)}$`, 'i');
  if (query.q) {
    const rx = new RegExp(escapeRegex(query.q), 'i');
    filter.$or = [{ title: rx }, { company: rx }, { role: rx }, { skills: rx }, { location: rx }];
  }
  return filter;
}

module.exports = { matchJob, recommend, buildJobFilter, escapeRegex };
