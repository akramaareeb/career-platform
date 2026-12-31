# API Documentation (Phase 1–3)

Base: `/api/v1` · JSON · cookies for auth · `x-csrf-token` header on mutations

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | /health | – | Service health |
| POST | /auth/register | – | Step 1: store pending registration, email 6-digit OTP (202, no account/session yet) |
| POST | /auth/register/verify | – | Step 2: correct OTP creates account (USER/EMPLOYER only), sets cookies |
| POST | /auth/register/resend | – | Resend OTP (60s cooldown, max 5 resends, anti-enumeration) |
| POST | /auth/login | – | Log in, sets cookies |
| POST | /auth/refresh | refresh cookie | Rotate session |
| POST | /auth/logout | ✓ | Revoke current session immediately |
| GET | /auth/me | ✓ | Current user + profile |
| POST | /auth/forgot-password | – | Anti-enumeration reset email |
| POST | /auth/reset-password | – | Reset with token, revokes all sessions |
| POST | /auth/verify-email | – | Verify email with token |
| GET | /profile | ✓ | Own profile |
| PUT | /profile | ✓ | Save profile |
| POST | /profile/onboarding | ✓ | Save onboarding (marks completed) |

Errors: `{ success:false, message }` with proper HTTP status codes.

## Resumes (Phase 4, auth required)
- `GET /api/v1/resumes` list own versions (+ `aiConfigured`)
- `POST /api/v1/resumes` create · `GET/PUT/DELETE /api/v1/resumes/:id` · `POST /api/v1/resumes/:id/duplicate`
- `POST /api/v1/resumes/analyze` {resumeId? | resumeText?, jobDescription?, targetRole?} → rule-based analysis
- `POST /api/v1/resumes/ai-improve` {section, text} → 503 honest state when AI_API_KEY not configured

## Phase 5 — Job Assistant

Approved employer jobs only (`GET /api/v1/jobs` with q/role/skill/location/workMode/experienceLevel filters + pagination), save/unsave, profile recommendations with transparent reasons, and application tracker (`/api/v1/jobs/applications`, statuses Saved/Applied/Assessment/Interview Scheduled/Rejected/Selected/Offer Received). No fake listings: empty state plus labelled external portal search links.

## Registration email OTP

Account creation requires email verification: `POST /auth/register`
{name, email, password, role USER|EMPLOYER} stores a pending registration
(bcrypt-hashed password, HMAC-hashed OTP, 10-minute code expiry, max 5 wrong
attempts, 60-second resend cooldown, max 5 resends, pending record
auto-deleted after 1 hour) and emails the code via Brevo
(`BREVO_API_KEY` + `MAIL_FROM`, this project's own key). The account is
created only by `POST /auth/register/verify` {email, otp}, which then logs
the user in. If email is not configured: development prints the code in the
server console and the response says so (`devMode: true`, OTP never in the
response); production returns 503 and stores nothing.

## Phases 6-8 — Interview, Mentor, Challenge, Assessment, Employer, Admin

All authenticated (cookie + CSRF), ownership always from the session:
- `GET /platform/interview/questions?topic=` · `POST /platform/interview/practiced`
- `POST /platform/mock/start` {topic|Mixed} · `POST /platform/mock/:id/answer`
  (feedback labelled rule-based practice feedback, not AI)
- `GET /platform/mentor` · `POST /platform/mentor/chat` (real provider only
  when GEMINI_API_KEY/GROQ_API_KEY/AI_API_KEY set; else configured:false)
- `GET /platform/readiness` transparent 0-100 breakdown
- `GET /platform/challenge` · `POST /platform/challenge/start` {role} ·
  `POST /platform/challenge/toggle` {day,done}
- `GET /platform/assessments` · `GET /platform/assessments/:skill` (answers
  never sent) · `POST /platform/assessments/:skill/submit` {answers}
- `GET /notifications` · `POST /notifications/read-all` · `PATCH /notifications/:id/read`
- Employer (EMPLOYER/ADMIN): `GET/PUT /employer/company`, `GET/POST /employer/jobs`,
  `PATCH /employer/jobs/:id` {isActive}, `GET /employer/applications`,
  `PATCH /employer/applications/:id` {decision: shortlisted|rejected}
- `POST /jobs/:id/apply` {coverNote?} job-seeker application to a posted job
  (duplicate = 409, employer notified; decision notifies applicant)
- Admin (ADMIN role or ADMIN_EMAILS): `GET /admin/overview|users|jobs`,
  `PATCH /admin/users/:id` / `PATCH /admin/jobs/:id` {isActive}
- `POST /profile/change-password` {currentPassword,newPassword}
