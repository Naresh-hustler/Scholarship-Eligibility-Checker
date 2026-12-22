# Scholarship & Government Scheme Eligibility Checker

A full-stack public-interest web tool built for the **VTU Community/Societal Project (Problem Statement 46)**: *"Develop a Web tool matching students to eligible scholarships and welfare schemes based on entered criteria."*

Supports **UN Sustainable Development Goal 4 — Quality Education (Target 4.3)**: equal access to affordable technical, vocational, and higher education.

## Features

- **Home (`/`)**: Professional hero section, live scheme counters, category shortcut tiles, 3-step guide, featured schemes preview, official portal links, and neutrality/privacy principles.
- **Eligibility Checker (`/check`)**: Mobile-first form covering course, gender, category, home state (`Karnataka` / `other`), annual family income (₹), scheme type filter (`All`, `Government`, `Welfare`, `Private & CSR`), disability (≥ 40%), Class 12 top 20th percentile, and extra optional criteria (85%+ merit, first-generation, government school, minority, farmer child, hosteller, orphan).
- **Browse All Schemes (`/schemes`)**: Searchable directory of all **34 schemes** (12 government scholarships, 6 welfare/hostel schemes, and 16 private/CSR foundation scholarships) with instant type tabs and course/category/state filters.
- **Results**: Each matched scheme shows name, benefit, plain-language note, checklist of documents needed, and an official portal link. When nothing matches, students see a friendly message linking to the [National Scholarship Portal](https://scholarships.gov.in/).
- **About (`/about`)**: Explains SDG 4 Target 4.3 alignment, who the tool helps, privacy guarantees, and verification rules.
- **Admin Maintenance Page (`/admin`)**: Optional login-protected panel to add, edit, and delete schemes (syncs both SQLite and `schemes.json`).
- **Footer Disclaimer**: Clear notice on every page that rules change, deadlines may have passed, and students must verify directly on the official site.

## Privacy & Course Brief Rules

- **No student answers are stored** in SQLite, files, logs, cookies, or browser storage (`localStorage` / `sessionStorage`).
- **Zero external dependencies**: Uses only Node.js built-in modules (`http`, `fs`, `path`, `crypto`, and `node:sqlite`) and plain HTML/CSS/JavaScript.
- **Politically neutral**: No ads, no trackers, no commercial branding.
- **Accessible & calm design**: Deep blue header, marigold primary button, green accents for matches, `Georgia` headings with system sans-serif body text, visible keyboard focus, semantic labels, and high contrast.

---

## Project Structure

```text
scholarship-eligibility-checker/
├── server.js            # Node.js HTTP REST API + static file server
├── db.js                # SQLite (node:sqlite) loader, validation, matching, CRUD
├── schemes.json         # Seed data (rebuilt into SQLite on every server start)
├── package.json         # Metadata and start/test scripts (zero dependencies)
├── render.yaml          # Blueprint config for Render deployment
├── .gitignore
├── public/
│   ├── index.html       # Home page
│   ├── check.html       # Eligibility form & results page
│   ├── check.js         # Client logic for POST /api/check
│   ├── about.html       # About / SDG 4.3 page
│   ├── admin.html       # Optional admin sign-in & scheme manager
│   ├── admin.js         # Client logic for admin routes
│   └── styles.css       # Mobile-first calm government-portal styles
└── tests/
    └── check-cases.js   # Automated verification of required test cases
```

---

## Run Locally on Windows (VS Code)

**Prerequisites:** Only **Node.js 22.13 or newer** (required for unflagged built-in `node:sqlite`). No `npm install` needed.

1. Verify your Node.js version in VS Code terminal (`Ctrl + \``):
   ```powershell
   node -v
   ```
2. Open this project folder in VS Code.
3. Start the server:
   ```powershell
   node server.js
   ```
4. Open your browser at:
   - Home: `http://localhost:5000`
   - Eligibility form: `http://localhost:5000/check`
   - About: `http://localhost:5000/about`
   - Admin (optional): `http://localhost:5000/admin`
5. Stop the server anytime with `Ctrl + C`.

*(If Windows PowerShell shows `npm.ps1 cannot be loaded`, you do not need `npm`—just run `node server.js` directly.)*

### Optional Admin Credentials

For local testing, default admin credentials are:
- Username: `admin`
- Password: `vtu-admin-2026`

Change these before deploying publicly using environment variables:

```powershell
$env:ADMIN_USER="your-username"
$env:ADMIN_PASS="your-strong-password"
node server.js
```

---

## Verification Test Cases

Run the automated test script with:

```powershell
node tests/check-cases.js
```

Or test manually on `http://localhost:5000/check`:

| Profile | Expected Result |
|---|---|
| Female, BE/BTech, ₹6,00,000, General, Karnataka, no ticks | **AICTE Pragati Scholarship** only |
| Male, BE/BTech, ₹4,00,000, SC, Karnataka, 80th percentile ticked | **PM-USP Central Sector Scholarship** and **Karnataka SSP Post-Matric Scholarship** |
| General category, income ₹9,00,000 (any other inputs) | **No matches** + link to National Scholarship Portal |

> **Important before submission:** Verify every scholarship figure, income limit, document list, and portal URL on the official government website (`scholarships.gov.in`, `aicte-india.org`, `ssp.karnataka.gov.in`, `swdhmis.karnataka.gov.in`) since guidelines and deadlines can change.

---

## API Reference

### `GET /api/health`
Health check endpoint used by Render. Returns `{ "status": "ok", "schemesLoaded": 10 }`.

### `POST /api/check`
Matches student criteria against the SQLite `schemes` table without storing any submitted values.

**Request body (JSON):**
```json
{
  "course": "BE/BTech",
  "gender": "Female",
  "category": "General",
  "state": "Karnataka",
  "income": 600000,
  "disability": false,
  "top20": false
}
```

**Success (`200 OK`):**
```json
{
  "count": 1,
  "schemes": [
    {
      "id": 1,
      "name": "AICTE Pragati Scholarship for Girl Students",
      "benefit": "...",
      "note": "...",
      "docs": "...",
      "link": "https://scholarships.gov.in/",
      "needs": "",
      "maxIncome": 800000
    }
  ]
}
```

**Validation error (`400 Bad Request`):** Returns `{ "error": "...", "errors": ["..."] }`.

### Admin Endpoints (optional)
Require header `Authorization: Bearer <token>` obtained from `POST /api/admin/login`:
- `POST /api/admin/login` — Sign in with `{ "username", "password" }`
- `POST /api/admin/logout` — Revoke current session token
- `GET /api/admin/session` — Check session status
- `GET /api/admin/schemes` — List all schemes
- `POST /api/admin/schemes` — Add a scheme (updates SQLite + `schemes.json`)
- `PUT /api/admin/schemes/:id` — Edit a scheme (updates SQLite + `schemes.json`)
- `DELETE /api/admin/schemes/:id` — Delete a scheme (updates SQLite + `schemes.json`)

---

## Database Schema

SQLite database (`data/schemes.sqlite`) is rebuilt fresh from `schemes.json` every time `node server.js` starts.

```sql
CREATE TABLE schemes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  benefit TEXT NOT NULL,
  courses TEXT NOT NULL,       -- comma-separated: PUC,technical diploma,BE/BTech,other degree,postgraduate
  gender TEXT NOT NULL,        -- All, Female, Male, or Other
  maxIncome INTEGER,           -- annual income in rupees, or NULL to skip income filtering
  categories TEXT NOT NULL,    -- comma-separated: General,SC,ST,OBC
  state TEXT NOT NULL,         -- All, Karnataka, or other
  needs TEXT NOT NULL DEFAULT '', -- "", "disability", or "top20"
  note TEXT NOT NULL,
  docs TEXT NOT NULL,          -- semicolon-separated checklist
  link TEXT NOT NULL           -- official http:// or https:// URL
);
```

---

## How to Add a New Scheme

### Method 1: Edit `schemes.json` (recommended for permanent updates)

1. Open `schemes.json` in VS Code.
2. Add a new JSON object inside the top-level `[ ... ]` array:
   ```json
   {
     "name": "Example State Merit Scholarship",
     "benefit": "₹10,000 per year toward academic fees.",
     "courses": "BE/BTech,other degree",
     "gender": "All",
     "maxIncome": 300000,
     "categories": "General,SC,ST,OBC",
     "state": "Karnataka",
     "needs": "",
     "note": "Check exact application window and renewal rules on the official portal.",
     "docs": "Aadhaar card; Income certificate; College bonafide certificate; Bank passbook",
     "link": "https://ssp.karnataka.gov.in/"
   }
   ```
   - Set `"maxIncome": null` if income limits vary by category (so the checker does not filter on income).
   - Set `"needs"` to `""`, `"disability"`, or `"top20"`.
   - Separate multiple documents with semicolons (`;`).
3. Save the file, stop the server (`Ctrl + C`), and run `node server.js` again. The SQLite database rebuilds automatically from `schemes.json`.
4. Run `node tests/check-cases.js` to confirm your new scheme does not break the expected test cases.

### Method 2: Use the `/admin` page

1. Sign in at `http://localhost:5000/admin`.
2. Fill in the **Add a new scheme** form and click **Save scheme**.
3. The server updates both SQLite and `schemes.json`.

---

## Step-by-Step Deployment to Render (from GitHub)

1. **Create a GitHub repository** (for example `scholarship-eligibility-checker`) and push this entire project folder to the `main` branch:
   ```powershell
   git init
   git add .
   git commit -m "Initial scholarship eligibility checker"
   git branch -M main
   git remote add origin https://github.com/<your-username>/scholarship-eligibility-checker.git
   git push -u origin main
   ```
2. **Sign in to [Render](https://render.com/)** with your GitHub account.
3. Click **New +** → **Web Service** and select your GitHub repository.
4. Configure the service (or let Render read `render.yaml` automatically):
   - **Runtime:** `Node`
   - **Branch:** `main`
   - **Build Command:** `node --version` (no dependencies to install)
   - **Start Command:** `node server.js`
   - **Instance Type:** `Free`
   - **Health Check Path:** `/api/health`
5. Under **Environment Variables**, set:
   - `NODE_ENV` = `production`
   - `NODE_VERSION` = `22.14.0` (or any Node 22.13+ / 24+ version supported by Render so `node:sqlite` works with no flags)
   - `ADMIN_USER` = your chosen admin username
   - `ADMIN_PASS` = a strong admin password (do not use the default password publicly)
   *(Render automatically provides `PORT`, and `server.js` already reads `process.env.PORT`.)*
6. Click **Create Web Service**. Once the build shows **Live**, open your `https://<service-name>.onrender.com` URL and verify the three test cases.

> **Note about Admin edits on Render Free tier:** Render's free filesystem is ephemeral—if you add/edit schemes through `/admin` on a live Render site, those edits to `schemes.json` reset when the service restarts or redeploys. For permanent updates, edit `schemes.json` in GitHub and push to `main`.
