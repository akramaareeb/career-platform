// Analyse a resume FILE directly: the file stays in its own type
// (PDF/DOCX/photo/TXT), is read in memory on the server, and only the
// analysis + parsed structured resume are returned. The raw extracted
// text is used internally for scoring/skill detection and is NEVER
// included in the response (no converted-text dump for the user).
const { extractResumeText } = require('./resumeExtract');
const { analyze } = require('./resumeAnalysis');
const { parseResumeText } = require('./resumeParse');

async function analyzeResumeFile(file, { jobDescription = '', targetRole = '' } = {}) {
  const { text, fileType } = await extractResumeText(file);
  const analysis = analyze({ resumeText: text, jobDescription, targetRole });
  const { resume: parsedResume, sectionsFound, sparse } = parseResumeText(text);
  return {
    analysis,
    parsedResume,
    parseInfo: { sectionsFound, sparse },
    file: {
      name: file.originalname || 'resume',
      fileType,
      size: file.size || (file.buffer ? file.buffer.length : 0),
    },
  };
}

module.exports = { analyzeResumeFile };
