# Deploy Career Platform — 100% free (Render + MongoDB Atlas)

One free Render web service serves everything: the API at `/api/v1` and
the built React site on the same URL. Database is a free Atlas M0 cluster.
**No card is needed at any step. Never choose a paid plan.**

## 1. MongoDB Atlas (free M0)

1. Create a free account at mongodb.com/cloud/atlas (no card).
2. Create a **free M0** cluster (512 MB). Pick a region near India
   (e.g. Mumbai `ap-south-1` if offered).
3. Database Access → add a database user with a strong password
   (save it in a password manager, never in git/chat).
4. Network Access → allow access from anywhere (`0.0.0.0/0`) — Render
   free has no fixed outgoing IP. The database password still protects it.
5. Connect → Drivers → copy the `mongodb+srv://...` connection string.
   Put your DB password in it and add the database name, e.g.
   `mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/career_platform?retryWrites=true&w=majority`

## 2. GitHub repo (owner: Akrama)

Push this folder to a new GitHub repo under **Akrama's GitHub account**
(the project owner). Render and Atlas should also be under Akrama's
accounts; he logs in/authorises, and is logged out again afterwards. `.gitignore` already excludes
`.env`, `node_modules`, `dist`, `*.traineddata`, logs — **never commit
`server/.env` or any key.**

## 3. Render (free web service)

1. Create a free account at render.com (no card for free services).
2. New → Blueprint → connect the GitHub repo. Render reads `render.yaml`
   (Docker, **plan: free**, health check `/api/v1/health`).
   - Or manually: New → Web Service → Docker → plan **Free**.
3. Set the environment variables below in the Render dashboard
   (Environment tab). Values live only there — never in git.
4. Deploy. First build takes a few minutes.

### Environment variables (names only)

| Variable | Required | What to put |
|---|---|---|
| `NODE_ENV` | yes | `production` (already in render.yaml) |
| `MONGODB_URI` | yes | Atlas connection string from step 1 |
| `JWT_ACCESS_SECRET` | yes | Random 64-char string (generate fresh) |
| `JWT_REFRESH_SECRET` | yes | A different random 64-char string |
| `BREVO_API_KEY` | yes for signup OTP | This project's own Brevo key |
| `MAIL_FROM` | yes for signup OTP | Verified Brevo sender email |
| `GEMINI_API_KEY` | optional | Free Gemini key for AI Mentor chat |
| `ADMIN_EMAILS` | optional | Comma-separated admin emails |
| `CLIENT_URLS` | optional | Your Render URL, e.g. `https://career-platform.onrender.com` (same-origin works without it; set it anyway) |

`PORT` is injected by Render automatically — do not set it.
Optional extras (defaults fine): `JWT_ACCESS_EXPIRES_IN`,
`JWT_REFRESH_EXPIRES_IN`, `GEMINI_MODEL`, `GROQ_API_KEY`, `GROQ_MODEL`,
`AI_API_KEY`, `AI_PROVIDER`, `AI_BASE_URL`, `AI_MODEL`.

Generate JWT secrets locally, e.g.:
`node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`
(run twice, use different values, paste only into Render).

## 4. Verify

1. Open `https://<your-service>.onrender.com` — homepage loads.
2. Open `/api/v1/health` — returns `{"success":true,"status":"ok",...}`.
3. Register a test account — OTP email should arrive (Brevo).
4. Log in, open Resume/Mentor pages, refresh on a deep link
   (e.g. `/login`) — page must still load (SPA fallback).

## Free limits (expected, not errors)

- **Render free sleeps** after ~15 min idle; first visit then takes
  ~50 seconds to wake. Normal for free.
- **Atlas M0 = 512 MB** storage, shared CPU. Plenty for freshers' data;
  resume files are processed in memory, never stored.
- Brevo/Gemini free tiers have daily quotas; if OTP/AI quota ends,
  the site shows an honest error instead of faking success.
