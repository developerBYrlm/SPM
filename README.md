# Special Exam Management System (SEMS) — Northern University Bangladesh

**Version:** `4.0.89`  
**Live Backend API:** `https://spm-1-u37a.onrender.com`  
**Repository:** [developerBYrlm/SPM](https://github.com/developerBYrlm/SPM)

A full-stack MERN (MongoDB, Express, React, Node.js) web platform designed to digitalize and streamline the **Special Examination** application, multi-tier departmental review, physical permission workflow, fee consideration, exam scheduling, email notification, and official Admit Card PDF generation processes for **Northern University Bangladesh (NUB)**.

---

## Key Features

### Multi-Role Dashboards & Access Control
- **Student (`/student-dashboard`)**
  - Submit Special Exam applications (`Mid` / `Final`) with multi-course selection and PDF/Image supporting document upload.
  - Edit pending applications prior to final approval and track real-time Faculty & Authority recommendation statuses.
  - View department faculty directory and upcoming exam routines.
  - Download official, single-page A4 **Special Examination Admit Card (PDF)** once approved by the Controller of Examination.
- **Faculty (`/faculty-dashboard`)**
  - View department students and filter applications assigned to their faculty acronym (`Approved`, `Pending`, `Rejected`).
  - Approve or reject individual missed-course requests with instant optimistic UI updates.
- **ACAD (`/acad-dashboard`)**
  - Monitor departmental applications (`Approved`, `Pending`, `Rejected`) with highlighted **Total Fine** and **Adjusted / Considered Fine** visibility.
- **Authority (`/authority-dashboard`)** — *Multi-Tier Designation Hierarchy*
  - **`Department Head` / `Coordinator` / `Dean of the Faculty`:** Review applications, submit `Recommended` or `Unrecommended` evaluations, and grant physical approval in the **5+ Exam Permission** queue (with live sidebar pending count badge) for students exceeding 5 previous special exam attempts.
  - **`Controller of Examination`:** Issue final `Approved` or `Rejected` decisions, adjust fine amounts when applicable, upload exam routines, schedule application deadlines & exam start dates with automated email notices, and manage users.
- **IT Admin (`/it-dashboard`)**
  - Manage accounts across all roles (`Student`, `Faculty`, `ACAD`, `Authority` with designation, and `IT`), edit/remove members, and oversee system-wide applications.

### Document Generation, Security & Automation
- **Official NUB Admit Card PDF (`PDFKit`):** Generates an A4 framed Admit Card featuring the cropped Northern University Bangladesh crest/wordmark, unique reference ID, `APPROVED` status badge, student details card, missed course schedule table, Controller designation, candidate instructions, and a single green cursive signature (`GreatVibes-Regular.ttf`).
- **In-App Attachment Viewer (`AttachmentViewer`):** Full-width PDF (`iframe`) and image preview with direct *Open Full View* and *Download* controls.
- **Password Recovery (`OTP`):** 3-step email OTP verification with a 60-second timer (`Send OTP` -> `Verify OTP` -> `Update Password`) and show/hide password toggles (`PasswordInput`) across all profile & edit forms.
- **Non-Blocking Notifications & Pooling:** Pooled Nodemailer SMTP transport (`maxConnections: 5`) and background dispatch (`setImmediate`) ensure UI actions respond instantaneously while emails and syncs complete asynchronously.
- **Automated Exam Reminders:** Scheduled background job (`startExamScheduleMailJob`) sends deadline and start-date reminder notifications.
- **Optional Google Sheets Synchronization:** Automatically reconciles applications on startup and syncs submissions/updates/approvals in real time when service account credentials are provided via local `.json` or Render environment variables (gracefully skipped without errors if unconfigured).

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite 7, React Router DOM 7, Axios, Framer Motion, Tailwind CSS 4, React Data Table Component, Styled Components, React Icons, Font Awesome 6 |
| **Backend** | Node.js (ESM), Express 4, MongoDB & Mongoose 8, JWT (`jsonwebtoken`), `bcrypt` / `bcryptjs`, Multer 2, PDFKit, Nodemailer 9 (pooled SMTP), `googleapis` |
| **Dev Tooling** | `concurrently`, `nodemon`, ESLint 9 |

---

## Project Structure

```text
SPM/
├── package.json                      # Root scripts (concurrently server + Frontend)
├── .gitignore                        # Ignores .env*, node_modules/, dist/, uploads/, keys
├── Frontend/                         # React + Vite client application
│   ├── index.html
│   ├── vite.config.js
│   └── src/
│       ├── config/api.js             # Central API base URL (VITE_API_URL || Render URL)
│       ├── context/                  # authContext.jsx & global ToastContext.jsx
│       ├── pages/                    # Login (with v4.0.89 badge), ForgotPassword & Dashboards
│       ├── utils/                    # PrivateRoutes & RoleBaseRoutes guards
│       └── components/
│           ├── common/               # Avatar.jsx, PasswordInput.jsx, AttachmentViewer.jsx
│           ├── Dashboard/            # Authority dashboard, SpecialPermissionList, View/Edit
│           ├── student/              # Student portal & Admit Card download UI
│           ├── faculty/              # Faculty portal & course status views
│           ├── ACAD/                 # ACAD portal & fine tracking views
│           └── IT/                   # IT Admin directory & member management
└── server/                           # Express + MongoDB REST API
    ├── index.js                      # App entry, static mounts, DB init & scheduler
    ├── db/db.js                      # MongoDB connection setup
    ├── assets/                       # nub-logo.png & fonts/GreatVibes-Regular.ttf
    ├── models/                       # User, Student, StudentApplication, ExamRoutine, ExamSchedule, PasswordResetOtp
    ├── middleware/                   # JWT authMiddleware
    ├── routes/                       # Express route modules
    ├── controllers/                  # Business logic, PDF generator & UpdateControllers
    ├── services/                     # Email notifications & 5+ special permission mailers
    ├── jobs/                         # Exam schedule background cron/mail job
    ├── utils/                        # Pooled mailTransporter & multer helpers
    └── googleSheet/                  # googleSheetService.js (JSON file or env-var auth)
```

---

## API Overview

Base URL: `https://spm-1-u37a.onrender.com` (or `http://localhost:8000` locally)

| Module | Base Path | Key Capabilities |
| :--- | :--- | :--- |
| **Auth** | `/api/auth` | Login, JWT verification, `/me`, password reset, 3-step OTP recovery |
| **Students** | `/api/students` | List, add user (with role & authority designation), view, update, remove |
| **Faculty** | `/api/faculty` | List, view, edit, remove faculty accounts |
| **ACAD** | `/api/acad` | List, view, edit, remove ACAD accounts |
| **Authority** | `/api/authority` | List, view, edit, remove authority members & designations |
| **IT** | `/api/it` | List, view, edit, remove IT admins |
| **Applications** | `/api/student-application` | Apply (PDF/Image), update pending app, multi-tier recommend/approve/reject, 5+ exam physical permission (in-app & email link), fine consideration, download Admit Card PDF |
| **Routine** | `/api/routine` | Upload, fetch latest, and delete exam routines |
| **Exam Schedule** | `/api/exam-schedule` | Get and upsert department deadline & exam start dates |

---

## Local Setup & Installation

### Prerequisites
- **Node.js** `v18+` (recommended `v20+`)
- **MongoDB** URI (Atlas or local instance)

### 1. Clone the Repository
```bash
git clone https://github.com/developerBYrlm/SPM.git
cd SPM
```

### 2. Install Dependencies
```bash
npm install
cd server && npm install
cd ../Frontend && npm install
cd ..
```

### 3. Configure Environment Variables (Do NOT Commit `.env`)

Create `server/.env` using the template below:
```env
PORT=8000
MONGODB_URL=your_mongodb_connection_string
JWT_KEY=your_jwt_secret_key

# Server & Client URLs
SERVER_URL=http://localhost:8000
BACKEND_URL=http://localhost:8000
FRONTEND_URL=http://localhost:5173

# SMTP Mail Configuration (Gmail or custom SMTP)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_app_password
MAIL_FROM_NAME=Special Exam Management
MAIL_FROM_EMAIL=your_email@gmail.com

# Optional: Google Sheets Backup Sync
GOOGLE_SHEET_ID=your_google_spreadsheet_id
GOOGLE_SHEET_TAB_NAME=Sheet1
# Provide service account JSON directly in cloud/Render deployments (or place *.json in server/googleSheet/ locally):
# GOOGLE_SERVICE_ACCOUNT_JSON={"type":"service_account",...}
```

Optional local frontend override (`Frontend/.env.local`, ignored by Git):
```env
# Defaults to https://spm-1-u37a.onrender.com when omitted
VITE_API_URL=http://localhost:8000
```

### 4. Run the Application

- **Run Frontend & Backend together (from root):**
  ```bash
  npm run dev
  ```
- **Run Backend only:**
  ```bash
  cd server && npm run dev
  ```
- **Build Frontend for Production:**
  ```bash
  cd Frontend && npm run build
  ```

---

## Deployment Notes (Render + Vercel / Static Hosting)
- **Backend on Render:** Set all required variables (`MONGODB_URL`, `JWT_KEY`, `SMTP_*`, `SERVER_URL=https://spm-1-u37a.onrender.com`) in Render **Environment Variables**. If Google Sheets sync is desired on Render without uploading `.json` key files to GitHub, add `GOOGLE_SERVICE_ACCOUNT_JSON` (or `GOOGLE_SERVICE_ACCOUNT_BASE64`) in Render Environment Variables; otherwise Google Sheets sync safely skips with an informational log.
- **Frontend:** Uses [Frontend/src/config/api.js](Frontend/src/config/api.js) pointing to `https://spm-1-u37a.onrender.com` by default (can also be overridden via `VITE_API_URL`).

---

## Security & Privacy Notice
- All `.env`, `.env.local`, `*.env`, runtime uploads (`server/uploads/*`, `server/imageUploads/*`), and Google service account keys (`server/googleSheet/*.json`) are strictly excluded via `.gitignore`. Never commit secrets to version control.

---

*Developed by RLM (NUBian) — Northern University Bangladesh*
