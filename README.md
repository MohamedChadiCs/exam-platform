<div align="center">

<img src="client/public/logo-emblem.png" alt="UniEval Emblem" width="110" />

# UniEval — Secure Online Examination Platform

**A full-stack academic examination, class management, and automated grading platform built with a Google Material You design system, SQL-first PostgreSQL architecture, QR-code onboarding, and official PDF/Excel reporting.**

<p>
  <img src="https://img.shields.io/badge/React-18.3-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React 18" />
  <img src="https://img.shields.io/badge/Vite-5.4-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite 5" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Express-5.1-000000?style=for-the-badge&logo=express&logoColor=white" alt="Express 5" />
  <img src="https://img.shields.io/badge/PostgreSQL-16-4169E1?style=for-the-badge&logo=postgresql&logoColor=white" alt="PostgreSQL 16" />
</p>

<p>
  <img src="https://img.shields.io/badge/i18n-EN_%7C_FR_%7C_AR_(RTL)-1A73E8?style=flat-square" alt="i18n EN FR AR" />
  <img src="https://img.shields.io/badge/Security-Opaque_Sessions_%2B_HMAC_CSRF-34A853?style=flat-square" alt="Security" />
  <img src="https://img.shields.io/badge/Onboarding-QR_Generate_%26_Scan-FBBC05?style=flat-square" alt="QR Code" />
  <img src="https://img.shields.io/badge/Exports-Official_PDF_%26_XLSX-EA4335?style=flat-square" alt="Exports" />
</p>

[Overview](#-overview) •
[Architecture](#-system-architecture) •
[Workflows](#-core-workflows) •
[Features by Role](#-features-by-role) •
[Security](#-security-architecture) •
[API Reference](#-api-reference-apiv1) •
[Quick Start](#-quick-start)

</div>

---

## 🎯 Overview

**UniEval** is an end-to-end university examination management system engineered for reliability under concurrency and strict academic integrity. Rather than relying on heavy ORMs or client-side timers, UniEval uses **hand-crafted PostgreSQL queries**, **database-enforced append-only audit logs**, and **server-authoritative exam sessions**.

### Highlights
- **Google Material Design System**: Clean card-based UI with collapsible sidebar navigation, 4-color Google accent bars, and self-hosted `Readex Pro` typography.
- **Trilingual (`EN` / `FR` / `AR`) with Logical RTL**: Single stylesheet using CSS logical properties (`ms-*`, `border-e`, `text-start`) supporting English, French, and Arabic.
- **QR Code Class & Exam Joining**: Professors generate scannable QR codes (`qrcode`) for class invites and exam access codes; students scan directly via webcam or image upload (`jsqr`) or follow deep links (`?code=...`).
- **Official Governmental & Google-Styled PDF Exports**:
  - **Exam Paper PDF** (`jsPDF` + `jspdf-autotable`): 3-part academic layout (Official Cover Page with UniEval emblem & double-line frame → Question Paper with embedded figures → Candidate Answer Booklet).
  - **Grade Sheet PDF & Excel** (`xlsx`): Short and detailed grade reports with pass/fail statistics and integrity flags.
- **Server-Authoritative Exam Engine**: Countdown timers, periodic autosave, auto-submission on expiry, and real-time focus/fullscreen integrity event logging.

---

## 🏗 System Architecture

```mermaid
flowchart LR
  subgraph Client["Frontend (React 18 + Vite + Tailwind)"]
    UI["Pages & Collapsible Shell\n(Admin / Professor / Student)"]
    QR["QR Engine\nqrcode + jsQR"]
    EXP["Export Engine\njsPDF + AutoTable + XLSX"]
    I18N["i18next\nEN / FR / AR (RTL)"]
  end

  subgraph API["Backend (Express 5 + Node 20)"]
    SEC["Helmet + CORS + Rate Limit\nCookie Parser + HMAC CSRF"]
    AUTH["Opaque Session Auth\nArgon2id + SHA-256"]
    ROUTES["REST API (/api/v1)\nZod Validation + Pino Logs"]
  end

  subgraph Data["Data & Services"]
    PG[("PostgreSQL 16\nSQL-first, Triggers,\nPartial Unique Indexes")]
    MAIL["SMTP / Mailpit\nVerification & Password Reset"]
  end

  UI --> SEC
  QR --> UI
  EXP --> UI
  I18N --> UI
  SEC --> AUTH --> ROUTES
  ROUTES --> PG
  ROUTES --> MAIL
```

---

## 🔄 Core Workflows

### 1. Exam Lifecycle & QR Onboarding

```mermaid
sequenceDiagram
  autonumber
  actor Prof as Professor
  participant UI as UniEval Client
  participant API as Express API
  participant DB as PostgreSQL
  actor Stud as Student

  Prof->>UI: Create Class, Course & Question Bank
  Prof->>UI: Build Exam Paper & Publish
  Prof->>API: POST /exams/:id/codes (hours, maxUses)
  API->>DB: Insert 8-char access code
  API-->>Prof: Code + Scannable QR Modal
  Stud->>UI: Scan QR (Camera / Image) or Enter Code
  UI->>API: POST /student/exams/join
  API->>DB: Atomic code redemption (row lock)
  Stud->>API: POST /student/exams/:id/start
  API->>DB: Create timed session (server deadline)
  loop During Exam
    Stud->>API: POST /save & /security-event
  end
  Stud->>API: POST /submit (or server auto-submits)
  Prof->>UI: Review / Grade & Publish Results
  Prof->>UI: Export Official PDF / Excel Report
```

### 2. Supported Question Types
| Type Code | Label | Auto-Graded | PDF Answer Booklet Rendering |
| :--- | :--- | :---: | :--- |
| `MCQ_SINGLE` | Multiple Choice (Single) | ✅ | Optical bubble sheet (`A`, `B`, `C`, ...) |
| `MCQ_MULTI` | Multiple Choice (Multiple) | ✅ | Optical bubble sheet (multi-select) |
| `TRUE_FALSE` | True / False | ✅ | `[ V ]` / `[ F ]` bubble options |
| `NUMERIC` | Numeric Response | ✅ | Framed numeric answer box |
| `SHORT_TEXT` | Short Answer | Manual / Exact | Configurable ruled writing lines |
| `ESSAY` / `FILL_BLANK` | Extended / Fill-in-Blank | Manual | Multi-line ruled booklet / inline blanks |

---

## 👥 Features by Role

<table>
  <thead>
    <tr>
      <th width="33%">🛡️ Administrator</th>
      <th width="33%">🎓 Professor</th>
      <th width="33%">📝 Student</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>
        • User directory & search<br/>
        • Approve student accounts<br/>
        • Verify professor accounts<br/>
        • Suspend / unsuspend / archive users<br/>
        • Academic CRUD (Departments, Classes, Courses)<br/>
        • Append-only security & audit log viewer
      </td>
      <td>
        • Manage classes & course assignments<br/>
        • Generate class invite QR codes<br/>
        • Versioned Question Bank (Markdown + image/audio/video attachments)<br/>
        • Exam Paper Editor (weights, shuffle, schedule, passing score)<br/>
        • Generate 8-char exam access codes & QR<br/>
        • Review submissions, manual grading, publish results<br/>
        • Export Official Exam Paper PDF & Grade Lists (PDF/XLSX)
      </td>
      <td>
        • Join classes via invite code or QR scanner<br/>
        • Join exams via 8-char code or QR scanner<br/>
        • View upcoming & available exams<br/>
        • Distraction-free exam runner with server timer & autosave<br/>
        • View published grades & detailed feedback
      </td>
    </tr>
  </tbody>
</table>

---

## 🔐 Security Architecture

| Layer | Mechanism |
| :--- | :--- |
| **Sessions** | Opaque random token in `HttpOnly`, `SameSite=Lax` cookie; only its **SHA-256** digest is stored in PostgreSQL for instant revocation on logout, ban, or password reset. |
| **CSRF Protection** | HMAC token bound to the session sent via `X-CSRF-Token` header + strict `Origin` verification on state-changing requests. |
| **Password Hashing** | `argon2` (`argon2id`) with timing-equalized login responses. |
| **No Account Enumeration** | Registration and password-reset endpoints return uniform responses regardless of whether an email exists. |
| **Audit Integrity** | Append-only audit and security event tables protected by PostgreSQL triggers (`BEFORE UPDATE OR DELETE` raises exception). |
| **Concurrency Safety** | Atomic access-code redemption and session locking handled directly in SQL transactions. |
| **Exam Proctoring** | Tracks tab switches, `visibilitychange`, focus loss, and fullscreen exits via `/student/sessions/:id/security-event`. |

---

## 📡 API Reference (`/api/v1`)

<details>
<summary><strong>Click to expand all REST endpoints</strong></summary>

| Group | Endpoints | Access |
| :--- | :--- | :--- |
| **Health** | `GET /health` | Public |
| **Auth** | `POST /auth/register`, `/auth/verify-email`, `/auth/login`, `/auth/forgot-password`, `/auth/reset-password` | Public (Rate-limited) |
| **Session** | `POST /auth/logout`, `GET /auth/me` | Authenticated (+CSRF) |
| **Admin** | `GET /admin/users`, `POST /admin/users/:id/suspend` `/unsuspend` `/archive`, `POST /admin/professors/:id/verify`, `POST /admin/students/:id/approve`, `GET /admin/audit-logs` | Admin |
| **Academic** | `GET /academic/departments`, `/academic/classes`, `/academic/courses`, `POST\|PUT\|DELETE /academic/*`, `POST /academic/classes/join`, `GET /academic/student/classes` | Mixed (Read / Admin / Professor / Student) |
| **Questions** | `GET\|POST /questions`, `GET\|PUT\|DELETE /questions/:id`, `GET\|POST /questions/categories` | Professor / Admin |
| **Exams** | `GET\|POST /exams`, `GET\|PUT /exams/:id`, `POST /exams/:id/questions`, `POST /exams/:id/publish` `/close`, `POST /exams/:id/codes` | Professor / Admin |
| **Grading** | `GET /exams/:id/submissions`, `GET\|POST /exams/:id/submissions/:sessionId`, `POST /exams/:id/publish-results` | Professor / Admin |
| **Student** | `POST /student/exams/join`, `GET /student/exams`, `POST /student/exams/:id/start`, `GET /student/sessions/:id`, `POST /student/sessions/:id/save` `/submit` `/security-event`, `GET /student/results`, `GET /student/results/:sessionId` | Student |
| **Uploads** | `POST /uploads`, `GET /uploads/:id` | Authenticated / Public media |

</details>

---

## 📂 Project Structure

```text
exam-platform/
├── client/                         # React 18 + Vite + Tailwind CSS SPA
│   ├── public/                     # Brand emblems (logo-emblem.png, favicon.png)
│   └── src/
│       ├── components/             # Alert, BubbleSheet, ExportModal, QrCodeBox, QrScannerModal, ...
│       ├── i18n/                   # en.json, fr.json, ar.json
│       ├── layouts/                # AppShell (collapsible sidebar), AuthLayout
│       ├── lib/                    # api.js, AuthContext, ConfirmContext, exportUtils.js (PDF/XLSX)
│       ├── pages/                  # 19 role-based pages (ExamPaperEditor, TakeExam, Dashboard, ...)
│       └── test/                   # Vitest + React Testing Library suite
├── server/                         # Express 5 + PostgreSQL API
│   ├── db/migrations/              # 8 incremental SQL-first migrations
│   ├── scripts/                    # gen-keys.js, migrate.js, seed.js, create-demo-users.js
│   ├── src/
│   │   ├── config/                 # Env & DB pool configuration
│   │   ├── middleware/             # Auth, RBAC, CSRF, rate-limit, error handler
│   │   ├── routes/                 # academic, admin, auth, exams, health, questions, student, uploads
│   │   └── services/               # Mailer & domain services
│   └── test/                       # Node native integration test suite
├── docker-compose.yml              # PostgreSQL 16 + Mailpit local stack
├── render.yaml                     # Render backend deployment config
└── vercel.json                     # Vercel frontend deployment config
```

---

## 🚀 Quick Start

### Prerequisites
- **Node.js 20.x**
- **Docker** (for PostgreSQL 16 + Mailpit)

### 1. Start Database & Mailpit
```bash
docker compose up -d
```
> Mailpit Web UI (caught verification & password-reset emails): `http://localhost:8025`

### 2. Configure & Start Backend
```bash
cd server
npm install
cp .env.example .env
npm run keys          # Paste the generated 3 secret keys into .env and set ADMIN_PASSWORD (12+ chars)
npm run db:setup      # Applies all SQL migrations and seeds admin, question types & sample data
npm run dev           # Starts API at http://localhost:4000/api/v1/health
```

### 3. Start Frontend
```bash
cd client
npm install
npm run dev           # Starts Vite dev server at http://localhost:5173 (proxies /api -> :4000)
```
> Keep `CLIENT_ORIGIN=http://localhost:5173` in `server/.env` and open the app via `http://localhost:5173` (not `127.0.0.1`) so `SameSite=Lax` cookies work seamlessly.

---

## 🧪 Testing

```bash
# Backend integration tests (creates & uses isolated exam_platform_test DB)
cd server && npm test

# Frontend unit & UI tests (Vitest + Testing Library)
cd client && npm test

# Frontend production build
cd client && npm run build
```

---

## 🗄️ Database Migrations

Schema changes follow a strict **SQL-first, append-only migration** rule:
- Migrations live in `server/db/migrations/<timestamp>_<name>/migration.sql`.
- Never edit an already-applied migration; create a new migration folder and run `npm run db:migrate`.
