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
