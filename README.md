# Career Platform — AI-Powered IT Fresher Career Platform

A free career-support platform for IT freshers: resume building, skill-gap guidance,
interview preparation, job discovery and application tracking.

**Mission:** Helping every IT fresher take the next step towards their first job.
No guaranteed jobs, no fake listings, no invented qualifications.

## Status

- ✅ Phase 1 — Architecture, folder structure, database plan, environment setup
- ✅ Phase 2 — Backend foundation: MongoDB, User/profile models, JWT auth, roles
- ✅ Phase 3 — Frontend foundation: design system, landing, auth pages, dashboard, onboarding
- ✅ Phase 4 — Resume builder, versions, templates, print-PDF, rule-based analysis (upload a PDF/DOCX/JPG/PNG/WebP/TXT file, max 5 MB — analysed directly from the file, converted text is never shown in a text box; paste text is a secondary collapsed option; photo resumes via OCR; file never stored)
- ✅ Phase 5 — Job assistant + application tracker
- ✅ Phase 6 — Interview question bank (48 Q), mock interview with honest
  rule-based practice feedback (not AI), career mentor guidance; real AI chat
  only when GEMINI_API_KEY / GROQ_API_KEY / AI_API_KEY is set in server env
- ✅ Phase 7 — Transparent job-readiness score, 30-day challenge, skills
  assessment MCQs (Java/JavaScript/SQL/React)
- ✅ Phase 8 — Employer portal (company profile, post jobs, shortlist/reject),
  admin panel (ADMIN role or ADMIN_EMAILS env), in-app notifications,
  profile/settings + change password
- ⏳ Phase 9 — Live-DB integration tests, security review, free deployment

See `docs/FEATURE_ROADMAP.md` for the full plan.

## Stack

React + Vite + React Router + Tailwind CSS + Axios + Lucide (client) ·
Node.js + Express + MongoDB/Mongoose + JWT + bcrypt + Zod + Helmet + rate limiting (server)

## Run locally

```bash
# 1. Backend env
cp server/.env.example server/.env   # fill JWT secrets (32+ chars) and MongoDB URI
# Registration needs an email OTP. Set this project's own BREVO_API_KEY +
# MAIL_FROM to send real codes; without them, development prints the code in
# the server console and production registration returns an honest 503.

# 2. Install
npm install
npm --prefix server install
npm --prefix client install

# 3. Run (API :5000, client :5173 with /api proxy)
npm run dev
```

## Test & build

```bash
npm test          # backend tests (in-memory MongoDB)
npm run build     # production client build -> client/dist
```

In production the Express server serves `client/dist`, so one free Render
service + MongoDB Atlas free cluster is enough. Secrets live only in server
environment variables — never in code, never in the client.

## Phase 5 — Job Assistant

Approved employer jobs only (`GET /api/v1/jobs` with q/role/skill/location/workMode/experienceLevel filters + pagination), save/unsave, profile recommendations with transparent reasons, and application tracker (`/api/v1/jobs/applications`, statuses Saved/Applied/Assessment/Interview Scheduled/Rejected/Selected/Offer Received). No fake listings: empty state plus labelled external portal search links.
