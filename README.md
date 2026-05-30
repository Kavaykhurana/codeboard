# CodeBoard

CodeBoard is an async collaborative code review platform for developer teams. Authors submit code snippets, assign reviewers, discuss feedback in line-anchored threads, and move each review through a strict lifecycle from draft to approval, change request, or closure.

![CodeBoard dashboard](docs/images/codeboard-dashboard.png)

## Live Deployment

- Frontend: https://codeboard-kavay.netlify.app
- Backend health check: https://backend-production-725e.up.railway.app/health
- GitHub repository: https://github.com/Kavaykhurana/codeboard
- Database: Supabase Postgres project `hezfnwiokndhnkqfnkfw`

## What It Does

- JWT + bcrypt authentication with a Node.js and Express REST API.
- Snippet creation with title, language, description, and Monaco-powered code editor.
- Reviewer assignment by username search.
- Read-only Monaco review panel with line click selection and comment glyphs.
- Inline comment threads with replies and author-only thread resolution.
- Reviewer verdicts: approve or request changes.
- Status FSM: `draft -> submitted -> in_review -> approved | changes_requested | closed`.
- Notification records delivered through Supabase Realtime subscriptions on the frontend.

## Screenshots

| Login | Review Queue |
|---|---|
| ![CodeBoard login](docs/images/codeboard-login.png) | ![CodeBoard dashboard](docs/images/codeboard-dashboard.png) |

| Review Detail | Mobile Queue |
|---|---|
| ![CodeBoard review detail](docs/images/codeboard-review-detail.png) | ![CodeBoard mobile dashboard](docs/images/codeboard-mobile-dashboard.png) |

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite, React Router, CSS Modules, CSS variables |
| Code Editor | `@monaco-editor/react` |
| API Client | Axios |
| Backend | Node.js 20+, Express.js |
| Database | Supabase Postgres, queried from backend with `pg` |
| Realtime | Supabase Realtime through `@supabase/supabase-js` on the frontend |
| Auth | JWT and bcrypt |
| Rate Limiting | `express-rate-limit` |
| Deployment | Railway for backend, Netlify for frontend |

## Project Structure

```text
codeboard/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   │   └── db.js
│   │   ├── middleware/
│   │   │   ├── auth.js
│   │   │   ├── errorHandler.js
│   │   │   └── rateLimiter.js
│   │   ├── routes/
│   │   │   ├── assignments.js
│   │   │   ├── auth.js
│   │   │   ├── comments.js
│   │   │   ├── notifications.js
│   │   │   ├── snippets.js
│   │   │   ├── users.js
│   │   │   └── verdicts.js
│   │   ├── services/
│   │   │   ├── notificationService.js
│   │   │   └── statusService.js
│   │   └── index.js
│   ├── .env.example
│   ├── Procfile
│   ├── package-lock.json
│   └── package.json
├── database/
│   └── schema.sql
├── docs/
│   └── images/
│       ├── codeboard-dashboard.png
│       ├── codeboard-login.png
│       ├── codeboard-mobile-dashboard.png
│       └── codeboard-review-detail.png
├── frontend/
│   ├── public/
│   │   └── _redirects
│   ├── src/
│   │   ├── api/
│   │   ├── components/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── pages/
│   │   ├── utils/
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── netlify.toml
│   ├── package-lock.json
│   ├── package.json
│   └── vite.config.js
├── .gitignore
├── package.json
└── README.md
```

## How It Works

1. A user registers or logs in through the Express API.
2. The backend signs a JWT containing `{ id, username, email }`.
3. The frontend stores the JWT in `localStorage` as `cb_token`.
4. Axios attaches the token as `Authorization: Bearer <token>` on every API request.
5. Authors create snippets in `draft`, then submit them for review.
6. Authors assign reviewers. If the snippet is already submitted, assignment moves it to `in_review`.
7. Reviewers click lines in Monaco and create line-anchored comment threads.
8. Authors reply and resolve root threads.
9. Reviewers submit final verdicts.
10. `evaluateSnippetStatus()` recalculates the snippet status after verdicts.
11. Notification rows are inserted by backend services and consumed by the frontend Supabase Realtime subscription.

## Database

The production schema lives in [database/schema.sql](database/schema.sql). It creates:

- `users`
- `snippets`
- `review_assignments`
- `inline_comments`
- `review_verdicts`
- `notifications`
- `set_updated_at()` trigger function
- Realtime publication setup for `notifications`

Run the schema in Supabase SQL Editor or through the Supabase CLI/MCP before deploying the API.

Security posture:

- Express is the only writer for application tables.
- RLS is enabled on every public table.
- `anon` and `authenticated` table privileges are revoked except `SELECT` on `notifications`, which is needed for Supabase Realtime Postgres Changes.
- Backend-only tables intentionally have no public RLS policies.

## Local Setup

### 1. Install dependencies

```bash
npm run install:all
```

### 2. Configure backend env

Copy the backend example:

```bash
cp backend/.env.example backend/.env
```

Set:

```env
# Use the Supabase Supavisor session pooler on IPv4-only hosts like Railway.
DATABASE_URL=postgresql://postgres.[project-ref]:[password]@[pooler-host]:5432/postgres
JWT_SECRET=replace_with_a_random_secret_at_least_32_chars
PORT=4000
FRONTEND_URL=http://localhost:5173
```

### 3. Configure frontend env

Copy the frontend example:

```bash
cp frontend/.env.example frontend/.env
```

Set:

```env
VITE_API_URL=http://localhost:4000
VITE_SUPABASE_URL=https://[project-ref].supabase.co
VITE_SUPABASE_ANON_KEY=your_supabase_publishable_or_anon_key
```

### 4. Run the API

```bash
npm run dev --prefix backend
```

The API runs on `http://localhost:4000`.

### 5. Run the frontend

```bash
npm run dev --prefix frontend
```

The app runs on `http://localhost:5173`.

## API Overview

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/auth/register` | Create an account and return JWT |
| `POST` | `/auth/login` | Authenticate and return JWT |
| `GET` | `/users/search?q=` | Search reviewers |
| `GET` | `/snippets?type=mine` | List authored snippets |
| `GET` | `/snippets?type=assigned` | List assigned snippets |
| `POST` | `/snippets` | Create snippet |
| `GET` | `/snippets/:id` | Get snippet details, reviewers, verdicts |
| `PATCH` | `/snippets/:id/status` | Submit or close review |
| `POST` | `/snippets/:id/assignments` | Assign reviewer |
| `DELETE` | `/snippets/:id/assignments/:reviewer_id` | Remove reviewer |
| `GET` | `/snippets/:id/comments` | Get inline comments |
| `POST` | `/snippets/:id/comments` | Add root comment or reply |
| `PATCH` | `/snippets/:id/comments/:commentId/resolve` | Resolve root thread |
| `POST` | `/snippets/:id/verdict` | Submit reviewer verdict |
| `GET` | `/notifications` | Get last 30 notifications |
| `PATCH` | `/notifications/read-all` | Mark all notifications read |
| `PATCH` | `/notifications/:id/read` | Mark one notification read |
| `GET` | `/health` | API health check |

## Deployment

### Backend on Railway

Deploy the `backend/` folder as a Node service.

Required Railway variables:

```env
DATABASE_URL=postgresql://postgres.[project-ref]:[password]@[pooler-host]:5432/postgres
JWT_SECRET=replace_with_a_random_secret_at_least_32_chars
FRONTEND_URL=https://your-netlify-site.netlify.app
PORT=4000
```

Railway runs:

```bash
npm start
```

### Frontend on Netlify

Deploy the `frontend/` folder.

Build settings:

```text
Build command: npm run build
Publish directory: dist
```

Required Netlify variables:

```env
VITE_API_URL=https://your-railway-backend-url
VITE_SUPABASE_URL=https://[project-ref].supabase.co
VITE_SUPABASE_ANON_KEY=your_supabase_publishable_or_anon_key
```

React Router is handled by both [frontend/netlify.toml](frontend/netlify.toml) and [frontend/public/_redirects](frontend/public/_redirects).

## Validation

The current codebase has been checked with:

```bash
npm run build --prefix frontend
npm audit --prefix frontend
npm audit --prefix backend
node --check backend/src/index.js
curl https://backend-production-725e.up.railway.app/health
```

Rendered QA used the local Vite app with representative API data and captured the screenshots in `docs/images`. Production QA also verified the Railway health endpoint, Netlify routing, CORS from the Netlify origin, and a deployed frontend login flow against the live backend.

## Notes

- The backend intentionally uses `pg` instead of Supabase JS, matching the project plan.
- The frontend Supabase client is used only for Realtime notifications.
- Do not expose Supabase service-role keys in the frontend.
- `JWT_SECRET` must be different from the Supabase anon or publishable key.
