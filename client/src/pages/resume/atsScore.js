// Transparent, rule-based ATS-style score (0-100). This is NOT AI and NOT a
// guarantee of passing any real ATS or getting hired: it is an indicative
// checklist score whose full formula is shown to the user, category by
// category, with the exact fix for every failed check.
//
// IMPORTANT: server/src/services/atsScore.js contains the identical
// scoring logic (CommonJS exports instead of ESM) so the live builder score
// always matches the server score. Keep the two files in sync.

const SKILL_DICTIONARY = {
  JavaScript: ['javascript', 'js', 'es6'],
  TypeScript: ['typescript'],
  React: ['react', 'react.js', 'reactjs'],
  'Next.js': ['next.js', 'nextjs'],
  Angular: ['angular'],
  Vue: ['vue', 'vue.js'],
  HTML: ['html', 'html5'],
  CSS: ['css', 'css3'],
  'Tailwind CSS': ['tailwind'],
  'Node.js': ['node.js', 'nodejs', 'node'],
  Express: ['express', 'express.js'],
  Java: ['java'],
  'Spring Boot': ['spring boot', 'springboot'],
  Python: ['python'],
  Django: ['django'],
  Flask: ['flask'],
  'C++': ['c++'],
  'C#': ['c#'],
  PHP: ['php'],
  SQL: ['sql'],
  MySQL: ['mysql'],
  PostgreSQL: ['postgresql', 'postgres'],
  MongoDB: ['mongodb', 'mongo'],
  Mongoose: ['mongoose'],
  'REST APIs': ['rest api', 'restful', 'rest apis'],
  GraphQL: ['graphql'],
  Git: ['git'],
  GitHub: ['github'],
  Docker: ['docker'],
  AWS: ['aws', 'amazon web services'],
  Azure: ['azure'],
  'Data Structures': ['data structures', 'dsa'],
  Algorithms: ['algorithms'],
  OOP: ['oop', 'object oriented', 'object-oriented'],
  DBMS: ['dbms'],
  'Operating Systems': ['operating systems', 'operating system'],
  'Computer Networks': ['computer networks', 'networking'],
  Testing: ['testing', 'jest', 'junit', 'selenium', 'unit test'],
  'Manual Testing': ['manual testing'],
  'Automation Testing': ['automation testing'],
  Excel: ['excel'],
  'Power BI': ['power bi'],
  Tableau: ['tableau'],
  Pandas: ['pandas'],
  'Machine Learning': ['machine learning'],
  Redux: ['redux'],
  JWT: ['jwt'],
  'Socket.io': ['socket.io', 'socketio', 'websockets', 'websocket'],
  Linux: ['linux'],
  Agile: ['agile', 'scrum'],
};

const ROLE_SKILLS = {
  'Frontend Developer': ['HTML', 'CSS', 'JavaScript', 'React', 'Git', 'REST APIs'],
  'Backend Developer': ['Node.js', 'Express', 'SQL', 'MongoDB', 'REST APIs', 'Git'],
  'Full Stack Developer': ['HTML', 'CSS', 'JavaScript', 'React', 'Node.js', 'Express', 'MongoDB', 'REST APIs', 'Git'],
  'Java Developer': ['Java', 'Spring Boot', 'SQL', 'MySQL', 'REST APIs', 'OOP', 'Git'],
  'Python Developer': ['Python', 'SQL', 'REST APIs', 'Git', 'OOP'],
  'React Developer': ['HTML', 'CSS', 'JavaScript', 'React', 'Redux', 'REST APIs', 'Git'],
  'Node.js Developer': ['JavaScript', 'Node.js', 'Express', 'MongoDB', 'REST APIs', 'Git'],
  'Software Engineer': ['Data Structures', 'Algorithms', 'OOP', 'SQL', 'Git'],
  'QA Tester': ['Manual Testing', 'Automation Testing', 'SQL', 'Testing'],
  'Data Analyst': ['SQL', 'Excel', 'Python', 'Power BI', 'Tableau'],
};

// Category weights. These MUST sum to 100 (covered by tests).
const ATS_CATEGORIES = [
  { id: 'sections', label: 'Sections completeness', max: 20 },
  { id: 'skills', label: 'Skills vs target role / job description', max: 25 },
  { id: 'projects', label: 'Project descriptions & problem statements', max: 20 },
  { id: 'quantified', label: 'Quantified points', max: 10 },
  { id: 'contact', label: 'Contact & links', max: 10 },
  { id: 'formatting', label: 'Formatting (single-column, standard headings, length)', max: 5 },
  { id: 'keywords', label: 'Keywords', max: 10 },
];

const ACTION_VERBS = [
  'built', 'developed', 'designed', 'implemented', 'deployed', 'created',
  'tested', 'integrated', 'automated', 'improved', 'launched', 'published',
  'added', 'fixed', 'optimised', 'optimized', 'reduced', 'increased',
];

const PROBLEM_WORDS = [
  'problem', 'solves', 'solve', 'helps', 'help', 'users', 'user', 'need',
  'struggle', 'manual', 'difficult', 'result', 'so that', 'allows', 'enables',
];

function normalize(text) {
  return ` ${(text || '').toLowerCase().replace(/[^a-z0-9+#. ]+/g, ' ').replace(/\s+/g, ' ')} `;
}

function extractSkills(text) {
  const hay = normalize(text);
  const found = [];
  for (const [skill, aliases] of Object.entries(SKILL_DICTIONARY)) {
    // Word-ish boundary match so "java" does not match inside "javascript".
    const hit = aliases.some((a) => {
      const needle = a.toLowerCase();
      let idx = hay.indexOf(needle);
      while (idx !== -1) {
        const before = hay[idx - 1] || ' ';
        const after = hay[idx + needle.length] || ' ';
        // 'js' inside 'node.js' is not JavaScript; a trailing sentence dot is fine.
        const beforeOk = !/[a-z0-9.]/.test(before);
        const afterOk = !/[a-z0-9]/.test(after)
          && !(after === '.' && /[a-z0-9]/.test(hay[idx + needle.length + 1] || ' '));
        if (beforeOk && afterOk) return true;
        idx = hay.indexOf(needle, idx + 1);
      }
      return false;
    });
    if (hit) found.push(skill);
  }
  return found;
}

function resumeToText(r) {
  if (!r) return '';
  const p = r.personal || {};
  return [
    p.fullName, p.headline, r.summary, (r.skills || []).join(', '),
    (r.education || []).map((e) => `${e.degree} ${e.institution}`).join(' '),
    (r.projects || []).map((x) => `${x.title} ${x.description} ${(x.techStack || []).join(' ')}`).join(' '),
    (r.certifications || []).join(' '),
    (r.experience || []).map((x) => `${x.title} ${x.company} ${x.description}`).join(' '),
    (r.achievements || []).join(' '),
  ].filter(Boolean).join('\n');
}

function canonicalSkill(name) {
  return Object.keys(SKILL_DICTIONARY).find((k) => k.toLowerCase() === String(name).trim().toLowerCase()) || String(name).trim();
}

// Skills the resume demonstrably claims: dictionary hits in the text plus
// whatever the user explicitly listed (even if not in the dictionary).
function haveSkills(resume, text) {
  const listed = (resume?.skills || []).map(canonicalSkill).filter(Boolean);
  return new Set([...extractSkills(text), ...listed]);
}

function wantedSkills({ jobDescription = '', targetRole = '', resume = null }) {
  const jdSkills = jobDescription ? extractSkills(jobDescription) : [];
  const roleSkills = ROLE_SKILLS[targetRole || resume?.targetRole] || [];
  return [...new Set([...jdSkills, ...roleSkills])];
}

function missingSkillsFor({ resume = null, resumeText = '', jobDescription = '', targetRole = '' }) {
  const text = resume ? resumeToText(resume) : resumeText;
  const have = haveSkills(resume, text);
  return wantedSkills({ jobDescription, targetRole, resume }).filter((s) => !have.has(s));
}

// Count honest quantified statements: a number tied to a unit/outcome
// ("10 categories", "23 tests", "40% faster", "0-100 score"). Bare years,
// phone numbers and CGPA-style decimals are not impact points.
function countQuantified(text) {
  const t = ` ${String(text || '').toLowerCase()} `;
  const patterns = [
    /\d+(?:\.\d+)?\s*%/g,
    /\d+\s*(?:users?|categories|tests?|features?|pages?|screens?|apis?|endpoints?|tables?|modules?|projects?|students?|items?|records?|requests?|seconds?|minutes?|hours?|days?|ms|kb|mb|columns?|roles?|languages?|skills?|questions?|bookings?|rides?)\b/g,
    /\b\d+\s*[-–]\s*\d+\s*(?:score|scale|range|match)\b/g,
    /\b(?:reduced|increased|improved|saved|cut|grew)\b[^.]{0,40}\d/g,
  ];
  let count = 0;
  for (const re of patterns) count += (t.match(re) || []).length;
  return count;
}

const round1 = (n) => Math.round(n * 10) / 10;
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const check = (label, ok) => ({ label, ok: Boolean(ok) });

function category(id, score, checks, fixes) {
  const meta = ATS_CATEGORIES.find((c) => c.id === id);
  return {
    id, label: meta.label, max: meta.max,
    score: round1(clamp(score, 0, meta.max)),
    checks, fixes: [...new Set(fixes.filter(Boolean))],
  };
}

function computeAtsScore({ resume = null, resumeText = '', jobDescription = '', targetRole = '' } = {}) {
  const r = resume || null;
  const text = r ? resumeToText(r) : (resumeText || '');
  const lower = text.toLowerCase();
  const role = targetRole || r?.targetRole || '';
  const have = haveSkills(r, text);
  const wanted = wantedSkills({ jobDescription, targetRole, resume: r });
  const matched = wanted.filter((s) => have.has(s));
  const missing = wanted.filter((s) => !have.has(s));
  const categories = [];

  // ---- 1. Sections completeness (20) -------------------------------------
  {
    const fixes = [];
    let score = 0;
    let checks;
    if (r) {
      const summaryOk = (r.summary || '').trim().length >= 80;
      const skillsOk = (r.skills || []).length >= 5;
      const eduOk = (r.education || []).some((e) => (e.degree || '').trim());
      const projOk = (r.projects || []).some((x) => (x.title || '').trim());
      const headlineOk = Boolean((r.personal?.headline || '').trim() || role);
      score = (summaryOk ? 4 : (r.summary || '').trim() ? 2 : 0)
        + (skillsOk ? 4 : (r.skills || []).length ? 2 : 0)
        + (eduOk ? 4 : 0) + (projOk ? 5 : 0) + (headlineOk ? 3 : 0);
      checks = [
        check('Professional summary of 2-3 lines (80+ characters)', summaryOk),
        check('Skills section with at least 5 skills', skillsOk),
        check('Education section with your degree', eduOk),
        check('Projects section with at least 1 named project', projOk),
        check('Headline or target role stated', headlineOk),
      ];
      if (!summaryOk) fixes.push('Write a 2-3 line summary: who you are, your main skills, the role you want (or use the summary draft button and edit it).');
      if (!skillsOk) fixes.push('List at least 5 skills you can honestly explain in an interview.');
      if (!eduOk) fixes.push('Add your education: degree, college and graduation year.');
      if (!projOk) fixes.push('Add at least one project with a clear name.');
      if (!headlineOk) fixes.push('Set a headline or target role, e.g. "Java Developer".');
    } else {
      const has = {
        summary: /summary|objective|profile/.test(lower),
        skills: /skills/.test(lower),
        education: /education|b\.?tech|bca|b\.?e\b|degree/.test(lower),
        projects: /projects?/.test(lower),
        headline: Boolean(role) || ACTION_VERBS.some((v) => lower.includes(v)),
      };
      score = (has.summary ? 4 : 0) + (has.skills ? 4 : 0) + (has.education ? 4 : 0)
        + (has.projects ? 5 : 0) + (has.headline ? 3 : 0);
      checks = [
        check('Summary / objective section heading found', has.summary),
        check('Skills section heading found', has.skills),
        check('Education section found', has.education),
        check('Projects section found', has.projects),
        check('Target role or action language present', has.headline),
      ];
      if (!has.summary) fixes.push('Add a "Professional Summary" heading with 2-3 lines about you.');
      if (!has.skills) fixes.push('Add a "Technical Skills" heading listing your real skills.');
      if (!has.education) fixes.push('Add an "Education" heading with degree, college and year.');
      if (!has.projects) fixes.push('Add a "Projects" heading with at least one project.');
      if (!has.headline) fixes.push('State the role you want near the top, e.g. "Java Developer".');
    }
    categories.push(category('sections', score, checks, fixes));
  }

  // ---- 2. Skills vs target role / JD (25) --------------------------------
  {
    const fixes = [];
    let score;
    let checks;
    if (wanted.length) {
      score = (matched.length / wanted.length) * 25;
      checks = [
        check(`Matches ${matched.length} of ${wanted.length} target skills${matched.length ? ` (${matched.join(', ')})` : ''}`, matched.length > 0),
        check('Matches at least half of the target skills', matched.length * 2 >= wanted.length),
        check('Matches at least 75% of the target skills', matched.length >= Math.ceil(wanted.length * 0.75)),
        check('Matches every target skill', missing.length === 0),
      ];
      missing.forEach((s) => fixes.push(
        `Target asks for ${s}. Add ${s} only if you truly know it - otherwise learn it first, then add.`,
      ));
    } else {
      // No target to compare against: score breadth of real listed skills,
      // and say plainly that picking a target role makes this exact.
      const breadth = clamp(have.size, 0, 8);
      score = (breadth / 8) * 25;
      checks = [
        check('Target role or job description provided for exact matching', false),
        check('At least 5 recognisable skills listed', have.size >= 5),
        check('At least 8 recognisable skills listed', have.size >= 8),
      ];
      fixes.push('Pick a target role (or paste a job description in Resume Analysis) so skills are matched exactly.');
      if (have.size < 5) fixes.push('List at least 5 skills you can honestly explain in an interview.');
      else if (have.size < 8) fixes.push('If you truly know more tools, list up to 8 relevant skills.');
    }
    categories.push(category('skills', score, checks, fixes));
  }

  // ---- 3. Project descriptions & problem statements (20) -----------------
  {
    const fixes = [];
    let score = 0;
    let checks;
    if (r) {
      const projects = (r.projects || []).filter((x) => (x.title || '').trim() || (x.description || '').trim());
      if (!projects.length) {
        checks = [
          check('At least 1 project listed', false),
          check('Project description of 120+ characters', false),
          check('Problem statement in the description', false),
          check('Tech stack listed for the project', false),
          check('Live or GitHub link for the project', false),
        ];
        fixes.push('Add a project: the problem it solves, what you built, the tech used, and a live/GitHub link.');
      } else {
        const quality = projects.map((x) => {
          const desc = (x.description || '').trim();
          return (desc.length >= 120 ? 0.375 : desc.length >= 60 ? 0.2 : desc.length ? 0.1 : 0)
            + (PROBLEM_WORDS.some((w) => desc.toLowerCase().includes(w)) ? 0.25 : 0)
            + ((x.techStack || []).length >= 2 ? 0.1875 : (x.techStack || []).length ? 0.1 : 0)
            + ((x.liveUrl || x.githubUrl) ? 0.1875 : 0);
        });
        score = 4 + 16 * (quality.reduce((a, b) => a + b, 0) / projects.length);
        const every = (fn) => projects.every(fn);
        checks = [
          check('At least 1 project listed', true),
          check('Every project description is 120+ characters', every((x) => (x.description || '').trim().length >= 120)),
          check('Every project states the problem it solves', every((x) => PROBLEM_WORDS.some((w) => (x.description || '').toLowerCase().includes(w)))),
          check('Every project lists its tech stack (2+ tools)', every((x) => (x.techStack || []).length >= 2)),
          check('Every project has a live or GitHub link', every((x) => x.liveUrl || x.githubUrl)),
        ];
        projects.forEach((x) => {
          const name = (x.title || 'Untitled project').trim();
          if ((x.description || '').trim().length < 120) fixes.push(`"${name}": expand the description to 120+ characters - problem, what you built, result. The project helper can compose it from your own words.`);
          if (!PROBLEM_WORDS.some((w) => (x.description || '').toLowerCase().includes(w))) fixes.push(`"${name}": start with the problem, e.g. "Problem: students could not find lost items..." in your own true words.`);
          if ((x.techStack || []).length < 2) fixes.push(`"${name}": list the tech stack you actually used (2+ tools).`);
          if (!(x.liveUrl || x.githubUrl)) fixes.push(`"${name}": add a live demo or GitHub link so recruiters can see it.`);
        });
      }
    } else {
      const hasProjects = /projects?/.test(lower);
      const longEnough = text.length >= 900;
      const problem = PROBLEM_WORDS.some((w) => lower.includes(w));
      const tech = extractSkills(text).length >= 3;
      const link = /github\.com|https?:\/\//.test(lower);
      score = (hasProjects ? 4 : 0) + (longEnough ? 6 : text.length >= 500 ? 3 : 0)
        + (problem ? 4 : 0) + (tech ? 3 : 0) + (link ? 3 : 0);
      checks = [
        check('Projects section found', hasProjects),
        check('Enough project detail (resume text 900+ characters)', longEnough),
        check('Problem statement language present', problem),
        check('Tech stack mentioned (3+ recognisable tools)', tech),
        check('Live or GitHub link present', link),
      ];
      if (!hasProjects) fixes.push('Add a Projects section with at least one project.');
      if (!longEnough) fixes.push('Expand each project: problem, what you built, tools used, result.');
      if (!problem) fixes.push('State the problem each project solves, in your own true words.');
      if (!tech) fixes.push('Name the tech stack used in each project.');
      if (!link) fixes.push('Add a live demo or GitHub link for your project.');
    }
    categories.push(category('projects', score, checks, fixes));
  }

  // ---- 4. Quantified points (10) -----------------------------------------
  {
    // Only impact-bearing text counts: project/experience descriptions,
    // achievements and summary - not phone numbers or graduation years.
    const impactText = r
      ? [
        r.summary,
        ...(r.projects || []).map((x) => x.description),
        ...(r.experience || []).map((x) => x.description),
        ...(r.achievements || []),
      ].filter(Boolean).join('\n')
      : text;
    const n = countQuantified(impactText);
    const score = n >= 3 ? 10 : n === 2 ? 7 : n === 1 ? 4 : 0;
    const checks = [
      check(`At least 1 quantified point (found ${n})`, n >= 1),
      check('At least 2 quantified points', n >= 2),
      check('At least 3 quantified points', n >= 3),
    ];
    const fixes = n >= 3 ? [] : [
      'Add true numbers where you have them, e.g. "10 categories", "23 tests", "0-100 match score" - only numbers that are real for your work.',
    ];
    categories.push(category('quantified', score, checks, fixes));
  }

  // ---- 5. Contact & links (10) -------------------------------------------
  {
    const fixes = [];
    let score = 0;
    let checks;
    if (r) {
      const p = r.personal || {};
      const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((p.email || '').trim());
      const phoneOk = (p.phone || '').replace(/\D/g, '').length >= 10;
      const locationOk = Boolean((p.location || '').trim());
      const linkedinOk = /linkedin\.com/i.test(p.linkedin || '');
      const codeOk = Boolean((p.github || '').trim() || (p.portfolio || '').trim());
      score = (emailOk ? 3 : 0) + (phoneOk ? 2 : 0) + (locationOk ? 1 : 0)
        + (linkedinOk ? 2 : 0) + (codeOk ? 2 : 0);
      checks = [
        check('Valid email address', emailOk),
        check('Phone number (10+ digits)', phoneOk),
        check('Location stated', locationOk),
        check('LinkedIn profile link', linkedinOk),
        check('GitHub or portfolio link', codeOk),
      ];
      if (!emailOk) fixes.push('Add a valid professional email address.');
      if (!phoneOk) fixes.push('Add your phone number so recruiters can call you.');
      if (!locationOk) fixes.push('Add your location, e.g. "Nanded, Maharashtra".');
      if (!linkedinOk) fixes.push('Add your LinkedIn profile link.');
      if (!codeOk) fixes.push('Add your GitHub or portfolio link.');
    } else {
      const emailOk = /[^\s@]+@[^\s@]+\.[^\s@]+/.test(text);
      const phoneOk = /(?:\+?\d[\s-]?){10,}/.test(text);
      const linkedinOk = /linkedin\.com/i.test(text);
      const githubOk = /github\.com/i.test(text);
      const anyLink = /https?:\/\//i.test(text);
      score = (emailOk ? 3 : 0) + (phoneOk ? 2 : 0) + (linkedinOk ? 2 : 0)
        + (githubOk ? 2 : 0) + (anyLink ? 1 : 0);
      checks = [
        check('Email address found', emailOk),
        check('Phone number found', phoneOk),
        check('LinkedIn link found', linkedinOk),
        check('GitHub link found', githubOk),
        check('At least one full http(s) link', anyLink),
      ];
      if (!emailOk) fixes.push('Put your email address at the top of the resume.');
      if (!phoneOk) fixes.push('Put your phone number at the top of the resume.');
      if (!linkedinOk) fixes.push('Add your LinkedIn profile link.');
      if (!githubOk) fixes.push('Add your GitHub profile link.');
      if (!anyLink) fixes.push('Write links in full, e.g. https://github.com/yourname.');
    }
    categories.push(category('contact', score, checks, fixes));
  }

  // ---- 6. Formatting (5) --------------------------------------------------
  {
    const fixes = [];
    const len = text.trim().length;
    const lengthOk = len >= 800 && len <= 4500;
    const lengthScore = lengthOk ? 2 : len >= 400 && len <= 6500 ? 1 : 0;
    let score;
    let checks;
    if (r) {
      // The builder preview is single-column with standard headings by design.
      score = 2 + 1 + lengthScore;
      checks = [
        check('Single-column layout (builder template)', true),
        check('Standard section headings (builder template)', true),
        check(`Sensible length for one page (currently ${len} characters of content)`, lengthOk),
      ];
      if (len < 800) fixes.push('Resume content is short. Add project detail and a fuller summary to fill one page.');
      if (len > 4500) fixes.push('Resume content is long for one page. Trim older or repeated detail.');
    } else {
      const headings = ['summary', 'skills', 'projects', 'education', 'experience', 'certifications']
        .filter((h) => lower.includes(h)).length;
      const headingsOk = headings >= 3;
      const columnish = (text.match(/\t/g) || []).length > 10 || (text.match(/\|/g) || []).length > 12;
      score = (headingsOk ? 2 : headings >= 1 ? 1 : 0) + lengthScore + (columnish ? 0 : 1);
      checks = [
        check(`Standard section headings (found ${headings})`, headingsOk),
        check(`Sensible length for one page (currently ${len} characters)`, lengthOk),
        check('Plain single-column text (no table/column layout detected)', !columnish),
      ];
      if (!headingsOk) fixes.push('Use standard headings: Professional Summary, Technical Skills, Projects, Education.');
      if (len < 800) fixes.push('Resume looks very short. Add project details: problem, what you built, tools used.');
      if (len > 4500) fixes.push('Resume looks long for one page. Trim repeated detail.');
      if (columnish) fixes.push('Avoid tables and multi-column layouts - many ATS parsers read them badly. Use one column.');
    }
    categories.push(category('formatting', score, checks, fixes));
  }

  // ---- 7. Keywords (10) ---------------------------------------------------
  {
    const fixes = [];
    const bodyText = r
      ? [r.summary, ...(r.projects || []).map((x) => `${x.title} ${x.description} ${(x.techStack || []).join(' ')}`),
        ...(r.experience || []).map((x) => x.description)].filter(Boolean).join('\n')
      : text;
    const verbs = ACTION_VERBS.filter((v) => new RegExp(`\\b${v}\\b`).test(bodyText.toLowerCase()));
    const skillsInBody = extractSkills(bodyText);
    const roleWords = role.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 2 && w !== 'developer');
    // Uploaded-file mode has no structured headline: look for a short
    // role line near the top of the text (e.g. "Full-Stack Developer |
    // React | Node.js") instead of wrongly reporting no headline.
    const headlineInText = text.split('\n').slice(0, 6).some((line) => {
      const t = line.trim();
      return t.length > 3 && t.length <= 90 && !t.endsWith('.')
        && /\b(developer|engineer|designer|analyst|intern|fresher|programmer)\b/i.test(t);
    });
    const roleOk = role
      ? roleWords.some((w) => lower.includes(w)) || lower.includes(role.toLowerCase())
      : Boolean((r?.personal?.headline || '').trim()) || headlineInText;
    const score = (clamp(verbs.length, 0, 4) / 4) * 4
      + (clamp(skillsInBody.length, 0, 4) / 4) * 4
      + (roleOk ? 2 : 0);
    const checks = [
      check(`Action verbs in summary/projects (found ${verbs.length}: ${verbs.slice(0, 4).join(', ') || 'none'})`, verbs.length >= 4),
      check(`Skills named inside project/summary text, not only the skills list (found ${skillsInBody.length})`, skillsInBody.length >= 4),
      check(role ? `Target role "${role}" reflected in the resume` : 'Headline stated', roleOk),
    ];
    if (verbs.length < 4) fixes.push('Start project lines with action verbs you truly did: Built, Developed, Deployed, Tested.');
    if (skillsInBody.length < 4) fixes.push('Name your tools inside project descriptions too, not only in the skills list - ATS keyword search reads the whole page.');
    if (!roleOk) fixes.push(role
      ? `Mention "${role}" in your headline or summary if that is the role you want.`
      : 'Add a headline naming the role you want.');
    categories.push(category('keywords', score, checks, fixes));
  }

  const overall = Math.round(clamp(categories.reduce((a, c) => a + c.score, 0), 0, 100));
  const grade = overall >= 85 ? 'Strong' : overall >= 70 ? 'Good' : overall >= 50 ? 'Fair' : 'Needs work';
  const topFixes = categories
    .filter((c) => c.fixes.length)
    .sort((a, b) => (b.max - b.score) - (a.max - a.score))
    .flatMap((c) => c.fixes.slice(0, 2).map((fix) => ({
      categoryId: c.id, category: c.label, fix,
      potentialPoints: round1(c.max - c.score),
    })))
    .slice(0, 8);

  return {
    overall, max: 100, grade,
    method: 'rule-based',
    note: 'Indicative rule-based score from the checklist below. It is not AI, not a real ATS, and not a guarantee of shortlisting - it only shows how complete and keyword-clear this resume is.',
    categories, topFixes,
    matchedSkills: matched, missingSkills: missing,
  };
}

// True only when the user has actually put resume content in the form.
// Identity prefill (name/email/location) and a target role alone do not
// count, so a fresh/deleted resume shows no Top fixes from old data.
function hasResumeContent(resume) {
  const r = resume || {};
  const p = r.personal || {};
  const filled = (v) => Boolean(String(v || '').trim());
  return Boolean(
    filled(r.summary)
    || (r.skills || []).some(filled)
    || (r.projects || []).some((x) => filled(x?.title) || filled(x?.description))
    || (r.education || []).some((x) => filled(x?.degree) || filled(x?.institution))
    || (r.experience || []).some((x) => filled(x?.title) || filled(x?.company) || filled(x?.description))
    || (r.certifications || []).some(filled)
    || (r.achievements || []).some(filled)
    || filled(p.headline) || filled(p.phone)
    || filled(p.linkedin) || filled(p.github) || filled(p.portfolio),
  );
}

// Compose a project description ONLY from the user's own words.
function composeProjectDescription({ problem = '', action = '', result = '' } = {}) {
  const sentence = (s) => {
    const t = String(s || '').trim().replace(/\s+/g, ' ');
    if (!t) return '';
    return /[.!?]$/.test(t) ? t : `${t}.`;
  };
  return [
    problem.trim() && `Problem: ${sentence(problem)}`,
    action.trim() && `What I built: ${sentence(action)}`,
    result.trim() && `Result: ${sentence(result)}`,
  ].filter(Boolean).join(' ');
}

// Draft a summary ONLY from facts already on the resume. Nothing invented:
// no metrics, no experience, no skills the user has not listed.
function composeSummary(resume) {
  const r = resume || {};
  const role = (r.targetRole || r.personal?.headline || '').trim();
  const skills = (r.skills || []).map((s) => String(s).trim()).filter(Boolean).slice(0, 5);
  const projects = (r.projects || []).filter((x) => (x.title || '').trim());
  const edu = (r.education || []).find((e) => (e.degree || '').trim());
  const parts = [];
  const opener = role
    ? `${role} fresher${skills.length ? ` skilled in ${skills.join(', ')}` : ''}.`
    : skills.length ? `Fresher skilled in ${skills.join(', ')}.` : '';
  if (opener) parts.push(opener);
  if (projects.length) {
    const names = projects.slice(0, 2).map((x) => x.title.trim()).join(' and ');
    const tech = [...new Set(projects.flatMap((x) => x.techStack || []))].slice(0, 4);
    parts.push(`Built ${names}${tech.length ? ` using ${tech.join(', ')}` : ''}.`);
  }
  if (edu) {
    parts.push(`${edu.degree.trim()}${edu.institution ? ` from ${edu.institution.trim()}` : ''}${edu.year ? ` (${edu.year})` : ''}.`);
  }
  if (role) parts.push(`Seeking a ${role} role.`);
  return parts.join(' ');
}

export {
  ATS_CATEGORIES, SKILL_DICTIONARY, ROLE_SKILLS,
  extractSkills, resumeToText, countQuantified,
  computeAtsScore, missingSkillsFor, hasResumeContent,
  composeProjectDescription, composeSummary,
};
