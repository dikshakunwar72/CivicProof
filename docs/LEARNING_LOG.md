# CivicProof: Learning Log

A record of every step taken to build CivicProof: what we did, the commands we ran, the files we created, and why.
It is updated after each step and becomes the basis for the full walkthrough once the project is finished.

---

## Step 0: Environment check and the big picture

**Tools already installed:** Python 3.14.6, pip, Node.js v24.18.0, npm 11.16.0, Git 2.55.0, VS Code, PostgreSQL 18.4 (running as a Windows service).
**Known gap:** `psql` is not on PATH yet (it lives in `C:\Program Files\PostgreSQL\18\bin`).

**How the parts connect:**

```
React + TypeScript + Tailwind (frontend, built and run by Vite)
        │  HTTP requests sent by Axios, carrying a JWT token
        ▼
Django REST Framework (backend API, Python)
        │                     │
        ▼                     ▼
   PostgreSQL            Cloudinary
 (structured data)    (photos; the DB stores only the URL)
```

- The frontend and backend are **two separate programs**.
- React never touches the database directly. It asks Django over HTTP.
- Django never draws UI. It returns **JSON**.
- **JWT** is the "ID card" sent with each request, so Django knows who the user is and what role they have.

---

## Step 1: Project structure and Git

**Commands:**
| Command | Purpose |
|---|---|
| `mkdir backend` / `mkdir frontend` | One folder per program (monorepo) |
| `git init` | Start tracking the project with Git (creates the hidden `.git/` folder) |
| `git branch -M main` | Rename `master` to `main` to match GitHub's default |
| `git add .gitignore` | Stage the file for the next snapshot |
| `git commit -m "..."` | Save the snapshot (commit `3bc85eb`) |
| `git remote add origin <url>` | Save the GitHub address under the nickname `origin` |
| `git push -u origin main` | Upload to GitHub; `-u` remembers the link so later a plain `git push` works |

**File: `.gitignore`**: patterns Git ignores. It keeps out:
- secrets (`.env`), which must never be public
- generated folders (`venv/`, `node_modules/`, `dist/`, `__pycache__/`), which can be recreated

**Concepts:** commit = snapshot; staging area = "what goes into the next snapshot"; remote = the online copy (GitHub), which Vercel and Render deploy from.

Repo: https://github.com/dikshakunwar72/CivicProof

---

## Step 2: Python virtual environment

**Command:** `python -m venv backend\venv`
**Activate (each new terminal):** `.\backend\venv\Scripts\Activate.ps1`, after which `(venv)` appears in the prompt. Leave it with `deactivate`.

**Why:** a venv is a private Python just for this project. Its packages don't mix with other projects, and we can list exactly what the project needs (for deployment). `venv/` is in `.gitignore`, so each computer creates its own.

---

## Step 3: Install Django and create the project

**Commands:**
| Command | Purpose |
|---|---|
| `pip install django` | Installed Django 6.1.4 (plus its dependencies asgiref, sqlparse, tzdata) |
| `django-admin startproject config .` | Created the project skeleton in `backend/` (`.` = here, no extra folder) |
| `python manage.py check` | Checked the project for problems: no issues |
| `python manage.py runserver` | Started the dev server at http://127.0.0.1:8000 (rocket page ✅) |

**Files created:**
| File | Role |
|---|---|
| `manage.py` | Command tool for the project (runserver, migrate, startapp, …) |
| `config/settings.py` | All configuration: database, installed apps, security |
| `config/urls.py` | URL "address book": which URL goes to which code |
| `config/wsgi.py` | Entry point for production servers (Render) |
| `config/asgi.py` | Async entry point (not used) |
| `config/__init__.py` | Marks the folder as a Python package |

**Concepts:**
- Naming the settings folder `config` makes its job obvious (otherwise it would be `civicproof/civicproof/`).
- **Project vs app:** the *project* (`config/`) is the whole site, and there is only one. *Apps* are feature areas with their own models, views and URLs. Planned apps: `accounts` (users, roles), `issues` (issues, images, timeline), `verification` (evidence, citizen verify/dispute).
- `runserver` is for development only, never production.

**Lesson learned:** `runserver` silently created `db.sqlite3` (Django's default database file), and `git add .` committed it.
Fix: `git rm --cached backend/db.sqlite3` (stops tracking it but keeps the file) and add `db.sqlite3` to `.gitignore`.
Takeaway: check `git status` before committing, so you know what `git add .` is about to include.

---

## Step 4: Connect Django to PostgreSQL

**Packages installed:**
| Package | Purpose |
|---|---|
| `psycopg[binary]` 3.3 | The driver that lets Python talk to PostgreSQL |
| `python-dotenv` 1.2 | Loads values from a `.env` file into environment variables |

**`requirements.txt`**: created with `pip freeze > requirements.txt`. It lists exact package versions, so another computer (or Render) can run `pip install -r requirements.txt` and get the same set.
Re-run `pip freeze` every time a package is installed.

**Changes in `config/settings.py`:**
- `load_dotenv(BASE_DIR / '.env')` reads `backend/.env` at startup
- `SECRET_KEY`, `DEBUG`, `ALLOWED_HOSTS` come from environment variables, not hard-coded
- `DATABASES` switched from SQLite to PostgreSQL (`django.db.backends.postgresql`), with name/user/password/host/port from `.env`
- `TIME_ZONE = 'Asia/Kathmandu'`

**Env files:**
| File | In Git? | Purpose |
|---|---|---|
| `backend/.env.example` | Yes | Template with fake values: shows which settings are needed |
| `backend/.env` | **No** | Real secrets: newly generated `SECRET_KEY` and DB password |

Because the old secret key was pushed to GitHub in Step 3, a new one was generated for `.env`, which makes the leaked one useless.

**Resetting a forgotten PostgreSQL password:**
1. `pg_hba.conf` (in `C:\Program Files\PostgreSQL\18\data`) controls how clients log in: `scram-sha-256` = password required, `trust` = no password.
2. Back it up, temporarily switch the rules to `trust`, and get PostgreSQL to reload its config.
3. Set a new password safely with `psql -U postgres -h localhost -c "\password postgres"` (prompts with hidden input, keeps the password out of history).
4. Restore the original file, reload, and **check** that password-less login is rejected.
Note: Windows services and `C:\Program Files` need an Administrator terminal ("Run as administrator").

**Creating the database:** `createdb.exe -U postgres civicproof` (PostgreSQL = the building, a database = one room per project).

**Migrations (concept):**
```
models.py ──makemigrations──▶ migration files ──migrate──▶ tables in PostgreSQL
```
- `showmigrations` lists them: `[ ]` not applied, `[X]` applied. Running it proved Django can connect to the DB.
- **We did not run `migrate` yet, on purpose:** Django recommends defining a **custom User model before the first migrate**. Switching later breaks every table that references users. CivicProof's users need `role` and `phone`, so the `accounts` app comes first.

---

## Step 5: The `accounts` app and a custom User model

**Command:** `python manage.py startapp accounts` created the app's skeleton:
| File | Role |
|---|---|
| `models.py` | Data structures (become database tables) |
| `admin.py` | What appears in the Django admin panel |
| `views.py` | Request handlers (API endpoints later) |
| `apps.py` | App configuration |
| `tests.py` | Automated tests |
| `migrations/` | Generated migration files for this app |

**`accounts/models.py`**: `class User(AbstractUser)`
- **Inheritance:** `AbstractUser` already gives username, names, email, hashed password, is_staff/is_superuser/is_active, date_joined, last_login. We only add our own fields.
- `role`: a `CharField` with `TextChoices` (`citizen` / `authority` / `admin`), defaulting to citizen. Each choice has a stored value (`'citizen'`) and a human label (`'Citizen'`); `get_role_display()` returns the label.
- `email`: redefined with `unique=True` (no two accounts share an email).
- `phone`: optional (`blank=True`).
- `__str__`: how a user is shown as text (e.g. in the admin: `ram (Citizen)`).

**`accounts/admin.py`**: registers User in the admin panel by extending Django's `UserAdmin` (keeps password hashing and the forms). It adds role/phone to the forms, plus list columns and filters.

**`config/settings.py`**:
- added `'accounts'` to `INSTALLED_APPS` (Django ignores apps not listed there)
- `AUTH_USER_MODEL = 'accounts.User'` tells Django to use our User everywhere instead of the built-in one

**First migrations:**
- `python manage.py makemigrations accounts` → wrote `accounts/migrations/0001_initial.py` ("Create model User")
- `python manage.py migrate` → ran every pending migration (Django's built-in apps + ours) and created the tables in PostgreSQL
- Migration files **are committed to Git**: they are the history of the database structure, and Render runs the same ones on deploy.

**Superuser:** `python manage.py createsuperuser` creates an account that can log in to the admin panel at http://127.0.0.1:8000/admin/.
`is_superuser` (Django's admin power) is separate from our `role` field (CivicProof's business role), so the superuser's role is set to Administrator by hand in the admin panel.

**Changing the role:** either in the admin (Users → click the username → scroll to the "CivicProof" section → Role → Save;
direct link `http://127.0.0.1:8000/admin/accounts/user/1/change/`), or with the **Django ORM**:
```powershell
python manage.py shell -c "from accounts.models import User; User.objects.filter(username='admin').update(role='admin')"
```
- `manage.py shell` = Python with the project loaded
- `User.objects` = the manager (gateway to the table); `.filter(...)` finds rows; `.update(...)` saves changes
- The ORM turns Python into SQL: `UPDATE accounts_user SET role='admin' WHERE username='admin';`

---

## Step 6: Django REST Framework + JWT login

**Packages:**
| Package | Purpose |
|---|---|
| `djangorestframework` 3.18 | Tools for building JSON APIs on top of Django |
| `djangorestframework-simplejwt` 5.5 | Creates and checks JWT tokens |
| `django-cors-headers` 4.9 | Lets the React app (another address) call the API from the browser |

**Concept: how JWT login works**
```
1. POST /api/auth/login/ {username, password}
2. Django checks the password → returns { access, refresh }
3. Frontend sends every request with the header:  Authorization: Bearer <access>
4. Django verifies the token's signature (made with SECRET_KEY) → knows who the user is
5. Access token expires after 30 min → POST /api/auth/refresh/ {refresh} → new access token (refresh lasts 7 days)
```
- A JWT has three parts, `header.payload.signature`. The payload is **readable by anyone** (base64, not encrypted), so never put secrets in it.
  It **can't be changed**, though: editing it breaks the signature. Our payload carries `user_id`, `username`, `role`, `exp` (expiry).
- The server doesn't store sessions: the token itself proves identity ("stateless").

**Concept: CORS.** Browsers block a page at one address (React, `localhost:5173`) from calling an API at another (`localhost:8000`)
unless the API says it's allowed. `CORS_ALLOWED_ORIGINS` is that list. `CorsMiddleware` must be first in `MIDDLEWARE`.

**`settings.py` additions:**
- `INSTALLED_APPS`: `rest_framework`, `corsheaders`
- `REST_FRAMEWORK`: JWT is the authentication method; default permission `IsAuthenticatedOrReadOnly` (anyone can read, you must be logged in to change things; this suits a public issue feed)
- `SIMPLE_JWT`: access 30 min, refresh 7 days, update `last_login` on login
- `CORS_ALLOWED_ORIGINS` from `.env` (default `http://localhost:5173`, Vite's dev address)

**The three API layers (the DRF pattern used for every feature):**
| Layer | File | Job |
|---|---|---|
| Serializer | `accounts/serializers.py` | Converts model ⇄ JSON and **validates** input |
| View | `accounts/views.py` | Handles the request: who may call it, which serializer, what to return |
| URL | `accounts/urls.py` + `config/urls.py` | Maps an address to a view |

**Serializers:**
- `UserSerializer`: user → JSON; `role` is read-only (users can't promote themselves); never includes the password
- `RegisterSerializer`: `password` is `write_only` and checked by Django's password validators; `create()` uses `create_user()` (which **hashes** the password) and always sets `role=citizen`
- `CivicProofTokenSerializer`: adds `username` and `role` to the JWT payload

**Views (generic class-based views):**
- `RegisterView(CreateAPIView)` with `AllowAny`
- `LoginView(TokenObtainPairView)` using our token serializer
- `MeView(RetrieveUpdateAPIView)` with `IsAuthenticated`; `get_object()` returns `request.user`

**Endpoints:**
| Method | URL | Who | Does |
|---|---|---|---|
| POST | `/api/auth/register/` | anyone | create a citizen account |
| POST | `/api/auth/login/` | anyone | get access + refresh tokens |
| POST | `/api/auth/refresh/` | holder of refresh token | get a new access token |
| GET/PATCH | `/api/auth/me/` | logged-in user | view / edit own profile |

`include('accounts.urls')` in `config/urls.py` plugs the app's URLs in under `api/auth/`.

**Test results (DRF's `APIClient`):**
1. Register → **201 Created**. Sending `"role": "admin"` was **ignored**: the account became a citizen ✅
2. Weak password `123` → **400 Bad Request** with three clear error messages ✅
3. `/me/` without a token → **401 Unauthorized** ✅
4. Login → **200** with `access` + `refresh`; the payload contains `username` and `role` ✅
5. `/me/` with `Authorization: Bearer <token>` → **200** with the profile ✅

HTTP status codes to remember: 200 OK, 201 Created, 400 bad input, 401 not logged in, 403 logged in but not allowed, 404 not found.

---

## Step 7a: The `issues` app: data models

**Command:** `python manage.py startapp issues`, then `'issues'` added to `INSTALLED_APPS`.

**Models (`issues/models.py`):**
| Model | Purpose | Key fields |
|---|---|---|
| `Department` | Who fixes things (Roads, Water…) | name, municipality, contact email/phone; unique per municipality |
| `Issue` | The citizen's report | title, description, category, status, latitude, longitude, area, reporter, department, assigned_to, created_at, updated_at |
| `IssueImage` | Photos of the report | issue, image_url (Cloudinary URL), uploaded_by, uploaded_at |
| `IssueUpdate` | One timeline event | issue, old_status, new_status, note, updated_by, created_at |

**Status lifecycle:**
```
submitted → under_review → assigned → in_progress → awaiting_verification ─┬─ verified (citizen confirms)
                                                                           └─ disputed (citizen says not fixed) → back to in_progress
(any early stage can also go to → rejected, e.g. spam/duplicate)
```
`awaiting_verification` ("the authority says it's fixed") is kept separate from `verified` ("citizens confirm it's fixed"). That separation is CivicProof's core idea.

**Field types used:**
- `CharField` (short text, needs `max_length`), `TextField` (long text), `EmailField`, `URLField`
- `DecimalField(max_digits=9, decimal_places=6)` for GPS: exact decimals, ~10 cm precision (floats can round oddly)
- `DateTimeField(auto_now_add=True)` set once on creation; `auto_now=True` updated on every save
- `choices=` with `TextChoices` restricts a field to a fixed list

**Relationships: `ForeignKey` (many-to-one):** many issues → one reporter, many images → one issue.
- `settings.AUTH_USER_MODEL` refers to our User without importing it directly (the recommended way)
- `related_name` names the reverse direction: `user.reported_issues.all()`, `issue.images.all()`, `issue.updates.all()`
- `on_delete` says what happens when the referenced row is deleted:
  - `CASCADE`: delete these too (images/updates disappear with their issue)
  - `PROTECT`: refuse the delete (can't delete a user who reported issues; that would erase public history)
  - `SET_NULL`: keep the row and blank the link (department deleted → issue becomes unassigned); needs `null=True`
- `null=True` = the database may store NULL; `blank=True` = forms/validation allow empty

**`Meta` options:** `ordering` (default sort: issues newest first, timeline oldest first), `constraints` (database-level rules).

**Model logic:**
- `case_id` is a `@property`: a computed value, not a DB column. `pk=42` → `CP-00042`.
- `change_status(new_status, user, note)`: the **only** way to change status. It saves the new status **and** creates an `IssueUpdate`
  inside `transaction.atomic()` (both happen, or neither does). That's how the blueprint's rule is enforced: *never overwrite status and lose history*.

**Design decision:** the blueprint lists a separate `Assignment` model. Instead, `Issue` has `department` and `assigned_to` fields
(the *current* assignment), and each assignment is recorded as a timeline event with a note. Same information, one fewer table.

**Admin (`issues/admin.py`):**
- `list_display`, `list_filter`, `search_fields` make the admin lists useful
- **Inlines** show images and the timeline *inside* the issue page
- The timeline inline is **read-only** (no add/edit/delete), and `status` is read-only on the issue, so history can't be tampered with in the admin

**Migrations:** `makemigrations issues` → `0001_initial.py` (4 models) → `migrate` ✅

**Test (run inside a transaction, then rolled back so nothing is left behind):** created issue `CP-00001` and walked it through
submitted → assigned → in_progress → awaiting_verification → disputed. All 4 timeline events were recorded with who and why ✅
Side note: PostgreSQL ID counters (sequences) do **not** roll back, so the next real issue will get `CP-00002`. That's normal; IDs only need to be unique.

---

## Step 7b: The issues API

**Files:** `issues/serializers.py`, `issues/views.py`, `issues/urls.py`; `config/urls.py` gained `path('api/issues/', include('issues.urls'))`.

**Endpoints:**
| Method | URL | Who | Does |
|---|---|---|---|
| GET | `/api/issues/` | anyone | public feed (newest first) |
| GET | `/api/issues/?category=road&status=in_progress,disputed&area=ward 5&search=drain` | anyone | filtered feed |
| GET | `/api/issues/CP-00042/` (or `/api/issues/42/`) | anyone | case page with photos and timeline |
| POST | `/api/issues/` | logged in | report an issue |
| PUT/PATCH/DELETE | `/api/issues/<id>/` | nobody | **405 Method Not Allowed**, on purpose: status only changes through the authority workflow, so the timeline is always recorded |

**Concept: ViewSet + Router**
- A **ViewSet** groups related actions (list, retrieve, create, …) for one model into one class.
- We built ours from **mixins** (`ListModelMixin`, `RetrieveModelMixin`, `CreateModelMixin` + `GenericViewSet`), so it has exactly the actions we want and no update/delete.
- A **Router** (`DefaultRouter`) writes the URL patterns for a ViewSet automatically.
- `self.action` tells you which action is running (`'list'`, `'retrieve'`, `'create'`), and `get_serializer_class()` uses it to pick a serializer.

**Several serializers for one model** (each screen gets what it needs):
| Serializer | Used for | Contains |
|---|---|---|
| `IssueListSerializer` | feed and map pins | compact: case_id, title, labels, location, thumbnail |
| `IssueDetailSerializer` | case page | everything in list + description, department, assigned_to, images, `timeline` |
| `IssueCreateSerializer` | reporting | **only** the fields a citizen may set: title, description, category, lat/lng, area |

Serializer techniques used:
- `source='get_status_display'` gives the human label ("In progress") next to the stored value (`in_progress`)
- `source='reporter.username'` follows a ForeignKey
- `SerializerMethodField` + `get_thumbnail()` computes a value
- **Nested serializers**: `IssueUpdateSerializer(source='updates', many=True)` puts the timeline inside the issue JSON
- `validate_latitude()` / `validate_longitude()` are **field validators**, here restricted to a bounding box around Nepal
- `create()` uses `request.user` as the reporter and writes the **first timeline event** ("Issue reported") in the same transaction
- `to_representation()` makes the create response return the full case page

**Security by design:** the client can't set `status`, `reporter`, `department`… Those fields simply aren't in the create serializer, so they're ignored if sent.

**Filtering** in `get_queryset()` via `request.query_params`:
- `category=` exact match; `status=a,b` → `status__in`; `area=` → `area__icontains` (case-insensitive "contains")
- `search=` → `Q(title__icontains=…) | Q(description__icontains=…)`: `Q` objects let you combine conditions with OR (`|`)
- the walrus operator `:=` assigns and tests in one line: `if area := params.get('area'):`

**Concept: the N+1 query problem.** Showing 100 issues with their reporter name could cost 1 + 100 queries (one per reporter).
- `select_related('reporter', ...)` = SQL JOIN for ForeignKeys (one-to-one direction)
- `prefetch_related('images', 'updates__updated_by')` = one extra query per relation for "many" sides
- Result: the feed takes **4 queries total, however many issues there are**.

**Case-ID lookup:** `lookup_value_regex = r'(?:CP-)?\d+'` lets the URL accept `CP-00042` or `42`; `get_object()` strips the `CP-` prefix and returns 404 if not found.

**Tests (inside a rolled-back transaction):**
1. Report without login → 401 ✅
2. Location in London → 400 "Location must be inside Nepal." ✅
3. Valid report, also sending `"status": "verified"` → 201, `CP-00002`, status **submitted** (the hack was ignored), timeline has "Issue reported" ✅
4. Public feed → 200, 3 issues in 4 queries ✅
5–7. Filters by category, area, search → correct results ✅
8–9. Case page by `CP-00002` and by `2` → 200 ✅
10. Unknown case → 404 ✅
11. PUT → 405 ✅

**Not done yet:** photo upload (comes with the Cloudinary step) and status changes by authorities (the authority workflow step).

---

## Step 8: Frontend setup (React + Vite + TypeScript + Tailwind) and the first screens

**Creating the project:**
```powershell
npm create vite@latest frontend -- --template react-ts --no-interactive   # scaffold React + TypeScript
cd frontend
npm install                                                               # install what package.json lists
npm install tailwindcss @tailwindcss/vite axios react-router lucide-react
```
Versions: React 19, Vite 8, TypeScript 7, Tailwind 4, React Router 8, Axios 1, Lucide.

**Concept: npm vs pip.** Same idea, different language:
| Python | JavaScript |
|---|---|
| `pip install x` | `npm install x` |
| `requirements.txt` | `package.json` (what you asked for) + `package-lock.json` (exact versions of everything) |
| `venv/` | `node_modules/` (never committed) |
| `python manage.py runserver` | `npm run dev` (scripts are defined in `package.json` → `"scripts"`) |

**Concept: what Vite does.** Browsers can't run TypeScript or JSX directly. Vite translates them on the fly during development
(`npm run dev`, with instant reload on save = HMR) and bundles everything into plain, optimised files for production (`npm run build` → `dist/`).
`npm run build` also runs `tsc`, the TypeScript type checker, so type errors stop the build.

**Tailwind v4 setup:** `tailwindcss()` added to `plugins` in `vite.config.ts`, and `@import "tailwindcss";` in `src/index.css`.
- Utility classes go straight on elements: `className="rounded-lg bg-white p-4 text-sm"`
- `@theme { --color-brand-600: … }` defines our own colour names → `bg-brand-600`, `text-brand-700`
- Tailwind only generates CSS for class names it **finds written in the code**, so class names must be complete strings (see `STATUS_STYLES`), never built like `` `bg-${color}-50` ``
- Responsive prefixes: `sm:` `lg:` apply from that screen width up (mobile-first)

**Frontend environment variables:** `frontend/.env.local` → `VITE_API_URL=http://127.0.0.1:8000/api`.
Only variables starting with `VITE_` reach the browser code (`import.meta.env.VITE_API_URL`). **Everything in the frontend is public**, so never put secrets there.
`*.local` is in Vite's `.gitignore`; `.env.example` is the committed template.

**Folder structure (`frontend/src/`):**
| Path | Purpose |
|---|---|
| `main.tsx` | Entry point: mounts `<App/>` inside `<BrowserRouter>` into `<div id="root">` |
| `App.tsx` | Route table: URL → page |
| `types.ts` | TypeScript interfaces matching the API's JSON (`IssueSummary`, `IssueDetail`, `TimelineEvent`…) |
| `api/client.ts` | One shared Axios instance (`baseURL`) + `errorMessage()` turning errors into readable text |
| `api/issues.ts` | `listIssues(filters)`, `getIssue(caseId)`: the only place that knows the issue URLs |
| `lib/labels.ts` | Category/status lists, status colours, date formatting |
| `lib/hooks.ts` | Custom hooks `useApi` and `useDebounced` |
| `components/` | Reusable pieces: `Layout`, `StatusBadge`, `Loading`/`ErrorBox`/`Empty` |
| `pages/` | Whole screens: `IssueFeedPage`, `IssueDetailPage`, `NotFoundPage` |

**Concept: TypeScript interfaces mirror the serializers.** `IssueDetail extends IssueSummary` just like `IssueDetailSerializer(IssueListSerializer)`.
Union types (`type Status = 'submitted' | 'in_progress' | …`) mean a typo like `'in-progress'` becomes a compile error.
Decimals arrive as **strings** (`"27.683420"`), because DRF keeps them exact.

**Concept: React Router (declarative mode).**
- `<BrowserRouter>` watches the address bar; `<Routes>`/`<Route path=… element=…>` pick the page
- A **layout route** (`<Route element={<Layout/>}>` with child routes) wraps every page in the header/footer; the child page appears where `Layout` renders `<Outlet/>`
- `index` = the parent's own URL (`/`); `path="issues/:caseId"` → `useParams()` gives `{ caseId: 'CP-00003' }`; `path="*"` = anything else (404)
- `<Link to=…>` navigates **without reloading the page** (that's what makes it a single-page app); `<NavLink>` also knows if it's active

**Concept: components, props, state, effects.**
- Component = function returning JSX; **props** = its inputs (`<StatusBadge status=… label=…/>`), typed with an `interface Props`
- **State** (`useState`) = data that, when changed, re-renders the component (e.g. `filters`)
- **Effect** (`useEffect`) = sync with something outside React (the API, a timer). Its cleanup function runs before the next effect / on unmount.
- Lists: `issues.map(issue => <li key={issue.id}>…)`, where `key` lets React track items

**Custom hooks (`lib/hooks.ts`):**
- `useApi(key, fetcher)` → `{ data, error, loading, reload }`. Refetches when `key` changes. `loading` is **derived** (stored result's key ≠ current key) instead of set by hand.
  This also fixed a linter warning about calling `setState` synchronously inside an effect. A `cancelled` flag ignores slow, outdated responses (race conditions).
- `useDebounced(value, 250)` waits until typing pauses before searching (one request instead of one per keystroke).

**Every data screen handles 4 states:** loading → error (with "Try again") → empty → data.

**Screens built:**
- **Issue feed (`/`)**: search box, category and status filters, cards with case ID, status badge, category, area, date
- **Case page (`/issues/CP-00003`)**: description, photos, location, reporter, responsible department, and the **public timeline** (who changed what, when, and why)
- **404 page**

**Demo data: a custom management command.** `backend/issues/management/commands/seed_demo.py` (the `management/` and `commands/` folders need `__init__.py`).
- `python manage.py seed_demo` creates 4 Bharatpur departments, 3 demo users and 6 issues at different stages (one disputed, one verified, …), using `change_status()` so timelines are real
- It is **idempotent**: running it twice doesn't duplicate data; `--reset` recreates the demo issues
- `get_or_create()` = fetch if it exists, else create; `set_password()` hashes passwords
- Demo logins (password `CivicProof@2026`): `citizen1`, `citizen2` (citizens), `officer` (authority)

**End-to-end check (both servers running):**
- `GET /api/issues/` with `Origin: http://localhost:5173` → 200, 6 issues, header `Access-Control-Allow-Origin: http://localhost:5173` ✅
- Same request from `Origin: http://evil.example` → **no** CORS header, so the browser would block it ✅
- `npm run build` (type check + bundle) and `npm run lint` (oxlint) → clean ✅

**Running the app from now on (two terminals):**
```powershell
# Terminal 1: backend
cd backend; .\venv\Scripts\Activate.ps1; python manage.py runserver
# Terminal 2: frontend
cd frontend; npm run dev        # → http://localhost:5173
```

**Gotcha: "Found another Vite dev process for this project".** Only one program can listen on a port, and Vite 8 also
refuses to start a second dev server for the same project. The servers Claude had left running in the background were still holding them, so they were stopped.
Find who holds a port: `Get-NetTCPConnection -LocalPort 5173 -State Listen | Select-Object OwningProcess` (PID = process ID).

---

## Step 9: Login and sign-up in the frontend

**New files:**
| File | Purpose |
|---|---|
| `api/auth.ts` | `login()`, `register()`, `fetchMe()` |
| `api/client.ts` | now also stores tokens and has two **interceptors** |
| `auth/AuthContext.ts` | the context + `useAuth()` hook |
| `auth/AuthProvider.tsx` | holds the logged-in user and provides login/register/logout |
| `auth/RequireAuth.tsx` | wrapper that sends logged-out users to `/login` (optionally checks role) |
| `components/Form.tsx` | shared `Field`, `FormError`, button/input styles |
| `pages/LoginPage.tsx`, `pages/RegisterPage.tsx` | the forms |

**Where tokens live:** `localStorage` (keys `civicproof.access`, `civicproof.refresh`), so you stay logged in after a reload.
Trade-off: any script on the page could read them, so the app must never inject untrusted HTML. React escapes text by default, which protects against this.

**Concept: Axios interceptors** are functions that run on *every* request/response.
1. **Request interceptor:** adds `Authorization: Bearer <access>` automatically, so pages never deal with tokens.
2. **Response interceptor:** on **401** (access token expired after 30 min):
   - call `/auth/refresh/` with the refresh token → new access token
   - **repeat the original request** (`_retried` flag prevents infinite loops)
   - parallel 401s share **one** refresh promise (`refreshing ??= …`)
   - if refresh fails (refresh token expired after 7 days) → clear tokens → `onSessionExpired()` logs the user out
   - login/register calls are skipped (a 401 there just means a wrong password)
   - the refresh call uses plain `axios`, not `api`, so it doesn't trigger the interceptors itself

**Concept: React Context.** Data many components need (the current user) without passing props through every level.
- `createContext()` creates it, `<AuthContext value={…}>` provides it (React 19 syntax), and `use(AuthContext)` reads it (wrapped in `useAuth()`)
- `<AuthProvider>` wraps `<App/>` in `main.tsx`, so every page can call `useAuth()`
- On page load, if a token is saved, `fetchMe()` restores the user (`checking` is true meanwhile)
- `useCallback` / `useMemo` keep functions/objects stable between renders, so consumers don't re-render needlessly
- Context and hook live in a `.ts` file, the component in a `.tsx` file (fast refresh works best when component files export only components)

**Login flow:** `login()` → save tokens → `fetchMe()` → `setUser()` → navigate back to where the user came from (`location.state.from`, set by `RequireAuth`).
**Register flow:** `register()` → automatically `login()` with the same credentials.

**Forms in React (controlled inputs):** `value={state}` + `onChange={e => setState(e.target.value)}`.
- `e.preventDefault()` in `onSubmit` stops the browser's full-page submit
- One handler for many fields: `setForm(f => ({ ...f, [e.target.name]: e.target.value }))`
- `submitting` state disables the button and shows a spinner (prevents double submits)
- `autoComplete` attributes let password managers fill the forms; `<label htmlFor>` links labels to inputs (accessibility)
- Backend validation messages (weak password, username taken) are shown via `errorMessage()`

**`RequireAuth` (route guard):** `<Navigate to="/login" state={{ from }} />` if logged out; a permission message if the role doesn't match.
⚠️ It only **hides** screens. Real security is the **backend's** permission checks, because anyone can call the API directly.

**Header:** shows "Log in / Sign up" when logged out; name + role badge + "Log out" when logged in.
The login page lists the demo accounts for judges.

**Tests:** build + lint clean ✅. Backend: refresh with a valid token → 200 new `access`; with garbage → 401; the new access token works on `/me/` ✅

---

## Step 10: Reporting an issue: map (Leaflet + OpenStreetMap) and photos (Cloudinary)

### Backend: photo upload endpoint
**Packages:** `cloudinary` 1.48 (Cloudinary's Python SDK), `pillow` 13 (image library; Django's `ImageField` uses it to check a file really is an image).

**Concept: why uploads go through Django.** Uploading to Cloudinary needs the **API secret**. Secrets must never reach the browser,
so the browser sends the file to Django, Django checks it and forwards it to Cloudinary, and the database stores **only the URL**.
```
Browser ──multipart file──▶ Django (checks: logged in? owner? real image? size?) ──▶ Cloudinary ──▶ https URL ──▶ IssueImage row
```

**Configuration:** three lines in `backend/.env` (from console.cloudinary.com → ⚙️ Settings → **API Keys**):
```
CLOUDINARY_CLOUD_NAME=brnafinv
CLOUDINARY_API_KEY=<15-digit number>
CLOUDINARY_API_SECRET=<hidden; click the eye icon to reveal, may ask for a password/email code>
```
`configure_cloudinary()` also accepts the single combined form `CLOUDINARY_URL=cloudinary://<key>:<secret>@<cloud>`.
The three-line form was added because building the combined URL by hand was confusing (the console shows it with
`<your_api_key>` placeholders that must be replaced, including the `< >`).

**Troubleshooting `401 - unknown api_key`:** the key doesn't match the cloud name (usually a mis-copied digit, or the wrong cloud).
Re-copy the key with the 📋 button and check "Cloud name" on the same page.
Connection test: `cloudinary.api.ping()` → `{'status': 'ok'}`.
**Real end-to-end upload** through `POST /api/issues/<id>/images/` → 201, URL `https://res.cloudinary.com/brnafinv/image/upload/…/civicproof/issues/….jpg` ✅
(test image then removed with `cloudinary.uploader.destroy(public_id)`).

**`issues/uploads.py`:**
- `validate_image()`: max 8 MB; JPEG/PNG/WebP only
- `upload_image(file, folder)`: uploads to `civicproof/<folder>`, shrinks to max 1600×1600 (`crop: 'limit'` never enlarges), stores as JPEG, returns `secure_url` (https)
- `UploadUnavailable` (HTTP **503**): a clear error if `CLOUDINARY_URL` isn't set, instead of a crash
- Cloudinary errors are turned into a normal API error

**Endpoint: a custom ViewSet action.**
```python
@action(detail=True, methods=['post'], parser_classes=[MultiPartParser], permission_classes=[IsAuthenticated])
def images(self, request, pk=None): ...
```
- `@action(detail=True)` adds an extra URL to one object: `POST /api/issues/CP-00042/images/`; the router creates it automatically
- `MultiPartParser` accepts `multipart/form-data` (files can't be sent as JSON)
- Rules: must be logged in (401), must be **the reporter** (403 `PermissionDenied`), max 5 photos per issue (400)
- `ImageUploadSerializer` with `serializers.ImageField(validators=[validate_image])`: Pillow opens the file, so a text file renamed `.jpg` is rejected

**Tests (Cloudinary mocked with `unittest.mock.patch`, so no real upload or account was needed):**
1. not logged in → 401 ✅  2. not the reporter → 403 ✅  3. fake image → 400 "Upload a valid image" ✅
4. no `CLOUDINARY_URL` → 503 with a clear message ✅  5. success → 201, URL saved, folder `civicproof/issues`, appears as the feed thumbnail ✅
**Mocking** = temporarily replacing a real function with a fake one in a test, so tests don't depend on outside services.

### Frontend: report form
**Packages:** `leaflet` 1.9 (the map engine), `react-leaflet` 5 (React components for Leaflet), `@types/leaflet` (TypeScript types, dev only).

**Concept: map tiles.** The map is made of 256×256 px images ("tiles") for each zoom level, downloaded from
`https://tile.openstreetmap.org/{z}/{x}/{y}.png`. OpenStreetMap is free but **requires the attribution** ("© OpenStreetMap contributors").
Leaflet needs its own CSS (`leaflet/dist/leaflet.css`), or the tiles appear scrambled.

**`components/LocationPicker.tsx`:**
- `<MapContainer center zoom maxBounds>` + `<TileLayer url attribution>`: the map, kept inside Nepal (`NEPAL_BOUNDS`), centred on Bharatpur
- `useMapEvents({ click })` in a small child component: map hooks only work **inside** `<MapContainer>`
- `<CircleMarker>`: the red pin (drawn as a vector, so no marker image files are needed; Leaflet's default icon images break with bundlers)
- `ref={setMap}` gives the Leaflet map object, used for `map.flyTo()`
- **"Use my location"**: `navigator.geolocation.getCurrentPosition()` (browser GPS API; the user must allow it; it only works on `localhost` or https)
- Shared constants moved to `lib/map.ts` (fixes the "fast refresh only works when a file only exports components" lint warning)

**`components/PhotoPicker.tsx`:**
- A hidden `<input type="file" multiple accept=…>` opened by a styled button (`inputRef.current?.click()`)
- Previews: `URL.createObjectURL(file)` makes a temporary local URL; `URL.revokeObjectURL()` frees it when removed
- URLs are created in the **event handler**, not in `useMemo` + effect cleanup: in development, React StrictMode runs effects twice, which would revoke them too early
- Client-side checks (size/type/max 5) for instant feedback; the backend checks again (never trust the client)

**`pages/ReportIssuePage.tsx`: the submit sequence:**
1. `createIssue()` (JSON). Coordinates are sent with `toFixed(6)`, because the backend allows max 6 decimals (more would be a 400 error)
2. upload each photo with `uploadIssueImage()` (`FormData`, where Axios sets the multipart header automatically); a failed photo doesn't lose the report
3. `navigate('/issues/CP-…', { state: { notice } })`: the case page shows a green "Thank you!" banner read from `useLocation().state`
- The button shows progress ("Uploading photo 2 of 3…") and all fields are disabled while submitting

**Routing:** `/report` is wrapped in `<RequireAuth>`; the header has a **Report issue** button (logged-out users go to login, then come back).

**Concept: code splitting with `React.lazy`.** `lazy(() => import('./pages/ReportIssuePage'))` puts that page (and Leaflet) in a
**separate file** that downloads only when the page opens; `<Suspense fallback>` shows a spinner meanwhile.
The build output went from one 500+ kB file (with a size warning) to `index.js` 347 kB + `ReportIssuePage.js` 160 kB.

**Small fix (Step 10):** Tailwind's editor plugin suggested `-left-6.25` instead of the arbitrary value `-left-[25px]`. Tailwind v4 accepts any
multiple of 0.25 on the spacing scale (6.25 × 4 px = 25 px).

---

## Step 11: Authority workflow (blueprint Day 4)

### Backend
**`issues/workflow.py`: the lifecycle rules in ONE place**
```
submitted → under_review → assigned → in_progress → awaiting_verification → verified
    └──────────┴──→ rejected               ↑                    └──→ disputed ─┘ (authority follows up → in_progress)
```
- `AUTHORITY_TRANSITIONS`: a dictionary "from status → allowed next statuses" (a **state machine**)
- Authorities can **never** set `verified` or `disputed` (only citizens can, in the next step), so nobody can mark their own work as verified
- `in_progress → awaiting_verification` happens only by submitting completion evidence (next step)
- `assigned` is reached only through the **assign** action, so we always know *who* is responsible
- `NOTE_REQUIRED = {rejected}`: rejecting needs a public reason
- `allowed_status_changes(issue, user)`: used by the API **and** sent to the frontend, so buttons and rules can never disagree

**`accounts/permissions.py`: `IsAuthorityStaff`**, a custom DRF permission class: `has_permission()` returns True only for role authority/admin.
Logged-out → 401, logged-in citizen → 403.

**New endpoints:**
| Method | URL | Who | Body / effect |
|---|---|---|---|
| POST | `/api/issues/<id>/status/` | authority | `{status, note}`: validated against the state machine → `change_status()` → timeline event |
| POST | `/api/issues/<id>/assign/` | authority | `{department, assigned_to?, note}`: sets responsibility; `submitted/under_review → assigned`; otherwise logs a "reassigned" event without changing status |
| GET | `/api/issues/stats/` | anyone | `{total, by_status: {...}}` counts (same filters as the feed) |
| GET | `/api/departments/` | anyone | departments list (read-only ViewSet) |
| GET | `/api/auth/staff/` | authority | staff who can be assigned |
| GET | `/api/issues/?department=<id>&assigned_to=me` | | new feed filters |

**Techniques:**
- `@action(detail=True, url_path='status')` on a method named `change_status` (a method named `status` would shadow DRF's `status` module and confuse readers)
- **Serializer context**: `StatusChangeSerializer(data=..., context={'issue': issue, 'request': request})` lets `validate()` check the rules against the current issue and user
- `PrimaryKeyRelatedField(queryset=...)` turns an id into an object, and the queryset limits valid choices (only active staff can be assigned)
- `SerializerMethodField`s `available_status_changes` and `can_assign` depend on **who is asking** (`self.context['request'].user`)
- `_case_page()` returns the refreshed full issue after every action, so the frontend updates without another request
- **Aggregation**: `.values('status').annotate(count=Count('id'))` → SQL `GROUP BY status`. `.order_by()` clears default ordering so grouping works.
  `prefetch_related` can't be combined with `.values()`, so filters were moved into `filter_issues()` and reused.
- The feed's list serializer now includes `department` and `updated_at` (for the dashboard table)

**Automated tests: `issues/tests.py` (Django test framework).** Run with `python manage.py test`.
- Django creates a separate **empty test database**, runs the tests, then deletes it; real data is never touched
- `APITestCase` + `self.client.force_authenticate(user)`; `setUpTestData` (once per class) vs `setUp` (before each test)
- 11 tests: citizen → 403, anonymous → 401, staff list authority-only, full flow writes 3 timeline events in order,
  can't skip steps (400), authority can't set verified (400), reject needs a note, reassigning in-progress keeps status but logs an event,
  can't assign a closed case, available actions differ by role, stats counts → **all pass** ✅

### Frontend
- `api/authority.ts`: `changeStatus`, `assignIssue`, `listDepartments`, `listStaff`, `getStats`
- `useApi` gained **`mutate(data)`**, which replaces the cached data with what an action returned (instant update, no reload flicker)
- **`components/AuthorityPanel.tsx`** on the case page (staff only):
  - status buttons come from `issue.available_status_changes` (labels in `STATUS_ACTIONS`); pick one → optional/required public note → confirm
  - assign form: department + optional staff member + note; the button says "…and mark as Assigned" when it will change the status
  - `aria-pressed` on toggle buttons (accessibility)
- `IssueDetailPage`: the `useApi` key now includes the user id, because the available actions depend on who is logged in
- **`pages/DashboardPage.tsx`** at `/dashboard` (`RequireAuth roles={['authority','admin']}`):
  - five work queues as tiles/tabs with live counts: Needs review · Active work · **Disputed** · Awaiting citizens · Closed
  - "Only issues assigned to me" (`?assigned_to=me`)
  - a table with case, issue, area, department, status, last update
- Header shows **Dashboard** for authority/admin only

**Reminder:** hiding buttons is UX; the 11 backend tests are what actually enforce the rules.

---

## Step 11b: Nationwide demo data with demo photos

**Goal:** realistic demo content for judges, from **all over Nepal**, not just Bharatpur.

**`issues/demo_images.py`: drawing "photos" with Pillow.**
- `Image.new()` + `ImageDraw` draw simple scenes per category: pothole road, unlit streetlights, plastic-choked drain, dry tap with empty buckets, garbage pile, broken swing/bench
- `random.Random(seed)` = **deterministic randomness**: the same seed always gives the same picture
- A light `GaussianBlur` softens the hard edges; a caption bar says **"CivicProof demo image"** + location, so they can't be mistaken for real evidence
- Saved as JPEG bytes in memory (`io.BytesIO`), with no temporary files

**`seed_demo` rewritten:**
| What | Details |
|---|---|
| Accounts | 6 citizens (`citizen1`–`citizen6`) + 4 authority officers (`officer`, `officer2`–`officer4`), password `CivicProof@2026` |
| Cities (15) | Kathmandu, Lalitpur, Bhaktapur, Pokhara, Bharatpur, Biratnagar, Dharan, Itahari, Birgunj, Janakpur, Hetauda, Butwal, Nepalgunj, Birendranagar, Dhangadhi |
| Issues (16) | Every status: submitted, under review, assigned, in progress, awaiting verification, **disputed**, **verified**, rejected |
| Locations | City-centre coordinates + a small random offset (about 1 km) |
| Departments | Created per municipality as needed (`get_or_create(name, municipality)`), e.g. "Pokhara · Electricity & Streetlights" |
| Photos | 1–2 per issue, uploaded to Cloudinary as `civicproof/demo/issue-NN-N` with `overwrite=True`, so re-seeding replaces them instead of piling up |

**Stories:** each issue has a list of steps `(action, note, actor, hours_later)`, built from reusable steps (`REVIEW`, `ASSIGN`, `START`, `CLAIM`).
The steps go through the real `change_status()`, so the timelines follow the same rules as the app.

**Backdating:** `auto_now_add` fields can't be set on create, so afterwards
`IssueUpdate.objects.filter(pk=...).update(created_at=...)` rewrites the times (`.update()` runs SQL directly and skips `auto_now`).
Result: a case reported 18 days ago with events spread over the following days.

**Options:** `--reset` (delete demo issues reported by the demo citizens, and their images/timelines via CASCADE, then recreate),
`--no-photos` (skip Cloudinary). Without Cloudinary keys it still works, just without photos.
Before resetting, the existing issues were listed to make sure no user-created reports would be deleted.

**Small changes:** departments are listed sorted by municipality, and the assign dropdown shows "City · Department". The footer now says "across Nepal".

---

## Step 11c: Real photos instead of drawings

**Request:** demo photos should be **real photographs**, not drawings. `issues/demo_images.py` (the Pillow drawings) was deleted, and the 21 drawn images were removed from Cloudinary (`cloudinary.api.delete_resources_by_prefix('civicproof/demo/issue-')`).

**Source: Wikimedia Commons**, a library of freely licensed media, with many photos taken in Nepal.
- Licences used: **CC0** (no conditions), **CC BY** (credit the author), **CC BY-SA** (credit + share alike). All allow reuse **with credit**.
- Searched through the public **Commons API** (`action=query&generator=categorymembers`), e.g. categories "Waste in Nepal", "Floods in Nepal", "Potholes"
- Hit **HTTP 429 Too Many Requests** (rate limiting) at first, then fixed it with a descriptive `User-Agent`, pauses between requests, and retry-with-backoff
- Downloaded small previews and **looked at each one** before using it. Rejected: wrong subject (birds), a readable car number plate, a close-up of a schoolgirl's face, blurry shots.

**Chosen (15 photos, `issues/demo_photos.py`):** potholes (×4, one with a bus for the highway case), a dark street at night, a fallen streetlight,
**the 2019 Biratnagar flood** (used for the Biratnagar drain case), an open drain, an open sewer, buckets queued for water,
**garbage in Nepal** (×2), **Bagmati and Bishnumati riverbank waste** (Kathmandu), and a **Kathmandu mobile public toilet**.
Plus one "patched pothole" photo kept for the completion-evidence step. Four issues have no photo (realistic: not every report has one).

**Honest credits:** new fields on `IssueImage`, `credit` and `credit_url` (migration `0002`).
Each demo photo stores e.g. *"Illustrative photo: Sandeep Raut / Wikimedia Commons, CC BY-SA 4.0"* with a link to its Commons page.
The case page shows it under the photo (`<figure>` + `<figcaption>`). "Illustrative" makes clear the photo shows the *kind* of problem;
the reports themselves are fictional demo content.

**Seeding photos (`_cloudinary_copy`):**
1. `cloudinary.api.resource('civicproof/demo/<key>')`: if already uploaded, reuse it (no re-download on later runs)
2. otherwise download from Commons (with `User-Agent`, 2 s pause) → upload the bytes to Cloudinary (max 1600 px, JPEG) → save the URL
3. a failed photo prints a warning instead of stopping the seed

Result: 16 issues, **15 real photos, all with credits** ✅; 11 tests pass; build clean.

---

## Step 12: Completion evidence and citizen verification (the core feature)

**Why this matters:** this is what makes CivicProof different. "The authority says it's fixed" and
"citizens confirm it's fixed" are kept **separate**. Officials can post proof, but **only citizens can close a case**.

### The rules (all in `backend/issues/workflow.py`)
```
in_progress --(authority posts evidence: photo + note)--> awaiting_verification
awaiting_verification --(the reporter confirms)--------------> verified
awaiting_verification --(2 other citizens confirm)-----------> verified
awaiting_verification --(any citizen disputes, with reason)---> disputed
disputed --(authority: "Mark work in progress")--> in_progress --> new evidence --> new round of votes
```
- `CONFIRMATIONS_NEEDED = 2`: the **reporter** knows the problem best, so their "yes" alone is enough. Otherwise 2 neighbours must agree.
- A single dispute reopens the case, but it **requires a written reason** (and a fresh photo is encouraged), so the authority knows what to fix.
- `verification_block_reason(issue, user)` returns **why** a user can't answer (not logged in / official / already answered / not waiting), or `None`.
  The API sends this to the frontend, so the UI shows the exact reason instead of a hidden button.

### New models (migration `0003`)
- **`ResolutionEvidence`**: issue, note, image_url (+credit), submitted_by, created_at. **One issue can have several rounds**: each dispute leads to new evidence.
- **`Verification`**: evidence (FK to the *round*), citizen, verdict (`confirmed`/`disputed`), comment, optional image_url, created_at.
  `UniqueConstraint(evidence, citizen)` = **one answer per citizen per round**, enforced by PostgreSQL itself. Because votes belong to a round, everyone can vote again on new evidence.

### New endpoints
| Method | URL | Who | Body |
|---|---|---|---|
| POST | `/api/issues/CP-…/evidence/` | authority | multipart: `image` (required), `note` (≥10 chars) |
| POST | `/api/issues/CP-…/verify/` | citizen | `verdict`, `comment` (required for dispute), `image` (optional) |

- **Upload last:** the photo goes to Cloudinary only after every check passed, so rejected requests leave no stray images.
- `parser_classes=[MultiPartParser, FormParser, JSONParser]` on `verify` accepts a form with a photo *or* plain JSON.
- The case page (`IssueDetailSerializer`) now includes `evidence` (rounds with nested `verifications`), `can_submit_evidence`,
  `verify_blocked_reason`, `confirmations_needed`. `prefetch_related('evidence__verifications__citizen')` keeps it to a few queries.

### Service layer (`issues/services.py`)
`submit_evidence()` and `record_verification()` hold the "what happens next" logic **once**. Both the API views and the demo seed call them,
so demo data follows exactly the same rules as real users. Views check permissions; services record results (in `transaction.atomic()`).

### Tests: 11 new (22 total) ✅
`@mock.patch('issues.views.upload_image', return_value=...)` swaps the real Cloudinary upload for a fake one, so tests run offline and fast.
A tiny real PNG is made in memory with Pillow so `ImageField` validation passes. Tests cover: evidence moves status; citizens can't post evidence;
evidence only while in progress (and **nothing uploaded** when refused); photo required; **authority can never verify (403)**; reporter's
confirmation closes the case; 2 neighbours needed otherwise; no double voting; dispute needs a reason; dispute → rework → new round → verified;
each user is told what they can do.

### Frontend
- `types.ts`: `Verdict`, `Verification`, `ResolutionEvidence`, new `IssueDetail` fields. `api`: `submitEvidence()`, `verifyIssue()` (FormData).
- **`ProofSection`**: "Proof of resolution": **Before** (report photo) and **After** (evidence) side by side, a status banner
  (violet "not closed until citizens confirm: 1 of 2", red "disputed", green "citizens confirmed"), the list of citizen answers
  (👍/👎, "reporter" tag, comment, photo), and earlier disputed rounds in a `<details>` element (built-in open/close, no JavaScript needed).
- **`VerifyPanel`**: "Yes, it's fixed" / "No, still a problem" → comment (required for disputes) + optional photo. If blocked, it shows the backend's reason.
- **`AuthorityPanel`**: new **evidence form** while in progress (1 photo + note). The forms are separated with `divide-y` (a line *between* items).
- **`CreditedPhoto`**: photo + credit caption, reused by report photos, evidence and citizen photos (it was copy-pasted before).
- `PhotoPicker` got `hint` and single-file mode (`multiple={max > 1}`).

### Demo data
Stories can now include `evidence`, `confirm` and `dispute` steps, with photos. Five more real Commons "after" photos were found and checked by eye
(rejected: photos with faces, a race-track drain, a too-distant panorama):
- **Kathmandu potholes** → evidence: hot-mix asphalt repair → **verified by the reporter**
- **Biratnagar drain** → evidence: cleared drain with a new grate → **verified by 2 neighbours**
- **Bharatpur pothole** → evidence: patched pothole → 1 neighbour confirmed, then **the reporter disputed with a photo of the hole still open** → **Disputed**
- **Hetauda riverbank** → evidence: a riverbed cleared by a bulldozer (in Nepal) → **awaiting, 1 of 2 confirmations**

**Try it:** log in as `officer` → open the Bharatpur case → "Mark work in progress" → submit evidence. Then log in as `citizen1` (the reporter) and confirm.
Log in as `officer` on the Hetauda case: you'll see *"Officials cannot verify fixes. Only citizens can."*

---

## Step 13: Public map of all issues

**Goal:** see every report across Nepal at a glance, where problems cluster and which ones are stuck.

### `/map` page (`pages/MapPage.tsx`)
- One **`CircleMarker` per issue**, coloured by status. `STATUS_COLORS` in `lib/labels.ts` holds hex colours, because Leaflet draws
  the pins itself (SVG) and can't use Tailwind classes. The colours match the status badges.
- **Popup** on click: photo, case number, title, status badge, area, "Open case →". react-leaflet renders popup content **with React**
  (a portal), so a router `<Link>` works inside it.
- **Legend = filter:** each status chip toggles its pins on/off (`aria-pressed` tells screen readers it's a toggle), with counts. Plus a category dropdown.
- **`useMemo`** recomputes the visible pins and the counts only when the data or filters change, not on every render.
- **`FitToIssues`**: a helper inside `<MapContainer>` that uses the `useMap()` hook and, once data arrives,
  calls `map.fitBounds(...)` so all pins fit on screen. Side effects on an outside library (Leaflet) belong in `useEffect`.
- `maxBounds` + `maxBoundsViscosity` keep the map from drifting away from Nepal.

### Map on each case page (`components/IssueLocationMap.tsx`)
A small map with the issue's pin, plus an "Open in OpenStreetMap" link (useful for crews navigating to the site).
- **`key={issue.case_id}`**: Leaflet reads `center` only once, when the map is created. Going from one case to another reuses the
  component, so the map would stay on the old place. A different `key` makes React build a new map.
- `scrollWheelZoom={false}`: scrolling the page doesn't accidentally zoom the small map.

### Lazy loading, part 2
Both maps are loaded with `React.lazy` + `<Suspense>` (a grey pulsing box while loading). Vite noticed three lazy files share Leaflet,
so it put Leaflet in **one shared `map` chunk** (≈153 kB) that is downloaded once, only when a map is first shown. The main bundle did not grow.

### CSS layers gotcha
Leaflet's CSS (`.leaflet-popup-content p { margin: … }`, `.leaflet-container a { color: … }`) is **un-layered**, while Tailwind v4 puts utilities
in a CSS `@layer`, and un-layered CSS always wins over layered CSS. Fix inside the popup: Tailwind's **important suffix** (`m-0!`, `text-brand-600!`)
and flex `gap` instead of `space-y` margins.

---

## Step 14: Analytics charts (Recharts)

**Goal:** a public `/analytics` page with accountability numbers: workload, speed, and **how often citizens accept officials' "it's fixed" claims**.

### Backend: `GET /api/issues/analytics/` (`issues/analytics.py`)
One endpoint does all the maths, computed from the same public records as the case pages:
- **Totals**: reported, open, verified, awaiting, disputed, rejected.
- **Speed (medians)**: hours from report to the first official action; days from report to a *citizen-verified* fix.
  **Median, not average:** one case that took 6 months would drag an average up and hide how long a *typical* case takes.
- **Claims**: each round of evidence is one "it's fixed" claim. Accepted / disputed / waiting, plus the **acceptance rate** among decided claims.
  `None` (shown as "-") when nothing has been decided yet, because "0%" would be a false statement.
- **By status** (lifecycle order), **by category** and **by place** (largest first; ties alphabetical so the chart doesn't reshuffle; zero categories dropped).
  "Place" is the last part of the reported area ("Ward 10, Chaubiskothi, **Bharatpur**").
- **Weekly**: reported vs verified for the last 6 weeks.
- `collections.Counter` counts things; `statistics.median` gives medians. Plain Python is fine at this size; with millions of rows we'd use SQL aggregation.
- New test (23 total ✅).

### Frontend: Recharts 3.11 (`npm install recharts`)
- Checked the **current docs** first: in Recharts 3.3+ charts size themselves with the `responsive` prop (instead of wrapping in
  `ResponsiveContainer`), and custom tooltips are typed `TooltipContentProps`. TypeScript then caught a type mistake
  (`TooltipContentProps<number, string>` is too narrow: a tooltip must accept every value type), fixed by using the defaults.
- **Chart design rules followed** (a data-visualisation checklist):
  - Headline numbers → **stat tiles**, not one-bar charts.
  - Breakdowns → **horizontal bars in ONE colour**, value at the tip. Colouring bars by size would repeat what length already shows.
  - Trend → **2 lines** in a **validated colour-blind-safe pair** (blue `#257de0` + orange `#f47230`, checked with a palette validator script
    against our white cards). Orange is low-contrast on white, so it **must** come with a legend and a table view.
  - Thin bars (16px), 4px rounded end, square at the baseline; 2px lines; dots with a 2px white ring; hairline solid gridlines.
  - **Text never uses the series colour** (legend text is grey; the coloured line beside it carries identity).
  - **Every chart has a "View as table" twin** (`<details>`), so no value depends on colour or hover.
  - Tooltip: value in bold first, name second, a short coloured line as the key; hovering anywhere on a bar's row or a week works.
- Shared pieces: `lib/chartTheme.ts` (colours and sizes in one place), `components/Charts.tsx` (`ChartCard`, `ChartTooltip`, `RankedBars`).
- **Lazy-loaded** like the maps: Recharts (~456 kB) downloads only when someone opens Analytics.

### Looking at the result
Took a screenshot with **headless Microsoft Edge** (`msedge --headless --screenshot`) and checked it by eye. It found two problems the code checks missed:
coloured legend text, and grid cards stretching to equal height (big empty gap). Fixed with a legend `formatter` and `items-start`.

---

## Step 15: Polish (phones, home page, details)

**Approach: measure first, then fix.** Instead of guessing, every page was screenshotted at **phone size (390 px)** and desktop size, and the
script measured `document.documentElement.scrollWidth`: if a page is wider than the screen, people can scroll sideways (a classic mobile bug).

### Tooling lessons (worth remembering)
- Desktop Edge has a **minimum window width (~500 px)**, so `--window-size=390,…` silently lays the page out wider and crops it. Wrong tool.
- Real phone testing = **device emulation**. Used **Playwright** (`playwright-core`, installed in a scratch folder, *not* in the project)
  driving the already-installed Edge (`channel: 'msedge'`) with `viewport: {width: 390}, isMobile: true`.
- **Git Bash path conversion:** arguments that look like Unix paths are rewritten for Windows programs, so `home=/` became
  `home=D:/Program Files/Git/`! That silently broke the first attempts. Fix: `MSYS_NO_PATHCONV=1`.
- Screenshots of logged-in pages: the script logs in through the real API and puts the tokens in `localStorage` before the page loads (`addInitScript`).

### What the screenshots found, and the fixes
1. **Every page was 422 px wide on a 390 px phone.** Cause: the header (6 links + a button) didn't fit.
   Fix: a **responsive header**. On phones (below Tailwind's `md` = 768 px), the logo, a compact "Report" button and a **☰ menu button**.
   The menu lists all links and the account. On desktop, the same one-row header as before.
   - `hidden md:flex` / `md:hidden` show one version or the other by screen width.
   - Accessibility: `aria-expanded` (is the menu open?), `aria-controls` (which element it opens), `aria-label` ("Open menu"/"Close menu").
   - Each link closes the menu on click, so it doesn't stay open on the next page.
   - Re-measured: **all pages exactly 390 px** ✅
2. **Dashboard table too cramped on phones** (one word per line). Fix: on phones, show a **card per case**; on `md`+, the full table.
3. **Home page didn't explain the idea.** Added an introduction section: "Report it. Track it. Verify it.", one sentence on what makes
   CivicProof different ("only citizens can confirm it"), live numbers from `/api/issues/stats/`, two buttons (Report / See the map),
   and the 3 steps. Stacks on phones, one row on desktop.
4. **Browser tab titles:** a `usePageTitle()` hook sets `document.title` per page (e.g. "CP-00059: Dangerous pothole… · CivicProof").
   Changing something outside React (the document) is what `useEffect` is for.
5. Feed cards: `loading="lazy"` on photos (downloaded only as they scroll into view) and a clearer "No photo with this report" placeholder.
   (Side effect: full-page screenshots show lazy photos far down the page as blank, because the screenshot never scrolls. That isn't a bug.)

---

## Step 15b: Visual redesign (on a separate branch, with a safe "reset")

**Request:** a more professional, appealing design that judges and everyday users like, keeping the home introduction section exactly as it was.

### Safe experiments with Git
- `git tag -a design-classic`: a permanent bookmark of the old design (pushed to GitHub too).
- `git checkout -b redesign`: the new design lives on its own **branch** (a parallel line of commits). `main` is untouched.
- **Reset** = `git checkout main` (old design back instantly). **Keep** = merge `redesign` into `main`.

### Design system (`src/index.css`)
- **Font: Plus Jakarta Sans** (`@fontsource-variable/plus-jakarta-sans`): self-hosted (bundled with the app, no request to Google, works offline).
  Set once as `--font-sans` in `@theme`, so every element uses it.
- More brand shades (`brand-200…950`) and two shadows: `shadow-soft` (resting) and `shadow-lift` (hover).
- **`@utility card`**: Tailwind v4's way to define your *own* utility class. One `card` style (rounded-2xl, hairline border, soft shadow)
  replaced 15 copies of `rounded-lg border border-slate-200 bg-white`, so the look is consistent and changes in one place.
- `@utility no-scrollbar` for chip rows that scroll sideways on phones.
- A soft brand glow (`radial-gradient`) behind the top of every page.

### Components
- **Header:** `sticky top-0` + `bg-white/80 backdrop-blur-lg` (frosted glass while content scrolls under it); `z-[1100]` so maps never cover it;
  gradient logo badge (`bg-linear-to-br`); user avatar (first letter) with name and role.
- **Footer:** dark, three columns (about, explore links, how a case closes) + credits for OpenStreetMap and Wikimedia.
- **Issue cards:** status badge *on the photo* (`onImage` variant), case number tag, category icon, "6 hours ago" (`Intl.RelativeTimeFormat`),
  hover lift + photo zoom (`group` / `group-hover:scale-105`), long areas truncated.
- **Category chips** with icons (`lib/icons.ts`) replace the category dropdown: one tap, works well with thumbs.
- **Status badge**: coloured dot matching the map pin colour.
- **Case page:** full-width header card + **`CaseProgress`** tracker (Reported → Reviewed → Assigned → Work started → Fix claimed → Citizens verified).
  Disputes show a red ✕ step, rejections stop after review. `aria-current="step"` and hidden text describe it to screen readers.
- **Login / sign-up:** two-panel `AuthShell` (dark brand panel on desktop) and **one-click demo logins** (citizen / officer), easy for judges.
- **Dashboard:** queue tiles with icons and tints.
- Tried and **removed**: a "sticky" timeline. The screenshot showed it cut off long timelines, and usability beats a fancy effect.

Checked with screenshots on desktop (1400 px) and phone (390 px): every page fits the screen, no sideways scrolling.

**Decision: kept.** `git merge --ff-only redesign` on `main`. "Fast-forward" means main simply moved forward to the redesign commit,
because nothing else had changed on main in between. Then the `redesign` branch was deleted (locally and on GitHub); its commits now live on `main`.
The `design-classic` tag still points at the old design, if it's ever needed.

---

## Step 15c: Map page redesign ("command centre")

**Goal:** a map page that feels professional and unique, not a plain embedded map.

- **Linked list + map.** A side panel lists the issues (thumbnail, title, place, status, "x days ago"). Clicking an item makes the map
  **fly** there (`map.flyTo`) and opens that pin's card *after* the flight ends (`map.once('moveend', …)`, because opening it during the animation
  would fight the camera). Hovering an item makes its pin grow (`hovered` state → a bigger icon + `zIndexOffset` so it's on top).
  To open a pin from the list, the page keeps the Leaflet marker objects in a **`useRef(new Map())`**, filled by each `<Marker ref={…}>`.
  A ref stores values that must survive re-renders but don't need to cause one.
- **Custom pins (`lib/mapPins.ts`).** Leaflet's `DivIcon` is a pin made of plain HTML. Each is a CSS teardrop (a square with one sharp corner,
  rotated 45°) in the status colour, with the **category icon** inside. React draws the lucide icon once with `renderToStaticMarkup`
  (React → HTML string), and icons are **cached** per status × category × hover state.
- **Pulse ring** on pins that need attention (disputed, awaiting citizens): a CSS `@keyframes` animation on `::after`.
  Turned off for people who chose "reduce motion" in their system settings (`@media (prefers-reduced-motion: reduce)`).
- **Muted basemap.** I tried CARTO's "Voyager" tiles first; the screenshot showed **"API KEY REQUIRED"** across the map (CARTO now needs
  an account key). I went back to free OpenStreetMap tiles with a CSS `filter: grayscale(.6) contrast(.9) brightness(1.06)` applied **only to the
  tile layer**, which gives a calm, premium look and keeps the pins vivid.
- **Popup card** restyled with a `className` on `<Popup>` (photo, status, category, title, place, full-width "Open case" button).
- **Floating controls** over the map ("16 of 16 issues", "Show all" → `flyToBounds`), zoom buttons moved bottom-right (`ZoomControl`).
- **Header counters** (Open / Disputed / Verified), category chips, and the status legend doubling as a filter, with counts.
- **Phones:** map first (60% of the screen height), list below; tapping an item scrolls back up to the map before flying.

## Step 15d: A visual identity for every page (Himalaya + contour lines)

**Goal:** every page (including login, sign-up and the 404 page) should look designed, not like a template,
and share one recognisable style. The home hero was kept exactly as it was.

**The idea:** two motifs that say "Nepal" and "public record":
- **A Himalaya ridge** (`components/Decor.tsx` → `Ridge`): three layers of mountains (far, middle, near) with snow caps.
  It is drawn **in code as SVG**: a list of peak points becomes a `<path>`. The snow caps are calculated from the
  tallest peaks: a point 32% of the way down each slope, joined with a jagged edge (`lerp` = "a point between two points").
  `preserveAspectRatio="none"` stretches it to any width; colours come from Tailwind text classes via `fill="currentColor"`.
- **Contour lines** (`Contours`), like the elevation lines on survey maps: 11 wavy lines made with SVG `S` curves
  (the "smooth" curve command, which keeps the bend continuous between segments). Each line has its own phase,
  so lines bunch and spread like real terrain. `vectorEffect="non-scaling-stroke"` keeps lines thin when stretched.

**New shared pieces**
- `PageHeader`: the dark band at the top of every inner page (eyebrow, title, subtitle, right-side slot, ridge at the bottom).
  With `overlap`, it leaves room for the next element to sit on its bottom edge (`-mt-16`): used for the stat tiles
  (analytics), queue tiles (dashboard), the report form and the case progress card. That layering is a big part of the "premium" look.
- `rise` animation (in `index.css`): content slides up gently on load; cards are staggered with `animationDelay`.
  Turned off for people who chose "reduce motion" in their system settings.
- `Field` got an optional `icon` and `trailing` slot; new `PasswordField` with a show/hide (eye) button.
- `CompareSlider`: **before/after slider** on the proof section. Two photos are stacked; `clip-path: inset(...)` hides part
  of the top one. The control is a real `<input type="range">` made invisible and stretched over the photos, so mouse,
  touch, keyboard (arrow keys) and screen readers all work with no extra code.
- `Scoreboard` in the proof section: "Authority says: It's fixed" next to "Citizens say: 1 of 2 confirmations" (with progress dots).
  This puts the product's core idea on screen in one glance.

**Per page**
- Login / sign-up: left panel with contour lines, ridge, and a small illustration of claim → citizen verification;
  phones get a short dark banner instead. One-click demo accounts as cards.
- Issues: "The public record" heading; cards without a photo show the category icon on a contour pattern.
- Case page: dark header with the report photo faded in behind (two gradient layers keep the text readable);
  timeline dots now use each status's colour; citizen responses are tinted green/red cards.
- Report: three numbered steps; the category dropdown became tappable tiles (hidden radio buttons + styled labels,
  using Tailwind's `peer-checked:`); a "What happens next" side panel.
- Dashboard: "Namaste, {name}" header; the "assigned to me" checkbox became a switch (`role="switch"`).
- Map and analytics: same header band. 404: "This road isn't on our map".
- Footer: the ridge rises out of it.

Checked: type-check, lint and build clean; screenshots at 1400 px and 390 px, no sideways scrolling on any page.

## Step 15e: English ⇄ नेपाली and light ⇄ dark (two buttons in the header)

**Goal:** people who read only Nepali or only English can use every page, and anyone can switch to a dark theme.
Two buttons sit in the header (inside the ☰ menu on phones): **नेपाली / English** and **☾ / ☀**.
One click switches the whole site; the choice is saved in `localStorage`, so it stays after a reload.

### 1. The interface: hand-written dictionaries (no library)
- `src/i18n/en.ts` has ~330 sentences, each with a key: `'nav.map': 'Map'`. `ne.ts` has the same keys in Nepali.
  `ne` is typed `Record<MessageKey, string>`, so **TypeScript refuses to build if a Nepali sentence is missing**.
- `src/i18n/index.ts` is a tiny **store**: the current language in a variable, plus a list of listeners.
  `useI18n()` subscribes a component with React's `useSyncExternalStore`; when the language changes, every
  component showing text re-renders. `t('feed.countMany', { n: 16 })` fills `{n}` in the sentence.
- Statuses, categories and roles are shown **from their code** (`status('verified')`), not from the English label
  the server sends. Same for analytics rows (they carry a `key`).
- Dates and numbers use `Intl` with the locale `ne-NP`: Devanagari digits and month names (`२०२६ डिसेम्बर १६`, `३ दिन पहिले`).
- Sentences the **server** writes in the timeline ("Assigned to X (Y).") are recognised with regular expressions and
  rebuilt from the dictionary. The server's "why you can't verify" reasons are matched exactly.
- Font: Noto Sans Devanagari (self-hosted via `@fontsource`), after Plus Jakarta Sans in `--font-sans`, so the
  browser picks it automatically for Nepali letters. Wide letter-spacing is switched off for Nepali (`:lang(ne)`),
  because it pulls joined Devanagari letters apart.

### 2. What people write: machine translation, translated once and saved
A dictionary can't cover report titles, descriptions, comments and notes, so these use a translation service.
- **Backend** `issues/translation.py`: detects the language (mostly Devanagari letters → Nepali; needs a real word,
  so case IDs like `CP-00012` are skipped), sends long text in pieces (the service takes 500 *bytes*: 450 English
  letters but only ~150 Nepali ones, which take 3 bytes each), asks the free **MyMemory** service (no API key), and
  saves the answer in a new **`Translation` table** (looked up by a SHA-256 hash of the text). Next time it comes from
  our database. If the service fails, the original is shown and nothing is saved, so it is retried later.
  Several texts are sent at the same time with a `ThreadPoolExecutor` (waiting on the network, not the CPU).
- **Endpoint** `POST /api/translate/ {target, texts}`: open to everyone, at most 60 texts × 3,000 characters,
  rate-limited to 120 requests per hour per visitor (`ScopedRateThrottle`), so it can't be abused as a free translator.
- **Frontend** `src/i18n/content.ts`: `auto(text)` returns the translation if known; otherwise the original for now,
  and the text joins a queue. After 30 ms the whole queue goes out in **one** request; when the answers arrive,
  subscribed components re-render. Works both ways: English reports in Nepali mode, Nepali reports in English mode.
- 6 new tests (29 in total) use a **fake service** (`mock.patch`), so they run offline: saved once and reused,
  same-language text not sent, Nepali → English, failure shows the original, long text split, bad input rejected.

### 3. Dark mode
- Tailwind v4: `@custom-variant dark (&:where(.dark, .dark *));` makes `dark:` depend on a `dark` class on `<html>`.
- A small script in `index.html` sets that class **before the page draws** (from the saved choice, else the system
  setting), so there is no white flash. `src/lib/theme.ts` is a store like the language one.
- Instead of adding `dark:` to hundreds of classes, the colours themselves change: Tailwind utilities read CSS
  variables, so a `.dark { --color-slate-900: …; }` block re-colours every `text-slate-900` at once (the slate scale is
  inverted). New **semantic colours** (`surface`, `tint`, `link`, `accent`, `ink`) replaced fixed ones like `bg-white`.
- Maps: the OpenStreetMap tiles get `filter: invert(1) hue-rotate(180deg)` in dark mode.
- Charts: the blue/orange series passed the colour-blind checks on the dark card too, so they stay; grid, axes,
  text and hover get dark versions (`useChart()` in `lib/chartTheme.ts`).

Checked: type-check, lint, build and 29 backend tests pass; screenshots in Nepali, dark, and both together.
