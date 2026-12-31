# Security Notes (Phases 1–8)

Implemented:
- Server-side Zod validation (strict schemas; unknown fields rejected)
- bcrypt (cost 12), generic auth errors, login lockout, auth rate limiting
- HttpOnly/SameSite=Lax cookies (Secure in production), CSRF double-submit
- JWT HS256, separate access/refresh secrets (≥32 chars, must differ),
  session-id revocation, refresh rotation + reuse detection
- Role-based authorisation; ADMIN cannot be self-registered
- Helmet CSP, strict CORS allowlist, 1 MB body limit, NoSQL-operator sanitising
- Hashed single-use reset/verification tokens; anti-enumeration forgot-password
- Registration requires email OTP: account created only after correct
  6-digit code; pending record holds bcrypt password hash + HMAC OTP hash
  (email-bound, server-secret pepper), 10-min expiry, 5-attempt lockout,
  60s resend cooldown, max 5 resends, 1-hour TTL cleanup, OTP rate limiting;
  OTP never returned in API responses (development console log only when
  email unconfigured; production without email config returns 503)
- Secrets only in server env; `.env` git-ignored; `.env.example` placeholders;
  no `VITE_` secrets; production errors hide internals

Remaining risks / later phases:
- Email (Brevo) must be configured before public launch: registration OTP
  needs this project's own BREVO_API_KEY + MAIL_FROM; without them
  production registration is refused (503) and reset emails are skipped
- No CAPTCHA / abuse quotas yet; add before open registration at scale
- Resume analysis upload: authenticated, rate-limited (30/15min), multer memory
  storage (file never stored on disk/DB), 5 MB cap, extension+mimetype
  validation (PDF/DOCX/TXT/JPG/PNG/WebP), text extracted server-side for analysis only and never returned to the client (analyze-file returns analysis + parsed structured resume, no raw text)
  (pdf-parse/mammoth/tesseract.js OCR); parser errors return generic messages.
  Magic-byte sniffing still recommended before public launch at scale.
- AI keys (Phase 6) must stay server-side with per-user rate limits
- No admin audit log yet; dependency scanning + pen test in Phase 9
- Phases 6-8: role checks on employer/admin routes (admin = ADMIN role or
  ADMIN_EMAILS env, never self-registered), ownership scoping on company/
  jobs/applications/mock/challenge, assessment answers never sent to client,
  AI keys server-side only with chat rate limit, employer job-post rate
  limit, change-password revokes other sessions. Employer jobs go live
  immediately (no company verification yet) — admin can deactivate; add
  verification/approval before public launch at scale.
- Not claimed "completely secure" — needs review/testing before launch
