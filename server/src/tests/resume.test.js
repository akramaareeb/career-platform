process.env.JWT_ACCESS_SECRET = 'test-access-secret-at-least-32-characters-long';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-at-least-32-characters';

const { test } = require('node:test');
const assert = require('node:assert');
const { analyze, extractSkills } = require('../services/resumeAnalysis');
const { resumeSchema, analyzeSchema } = require('../validators/resumeValidators');
const { isAiConfigured } = require('../services/aiService');

test('extractSkills matches whole words (java != javascript)', () => {
  const skills = extractSkills('Built apps with JavaScript, React and Node.js. Git and REST APIs.');
  assert.ok(skills.includes('JavaScript'));
  assert.ok(skills.includes('React'));
  assert.ok(skills.includes('Node.js'));
  assert.ok(!skills.includes('Java'));
  assert.ok(extractSkills('Java and Spring Boot with MySQL').includes('Java'));
});

test('analysis: matched/missing vs JD, honest labelling', () => {
  const resume = {
    personal: { fullName: 'A B', email: 'a@b.com' },
    summary: 'Full stack developer skilled in React and Node.js seeking a fresher role in Hyderabad.',
    skills: ['React', 'Node.js', 'JavaScript'],
    education: [{ degree: 'BCA' }],
    projects: [{ title: 'FindIt', description: 'Lost and found', techStack: ['React'], githubUrl: 'https://github.com/x/y' }],
    certifications: [], experience: [], achievements: [],
  };
  const out = analyze({ resume, jobDescription: 'Need React, Node.js, MongoDB and Docker experience.' });
  assert.equal(out.method, 'rule-based');
  assert.ok(out.matchedSkills.includes('React'));
  assert.ok(out.missingSkills.includes('MongoDB'));
  assert.ok(out.missingSkills.includes('Docker'));
  assert.equal(out.matchPercent, 50);
  assert.ok(out.completeness > 50);
  assert.ok(out.suggestions.some((s) => s.includes('only if you truly know')));
});

test('analysis of pasted text with target role', () => {
  const out = analyze({
    resumeText: 'Summary: Java developer. Skills: Java, SQL, Git. Education: B.Tech. Projects: github.com/x',
    targetRole: 'Java Developer',
  });
  assert.ok(out.matchedSkills.includes('Java'));
  assert.ok(out.missingSkills.includes('Spring Boot'));
  assert.ok(out.sectionChecks.find((c) => c.section === 'Projects').ok);
});

test('resume schema accepts valid, rejects unknown fields and bad template', () => {
  assert.equal(resumeSchema.safeParse({
    title: 'Java Resume', targetRole: 'Java Developer', template: 'teal',
    personal: { fullName: 'A B', email: 'a@b.com' }, skills: ['Java'],
    projects: [{ title: 'App', techStack: ['Java'] }],
  }).success, true);
  assert.equal(resumeSchema.safeParse({ user: 'someone-else' }).success, false);
  assert.equal(resumeSchema.safeParse({ template: 'rainbow' }).success, false);
  assert.equal(resumeSchema.safeParse({ personal: { email: 'not-an-email' } }).success, false);
});

test('analyze schema limits and AI not configured by default', () => {
  assert.equal(analyzeSchema.safeParse({ resumeText: 'x'.repeat(30001) }).success, false);
  assert.equal(isAiConfigured(), false);
});

// ---- Transparent ATS score -------------------------------------------------
const {
  computeAtsScore, countQuantified, composeSummary, composeProjectDescription, ATS_CATEGORIES,
} = require('../services/atsScore');

const strongResume = {
  targetRole: 'Java Developer',
  personal: {
    fullName: 'Test User', headline: 'Java Developer', email: 'test@example.com',
    phone: '+91 9876543210', location: 'Pune, Maharashtra',
    linkedin: 'https://linkedin.com/in/test', github: 'https://github.com/test',
  },
  summary: 'Java Developer fresher skilled in Java, Spring Boot, SQL, MySQL and REST APIs. '
    + 'Built and deployed two web applications with Git version control and tested them end to end. '
    + 'Seeking a Java Developer role.',
  skills: ['Java', 'Spring Boot', 'SQL', 'MySQL', 'REST APIs', 'OOP', 'Git', 'HTML', 'CSS', 'JavaScript'],
  education: [{ degree: 'B.Tech Information Technology', institution: 'Example College', year: '2026', score: '' }],
  projects: [
    {
      title: 'Carpool Platform',
      description: 'Problem: students travelling the same route could not find ride partners and paid full fare alone. '
        + 'What I built: developed and deployed a Spring Boot and MySQL platform with REST APIs and booking across 12 routes, '
        + 'tested with 23 tests. Result: users can publish and join rides in 3 screens.',
      techStack: ['Java', 'Spring Boot', 'MySQL', 'REST APIs'],
      liveUrl: 'https://example.com', githubUrl: 'https://github.com/test/carpool',
    },
    {
      title: 'Finance Tracker',
      description: 'Problem: users lost track of daily spending across cash and cards. '
        + 'What I built: designed and implemented a Java and SQL tracker with 10 categories, monthly charts and search. '
        + 'Result: spending is visible in 4 pages with a 0-100 score view.',
      techStack: ['Java', 'Spring Boot', 'SQL', 'Git'],
      liveUrl: 'https://example.com/finance', githubUrl: 'https://github.com/test/finance',
    },
  ],
  certifications: [], experience: [], achievements: [],
};

test('ATS category weights sum to 100 with the specified split', () => {
  assert.equal(ATS_CATEGORIES.reduce((a, c) => a + c.max, 0), 100);
  assert.deepEqual(
    Object.fromEntries(ATS_CATEGORIES.map((c) => [c.id, c.max])),
    { sections: 20, skills: 25, projects: 20, quantified: 10, contact: 10, formatting: 5, keywords: 10 },
  );
});

test('ATS score: empty resume scores low with exact fixes', () => {
  const out = computeAtsScore({
    resume: {
      personal: {}, summary: '', skills: [], education: [], projects: [],
      certifications: [], experience: [], achievements: [],
    },
  });
  assert.ok(out.overall <= 15, `empty resume scored ${out.overall}`);
  assert.equal(out.grade, 'Needs work');
  assert.equal(out.max, 100);
  assert.ok(out.note.includes('not a guarantee'));
  assert.ok(out.topFixes.length > 0);
  for (const c of out.categories) {
    assert.ok(c.score >= 0 && c.score <= c.max);
    assert.ok(c.checks.length > 0 && c.checks.every((x) => typeof x.label === 'string' && typeof x.ok === 'boolean'));
    if (c.score < c.max) assert.ok(c.fixes.length > 0, `${c.id} missing fixes`);
  }
});

test('ATS score: strong resume scores high, no fixes needed', () => {
  const out = computeAtsScore({ resume: strongResume });
  assert.ok(out.overall >= 85, `strong resume scored ${out.overall}`);
  assert.equal(out.grade, 'Strong');
  assert.deepEqual(out.missingSkills, []);
  assert.equal(out.topFixes.length, 0);
});

test('ATS score: missing target skill is named with honest fix', () => {
  const out = computeAtsScore({
    resume: { ...strongResume, skills: ['Java'], projects: [], summary: '' },
    jobDescription: 'Need Java and Docker.',
  });
  assert.ok(out.missingSkills.includes('Docker'));
  const skills = out.categories.find((c) => c.id === 'skills');
  assert.ok(skills.fixes.some((f) => f.includes('Docker') && f.includes('only if you truly know')));
});

test('ATS score works for pasted text (best-effort)', () => {
  const out = computeAtsScore({
    resumeText: 'Test User, Java Developer, test@example.com, 9876543210, linkedin.com/in/test, '
      + 'https://github.com/test. Professional Summary: Java developer who built and deployed apps. '
      + 'Technical Skills: Java, Spring Boot, SQL, MySQL, REST APIs, OOP, Git. '
      + 'Projects: Problem: users needed rides. Developed a platform with 10 categories and 23 tests. '
      + 'Education: B.Tech, 2026.',
    targetRole: 'Java Developer',
  });
  assert.ok(out.overall >= 60, `pasted text scored ${out.overall}`);
  assert.ok(out.categories.find((c) => c.id === 'contact').score >= 8);
});

test('quantified detection counts impact numbers, not years/phones', () => {
  assert.equal(countQuantified('Built 10 categories with 23 tests and a 0-100 match score.'), 3);
  assert.equal(countQuantified('Graduated in 2026. Phone 9876543210. CGPA 7.8.'), 0);
  const quantified = computeAtsScore({ resume: strongResume })
    .categories.find((c) => c.id === 'quantified');
  assert.equal(quantified.score, 10);
});

test('analyze() response includes atsScore object', () => {
  const out = analyze({ resume: strongResume });
  assert.ok(out.atsScore);
  assert.equal(typeof out.atsScore.overall, 'number');
  assert.equal(out.atsScore.categories.length, 7);
  const textOut = analyze({ resumeText: 'Summary: Java developer. Skills: Java, SQL.', targetRole: 'Java Developer' });
  assert.ok(textOut.atsScore.overall >= 0 && textOut.atsScore.overall <= 100);
});

test('summary/project composers use only user facts', () => {
  const summary = composeSummary(strongResume);
  assert.ok(summary.includes('Java Developer'));
  assert.ok(summary.includes('Carpool Platform'));
  assert.ok(!/\d+\s*%|users|increased/i.test(summary), 'summary invented metrics');
  assert.equal(composeSummary({ personal: {}, skills: [], projects: [], education: [] }), '');
  assert.equal(
    composeProjectDescription({ problem: 'students lose items', action: 'I built a search app', result: '' }),
    'Problem: students lose items. What I built: I built a search app.',
  );
});

const { detectFileType, extractResumeText, MAX_FILE_BYTES } = require('../services/resumeExtract');

test('detectFileType accepts pdf/docx/txt/images with matching mimetype', () => {
  assert.strictEqual(detectFileType('resume.pdf', 'application/pdf').fileType, 'pdf');
  assert.strictEqual(detectFileType('resume.DOCX', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document').fileType, 'docx');
  assert.strictEqual(detectFileType('resume.txt', 'text/plain').fileType, 'txt');
  assert.strictEqual(detectFileType('photo.jpg', 'image/jpeg').fileType, 'image');
  assert.strictEqual(detectFileType('photo.jpeg', 'image/jpeg').fileType, 'image');
  assert.strictEqual(detectFileType('photo.png', 'image/png').fileType, 'image');
  assert.strictEqual(detectFileType('photo.webp', 'image/webp').fileType, 'image');
});

test('detectFileType rejects unsupported and mismatched files', () => {
  assert.ok(detectFileType('resume.exe', 'application/octet-stream').error);
  assert.ok(detectFileType('resume.pdf', 'image/png').error);
  assert.ok(detectFileType('resume.zip', 'application/zip').error);
  assert.ok(detectFileType('noextension', 'application/pdf').error);
});

test('extractResumeText reads txt and rejects empty/oversized', async () => {
  const text = 'Inamul Haq Osmani\nJava Developer with Spring Boot, MySQL and REST APIs experience.';
  const out = await extractResumeText({
    originalname: 'resume.txt', mimetype: 'text/plain',
    buffer: Buffer.from(text), size: text.length,
  });
  assert.strictEqual(out.fileType, 'txt');
  assert.ok(out.text.includes('Spring Boot'));
  assert.strictEqual(out.characters, out.text.length);

  await assert.rejects(
    extractResumeText({ originalname: 'r.txt', mimetype: 'text/plain', buffer: Buffer.from('hi'), size: 2 }),
    /not find enough readable text/,
  );
  await assert.rejects(
    extractResumeText({
      originalname: 'r.pdf', mimetype: 'application/pdf',
      buffer: Buffer.from('x'), size: MAX_FILE_BYTES + 1,
    }),
    /too large/,
  );
  await assert.rejects(extractResumeText(null), /No file/);
});

// Uploaded-resume bug: adding a missing skill must edit THE UPLOADED resume,
// not a profile-based one. Parser + Word download live in the client (ESM),
// imported here so the same code the browser runs is tested.
test('uploaded resume parse + add skill + download keeps uploaded person', async () => {
  const { pathToFileURL } = require('node:url');
  const path = require('node:path');
  const clientResume = path.join(__dirname, '../../../client/src/pages/resume');
  const { parseResumeText } = await import(pathToFileURL(path.join(clientResume, 'parseResumeText.js')).href);
  const { buildResumeWordHtml } = await import(pathToFileURL(path.join(clientResume, 'downloadResume.js')).href);

  const sample = [
    'Akrama Areeb',
    'Full-Stack Developer | React | Node.js',
    'Hyderabad, India | +91 70202 39808 | akrama10areeb@gmail.com',
    'GitHub: github.com/akramaareeb | LeetCode: leetcode.com/u/akrama10areeb | Scaler Profile',
    '',
    'PROFESSIONAL SUMMARY',
    'BCA graduate (2023) and MERN stack developer with training in data structures and algorithms, SQL, JavaScript and full-stack web development. Built and deployed FindIt, a full-stack lost-and-found platform.',
    '',
    'TECHNICAL SKILLS',
    'Languages: JavaScript, SQL, HTML, CSS',
    'Frontend: React, Next.js, Tailwind CSS',
    'Backend: Node.js, Express.js, REST APIs, MongoDB',
    '',
    'PROJECTS',
    'FindIt - Lost & Found Platform | React, Node.js, Express.js, MongoDB',
    'Live Demo: findit-h4po.onrender.com | GitHub: github.com/akramaareeb/findit-lost-and-found',
    '• Built a lost-and-found platform with smart matching and real-time chat.',
    'Kanban Board | HTML, CSS, JavaScript',
    'Live Demo: my-kanbanb.netlify.app',
    '• Responsive Kanban board with drag-and-drop task movement.',
    '',
    'PROFESSIONAL TRAINING',
    '• Scaler training: Data Structures and Algorithms; SQL; JavaScript.',
    '',
    'EDUCATION',
    'Bachelor of Computer Applications (BCA) 2023',
    'SRTM University',
  ].join('\n');

  const { resume, sectionsFound, sparse } = parseResumeText(sample);
  assert.equal(sparse, false);
  assert.ok(sectionsFound.includes('projects') && sectionsFound.includes('education'));
  assert.equal(resume.personal.fullName, 'Akrama Areeb');
  assert.equal(resume.personal.email, 'akrama10areeb@gmail.com');
  assert.equal(resume.personal.phone, '+91 70202 39808');
  assert.equal(resume.personal.location, 'Hyderabad, India');
  assert.equal(resume.personal.github, 'github.com/akramaareeb');
  assert.ok(resume.summary.includes('MERN stack developer'));
  assert.ok(resume.skills.includes('React') && resume.skills.includes('MongoDB'));
  assert.equal(resume.projects[0].title, 'FindIt - Lost & Found Platform');
  assert.equal(resume.projects[0].liveUrl, 'findit-h4po.onrender.com');
  assert.ok(resume.projects[0].description.includes('smart matching'));
  assert.equal(resume.education[0].degree, 'Bachelor of Computer Applications (BCA)');
  assert.equal(resume.education[0].institution, 'SRTM University');
  assert.equal(resume.education[0].year, '2023');

  // Simulate clicking missing skill "Docker": download must be the uploaded
  // resume + Docker, with no other person's profile name.
  const updated = { ...resume, skills: [...new Set([...resume.skills, 'Docker'])] };
  const html = buildResumeWordHtml(updated);
  assert.ok(html.includes('Akrama Areeb'));
  assert.ok(html.includes('FindIt - Lost &amp; Found Platform'));
  assert.ok(html.includes('Docker'));
  assert.ok(html.includes('akrama10areeb@gmail.com'));
  assert.ok(html.includes('SRTM University'));
  assert.ok(!html.includes('Inamul'));
});

test('fresh/deleted resume: no content => no Top fixes shown; filled => fixes from current data only', async () => {
  const path = require('node:path');
  const { pathToFileURL } = require('node:url');
  const clientResume = path.join(__dirname, '../../../client/src/pages/resume');
  const { hasResumeContent, computeAtsScore } = await import(pathToFileURL(path.join(clientResume, 'atsScore.js')).href);

  // Fresh form after delete/refresh: identity + target role only.
  const fresh = {
    title: 'My Resume', targetRole: 'Frontend Developer',
    personal: { fullName: 'inam', email: 'a@b.com', location: 'Pune', headline: '', phone: '', linkedin: '', github: '', portfolio: '' },
    summary: '', skills: [], education: [], projects: [], certifications: [], experience: [], achievements: [],
  };
  assert.equal(hasResumeContent(fresh), false);

  // Current data filled in: fixes reference the current project.
  const filled = {
    ...fresh, skills: ['HTML', 'JavaScript'],
    projects: [{ title: 'carpool', description: 'Ride sharing', techStack: ['Java'], liveUrl: '', githubUrl: '' }],
  };
  assert.equal(hasResumeContent(filled), true);
  const ats = computeAtsScore({ resume: filled, targetRole: filled.targetRole });
  assert.ok(ats.topFixes.some((f) => /carpool|CSS|React/.test(f.fix)));

  // Clearing back to fresh removes content again (no stale fixes).
  assert.equal(hasResumeContent({ ...filled, skills: [], projects: [] }), false);
});

// File-direct analysis: converted text must never be returned to the UI;
// only analysis + parsed structured resume. Normalisation joins wrapped
// and hyphenated lines but keeps headings on their own lines.
const { cleanText } = require('../services/resumeExtract');
const { analyzeResumeFile } = require('../services/resumeFileAnalysis');

test('cleanText joins hyphenated/wrapped lines, keeps headings separate', () => {
  const raw = [
    'Akrama Areeb',
    'PROFESSIONAL SUMMARY',
    'BCA graduate skilled in full-',
    'stack web development with React and Node.js for real-time',
    'applications with Socket.io. Seeking a fresher role.',
    'TECHNICAL SKILLS',
    'Languages: JavaScript, SQL',
    '-- 1 of 1 --',
  ].join('\n');
  const out = cleanText(raw);
  assert.ok(out.includes('full-stack web development'));
  assert.ok(out.includes('real-time applications with Socket.io'));
  assert.ok(out.split('\n').includes('TECHNICAL SKILLS'));
  assert.ok(!out.includes('role.TECHNICAL'));
  assert.ok(!out.includes('-- 1 of 1 --'));
});

test('analyzeResumeFile returns analysis + parsed resume, never raw text', async () => {
  const sample = [
    'Akrama Areeb',
    'Full-Stack Developer | React | Node.js',
    'Hyderabad, India | +91 70202 39808 | akrama10areeb@gmail.com',
    'GitHub: github.com/akramaareeb',
    'PROFESSIONAL SUMMARY',
    'BCA graduate (2023) and MERN stack developer skilled in React, Node.js,',
    'Express.js and MongoDB. Built and deployed FindIt, a lost-and-found platform.',
    'TECHNICAL SKILLS',
    'Frontend: React, HTML, CSS, JavaScript',
    'Backend: Node.js, Express.js, MongoDB, REST APIs',
    'PROJECTS',
    'FindIt - Lost & Found Platform | React, Node.js, MongoDB',
    'Live Demo: findit-h4po.onrender.com | GitHub: github.com/akramaareeb/findit-lost-and-found',
    '• Users report lost and found items with photos, search reports and recover items safely.',
    'EDUCATION',
    'Bachelor of Computer Applications (BCA) 2023',
    'SRTM University',
  ].join('\n');
  const out = await analyzeResumeFile(
    { originalname: 'resume.txt', mimetype: 'text/plain', buffer: Buffer.from(sample), size: sample.length },
    { jobDescription: 'React Node.js MongoDB Docker' },
  );
  assert.ok(!('text' in out), 'raw converted text must not be returned');
  assert.equal(out.parsedResume.personal.fullName, 'Akrama Areeb');
  assert.equal(out.parsedResume.personal.email, 'akrama10areeb@gmail.com');
  assert.ok(out.parsedResume.skills.includes('React'));
  assert.ok(out.parsedResume.projects.some((p) => /FindIt/.test(p.title)));
  assert.ok(out.parsedResume.education.some((e) => /SRTM/.test(e.institution)));
  assert.ok(out.analysis.matchedSkills.includes('React'));
  assert.ok(out.analysis.missingSkills.includes('Docker'));
  assert.equal(out.file.fileType, 'txt');
});

// ---- Regression: PDF upload error reported 31 Dec 2026 -------------------
// Client set Content-Type manually without boundary -> server rejected
// with "Multipart: Boundary not found". Also Windows/Chrome may report a
// generic mimetype for a valid PDF.
test('client does not set multipart Content-Type manually (boundary bug)', () => {
  const fs = require('fs');
  const path = require('path');
  const src = fs.readFileSync(
    path.join(__dirname, '..', '..', '..', 'client', 'src', 'pages', 'resume', 'ResumeStudio.jsx'),
    'utf8',
  );
  assert.ok(!src.includes("'Content-Type': 'multipart/form-data'"),
    'manual multipart header drops the boundary and breaks upload');
  assert.ok(src.includes("api.post('/resumes/analyze-file', formData"));
});

test('valid PDF with generic Windows mimetype and spaces in name is accepted', async (t) => {
  const fs = require('fs');
  const path = require('path');
  const pdfPath = path.join(__dirname, '..', '..', '..', '..', 'your_files',
    'akrama-areeb-resume', 'Akrama_Areeb_FullStack_Developer_Resume.pdf');
  if (!fs.existsSync(pdfPath)) { t.skip('sample PDF not present'); return; }
  const buffer = fs.readFileSync(pdfPath);
  const out = await analyzeResumeFile(
    { originalname: 'Akrama_Areeb_Resume git.pdf', mimetype: 'application/octet-stream', buffer, size: buffer.length },
    { jobDescription: 'React Node.js MongoDB Docker' },
  );
  assert.equal(out.file.fileType, 'pdf');
  assert.equal(out.parsedResume.personal.fullName, 'Akrama Areeb');
  assert.ok(out.analysis.matchedSkills.includes('React'));
});

test('renamed fake PDF is rejected by magic-byte check', async () => {
  await assert.rejects(
    analyzeResumeFile(
      { originalname: 'fake.pdf', mimetype: 'application/octet-stream', buffer: Buffer.from('not a pdf at all, just text pretending'), size: 38 },
      {},
    ),
    /does not look like a real PDF/,
  );
});

// ---- Inline add missing contact detail (31 Dec 2026) ----------------------
// Analysis showed "LinkedIn link found ○ / Add your LinkedIn profile link"
// with no way to add it there. Now the check/top-fix has an inline input;
// adding updates the analysed resume, flips the check, refreshes the score
// and the download includes the new link.
async function loadContactLinks() {
  const path = require('node:path');
  const { pathToFileURL } = require('node:url');
  const dir = path.join(__dirname, '../../../client/src/pages/resume');
  return import(pathToFileURL(path.join(dir, 'contactLinks.js')).href);
}

test('contact normalisation: LinkedIn/GitHub URL or bare handle', async () => {
  const { normalizeContactValue } = await loadContactLinks();
  const li = 'https://www.linkedin.com/in/inam-ul-haq-osmani';
  assert.equal(normalizeContactValue('linkedin', 'inam-ul-haq-osmani').value, li);
  assert.equal(normalizeContactValue('linkedin', '@inam-ul-haq-osmani').value, li);
  assert.equal(normalizeContactValue('linkedin', 'linkedin.com/in/inam-ul-haq-osmani').value, li);
  assert.equal(normalizeContactValue('linkedin', 'https://www.linkedin.com/in/inam-ul-haq-osmani/').value, li);
  assert.equal(normalizeContactValue('linkedin', 'in/inam-ul-haq-osmani').value, li);
  const gh = 'https://github.com/Osmani-inam';
  assert.equal(normalizeContactValue('github', 'Osmani-inam').value, gh);
  assert.equal(normalizeContactValue('github', '@Osmani-inam').value, gh);
  assert.equal(normalizeContactValue('github', 'https://github.com/Osmani-inam').value, gh);
  assert.equal(normalizeContactValue('github', 'github.com/Osmani-inam/carpool-app').value, gh);
});

test('contact normalisation: invalid values get a clear error', async () => {
  const { normalizeContactValue } = await loadContactLinks();
  for (const [field, bad] of [
    ['linkedin', ''], ['linkedin', 'https://github.com/Osmani-inam'],
    ['linkedin', 'https://www.linkedin.com/company/acme'], ['linkedin', 'not a handle!'],
    ['github', 'https://www.linkedin.com/in/someone'], ['github', '-bad-'],
    ['email', 'not-an-email'], ['email', 'a@b'], ['phone', '12345'], ['phone', 'call me'],
  ]) {
    const out = normalizeContactValue(field, bad);
    assert.equal(out.ok, false, `${field}: ${bad} should be rejected`);
    assert.ok(out.error.length > 10, 'error explains the problem');
  }
  assert.equal(normalizeContactValue('email', ' akrama10areeb@gmail.com ').value, 'akrama10areeb@gmail.com');
  assert.equal(normalizeContactValue('phone', '+91 70202 39808').ok, true);
  assert.equal(normalizeContactValue('phone', '7020239808').ok, true);
});

test('adding missing LinkedIn flips check, +2 score, download contains it (Akrama resume)', async () => {
  const { normalizeContactValue, applyContactToResume, refreshContactCategory } = await loadContactLinks();
  const path = require('node:path');
  const { pathToFileURL } = require('node:url');
  const dir = path.join(__dirname, '../../../client/src/pages/resume');
  const { buildResumeWordHtml } = await import(pathToFileURL(path.join(dir, 'downloadResume.js')).href);

  const sample = [
    'Akrama Areeb', 'Full-Stack Developer | React | Node.js',
    'Hyderabad, India | +91 70202 39808 | akrama10areeb@gmail.com',
    'GitHub: github.com/akramaareeb',
    'PROFESSIONAL SUMMARY',
    'BCA graduate (2023) and MERN stack developer skilled in React, Node.js, Express.js and MongoDB. Built and deployed FindIt, a lost-and-found platform.',
    'TECHNICAL SKILLS', 'Frontend: React, HTML, CSS, JavaScript',
    'PROJECTS', 'FindIt - Lost & Found Platform | React, Node.js, MongoDB',
    'Live Demo: findit-h4po.onrender.com | GitHub: github.com/akramaareeb/findit-lost-and-found',
    '• Users report lost and found items with photos, search reports and recover items safely.',
    'EDUCATION', 'Bachelor of Computer Applications (BCA) 2023', 'SRTM University',
  ].join('\n');
  const out = await analyzeResumeFile(
    { originalname: 'resume.txt', mimetype: 'text/plain', buffer: Buffer.from(sample), size: sample.length },
    { jobDescription: 'React Node.js MongoDB Docker' },
  );
  const before = out.analysis.atsScore;
  const contactBefore = before.categories.find((c) => c.id === 'contact');
  assert.equal(contactBefore.checks.find((x) => /LinkedIn/.test(x.label)).ok, false);
  assert.ok(contactBefore.fixes.includes('Add your LinkedIn profile link.'));
  assert.equal(out.parsedResume.personal.linkedin || '', '');

  // User types just the handle in the inline box.
  const checked = normalizeContactValue('linkedin', 'akrama-areeb');
  assert.equal(checked.ok, true);
  const updated = applyContactToResume(out.parsedResume, 'linkedin', checked.value);
  assert.equal(out.parsedResume.personal.linkedin || '', '', 'original resume untouched');

  const after = refreshContactCategory(before, updated.personal);
  const contactAfter = after.categories.find((c) => c.id === 'contact');
  assert.equal(contactAfter.checks.find((x) => /LinkedIn/.test(x.label)).ok, true);
  // +2 for LinkedIn, +1 because the added link is also the first full
  // http(s) link in this sample (8/10 -> 10/10 in the user's screenshot
  // case, where a full link already existed, is +2).
  assert.equal(contactBefore.score, 7);
  assert.equal(contactAfter.score, 10);
  assert.equal(after.overall, before.overall + 3);
  assert.ok(!contactAfter.fixes.some((f) => /LinkedIn/.test(f)));
  assert.ok(!after.topFixes.some((f) => /LinkedIn/.test(f.fix)));
  // Other categories are exactly as analysed (no silent re-scoring).
  for (const c of after.categories.filter((x) => x.id !== 'contact')) {
    assert.deepEqual(c, before.categories.find((x) => x.id === c.id));
  }

  const html = buildResumeWordHtml(updated);
  assert.ok(html.includes('https://www.linkedin.com/in/akrama-areeb'));
  assert.ok(html.includes('Akrama Areeb') && html.includes('FindIt'));
  assert.ok(!html.includes('Inamul'), 'uploaded resume identity preserved');
});

test('analysis panel wires inline contact add to the analysed resume', () => {
  const fs = require('fs');
  const path = require('path');
  const dir = path.join(__dirname, '..', '..', '..', 'client', 'src', 'pages', 'resume');
  const studio = fs.readFileSync(path.join(dir, 'ResumeStudio.jsx'), 'utf8');
  const panel = fs.readFileSync(path.join(dir, 'AtsPanel.jsx'), 'utf8');
  assert.ok(studio.includes("addContact(field, value, { fromAnalysis: true })"));
  assert.ok(studio.includes('refreshContactCategory(a.atsScore, nextForm.personal)'));
  assert.ok(studio.includes('persistResume(nextForm, fromUpload ? uploadedResumeId : undefined)'),
    'uploaded resume saves as its own resume, never overwriting a different one');
  assert.ok(panel.includes('ContactInline'), 'inline form rendered in ATS panel');
});

// ---- Regression 31 Dec 2026: adding a skill/link then downloading must not
// drop or mangle a project. Word PDFs extract bullets as private-use
// glyphs and wrap bullet lines; the wrapped continuation used to become a
// fake project and "Live:" links were lost.
test('Word-PDF bullets + wrapped line keep every project intact', async () => {
  const sample = [
    'INAMUL HAQ OSMANI',
    'Java Developer | Spring Boot | REST APIs',
    'Nanded, Maharashtra | +91 99758 47485 | inamulhaqosmani@gmail.com',
    'PROFESSIONAL SUMMARY',
    'B.Tech Information Technology graduate with Spring Boot project experience.',
    'TECHNICAL SKILLS',
    'Languages: Java, SQL, JavaScript',
    'PROJECTS',
    'Carpooling Web Application | Java 17, Spring Boot 3, MySQL',
    'Live: carpool-app-hvbs.onrender.com | GitHub: github.com/Osmani-inam/carpool-app',
    '\uf0b7 Built a ride-sharing platform for drivers and passengers.',
    '\uf0b7 Built seat-level booking with owner accept/reject and scheduled jobs,',
    'expire old rides and clean expired OTPs.',
    'Personal Finance Tracker | Java 17, Spring Boot 3, MySQL',
    'Live: personal-finance-tracker-xi66.onrender.com | GitHub: github.com/Osmani-inam/personal-finance-tracker',
    '\uf0b7 Built an income and expense tracker with charts and dark mode.',
    'EDUCATION',
    "B.Tech in Information Technology - MGM's College of Engineering, Nanded (2022-2026) | CGPA: 7.8",
  ].join('\n');
  const out = await analyzeResumeFile(
    { originalname: 'resume.txt', mimetype: 'text/plain', buffer: Buffer.from(sample), size: sample.length },
    { targetRole: 'Java Developer' },
  );
  const titles = out.parsedResume.projects.map((p) => p.title);
  assert.deepEqual(titles, ['Carpooling Web Application', 'Personal Finance Tracker']);
  const carpool = out.parsedResume.projects[0];
  assert.equal(carpool.liveUrl, 'carpool-app-hvbs.onrender.com');
  assert.equal(carpool.githubUrl, 'github.com/Osmani-inam/carpool-app');
  assert.ok(carpool.description.includes('expire old rides'), 'wrapped line stays in same project');
  assert.ok(!carpool.description.includes('\uf0b7'), 'bullet glyph stripped');
  assert.equal(out.parsedResume.education[0].institution, "MGM's College of Engineering, Nanded");
  assert.equal(out.parsedResume.education[0].year, '2022-2026');

  // Simulate add-skill + add-link, then Word download: both projects and
  // the new detail must all be present, nothing dropped.
  const path = require('path');
  const { pathToFileURL } = require('url');
  const dir = path.join(__dirname, '..', '..', '..', 'client', 'src', 'pages', 'resume');
  const { buildResumeWordHtml } = await import(pathToFileURL(path.join(dir, 'downloadResume.js')).href);
  const updated = {
    ...out.parsedResume,
    skills: [...out.parsedResume.skills, 'Docker'],
    personal: { ...out.parsedResume.personal, linkedin: 'https://www.linkedin.com/in/inam-ul-haq-osmani' },
  };
  const html = buildResumeWordHtml(updated);
  assert.ok(html.includes('Carpooling Web Application'));
  assert.ok(html.includes('Personal Finance Tracker'));
  assert.ok(html.includes('expire old rides'));
  assert.ok(html.includes('Docker'));
  assert.ok(html.includes('linkedin.com/in/inam-ul-haq-osmani'));
});

test('headline in uploaded file text is detected (no false missing-headline)', async () => {
  const sample = [
    'Akrama Areeb',
    'Full-Stack Developer | React | Node.js',
    'Hyderabad, India | akrama10areeb@gmail.com',
    'PROFESSIONAL SUMMARY',
    'MERN developer who built and deployed FindIt with React and Node.js.',
    'TECHNICAL SKILLS',
    'Frontend: React, JavaScript',
    'PROJECTS',
    'FindIt | React, Node.js',
    '• Built and deployed a lost-and-found platform.',
    'EDUCATION',
    'Bachelor of Computer Applications (BCA) 2023',
    'SRTM University',
  ].join('\n');
  const out = await analyzeResumeFile(
    { originalname: 'resume.txt', mimetype: 'text/plain', buffer: Buffer.from(sample), size: sample.length },
    {},
  );
  const kw = out.analysis.atsScore.categories.find((c) => c.id === 'keywords');
  assert.ok(kw.checks.some((c) => c.label === 'Headline stated' && c.ok));
});

test('uploaded resume with long certification line saves (no 150-char failure)', async () => {
  const sample = [
    'Akrama Areeb',
    'Full-Stack Developer | React | Node.js',
    'Hyderabad, India | akrama10areeb@gmail.com',
    'PROFESSIONAL SUMMARY',
    'MERN developer who built and deployed FindIt.',
    'TECHNICAL SKILLS',
    'Frontend: React, JavaScript',
    'PROJECTS',
    'FindIt | React, Node.js',
    '• Built and deployed a lost-and-found platform.',
    'PROFESSIONAL TRAINING',
    '• Scaler training: Data Structures and Algorithms; SQL (database design, joins, constraints, query optimization); JavaScript (DOM, arrays, functions, closures, higher-order functions).',
    'EDUCATION',
    'Bachelor of Computer Applications (BCA) 2023',
    'SRTM University',
  ].join('\n');
  const out = await analyzeResumeFile(
    { originalname: 'resume.txt', mimetype: 'text/plain', buffer: Buffer.from(sample), size: sample.length },
    {},
  );
  assert.ok(out.parsedResume.certifications[0].length > 150);
  const { resumeSchema } = require('../validators/resumeValidators');
  const withLinkedin = {
    ...out.parsedResume,
    personal: { ...out.parsedResume.personal, linkedin: 'https://www.linkedin.com/in/akrama-areeb-091017262' },
  };
  assert.equal(resumeSchema.safeParse(withLinkedin).success, true);
});
