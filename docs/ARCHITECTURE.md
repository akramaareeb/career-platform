# Architecture (Phase 1)

## Product

Free career platform for IT freshers (BCA/BTech/MCA, self-taught developers).
Roles supported: Frontend, Backend, Full Stack, Java, Python, React, Node.js,
Software Engineer, QA Tester, Data Analyst. Revenue later from employer
partnerships/services; fresher core stays free. No guaranteed-job claims.

## System

```
Browser (React SPA)
  │  HttpOnly cookies + CSRF header, JSON /api/v1
Express API (Node)
  ├── Auth (JWT access 15m + refresh 7d, session-id revocation)
  ├── Profile / onboarding
  ├── Resume, Jobs, Roadmap
  ├── Interview bank/mock, Mentor/readiness, Challenge, Assessments
  ├── Employer portal, Admin panel, Notifications
  └── AI service layer (Gemini/Groq/AI_* key server-side only; honest
      not-configured state, rule-based features work without it)
MongoDB (Mongoose)        Email: Brevo HTTP API (optional, skip-with-warning)
```

Production: one Express service serves API + built client (free Render tier),
MongoDB Atlas free cluster. Same-origin cookies keep CSRF/CORS simple.

## Design system

Deep navy `#172B4D`, muted teal `#287C78`, warm white `#F8F9F7`, charcoal
`#242B33`, slate `#687482`, soft orange accent `#E9A15B`, border `#E5E9E7`.
Inter/Manrope. Human SaaS look: no purple gradients, no glassmorphism,
small radius, natural shadows, meaningful icons only.

## Folder structure

`client/` React app (components, pages, context, services, routes, styles) ·
`server/` Express API (config, controllers, models, routes, middleware,
services, validators, utils, tests) · `docs/` planning and audit docs.

## Auth design

- bcrypt password hashing, generic login errors, 5-attempt lockout (15 min)
- Access + refresh JWTs in HttpOnly cookies; refresh sessions stored hashed
  with a session id also embedded in the access token, so logout/revocation
  takes effect immediately
- Refresh rotation with reuse detection (unknown token revokes all sessions)
- CSRF double-submit (readable cookie + `x-csrf-token` header, timing-safe)
- Roles USER / EMPLOYER / ADMIN; self-registration can never create ADMIN
- Forgot/reset: hashed single-use token, 30 min, anti-enumeration response,
  all sessions revoked on reset; email optional (Brevo) with skip-warning
- Email verification token (24 h) issued at registration
