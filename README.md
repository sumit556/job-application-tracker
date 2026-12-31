# Job Application Tracker

I built this to keep track of job applications in one place instead of spreading them across spreadsheets and bookmarks. It started as a browser-only React app that saved everything to `localStorage`, then grew into a full-stack project after I added accounts and a real database.

The repo has two parts: `frontend/` (React 19) and `backend/` (Laravel 13 + PostgreSQL). Each user only sees their own applications.

## Live demo

- **App:** [job-application-tracker-2yl5.onrender.com](https://job-application-tracker-2yl5.onrender.com)
- **API:** [job-application-tracker-api-9re6.onrender.com/api](https://job-application-tracker-api-9re6.onrender.com/api)
- **API health:** [job-application-tracker-api-9re6.onrender.com/up](https://job-application-tracker-api-9re6.onrender.com/up)

The backend runs on Render's free tier, so it may sleep after inactivity. While it wakes, the frontend shows a “Server is waking up...” banner for up to 60 seconds and retries automatically; if it times out, wait a moment and try again.

| Login | Dashboard | Add application |
| :---: | :---: | :---: |
| ![Login](docs/screenshots/login.png) | ![Dashboard](docs/screenshots/dashboard.png) | ![Add application](docs/screenshots/add-job.png) |

## What it does

- Email/password accounts using Laravel Sanctum tokens. The session is restored on refresh through `/api/me`, and logout revokes the token.
- Every application belongs to a user. Trying to read or change another user's record returns `404`.
- Add, edit and delete applications, with a confirmation dialog before deleting.
- Track company, title, status (`Applied`, `Interview`, `Offer`, `Rejected`), applied date, optional follow-up date, location, work mode, salary, posting URL, source, tags and notes.
- Search by company or title, filter by status/source/tag, and sort by date or company. This runs in the browser over the loaded list.
- Overview cards with status counts, response rate, offer rate, in-progress count and a small status bar.
- Follow-up reminders for overdue, due-today, and upcoming (next 7 days) dates, plus an optional browser notification for due follow-ups when reminders are enabled.
- Activity timeline for each application (status changes and notes edits), written on the backend.
- Duplicate warning when the same company and title already exist in your list.
- JSON export/import. Import checks the file first and asks before replacing existing data.
- Delete shows a toast with Undo.
- Light/dark theme saved in `localStorage`.
- Posting links only open for `http`/`https` URLs.
- Protected routes for `/`, `/add` and `/edit/:id`; after logging in you go back to the page you originally asked for.
- Automatic backend wake handling: before API requests, the frontend waits for the API to become ready, showing a “Server is waking up...” banner for up to 60 seconds.

Not in the app right now: CSV import/export, server-side bulk import/export endpoints, password reset, email verification, account settings, trend charts, attachments and shared workspaces.

## Tech stack

Frontend: React 19, React Router 7, Create React App 5 (`react-scripts`), plain CSS with custom properties in `src/App.css`, and Context API (`AuthContext`) for auth state. Tests use Jest and React Testing Library. Only the auth token (`job-application-tracker-token`) and theme preference are kept in `localStorage`; applications come from the API.

Backend: PHP 8.3+ (8.4 locally), Laravel 13, Laravel Sanctum 4, PostgreSQL (18 locally), PHPUnit 12 and Laravel Pint.

Deployment: Render Static Site for the frontend, Render Docker Web Service for the API, and Neon PostgreSQL for the production database.

## How it works

```text
Browser (React SPA, http://localhost:3000)
  -> AuthContext (user + loading; restores session via GET /api/me)
  -> ProtectedRoute (redirects unauthenticated users to /login)
  -> Pages:
       /          Dashboard   -> stats, reminders, filters, list, delete/undo, JSON export/import
       /add       AddJob      -> JobForm -> POST /api/jobs
       /edit/:id  EditJob     -> JobForm -> GET /api/jobs/{id}, PUT /api/jobs/{id}
       /login     Login       -> POST /api/login
       /register  Register    -> POST /api/register
  -> src/api/client.js (base URL, Bearer token, JSON parsing, error handling, readiness probe + wake retry)
  -> src/api/auth.js, src/api/jobs.js

HTTP/JSON with Authorization: Bearer <token>
  -> Laravel routes/api.php (throttle middleware on auth routes, auth:sanctum on protected routes)
  -> Controllers: Api\AuthController, Api\JobController
  -> Form Requests: RegisterRequest, LoginRequest, JobRequest (Store/Update)
  -> Models: User (HasApiTokens), Job (table: job_applications), JobActivity
  -> API Resources: UserResource, JobResource, JobActivityResource
  -> PostgreSQL database (job_tracker locally; Neon in production)
       users, job_applications, job_activities, personal_access_tokens, ...
```

`client.js` checks readiness with an unauthenticated `GET /api/me` request; a `401` JSON response means the API is awake. While the API is unavailable it polls every 2 seconds for up to 60 seconds and shows the waking banner. Readiness is cached for 5 minutes. Mutations wait for readiness before being sent; failed `GET` requests are retried once.

### Auth flow

1. `POST /api/register` or `POST /api/login` returns `{ user, token }`. The client stores the token in `localStorage` under `job-application-tracker-token`.
2. Protected requests send `Authorization: Bearer <token>`.
3. On refresh, `AuthContext` calls `GET /api/me` if a token exists. A `401` clears the token, and the `loading` state avoids a redirect flicker while the check is running.
4. `POST /api/logout` deletes the current token on the server. The client still clears the local token in a `finally` block even if that request fails.
5. The React route guard is only for UX. Actual authorization is enforced by `auth:sanctum` and owner-scoped queries in Laravel.

### API notes

- JSON uses camelCase (`appliedDate`, `followUpDate`, `workMode`, `jobUrl`, `activity`), while PostgreSQL columns are snake_case (`applied_date`, etc.). Mapping happens in `JobRequest::jobAttributes()` on input and `JobResource` on output.
- Single resources are wrapped in `{ "data": ... }` by Laravel API Resources; the frontend API layer unwraps `.data`.
- Validation errors return `422` with `{ message, errors }`. The client turns that into an `Error` with `message`, `status` and `errors`.
- Tags are trimmed, de-duplicated case-insensitively, and stored as `jsonb`.

### API routes

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/register` | Public (throttled: 6/min per IP) | Create account; returns `{ user, token }` (201) |
| `POST` | `/api/login` | Public (throttled: 6/min per IP) | Login; returns `{ user, token }` (401 on bad credentials) |
| `POST` | `/api/logout` | Bearer | Delete current token (204) |
| `GET` | `/api/me` | Bearer | Current user `{ user }` |
| `GET` | `/api/jobs` | Bearer | List the user's applications with activity (applied date desc) |
| `POST` | `/api/jobs` | Bearer | Create an application; logs the first activity (201) |
| `GET` | `/api/jobs/{id}` | Bearer | Show one owned application (404 otherwise) |
| `PUT` / `PATCH` | `/api/jobs/{id}` | Bearer | Update application; logs status/notes changes |
| `DELETE` | `/api/jobs/{id}` | Bearer | Delete application and its activity (204) |

`register` requires `name`, a unique `email`, and `password` (min 8 characters, confirmed via `password_confirmation`). `login` requires `email` and `password`.

Example application payload:

```json
{
  "company": "Acme",
  "title": "Frontend Developer",
  "status": "Applied",
  "appliedDate": "2026-12-29",
  "followUpDate": "2027-01-05",
  "location": "Kathmandu",
  "workMode": "Remote",
  "salary": "$5,000",
  "jobUrl": "https://example.com/jobs/1",
  "source": "LinkedIn",
  "tags": ["React", "Remote"],
  "notes": "Referred by Sam."
}
```

- Required: `company`, `title`, `appliedDate` (`YYYY-MM-DD`).
- `status` is one of `Applied`, `Interview`, `Offer`, `Rejected` (defaults to `Applied`).
- `workMode` is `On-site`, `Hybrid`, `Remote`, or empty.
- `jobUrl` must be an `http`/`https` URL, or empty.
- `followUpDate` is `YYYY-MM-DD` or empty/null.

### Database

`users`: id, name, email (unique), password (hashed), `email_verified_at`, `remember_token`, timestamps. Laravel's default `password_reset_tokens` and `sessions` tables are also present but unused; API auth uses Sanctum tokens.

`job_applications` (the `Job` model overrides the table name because Laravel's queue migration already uses `jobs`):

| Column | Type | Notes |
| --- | --- | --- |
| `id` | bigserial PK | |
| `user_id` | FK -> `users.id` | cascade delete |
| `company`, `title` | varchar | required |
| `status` | varchar(20) | default `Applied` |
| `applied_date` | date | required |
| `follow_up_date` | date nullable | |
| `location`, `salary`, `source` | varchar nullable | |
| `work_mode` | varchar(20) nullable | |
| `job_url` | text nullable | |
| `tags` | jsonb | default `[]` |
| `notes` | text nullable | |
| `created_at`, `updated_at` | timestamps | |

Indexes on `(user_id, status)` and `(user_id, company)`.

`job_activities`: id, `job_id` FK -> `job_applications.id` (cascade delete), `message`, timestamps. `created_at` is exposed as `at` in the API.

`personal_access_tokens`: Sanctum tokens, hashed and tied to a user.

## Project layout

```text
frontend/
  src/
    api/          client.js, auth.js, jobs.js
    components/   Header, JobForm, JobList, JobToolbar, StatsOverview,
                  FollowUpReminders, DataControls, ConfirmDialog, Toast,
                  ProtectedRoute, StatusBadge, ApiStatusBanner
    context/      AuthContext.js
    pages/        Dashboard, AddJob, EditJob, Login, Register
    utils/        dates.js, storage.js, theme.js
    constants.js  Statuses, work modes, source and tag suggestions
    App.js, App.css, index.js, App.test.js, setupTests.js
  public/
  .env.example

backend/
  Dockerfile                Render Docker deployment
  .dockerignore             Docker build exclusions
  app/
    Http/Controllers/Api/   AuthController.php, JobController.php
    Http/Requests/          JobRequest, StoreJobRequest, UpdateJobRequest,
                            LoginRequest, RegisterRequest
    Http/Resources/         UserResource, JobResource, JobActivityResource
    Models/                 User, Job, JobActivity
  database/migrations/      users, cache, queue, tokens, job_applications, job_activities
  database/factories/       UserFactory.php
  routes/api.php            API routes; register/login have throttle middleware
  config/cors.php           allowed origin from FRONTEND_URL
  tests/Feature/            AuthTest.php, JobTest.php
  .env.example

docs/screenshots/
README.md
```

`Job` maps to `job_applications` because Laravel's default queue migration already creates a `jobs` table. `utils/storage.js` is only used for `normalizeJobs()` during JSON import; applications themselves are not stored in the browser anymore. The default queue `jobs` table exists but isn't used because queueing and background reminders aren't implemented.

## Running it locally

You'll need PHP 8.3+ with `pdo_pgsql` and `pgsql`, Composer 2, PostgreSQL running locally, and Node.js 20+ with npm (required by React Router 7). The commands below use PowerShell, so adjust them slightly for bash if needed.

### 1. Database

```powershell
psql -U postgres -h 127.0.0.1 -c "CREATE DATABASE job_tracker;"
```

### 2. Backend

```powershell
cd backend
composer install
copy .env.example .env
php artisan key:generate
```

Set your local database details in `backend/.env`. The example file already has the PostgreSQL block:

```dotenv
APP_URL=http://localhost:8000
FRONTEND_URL=http://localhost:3000

DB_CONNECTION=pgsql
DB_HOST=127.0.0.1
DB_PORT=5432
DB_DATABASE=job_tracker
DB_USERNAME=postgres
DB_PASSWORD=your_postgres_password
```

Then create the tables and start the API:

```powershell
php artisan migrate
php artisan serve
```

The API runs at `http://localhost:8000/api`. CORS only allows the origin in `FRONTEND_URL`, which defaults to `http://localhost:3000`.

### 3. Frontend

In a second terminal:

```powershell
cd frontend
npm install
copy .env.example .env
npm start
```

`frontend/.env` just contains:

```dotenv
REACT_APP_API_URL=http://localhost:8000/api
```

Open `http://localhost:3000`. `npm run dev` also works as an alias for `npm start`, and `npm run build` creates the production build in `frontend/build/`.

Make sure the Laravel API is running on `http://localhost:8000` before using the frontend. If it is stopped, the frontend shows the waking banner while it probes `/api/me` and times out after 60 seconds; start `php artisan serve`, then retry or reload.

Both `.env` files are gitignored. See [Deployment](#deployment) for the hosted setup.

## Deployment

- **Frontend:** Render Static Site from `frontend/` (`npm ci && npm run build`, publish `build`, rewrite `/*` → `/index.html`).
- **Backend:** Render Docker Web Service using `backend/Dockerfile`.
- **Database:** Neon PostgreSQL.

Set these environment variables in the Render dashboard; never commit real `.env` values:

| Service | Variable | Value |
| --- | --- | --- |
| Frontend | `REACT_APP_API_URL` | `https://job-application-tracker-api-9re6.onrender.com/api` |
| Frontend | `NODE_VERSION` | `20` |
| Backend | `APP_ENV` | `production` |
| Backend | `APP_DEBUG` | `false` |
| Backend | `APP_KEY` | Generated with `php artisan key:generate --show` |
| Backend | `APP_URL` | `https://job-application-tracker-api-9re6.onrender.com` |
| Backend | `FRONTEND_URL` | `https://job-application-tracker-2yl5.onrender.com` |
| Backend | `LOG_CHANNEL` | `stderr` |
| Backend | `LOG_LEVEL` | `info` |
| Backend | `DB_CONNECTION` | `pgsql` |
| Backend | `DB_URL` | Neon PostgreSQL connection string with `sslmode=require` |
| Backend | `DB_SSLMODE` | `require` |
| Backend | `SESSION_DRIVER` | `cookie` |
| Backend | `CACHE_STORE` | `database` |
| Backend | `QUEUE_CONNECTION` | `sync` |

The backend container runs pending migrations before serving on Render's `PORT`. CORS allows only the configured `FRONTEND_URL`, and API auth uses Bearer tokens rather than cookies. Because Create React App embeds `REACT_APP_*` variables at build time, redeploy the static site after changing `REACT_APP_API_URL`.

Render free web services sleep after 15 minutes without inbound traffic and take about a minute to wake. The frontend handles this with the readiness probe and waking banner described above; mutations are sent only after the API is ready, while failed `GET` requests are retried. Logout does not wait for the backend to wake. Upgrading the backend to an always-on paid instance removes this delay.

### Where data is stored

- **Neon PostgreSQL:** persistent production data in `users`, `job_applications`, `job_activities`, `personal_access_tokens`, and Laravel support tables. Redeploying or restarting the Render backend does not erase this data.
- **Render backend:** runs the Docker container with `DB_URL` pointing to Neon. Its container filesystem is temporary and does not hold persistent application data; configuration and secrets live in Render environment variables.
- **Browser `localStorage`:** only the login token (`job-application-tracker-token`) and theme preference (`job-application-tracker-theme`). Clearing browser storage removes the local login and resets the theme, but the account and jobs remain in Neon.
- **Render Static Site:** serves only the compiled React build and stores no user data.
- **JSON export/import:** export downloads a file to the user's computer; import sends those records through the API and replaces the signed-in user's applications in Neon.

Local development uses the separate local `job_tracker` PostgreSQL database, so local data is not shared with the hosted app.

## Tests

Backend:

```powershell
cd backend
php artisan test --compact
vendor\bin\pint --test
```

`php artisan test` currently runs 17 tests: 16 feature tests in `tests/Feature/AuthTest.php` and `JobTest.php`, plus Laravel's default unit test. They cover registration/login/logout, rate limiting on auth routes (`429` after 6 tries), validation, CRUD, per-user isolation (`404` for another user's job), activity logging and cascade deletes. Tests use in-memory SQLite from `phpunit.xml`; local and production use PostgreSQL. Pint checks code style.

Frontend:

```powershell
cd frontend
npm test -- --watchAll=false
npm run build
```

`src/App.test.js` has 14 Jest/React Testing Library tests. They render the app inside `AuthProvider` and mock `api/auth` and `api/jobs`. Coverage includes login/register/logout and expired sessions, protected-route redirects (including returning to the original page after login), list/search, create/edit/delete with Undo, JSON import (valid and invalid), and the load-error retry state. The production build compiles with no ESLint warnings. Wake/retry behavior in `src/api/client.js` is not yet covered by automated tests; it can be checked by stopping and starting the backend locally.

## Security and trade-offs

- Passwords go through Laravel's `hashed` cast and are never returned by `UserResource`. Sanctum tokens are stored hashed in `personal_access_tokens`, and logout deletes the current token.
- Login and registration are limited to 6 requests per minute per IP, with separate buckets for each endpoint. Over the limit returns `429` with `Retry-After` and `X-RateLimit-*` headers. If you put this behind a reverse proxy or load balancer, configure trusted proxies so Laravel sees the real client IP.
- Job queries go through `$request->user()->jobs()`, so ownership is enforced in the query itself. Validation runs in Form Requests, and `jobUrl` only accepts `http`/`https`.
- CORS is restricted to `FRONTEND_URL`. `supports_credentials` is false because auth uses Bearer tokens, not cookies.
- Tokens live in `localStorage`, which JavaScript can read, so XSS could expose them. `httpOnly` cookies would be safer against XSS but need CSRF protection and same-site setup. I kept Bearer tokens to keep the SPA/API split simple.
- JSON import deletes the current applications and creates the imported ones one request at a time, so it isn't atomic. If one request fails, the dashboard reloads from the server and shows an error. Imported jobs also get fresh activity entries, and Undo after delete creates a new row with a new id and timeline. Proper fixes would be a transactional bulk endpoint and soft deletes with a restore endpoint.
- CSV isn't supported, only JSON.
- Filtering, sorting and stats run client-side, which is fine for a personal list but would need pagination/server-side filtering at larger sizes.
- Follow-up reminders only work while the dashboard is open. There's no background scheduler or email reminder yet.
- Old applications saved by the first localStorage-only version under `job-application-tracker` aren't migrated automatically. That would need a one-time import helper.
- Activity tracking logs application creation, status changes, and notes changes. Salary is free text, IDs are auto-incrementing, and notifications/reminders are browser-only.
- Password reset, email verification, auth CAPTCHA/account lockout, GitHub Actions CI checks and E2E tests aren't set up yet.
- Create React App is deprecated. The app still runs on `react-scripts 5`; if I rebuild it I'd move to Vite + TypeScript.

## Next steps

- Move the frontend to Vite + TypeScript (with Vitest/RTL) and drop CRA.
- Add transactional JSON import and server-side export endpoints, plus optional CSV support.
- Add soft deletes and a restore endpoint so Undo preserves the original row.
- Add a one-time import for legacy `localStorage` applications after login.
- Add password reset, email verification, and stronger abuse protection (CAPTCHA/account lockout).
- Define typed API contracts (OpenAPI or shared types) and add Playwright E2E tests.
- Add GitHub Actions for Pint, backend tests, frontend tests and build, then configure Render to deploy only after CI checks pass.
- Add pagination/server-side filtering and trend charts as the data grows.
- Move reminders to queued background jobs with email notifications.

---

Built by Sumit Nyaichyai.
