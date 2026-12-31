// Resume file -> plain text extraction for Resume Analysis.
// Supported: PDF, DOCX, TXT, and images (JPG/PNG/WebP) via OCR.
// Files are processed in memory only and never stored.
const path = require('path');

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
const MIN_USEFUL_CHARS = 40; // below this, extraction is treated as failed/empty

const TYPES = {
  '.pdf': { fileType: 'pdf', mimetypes: ['application/pdf'] },
  '.docx': {
    fileType: 'docx',
    mimetypes: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  },
  '.txt': { fileType: 'txt', mimetypes: ['text/plain'] },
  '.jpg': { fileType: 'image', mimetypes: ['image/jpeg'] },
  '.jpeg': { fileType: 'image', mimetypes: ['image/jpeg'] },
  '.png': { fileType: 'image', mimetypes: ['image/png'] },
  '.webp': { fileType: 'image', mimetypes: ['image/webp'] },
};

const SUPPORTED_LABEL = 'PDF, DOCX, JPG, PNG, WebP or TXT';

/**
 * Decide the file type from extension + mimetype. Both must agree
 * (some browsers send an empty/generic mimetype, which we tolerate
 * only for .txt). Returns { fileType } or { error }.
 */
function detectFileType(filename, mimetype) {
  const ext = path.extname(String(filename || '')).toLowerCase();
  const entry = TYPES[ext];
  if (!entry) {
    return { error: `This file type is not supported. Please upload a ${SUPPORTED_LABEL} file.` };
  }
  const mime = String(mimetype || '').toLowerCase();
  // Windows/Chrome sometimes reports a generic or empty mimetype for a
  // perfectly valid PDF/DOCX/photo. Tolerate that here; extractResumeText
  // verifies the file's magic bytes before parsing, so a renamed fake
  // file is still rejected.
  const mimeOk = entry.mimetypes.includes(mime)
    || mime === '' || mime === 'application/octet-stream';
  if (!mimeOk) {
    return { error: `This file does not look like a real ${ext.slice(1).toUpperCase()} file. Please upload a ${SUPPORTED_LABEL} file.` };
  }
  return { fileType: entry.fileType };
}

const HEADING_RE = /^(professional\s+summary|summary|profile|about(\s+me)?|objective|career\s+objective|technical\s+skills|skills|core\s+skills|technical\s+expertise|technologies|tech\s+stack|projects|personal\s+projects|key\s+projects|academic\s+projects|experience|work\s+experience|professional\s+experience|internships?|employment(\s+history)?|education|educational\s+background|academic\s+background|qualifications|certifications?|certificates?|professional\s+training|training|courses?|achievements?|awards?(\s+(&|and)\s+honou?rs)?|honou?rs|accomplishments|languages?)\s*:?$/i;

/**
 * Normalise extracted text for ANALYSIS ONLY (never shown to the user as a
 * converted-text dump). PDF/OCR extraction breaks lines mid-sentence and
 * hyphenates words; joining those makes skill/section detection and the
 * parsed resume accurate. Section headings stay on their own lines and
 * bullet lines stay separate entries.
 */
function cleanText(text) {
  let t = String(text || '')
    .replace(/\r\n?/g, '\n')
    .replace(/\u00a0/g, ' ')
    .replace(/\u00ad/g, '') // soft hyphen
    .replace(/ﬁ/g, 'fi').replace(/ﬂ/g, 'fl').replace(/ﬀ/g, 'ff')
    .replace(/ﬃ/g, 'ffi').replace(/ﬄ/g, 'ffl')
    .replace(/[ \t]+/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    // pdf-parse page footer, e.g. "-- 1 of 1 --"
    .replace(/^--\s*\d+\s+of\s+\d+\s*--$/gim, '')
    // Heading glued to previous text on the same line -> own line.
    .replace(/([.!?])\s+(PROFESSIONAL SUMMARY|TECHNICAL SKILLS|PROJECTS|EDUCATION|EXPERIENCE|CERTIFICATIONS?|ACHIEVEMENTS?|SKILLS|SUMMARY)\b/g, '$1\n$2')
    // Hyphenated word split across lines: "full-\nstack" -> "full-stack".
    .replace(/([A-Za-z])-\n([a-z])/g, '$1-$2')
    // URL split across lines after a slash: join with no space.
    // (Not after "." — that would glue "role.\nTECHNICAL SKILLS" together.)
    .replace(/([\w.-]+\/)\n(?=[\w-])/g, '$1')
    .replace(/([\w.+-]+)\s*@\s*([\w-]+\.[\w.]+)/g, '$1@$2');

  const out = [];
  for (const rawLine of t.split('\n')) {
    const line = rawLine.trim();
    if (!line) { if (out.length && out[out.length - 1] !== '') out.push(''); continue; }
    const prev = out[out.length - 1];
    const isBullet = /^[•\-*·▪◦]/.test(line);
    const prevIsBullet = prev ? /^[•\-*·▪◦]/.test(prev) : false;
    // Join a wrapped continuation line onto the previous line when the
    // previous line clearly continues (no sentence end, not a heading,
    // not a contact line) and this line is not a new bullet/heading.
    const prevContinues = prev && prev !== ''
      && !HEADING_RE.test(prev)
      && !/[.!?:|]$/.test(prev)
      && !/@/.test(prev)
      && prev.length > 40;
    const thisContinues = !isBullet && !HEADING_RE.test(line)
      && (/^[a-z(]/.test(line) || prevIsBullet || /[,;]$/.test(prev || ''));
    if (prevContinues && thisContinues) {
      out[out.length - 1] = `${prev} ${line}`;
    } else {
      out.push(line);
    }
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** True when the buffer's magic bytes match the claimed file type. */
function magicBytesOk(fileType, filename, buffer) {
  if (fileType === 'txt') return true; // no magic bytes; length checked later
  if (!buffer || buffer.length < 4) return false;
  const ext = path.extname(String(filename || '')).toLowerCase();
  if (fileType === 'pdf') return buffer.subarray(0, 5).toString('latin1') === '%PDF-';
  if (fileType === 'docx') return buffer[0] === 0x50 && buffer[1] === 0x4b; // PK zip
  if (fileType === 'image') {
    if (ext === '.jpg' || ext === '.jpeg') return buffer[0] === 0xff && buffer[1] === 0xd8;
    if (ext === '.png') return buffer.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    if (ext === '.webp') {
      return buffer.length >= 12
        && buffer.subarray(0, 4).toString('latin1') === 'RIFF'
        && buffer.subarray(8, 12).toString('latin1') === 'WEBP';
    }
  }
  return true; // txt: no magic bytes
}

async function extractPdf(buffer) {
  // Lazy require: heavy parser, only loaded when a PDF is uploaded.
  const pdfParse = require('pdf-parse');
  if (pdfParse.PDFParse) {
    const parser = new pdfParse.PDFParse({ data: new Uint8Array(buffer) });
    try {
      const result = await parser.getText();
      return result.text || '';
    } finally {
      if (parser.destroy) await parser.destroy().catch(() => {});
    }
  }
  const result = await pdfParse(buffer); // pdf-parse v1 API
  return result.text || '';
}

async function extractDocx(buffer) {
  const mammoth = require('mammoth');
  const result = await mammoth.extractRawText({ buffer });
  return result.value || '';
}

async function extractImage(buffer) {
  // OCR (English). First run downloads the eng language data.
  const Tesseract = require('tesseract.js');
  // Cache language data in /tmp: in production (Docker/Render) the app
  // directory is read-only for the runtime user, /tmp is writable.
  const { data } = await Tesseract.recognize(buffer, 'eng', {
    cachePath: require('os').tmpdir(),
  });
  return data.text || '';
}

/**
 * Extract text from an uploaded resume buffer.
 * Returns { text, fileType, characters } or throws an Error with
 * .status set for the API layer.
 */
async function extractResumeText(file) {
  if (!file || !file.buffer || !file.buffer.length) {
    const err = new Error('No file was received. Please choose a resume file and try again.');
    err.status = 400;
    throw err;
  }
  if (file.size > MAX_FILE_BYTES) {
    const err = new Error('This file is too large. Please upload a file smaller than 5 MB.');
    err.status = 413;
    throw err;
  }
  const detected = detectFileType(file.originalname, file.mimetype);
  if (detected.error) {
    const err = new Error(detected.error);
    err.status = 400;
    throw err;
  }

  if (!magicBytesOk(detected.fileType, file.originalname, file.buffer)) {
    const err = new Error(
      `This file does not look like a real ${path.extname(String(file.originalname || '')).slice(1).toUpperCase()} file. Please upload a ${SUPPORTED_LABEL} file.`,
    );
    err.status = 400;
    throw err;
  }

  let raw;
  try {
    if (detected.fileType === 'pdf') raw = await extractPdf(file.buffer);
    else if (detected.fileType === 'docx') raw = await extractDocx(file.buffer);
    else if (detected.fileType === 'image') raw = await extractImage(file.buffer);
    else raw = file.buffer.toString('utf8');
  } catch (e) {
    const err = new Error(
      detected.fileType === 'image'
        ? 'We could not read text from this photo. Please upload a clearer, straight photo of the resume, or paste the text instead.'
        : 'We could not read this file. It may be damaged or password-protected. Please try another file, or paste the resume text instead.',
    );
    err.status = 422;
    throw err;
  }

  const text = cleanText(raw);
  if (text.length < MIN_USEFUL_CHARS) {
    const err = new Error(
      detected.fileType === 'pdf'
        ? 'We could not find readable text in this PDF (it may be a scanned photo). Please upload a clearer file, a photo of the resume, or paste the text instead.'
        : 'We could not find enough readable text in this file. Please upload a clearer file, or paste the resume text instead.',
    );
    err.status = 422;
    throw err;
  }
  return { text, fileType: detected.fileType, characters: text.length };
}

module.exports = {
  MAX_FILE_BYTES,
  MIN_USEFUL_CHARS,
  SUPPORTED_LABEL,
  detectFileType,
  magicBytesOk,
  cleanText,
  extractResumeText,
};
