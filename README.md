# CivicProof

**Report it. Track it. Verify it.** A public accountability platform for civic issues in Nepal.

Citizens report problems such as potholes, broken streetlights, blocked drains and garbage. Officials review them, assign a department and post photo proof when the work is done. **A case only closes when citizens confirm the fix.**

> *Authority says it's fixed* and *citizens confirm it's fixed* are kept as two separate facts. That separation is the whole idea.

![Home page](docs/screenshots/home.png)

---

## Why

In many places, a complaint disappears into an office and nobody can see what happened to it. When a repair is marked "done", there's no way to check. CivicProof makes every step public and time-stamped, and gives the final word to the people who live there.

## How a case works

```
Submitted → Under review → Assigned → In progress → Awaiting citizen verification → Verified resolved
                  │                                          │
                  └→ Rejected (reason required)              └→ Disputed by citizen → back to In progress
```

1. **Report**: a citizen adds a photo, a pin on the map and a description. The case gets a public ID like `CP-00069`.
2. **Track**: officials review, assign a department and update the status. Every action is added to a timeline that can't be edited or deleted.
3. **Prove**: when the work is done, the authority must upload an "after" photo and a note.
4. **Verify**: citizens compare the before/after photos and **confirm** or **dispute** the fix. The reporter's confirmation, or two confirmations from other citizens, closes the case. One dispute sends it back to the authority.

Officials can never verify their own work.

## Features

| | |
|---|---|
| **Public issue feed** | Search, filter by status, and category chips |
| **Case page** | Progress bar, photos, map, public timeline, before/after comparison slider |
| **Citizen verification** | Confirm or dispute with a comment and a fresh photo |
| **Authority dashboard** | Work queues (needs review, active, disputed, awaiting citizens, closed) and an "only mine" switch |
| **Live map of Nepal** | Coloured pins by status and category, linked to a list, with filters |
| **Open analytics** | Cases by stage, weekly reported vs verified, by category and by place; median response times; how often fix claims are accepted |
| **English ⇄ नेपाली** | One click switches the whole interface (dates and digits too). Reports, comments and notes people write are machine-translated, cached in the database and served instantly afterwards |
| **Light / dark theme** | One click; remembered; maps and charts adapt |
| **Responsive** | Designed for phones as well as desktops |

<table>
  <tr>
    <td><img src="docs/screenshots/case.png" alt="Case page with progress and timeline"></td>
    <td><img src="docs/screenshots/map.png" alt="Issue map of Nepal"></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/dashboard.png" alt="Authority dashboard"></td>
    <td><img src="docs/screenshots/analytics-dark.png" alt="Analytics in dark mode"></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/home-nepali.png" alt="Home page in Nepali"></td>
    <td align="center"><img src="docs/screenshots/phone.png" alt="Phone view" width="220"></td>
  </tr>
</table>

## Roles

| Role | How you get it | What you can do |
|---|---|---|
| **Citizen** | Sign up on the website | Report issues; confirm or dispute fixes |
| **Authority staff** | Created by an administrator in `/admin` | Dashboard; review, assign, change status, submit proof of a fix |
| **Administrator** | `python manage.py createsuperuser` | Everything above, plus managing users and departments |

Nobody can sign up as an official. Self sign-up always creates a citizen account.

## Tech stack

### Frontend
| Technology | Version | Used for |
|---|---|---|
| [React](https://react.dev) | 19 | Building the user interface from components |
| [TypeScript](https://www.typescriptlang.org) | 7 | JavaScript with types, which catches mistakes before the app runs |
| [Vite](https://vite.dev) | 8 | Development server and production build |
| [Tailwind CSS](https://tailwindcss.com) | 4 | Styling, the light/dark theme and the responsive layout |
| [React Router](https://reactrouter.com) | 8 | Pages and URLs (`/`, `/map`, `/issues/CP-00069`, …) |
| [Axios](https://axios-http.com) | 1 | Calls to the backend, with automatic login-token refresh |
| [Leaflet](https://leafletjs.com) + [React Leaflet](https://react-leaflet.js.org) | 1.9 / 5 | Interactive maps with [OpenStreetMap](https://www.openstreetmap.org) tiles |
| [Recharts](https://recharts.org) | 3 | Charts on the analytics page |
| [Lucide](https://lucide.dev) | 1 | Icons |
| Plus Jakarta Sans + Noto Sans Devanagari | | Fonts for English and Nepali text (self-hosted with Fontsource) |
| [Oxlint](https://oxc.rs) | 1 | Linter (finds code problems) |

### Backend
| Technology | Version | Used for |
|---|---|---|
| [Python](https://www.python.org) | 3.12+ | Programming language |
| [Django](https://www.djangoproject.com) | 6.1 | Web framework: database models, admin panel, security |
| [Django REST Framework](https://www.django-rest-framework.org) | 3.18 | The JSON API, permissions and rate limiting |
| [Simple JWT](https://django-rest-framework-simplejwt.readthedocs.io) | 5.5 | Login with JSON Web Tokens |
| [PostgreSQL](https://www.postgresql.org) + psycopg | 3.3 (driver) | Database |
| [Cloudinary](https://cloudinary.com) | 1.48 (SDK) | Storing and serving uploaded photos |
| [Pillow](https://python-pillow.org) | 13 | Checking that uploads really are images |
| django-cors-headers | 4.9 | Lets the frontend (another address) call the API |
| python-dotenv | 1.2 | Reads secret settings from the `.env` file |

### Services and data
| Service | Used for |
|---|---|
| [OpenStreetMap](https://www.openstreetmap.org) | Map tiles (free, no key) |
| [MyMemory](https://mymemory.translated.net) | Translating text people write, English ⇄ Nepali (free, no key; results cached in the database) |
| [Cloudinary](https://cloudinary.com) | Photo hosting (free account) |
| [Wikimedia Commons](https://commons.wikimedia.org) | Openly licensed demo photos |

## Security

- **Passwords are never stored.** Only salted hashes (PBKDF2-SHA256, 1.5 million rounds) are kept. Weak or common passwords are rejected.
- **Roles are enforced by the backend**, not just hidden in the interface. Every action is checked against the case's state machine.
- **History can't be changed.** Editing or deleting a case through the API returns `405`.
- **Photo uploads are checked:** JPEG, PNG or WebP only, 8 MB at most, 5 photos per report.
- **Secrets stay out of Git.** They live in `.env` files, which are ignored; only `.env.example` templates are committed.
- **The translation endpoint is limited:** a size limit and 120 requests per hour per visitor.

## Run it locally

**You need:** Python 3.12+, Node.js 20+, PostgreSQL, and a free [Cloudinary](https://cloudinary.com) account for photos.

```bash
git clone https://github.com/dikshakunwar72/CivicProof.git
cd CivicProof
```

**Backend** (first terminal):

```bash
cd backend
python -m venv venv
venv\Scripts\activate            # Windows  (macOS/Linux: source venv/bin/activate)
pip install -r requirements.txt
copy .env.example .env           # macOS/Linux: cp .env.example .env
# Open .env and fill in your own values: secret key, database password, Cloudinary keys
createdb -U postgres civicproof  # or create the database in pgAdmin
python manage.py migrate
python manage.py createsuperuser
python manage.py seed_demo       # demo users, departments, 16 issues across Nepal
python manage.py runserver       # API at http://127.0.0.1:8000  (admin at /admin/)
```

**Frontend** (second terminal):

```bash
cd frontend
npm install
copy .env.example .env.local     # VITE_API_URL=http://127.0.0.1:8000/api
npm run dev                      # app at http://localhost:5173
```

### Settings (`.env` files)

The real values go in `backend/.env` and `frontend/.env.local`. Both files are ignored by Git, so secrets are never uploaded. Start from the `.env.example` templates.

**backend/.env**

| Setting | Meaning |
|---|---|
| `DJANGO_SECRET_KEY` | Django's secret key. Generate one: `python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"` |
| `DJANGO_DEBUG` | `True` while developing, `False` when online |
| `DJANGO_ALLOWED_HOSTS` | Addresses the backend answers to, e.g. `localhost,127.0.0.1` |
| `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT` | PostgreSQL connection |
| `CORS_ALLOWED_ORIGINS` | Frontend address(es) allowed to call the API, e.g. `http://localhost:5173` |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | From your Cloudinary dashboard → Settings → API Keys |

**frontend/.env.local**

| Setting | Meaning |
|---|---|
| `VITE_API_URL` | Address of the backend API, e.g. `http://127.0.0.1:8000/api`. Never put secrets here: everything in the frontend is public |

### Demo accounts

After `seed_demo`, every demo account uses the password **`CivicProof@2026`**.

| Username | Role |
|---|---|
| `citizen1` … `citizen6` | Citizen |
| `officer`, `officer2` … `officer4` | Authority staff |

The login page also has one-click demo buttons.

### Useful commands

| Command | What it does |
|---|---|
| `python manage.py test` | Run the backend tests (29) |
| `python manage.py seed_demo --reset` | Recreate the demo data |
| `npm run build` | Production build of the frontend |
| `npm run lint` | Lint the frontend |

## API overview

All endpoints are under `/api/`.

| Method | Endpoint | Who | Purpose |
|---|---|---|---|
| POST | `/auth/register/` | anyone | Create a citizen account |
| POST | `/auth/login/` · `/auth/refresh/` | anyone | Get or refresh JWT tokens |
| GET / PATCH | `/auth/me/` | logged in | Your profile |
| GET | `/issues/` | anyone | Issue feed (`?status=`, `category=`, `search=`, `assigned_to=me`, …) |
| POST | `/issues/` | logged in | Report an issue |
| GET | `/issues/<case_id>/` | anyone | Full case: photos, timeline, evidence, verifications |
| POST | `/issues/<id>/images/` | reporter | Upload a photo |
| POST | `/issues/<id>/status/` · `/assign/` | authority | Change status or assign a department |
| POST | `/issues/<id>/evidence/` | authority | Submit proof of the fix |
| POST | `/issues/<id>/verify/` | citizen | Confirm or dispute the fix |
| GET | `/issues/stats/` · `/issues/analytics/` | anyone | Counts and public analytics |
| GET | `/departments/` | anyone | Departments by municipality |
| POST | `/translate/` | anyone | Translate user-written text (English ⇄ Nepali) |

## Project structure

```
CivicProof/
├── backend/
│   ├── config/          Django settings and URLs
│   ├── accounts/        Users, roles, sign-up and login
│   └── issues/          Issues, timeline, evidence, verification, analytics,
│                        translation, demo data (management/commands/seed_demo.py)
├── frontend/
│   └── src/
│       ├── pages/       One file per page
│       ├── components/  Shared UI (map pickers, proof section, charts, …)
│       ├── i18n/        English and Nepali dictionaries, machine translation
│       ├── api/         Calls to the backend
│       └── lib/         Hooks, theme, labels, map helpers
└── docs/
    ├── LEARNING_LOG.md  How the project was built, step by step
    └── screenshots/
```

## Roadmap

- Deploy online (backend on Render, frontend on Vercel)
- Sign up and log in with a phone number as well as email
- A form to apply for authority access, approved by an administrator
- Notifications when a case you follow changes
- Duplicate-report detection for nearby issues in the same category

## Credits

- Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors
- Demo photos from [Wikimedia Commons](https://commons.wikimedia.org); each is credited where it appears
- Translation of user-written text by [MyMemory](https://mymemory.translated.net)

---

Built for Nepal.
