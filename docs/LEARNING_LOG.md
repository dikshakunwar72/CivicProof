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
