# SmartQ – Smart Hospital Queue Management System

A full-stack, real-time hospital appointment booking, digital token generation, and live queue tracking platform built with **React + Vite + TypeScript + Tailwind CSS**, **Node.js + Express + Socket.IO**, and **MongoDB + Mongoose**.

> **Skip the Waiting. Focus on Your Health.**

---

## 1. Key Features

- **Patient Portal**
  - Secure registration, login, and forgot/reset password flow (JWT + bcrypt).
  - Browse & search doctors by name, specialization, and department.
  - Step-by-step appointment booking with live time-slot availability and **atomic double-booking prevention**.
  - Automatic server-side daily token generation per doctor (`#001`, `#002`, ...).
  - QR code digital token + printable / downloadable appointment receipt.
  - Upcoming appointments, appointment history, and rule-based cancellation.
- **Live Queue Tracking (Real-Time via Socket.IO)**
  - Track by **Appointment ID** or **Doctor + Token #**.
  - Live updates without page refresh: Currently Consulting, Next Patient, Your Token, Patients Ahead, Estimated Waiting Time, and Queue Status (`Waiting`, `Your Turn`, `In Consultation`, `Completed`, `Skipped`, `Cancelled`).
  - Public hospital-wide live queue board showing separate queues per doctor.
- **Doctor Dashboard**
  - View today's queue, waiting sequence, patient details, and completed appointments.
  - Authorized queue controls: **Call Next**, **Start Consultation**, **Complete Consultation** (auto-advances queue to the next eligible patient), **Skip Patient** (with required reason), and **Recall Skipped Patient**.
  - Manage availability toggle, working days, hours, breaks, and consultation duration.
- **Admin Dashboard**
  - Real-time KPIs: total patients, doctors, appointments, today's bookings, waiting, completed, cancelled.
  - Full CRUD for **Doctors** (with linked login accounts) and **Departments**.
  - Monitor all live queues (with admin override controls), manage all appointments, and activate/deactivate patient accounts.
  - **Daily, Weekly, and Monthly Reports** powered by MongoDB aggregations with visual charts and CSV export.
- **Notifications & Extras**
  - Persistent in-app notifications (`NotificationBell`) + live Socket.IO turn alerts.
  - Nodemailer email confirmation, turn alert, and password reset service (SMTP-ready with safe console preview fallback in development).

---

## 2. Project Folder Structure

```text
d:\visionx\
├── backend/
│   ├── .env.example
│   ├── package.json
│   └── src/
│       ├── app.js                     # Express configuration, security, routes
│       ├── server.js                  # HTTP server, Socket.IO, DB bootstrap & auto-seed
│       ├── seed.js                    # Manual CLI database seeder
│       ├── config/
│       │   ├── db.js                  # MongoDB connection (+ optional dev fallback)
│       │   └── env.js                 # Environment variables
│       ├── models/
│       │   ├── User.js                # Users collection
│       │   ├── Department.js          # Departments collection
│       │   ├── Doctor.js              # Doctors collection
│       │   ├── Appointment.js         # Appointments collection (+ unique partial indexes)
│       │   ├── Queue.js               # Queue collection (per doctor per date)
│       │   ├── TokenCounter.js        # Atomic daily token sequence counter
│       │   └── Notification.js        # Persistent notifications
│       ├── middleware/
│       │   ├── auth.js                # JWT verification & RBAC authorize()
│       │   ├── validate.js            # Zod schema validator
│       │   └── errorHandler.js        # Centralized error handler & E11000 mapper
│       ├── services/
│       │   ├── queueService.js        # Core queue engine, atomic tokens & ETA
│       │   ├── socketService.js       # Socket.IO rooms & event emitters
│       │   ├── emailService.js        # Nodemailer email service
│       │   └── qrService.js           # QR code generator (data URL)
│       ├── controllers/
│       │   ├── authController.js
│       │   ├── departmentController.js
│       │   ├── doctorController.js
│       │   ├── appointmentController.js
│       │   ├── queueController.js
│       │   ├── adminController.js
│       │   └── notificationController.js
│       ├── routes/
│       │   ├── authRoutes.js
│       │   ├── departmentRoutes.js
│       │   ├── doctorRoutes.js
│       │   ├── appointmentRoutes.js
│       │   ├── queueRoutes.js
│       │   ├── adminRoutes.js
│       │   └── notificationRoutes.js
│       └── utils/
│           ├── dateUtils.js
│           ├── idGenerator.js
│           └── seedData.js
├── frontend/
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   ├── tsconfig.json
│   ├── vite.config.ts
│   └── src/
│       ├── main.tsx
│       ├── App.tsx
│       ├── index.css
│       ├── types/index.ts
│       ├── lib/
│       │   ├── api.ts                 # Axios client with JWT interceptor
│       │   ├── socket.ts              # Socket.IO singleton client
│       │   └── format.ts              # Formatting helpers
│       ├── context/
│       │   ├── AuthContext.tsx
│       │   └── ToastContext.tsx
│       ├── components/
│       │   ├── Navbar.tsx
│       │   ├── Footer.tsx
│       │   ├── ProtectedRoute.tsx
│       │   ├── StatusBadge.tsx
│       │   ├── LoadingSpinner.tsx
│       │   ├── ConfirmModal.tsx
│       │   ├── NotificationBell.tsx
│       │   └── TokenReceiptModal.tsx
│       └── pages/
│           ├── LandingPage.tsx
│           ├── LoginPage.tsx
│           ├── RegisterPage.tsx
│           ├── ForgotPasswordPage.tsx
│           ├── ResetPasswordPage.tsx
│           ├── DoctorsPage.tsx
│           ├── BookAppointmentPage.tsx
│           ├── LiveQueuePage.tsx
│           ├── PatientDashboard.tsx
│           ├── DoctorDashboard.tsx
│           └── AdminDashboard.tsx
└── README.md
```

---

## 3. Database Schema (MongoDB / Mongoose)

| Collection | Key Fields | Indexes & Guarantees |
| --- | --- | --- |
| `users` | `userId`, `fullName`, `email`, `phone`, `password` (bcrypt hashed, `select: false`), `role` (`patient`/`doctor`/`admin`), `isActive`, `resetPasswordToken`, `resetPasswordExpires`, `createdAt` | Unique `userId`, unique `email` |
| `departments` | `departmentId`, `departmentName`, `description`, `icon`, `floor`, `isActive` | Unique `departmentId`, unique `departmentName` |
| `doctors` | `doctorId`, `userId`, `name`, `email`, `specialization`, `qualification`, `experienceYears`, `departmentId`, `consultationDuration`, `availability` (`days`, `startTime`, `endTime`, `breakStart`, `breakEnd`, `maxPatientsPerDay`, `isAvailableToday`), `consultationFee`, `roomNumber`, `avatar`, `bio`, `status` | Unique `doctorId`, text index on `name`/`specialization`/`qualification` |
| `appointments` | `appointmentId`, `patientId`, `doctorId`, `departmentId`, `appointmentDate` (`YYYY-MM-DD`), `timeSlot` (`HH:mm`), `tokenNumber`, `queueStatus`, `consultationFee`, `reason`, `skipReason`, `cancellationReason`, `qrCodeDataUrl`, timestamps | Unique partial index `(doctorId, appointmentDate, timeSlot)` for non-cancelled slots; unique `(doctorId, appointmentDate, tokenNumber)` |
| `queues` | `queueId`, `doctorId`, `queueDate`, `currentToken`, `nextToken`, `waitingPatients`, `completedPatients`, `skippedPatients`, `cancelledPatients`, `queueStatus`, `lastUpdatedAt` | Unique `(doctorId, queueDate)` |
| `tokencounter` | `doctorId`, `queueDate`, `seq` | Unique `(doctorId, queueDate)` — atomically incremented via `findOneAndUpdate` |
| `notifications` | `notificationId`, `userId`, `title`, `message`, `type`, `appointmentId`, `isRead`, `createdAt` | Indexed `userId`, `isRead` |

---

## 4. REST API Documentation

Base URL: `http://localhost:5000/api`

### Health
- `GET /health` — Server and database status

### Authentication (`/api/auth`)
- `POST /auth/register` — Register a new patient account
- `POST /auth/login` — Login (patient, doctor, or admin); returns JWT token
- `POST /auth/forgot-password` — Send password reset token (30 min expiry)
- `POST /auth/reset-password` — Reset password using token
- `GET /auth/me` — Current authenticated user & doctor profile *(Auth)*
- `PATCH /auth/profile` — Update full name / mobile number *(Auth)*

### Departments & Doctors
- `GET /departments` — List active departments with doctor counts
- `GET /departments/:id` — Get single department
- `GET /doctors?search=&department=&specialization=` — Search & list doctors
- `GET /doctors/:id` — Get doctor details
- `GET /doctors/:id/slots?date=YYYY-MM-DD` — Real-time available/booked slots
- `GET /doctors/me/dashboard?date=YYYY-MM-DD` — Doctor's live queue & appointments *(Doctor)*
- `PATCH /doctors/me/availability` — Update doctor schedule / availability *(Doctor)*

### Appointments (`/api/appointments`)
- `POST /appointments` — Book appointment, assign atomic token & QR code *(Patient)*
- `GET /appointments/my?scope=upcoming|history|all` — Patient's bookings with live metrics *(Patient)*
- `GET /appointments/:id` — View single appointment details *(Owner/Doctor/Admin)*
- `PATCH /appointments/:id/cancel` — Cancel appointment per hospital rules & free slot *(Owner/Admin)*

### Live Queue & Control (`/api/queues`)
- `GET /queues/live?date=YYYY-MM-DD` — Public live overview of all doctors' queues
- `GET /queues/doctor/:doctorId?date=YYYY-MM-DD` — Live queue snapshot for a doctor
- `GET /queues/track/:appointmentId` — Track a token live (privacy-safe)
- `GET /queues/track?doctorId=&tokenNumber=&date=` — Track by doctor + token #
- `POST /queues/call-next` — Call next waiting patient *(Doctor / Admin)*
- `POST /queues/start` — Start consultation *(Doctor / Admin)*
- `POST /queues/complete` — Complete consultation & auto-call next patient *(Doctor / Admin)*
- `POST /queues/skip` — Skip patient with required `reason` *(Doctor / Admin)*
- `POST /queues/recall` — Return skipped patient to waiting queue *(Doctor / Admin)*

### Admin (`/api/admin`, Admin role only)
- `GET /admin/overview` — KPI summary counters
- `GET /admin/reports?period=daily|weekly|monthly` — Aggregated analytics report
- `GET /admin/queues` — Live queue monitoring with patient details
- `GET /admin/appointments?date=&status=&doctorId=&search=` — All appointments
- `GET /admin/patients?search=` — Patient accounts & visit counts
- `PATCH /admin/patients/:id/toggle-status` — Activate/deactivate patient
- `POST /admin/departments` | `PATCH /admin/departments/:id` | `DELETE /admin/departments/:id`
- `POST /admin/doctors` | `PATCH /admin/doctors/:id` | `DELETE /admin/doctors/:id`

### Notifications (`/api/notifications`)
- `GET /notifications` — List user notifications & unread count *(Auth)*
- `PATCH /notifications/:id/read` — Mark notification as read *(Auth)*
- `PATCH /notifications/read-all` — Mark all read *(Auth)*

### Socket.IO Events
- Client emits: `join:doctorQueue`, `leave:doctorQueue`, `join:appointment`, `join:user`, `join:adminQueues`
- Server emits: `queue:updated`, `appointment:updated`, `notification:new`

---

## 5. Environment Variables

### Backend (`backend/.env`)
```env
NODE_ENV=development
PORT=5000
CLIENT_URL=http://localhost:5173
MONGODB_URI=mongodb://127.0.0.1:27017/smartq
ALLOW_IN_MEMORY_FALLBACK=true
USE_IN_MEMORY_DB=false
JWT_SECRET=replace-with-a-strong-random-64-char-secret
JWT_EXPIRES_IN=7d
CANCELLATION_MIN_MINUTES_BEFORE=60
DEFAULT_CONSULTATION_DURATION=10
SMTP_HOST=
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=
SMTP_PASS=
SMTP_FROM="SmartQ Hospital <no-reply@smartq.hospital>"
```

> **Note:** If you do not have MongoDB installed locally, keeping `ALLOW_IN_MEMORY_FALLBACK=true` in development automatically starts an embedded MongoDB engine (`mongodb-memory-server`) so the entire app works immediately with real Mongoose collections, indexes, and aggregations. For persistent production storage, set `MONGODB_URI` to your local MongoDB or MongoDB Atlas connection string.

### Frontend (`frontend/.env`)
```env
VITE_API_URL=http://localhost:5000/api
VITE_SOCKET_URL=http://localhost:5000
```

---

## 6. Installation & Running Locally

### Prerequisites
- Node.js v18+ (tested on v24)
- MongoDB (local or Atlas — optional in dev due to embedded fallback)

### Step 1: Install Backend Dependencies
```bash
cd backend
npm install
```

### Step 2: Install Frontend Dependencies
```bash
cd frontend
npm install
```

### Step 3: Start Backend Server
```bash
cd backend
npm run dev
# API runs at http://localhost:5000
```
On first boot, the server automatically seeds **6 departments**, **6 doctors** (with login accounts), **1 admin**, and **1 demo patient**. You can also run `npm run seed` manually.

### Step 4: Start Frontend Dev Server
```bash
cd frontend
npm run dev
# App runs at http://localhost:5173
```

*(Windows PowerShell note: if `npm` script execution policy is restricted, run `npm.cmd run dev`.)*

---

## 7. Seeded Demo Accounts

| Role | Email | Password |
| --- | --- | --- |
| **Admin** | `admin@smartq.hospital` | `Admin@123` |
| **Doctor (Cardiology)** | `arjun.mehta@smartq.hospital` | `Doctor@123` |
| **Doctor (Neurology)** | `priya.nair@smartq.hospital` | `Doctor@123` |
| **Doctor (Pediatrics)** | `kavya.sharma@smartq.hospital` | `Doctor@123` |
| **Doctor (Orthopedics)** | `rohan.kulkarni@smartq.hospital` | `Doctor@123` |
| **Doctor (Dermatology)** | `sneha.iyer@smartq.hospital` | `Doctor@123` |
| **Doctor (General Medicine)** | `vikram.rao@smartq.hospital` | `Doctor@123` |
| **Patient** | `patient@smartq.hospital` | `Patient@123` |

---

## 8. Testing Instructions

1. **Patient Flow**: Register a new patient (or sign in as `patient@smartq.hospital`), go to **Book Appointment**, choose a department, doctor, date, and open time slot. Confirm and verify the generated token (`#001`) and QR code receipt.
2. **Double-Booking Prevention**: Open a second browser/incognito tab as another patient and confirm the already-booked slot is disabled (and rejected with `409 Conflict` if called directly via API).
3. **Real-Time Queue Tracking**:
   - Open **Live Queue Tracker** (`/live-queue?appointmentId=...`) in one window.
   - Sign in as the booked doctor (`arjun.mehta@smartq.hospital`) in another window.
   - Click **Call Next Patient** → **Start Consultation** → **Complete Consultation**.
   - Watch the patient's Live Queue dashboard and notification bell update **instantly without refreshing**.
4. **Skip & Recall**: Skip a waiting or active patient with a reason; verify the next patient is called automatically and that the skipped patient can be recalled.
5. **Cancellation**: Cancel a waiting appointment from the Patient Dashboard and verify the time slot is immediately freed for booking again.
6. **Admin Portal & RBAC**: Verify a patient cannot access `/admin/dashboard` or call queue control APIs (`403 Forbidden`). Sign in as `admin@smartq.hospital` to add/edit doctors & departments, monitor live queues, and export daily/weekly/monthly CSV reports.
