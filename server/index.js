import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import path from "path";
import dns from "dns";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Ensure .env is always loaded from server/.env regardless of CWD
dotenv.config({ path: path.join(__dirname, ".env") });
dotenv.config();

// Global Connection
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder("ipv4first");
}

import connectToDatabase from "./db/db.js";

// Routes
import authRouter from "./routes/auth.js";
import authorityRouter from "./routes/authority.js";
import itRouter from "./routes/it.js";
import studentRouter from "./routes/student.js";
import facultyRouter from "./routes/faculty.js";
import acadRouter from "./routes/acad.js";
import studentApplicationRouter from "./routes/studentApplication.js";
import routineRouter from "./routes/routine.js";
import examScheduleRouter from "./routes/examSchedule.js";
import startExamScheduleMailJob from "./jobs/examScheduleMailJob.js";
import StudentApplication from "./models/StudentApplication.js";
import { syncAllApplicationsToSheet } from "./googleSheet/googleSheetService.js";

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Static folders
app.use("/imageUploads/uploads", express.static(path.join(__dirname, "imageUploads/uploads")));
app.use("/uploads/studentApplications", express.static(path.join(__dirname, "uploads/studentApplications")));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));
app.use("/uploads/routines", express.static(path.join(__dirname, "uploads/routines")));

// Connect to MongoDB
connectToDatabase().then(() => {
  // Sync applications to Google Sheet backup on startup
  StudentApplication.find({}).then((apps) => {
    if (apps && apps.length > 0) {
      syncAllApplicationsToSheet(apps).catch((err) => {
        console.warn("Startup Google Sheet sync warning:", err.message);
      });
    }
  }).catch((err) => {
    console.warn("Startup Google Sheet sync query error:", err.message);
  });
}).catch((err) => {
  console.error("Database connection failure:", err.message);
});

// API Routes
app.use("/api/auth", authRouter);
app.use("/api/authority", authorityRouter);
app.use("/api/it", itRouter);
app.use("/api/students", studentRouter);
app.use("/api/faculty", facultyRouter);
app.use("/api/acad", acadRouter);
app.use("/api/student-application", studentApplicationRouter);
app.use("/api/routine", routineRouter);
app.use("/api/exam-schedule", examScheduleRouter);

// Start mail job
startExamScheduleMailJob();

// Start Server
const PORT = process.env.PORT || 8000;

app.listen(PORT, () => {
  console.log("Server is running on port => " + PORT);
});