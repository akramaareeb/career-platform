# Database Schema

## Implemented (Phase 2)

### User
| Field | Type | Notes |
|---|---|---|
| name | String | required, ≤80 |
| email | String | unique, indexed, lowercase |
| password | String | bcrypt hash, `select:false` |
| role | USER \| EMPLOYER \| ADMIN | indexed, default USER |
| isActive / isEmailVerified | Boolean | |
| profile | subdocument | education, graduationYear, skills[], projects[{title, description, techStack[], liveUrl, githubUrl}], certifications[], experience, preferredRole (enum), preferredLocation, workMode, onboardingCompleted |
| refreshSessions[] | subdocuments | tokenHash, sid, device, expiresAt — `select:false` |
| passwordResetTokenHash / expiresAt | String/Date | hashed, single-use, `select:false` |
| emailVerifyTokenHash / expiresAt | String/Date | hashed, `select:false` |
| failedLoginAttempts / lockUntil | Number/Date | lockout, `select:false` |
| timestamps | | createdAt / updatedAt |

## Planned (later phases)

- **Resume (implemented Phase 4):** user ref (indexed), title, targetRole, template (navy/teal/charcoal), personal{}, summary, skills[], education[], projects[], certifications[], experience[], achievements[]; multiple versions per user (max 20), ownership-checked CRUD. Analysis is computed on request, not stored.
- **Phase 5:** Company, Job (source + lastUpdated, moderation status), SavedJob,
  JobApplication (status enum Saved→Offer, dates, notes, follow-up)
- **Phase 6:** InterviewQuestion (subject, difficulty, answer, code), MockInterview,
  InterviewFeedback, AIConversation
- **Phase 7:** CareerRoadmap, DailyTask, SkillAssessment, readiness snapshots
- **Phase 8:** Employer, Company verification, Report, Notification

Rules: ObjectId refs, indexes on lookup fields, unique constraints where
needed, timestamps everywhere, no unnecessary sensitive data, never store
plaintext tokens/passwords.

## Phase 5 — Job Assistant

Approved employer jobs only (`GET /api/v1/jobs` with q/role/skill/location/workMode/experienceLevel filters + pagination), save/unsave, profile recommendations with transparent reasons, and application tracker (`/api/v1/jobs/applications`, statuses Saved/Applied/Assessment/Interview Scheduled/Rejected/Selected/Offer Received). No fake listings: empty state plus labelled external portal search links.

### PendingRegistration (email-OTP signup)
| Field | Type | Notes |
|---|---|---|
| name / email | String | email unique, indexed, lowercase |
| passwordHash | String | bcrypt hash, `select:false` — hashed before pending store |
| role | USER \| EMPLOYER | ADMIN can never be pending/self-registered |
| otpHash / otpExpiresAt | String/Date | HMAC hash only, `select:false`; code valid 10 minutes |
| attempts / resendCount / lastSentAt | Number/Number/Date | max 5 wrong attempts, 60s resend cooldown, max 5 resends |
| expiresAt | Date | TTL index — abandoned pending records auto-delete after 1 hour |
