# Feature Roadmap

- ✅ **Phase 1** Architecture, design system, folder structure, DB plan, env setup
- ✅ **Phase 2** Backend: MongoDB, User/profile models, auth (register/login/logout/
  refresh/me/forgot/reset/verify), roles, security middleware
- ✅ **Phase 3** Frontend: landing, about, how-it-works, auth pages, protected
  dashboard with honestly-labelled upcoming sections, onboarding/profile form
- ✅ **Phase 4** Resume Studio: builder, saved versions, templates, print-PDF, rule-based analysis + JD tailoring (paste/.txt; PDF/DOCX parsing pending), AI improve only when AI_API_KEY configured
  with user confirmation, ATS analysis vs job description, templates, live
  preview, PDF download, saved versions. AI suggestions must never fabricate.
- ✅ **Phase 5** Job Assistant + Application Tracker: Job/SavedJob/JobApplication
  models, public approved-jobs API with search/filters/pagination, save/unsave,
  transparent profile recommendations, tracker CRUD + status pipeline + notes +
  follow-up dates. No fake jobs: empty state + clearly-labelled external portal
  search links (Internshala/Naukri/Indeed/LinkedIn/Wellfound) until employers
  post verified jobs in Phase 8.
- ✅ **Phase 6** Interview centre: 48-question bank (Java/JavaScript/React/
  Node.js/SQL/HR) with model answers + practised progress, text mock interview
  with clearly-labelled rule-based practice feedback (keyword coverage, not
  AI), rule-based career mentor guidance; real AI chat only when
  GEMINI_API_KEY / GROQ_API_KEY / AI_API_KEY is configured server-side,
  otherwise an honest setup-needed state.
- ✅ **Phase 7** Transparent readiness score (profile 20 + resume ATS 25 +
  roadmap 20 + interview 15 + applications 10 + assessment/challenge 10),
  30-day challenge generated from the target-role roadmap with streaks,
  skills assessment MCQs with weak-topic feedback.
- ✅ **Phase 8** Employer portal (company profile, post/manage jobs that appear
  in Jobs search, view applications, shortlist/reject with notifications) +
  admin panel (overview, activate/deactivate users and jobs; ADMIN role or
  ADMIN_EMAILS). Company verification, interview scheduling and analytics
  remain future work.
- ⏳ **Phase 9** Integration tests, security audit, performance, free deployment
  (Render + Atlas), deployment docs.
