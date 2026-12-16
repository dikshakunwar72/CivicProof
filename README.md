<div align="center">

# CivicProof

### Report it. Track it. Verify it.

A public accountability platform for civic issues in Nepal, where **a fix only counts when citizens confirm it**.

![React](https://img.shields.io/badge/React-20232A?style=flat&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-0F172A?style=flat&logo=tailwindcss&logoColor=38BDF8)
![Django](https://img.shields.io/badge/Django-092E20?style=flat&logo=django&logoColor=white)
![DRF](https://img.shields.io/badge/Django_REST_Framework-A30000?style=flat&logo=django&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat&logo=postgresql&logoColor=white)
![Tests](https://img.shields.io/badge/backend_tests-29_passing-2EA44F?style=flat)

[Features](#features) · [Screenshots](#screenshots) · [How it works](#how-it-works) · [Architecture](#architecture) · [Getting started](#getting-started)

<img src="docs/screenshots/home.png" alt="CivicProof home page" width="900">

</div>

## Overview

When people report a pothole or a broken streetlight, the complaint often disappears into an office. If the repair is marked "done", nobody can check.

**CivicProof** turns every report into a public case with its own ID and an append-only timeline. Officials can claim a fix, but they must post photo evidence, and **the case only closes when citizens confirm it**. *"The authority says it's fixed"* and *"citizens confirm it's fixed"* are stored and shown as two separate facts.

## Features

- **Public issue feed**: search, status filter and category chips; every case is visible to everyone
- **Case page**: progress tracker, photos, location map, public timeline and a before/after comparison slider
- **Citizen verification**: confirm or dispute a fix with a comment and a fresh photo
- **Authority dashboard**: work queues (needs review, active, disputed, awaiting citizens, closed)
- **Live map of Nepal**: pins coloured by status, linked to a filterable list
- **Open analytics**: cases by stage, weekly trends, median response times, and how often fix claims are accepted
- **English ⇄ नेपाली**: the whole interface switches with one click, including dates and digits; text people write is machine-translated
- **Light and dark themes**, and a responsive layout for phones

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/case.png" alt="Case page"><p align="center"><sub>Case page: progress, evidence and public timeline</sub></p></td>
    <td width="50%"><img src="docs/screenshots/map.png" alt="Issue map"><p align="center"><sub>Live issue map across Nepal</sub></p></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/dashboard.png" alt="Authority dashboard"><p align="center"><sub>Authority dashboard with work queues</sub></p></td>
    <td><img src="docs/screenshots/analytics-dark.png" alt="Analytics in dark mode"><p align="center"><sub>Open analytics, dark theme</sub></p></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/home-nepali.png" alt="Nepali interface"><p align="center"><sub>Full Nepali interface</sub></p></td>
    <td align="center"><img src="docs/screenshots/phone.png" alt="Mobile view" width="230"><p align="center"><sub>Mobile view</sub></p></td>
  </tr>
</table>

## How it works

```mermaid
stateDiagram-v2
    direction LR
    [*] --> Submitted
    Submitted --> UnderReview
    Submitted --> Rejected
    UnderReview --> Assigned
    UnderReview --> Rejected: reason required
    Assigned --> InProgress
    InProgress --> AwaitingVerification: authority posts photo evidence
    AwaitingVerification --> Verified: citizens confirm
    AwaitingVerification --> Disputed: a citizen disputes
    Disputed --> InProgress: back to work
    Verified --> [*]
```

| Role | Can do |
|---|---|
| **Citizen** (self sign-up) | Report issues; confirm or dispute fixes |
| **Authority staff** (created by an admin) | Review, assign departments, update status, submit evidence of a fix |
| **Administrator** | Everything above, plus managing users and departments |

Officials can never verify their own work. The reporter's confirmation, or two confirmations from other citizens, closes a case. A single dispute sends it back to the authority.

## Architecture

```mermaid
flowchart LR
    U([Browser]) --> FE["React + TypeScript<br/>Vite · Tailwind CSS"]
    FE -- "REST + JWT (Axios)" --> API["Django REST Framework"]
    API --> DB[(PostgreSQL)]
    API --> CL[Cloudinary<br/>photo storage]
    API --> MT[MyMemory<br/>translation]
    FE --> OSM[OpenStreetMap<br/>map tiles]
```

## Tech stack

| Area | Technologies |
|---|---|
| **Frontend** | React, TypeScript, Vite, Tailwind CSS, React Router, Axios |
| **Backend** | Python, Django, Django REST Framework |
| **Database** | PostgreSQL |
| **Authentication** | JWT (access and refresh tokens) |
| **Maps and charts** | Leaflet with OpenStreetMap, Recharts |
| **Media and translation** | Cloudinary, MyMemory |

## Engineering highlights

- **A state machine on the server.** Every status change is checked against allowed transitions and the user's role. The interface only shows the actions the backend permits, so the rules live in one place.
- **An append-only audit trail.** Each action writes a time-stamped timeline entry. Cases can't be edited or deleted through the API (`405`), so history can't be rewritten.
- **Claims kept apart from verification.** Evidence rounds and citizen verdicts are separate models. A disputed fix keeps its history, and the next attempt starts a new round.
- **Translation that stays fast.** The interface uses typed English/Nepali dictionaries, and the build fails if a translation is missing. Text people write is machine-translated once, cached in the database, and batched into one request per page.
- **Security by default.** Passwords are salted and hashed (PBKDF2-SHA256), permissions are role-based, uploads are validated (type, size, count), the public endpoint is rate-limited, and secrets live only in environment variables.
- **Tested.** 29 backend tests cover the workflow, permissions, verification rules, analytics and translation; external services are mocked.
- **Accessible.** Keyboard-operable controls, screen-reader labels, colour-blind-safe chart colours, data tables behind each chart, and support for the "reduce motion" setting.

## Getting started

**Prerequisites:** Python 3.12+, Node.js 20+, PostgreSQL, and a free [Cloudinary](https://cloudinary.com) account.

```bash
git clone https://github.com/dikshakunwar72/CivicProof.git
cd CivicProof
```

**Backend**

```bash
cd backend
python -m venv venv
venv\Scripts\activate              # macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env               # then fill in your own values (see below)
createdb -U postgres civicproof
python manage.py migrate
python manage.py seed_demo         # demo users, departments and 16 issues across Nepal
python manage.py runserver         # http://127.0.0.1:8000
```

**Frontend** (in a second terminal)

```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev                        # http://localhost:5173
```

**Demo accounts:** after `seed_demo`, sign in as `citizen1` (citizen) or `officer` (authority) with the password `CivicProof@2026`, or use the one-click buttons on the login page.

<details>
<summary><b>Environment variables</b></summary>

<br>

Real values go in `backend/.env` and `frontend/.env.local`. Both files are git-ignored; only the `.env.example` templates are committed.

| Variable | Description |
|---|---|
| `DJANGO_SECRET_KEY` | Django secret key |
| `DJANGO_DEBUG` | `True` for development, `False` in production |
| `DJANGO_ALLOWED_HOSTS` | Hosts the API serves, e.g. `localhost,127.0.0.1` |
| `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT` | PostgreSQL connection |
| `CORS_ALLOWED_ORIGINS` | Frontend origin(s) allowed to call the API |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Cloudinary credentials |
| `VITE_API_URL` (frontend) | API base URL, e.g. `http://127.0.0.1:8000/api` |

</details>

<details>
<summary><b>API reference</b></summary>

<br>

All endpoints are under `/api/`.

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/auth/register/` | Public | Create a citizen account |
| POST | `/auth/login/`, `/auth/refresh/` | Public | Obtain or refresh JWT tokens |
| GET, PATCH | `/auth/me/` | Signed in | Current user's profile |
| GET | `/issues/` | Public | Issue feed with filters (`status`, `category`, `search`, `assigned_to`) |
| POST | `/issues/` | Signed in | Report an issue |
| GET | `/issues/{case_id}/` | Public | Full case: photos, timeline, evidence, verifications |
| POST | `/issues/{id}/images/` | Reporter | Upload a photo |
| POST | `/issues/{id}/status/` | Authority | Change status (validated by the state machine) |
| POST | `/issues/{id}/assign/` | Authority | Assign a department and officer |
| POST | `/issues/{id}/evidence/` | Authority | Submit evidence that the work is done |
| POST | `/issues/{id}/verify/` | Citizen | Confirm or dispute the fix |
| GET | `/issues/stats/`, `/issues/analytics/` | Public | Counts and analytics |
| GET | `/departments/` | Public | Departments by municipality |
| POST | `/translate/` | Public (rate-limited) | Translate user-written text |

</details>

<details>
<summary><b>Project structure</b></summary>

<br>

```
CivicProof/
├── backend/
│   ├── config/        Settings and URL routing
│   ├── accounts/      Custom user model, roles, authentication
│   └── issues/        Issues, workflow, evidence, verification, analytics, translation
└── frontend/src/
    ├── pages/         Route-level pages
    ├── components/    Reusable UI (maps, proof section, charts, forms)
    ├── i18n/          English and Nepali dictionaries, machine translation
    ├── api/           Typed API client
    └── lib/           Hooks, theme, helpers
```

</details>

### Running tests

```bash
cd backend && python manage.py test        # 29 tests
cd frontend && npm run lint && npm run build
```

## Roadmap

- [ ] Cloud deployment
- [ ] Sign-up and login with a phone number
- [ ] Applying for authority access, approved by an administrator
- [ ] Notifications when a followed case changes
- [ ] Detection of duplicate reports nearby

## Author

**[dikshakunwar72](https://github.com/dikshakunwar72)**: designed and built CivicProof end to end, from the data model and REST API to the frontend, maps, analytics and bilingual interface.

## Acknowledgements

Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors · Demo photos from [Wikimedia Commons](https://commons.wikimedia.org), credited where shown · Translation by [MyMemory](https://mymemory.translated.net)
