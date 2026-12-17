# Campus Event Hub

A web-based campus event discovery and management system with four modules:
**Public**, **Student**, **Staff** and **Admin**.

**Stack:** React (Vite) + Tailwind CSS v4 + React Router + Axios + Lucide · Node.js + Express · PostgreSQL · JWT + bcrypt

## Modules
| Module | What it does |
|---|---|
| Public | Landing page, event search/filters, categories, event details, calendar, Google Calendar link |
| Student | Sign up / login, profile, register for events, cancel, history, ratings |
| Staff | Create / edit own events, submit for approval, see approval status, participants (CSV) |
| Admin | Analytics, event CRUD, approvals, categories, users, registrations (CSV) |

Dark mode is the default; the sun/moon button switches themes and the choice is saved in `localStorage`.

## Event lifecycle (two separate database fields)
- `status` = publication: **draft / published / archived**
- `approval_status` = review: **draft / pending / approved / rejected**

The UI combines them into one label: Draft · Pending Approval · Approved · Published · Rejected · Archived.
Students and visitors see an event only when it is **published AND approved**.

Staff flow: *Save as draft* -> *Submit for approval* (pending) -> admin *Approve* (optionally publishing at the
same time) or *Reject with a reason* -> staff edits and resubmits. Editing an approved event sends it back to pending.
Admin-created events are approved immediately.

## Setup

### 1. Database (PostgreSQL)
Fresh install: `psql -U postgres -f database/schema.sql`

Existing database: run these **in order** (pgAdmin Query Tool or psql). All are safe to re-run and keep your data:
1. `database/migration.sql`
2. `database/migration_v2.sql`
3. `database/migration_v3.sql`   <- new: categories, times/capacity/deadline, feedback, draft approval state

### 2. Backend
```bash
cd backend
cp .env.example .env     # fill in DB_PASSWORD and JWT_SECRET (never commit .env)
npm install
node scripts/createAdmin.js "Admin Name" admin@college.edu YourPassword
npm run dev              # http://localhost:5000
```
Uploaded posters are stored in `backend/uploads/` (git-ignored).

### 3. Frontend
```bash
cd frontend
npm install
npm run dev              # http://localhost:5173
npm run build            # production build
```
Optional `frontend/.env`: `VITE_API_URL=http://localhost:5000`

### Accounts
- Students sign up at `/register`.
- Staff accounts are created by an admin (Admin -> Users).
- Admin accounts: `node scripts/createAdmin.js`.

## Event images
Best: use **Upload image** in the event form (PNG/JPG/WEBP/GIF up to 4 MB, stored on the server).
Pasted links must be **direct image links** (they usually end in `.jpg`/`.png`), not web pages.
Google Drive and Dropbox share links are converted automatically. The form shows
"Image loaded" or an error as soon as you paste a link.

## API (all JSON)
| Method | Route | Access |
|---|---|---|
| GET | `/events` `?search&category&featured&time=upcoming\|past\|all` | public (published + approved only) |
| GET | `/events?scope=all` | admin |
| GET | `/events/mine` | staff, admin |
| GET | `/events/stats` | admin |
| GET | `/events/:id` | public if live; owner/admin otherwise |
| POST | `/events` | staff (draft/pending), admin (approved) |
| PUT / PATCH / DELETE | `/events/:id` | admin, or the staff member who created it (SQL ownership check) |
| PATCH | `/events/:id/approval` `{action, reason?, publish?}` | admin |
| POST | `/events/upload-poster` | staff, admin |
| POST / DELETE | `/events/:id/register` | student |
| GET | `/events/:id/registrations` | owner staff, admin |
| GET / POST | `/events/:id/feedback` | public read / student write |
| GET | `/registrations/mine` | student |
| GET | `/registrations` `?event_id&status` | admin |
| GET | `/categories` | public |
| POST / PATCH / DELETE | `/categories`, `/categories/:id` | admin |
| GET / POST / PATCH / DELETE | `/users`, `/users/:id`, `/users/staff` | admin |
| POST | `/auth/register` (student only), `/auth/login` | public |
| GET / PATCH | `/auth/me`, `/auth/profile`, `/auth/password` | logged in |

Send the token as `Authorization: Bearer <token>` (Postman).

## Project structure
```
backend/   server.js · routes/ (URL -> controller) · controllers/ (business logic) · middleware/auth.js · db/ · scripts/
frontend/src/
  App.jsx  api.js (axios + useApi)  utils.js (session, theme, dates, helpers)  style.css (theme tokens)
  components/  Layout.jsx (navbar, footer, dashboard shell, route guard)  Common.jsx (cards, badges, charts)
  pages/  Home Events EventDetails CalendarView Auth | StudentDashboard | StaffDashboard EventEditor | AdminDashboard AdminEvents AdminPeople
database/  schema.sql + migration*.sql
```
