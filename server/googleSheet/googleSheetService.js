import "dotenv/config";
import { google } from "googleapis";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";
import dns from "node:dns";

// Optimize DNS resolution to prevent IPv6 latency on Windows
try {
  dns.setDefaultResultOrder("ipv4first");
  dns.setServers(["8.8.8.8", "1.1.1.1"]);
} catch {
  // Ignore in environments where setting DNS is restricted
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SPREADSHEET_ID =
  process.env.GOOGLE_SHEET_ID || "1znIvCWAFUnnGsnzOcSGxvRWrZzHTEEFfdjR1mzgZIwk";
const TAB_NAME = process.env.GOOGLE_SHEET_TAB_NAME || "Sheet1";

// Persistent in-memory singletons for lightning-fast updates
let cachedSheetsClient = null;
let hasLoggedMissingCredentials = false;
// Maps composite unique key "<STUDENT_ID>||<EXAM_TYPE>||<SEMESTER>" -> 1-based row number
const applicationRowCache = new Map();

const normalizeKeyPart = (value) =>
  String(value || "")
    .trim()
    .replace(/\s+/g, " ")
    .toUpperCase();

const buildApplicationUniqueKey = (studentId, missedExamType, semester) => {
  const sid = normalizeKeyPart(studentId);
  const etype = normalizeKeyPart(missedExamType);
  const sem = normalizeKeyPart(semester);
  return `${sid}||${etype}||${sem}`;
};

// Resolve Google Service Account credentials from env vars (Render/production) or local JSON file
const getGoogleAuthConfig = () => {
  // 1. JSON string via environment variable (recommended for Render / cloud deployments)
  const rawJson = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if (rawJson && rawJson.trim()) {
    try {
      const credentials = JSON.parse(rawJson.trim());
      if (credentials.private_key) {
        credentials.private_key = credentials.private_key.replace(/\\n/g, "\n");
      }
      return { credentials };
    } catch (parseErr) {
      console.warn("[GoogleSheet] Invalid GOOGLE_SERVICE_ACCOUNT_JSON format:", parseErr.message);
    }
  }

  // 2. Base64-encoded service account JSON via environment variable
  const rawBase64 = process.env.GOOGLE_SERVICE_ACCOUNT_BASE64;
  if (rawBase64 && rawBase64.trim()) {
    try {
      const decoded = Buffer.from(rawBase64.trim(), "base64").toString("utf8");
      const credentials = JSON.parse(decoded);
      if (credentials.private_key) {
        credentials.private_key = credentials.private_key.replace(/\\n/g, "\n");
      }
      return { credentials };
    } catch (parseErr) {
      console.warn("[GoogleSheet] Invalid GOOGLE_SERVICE_ACCOUNT_BASE64 format:", parseErr.message);
    }
  }

  // 3. Individual client_email + private_key env vars
  if (process.env.GOOGLE_CLIENT_EMAIL && process.env.GOOGLE_PRIVATE_KEY) {
    return {
      credentials: {
        client_email: process.env.GOOGLE_CLIENT_EMAIL.trim(),
        private_key: process.env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, "\n"),
      },
    };
  }

  // 4. Local service account JSON file in googleSheet directory
  const customPath = process.env.GOOGLE_SHEET_KEY_PATH;
  if (customPath && fs.existsSync(customPath)) {
    return { keyFile: customPath };
  }

  const expectedFile = path.join(__dirname, "iconic-rampart-511715-i9-4f770a8cb81f.json");
  if (fs.existsSync(expectedFile)) {
    return { keyFile: expectedFile };
  }

  if (fs.existsSync(__dirname)) {
    const files = fs.readdirSync(__dirname);
    const jsonFile = files.find((f) => f.endsWith(".json"));
    if (jsonFile) {
      return { keyFile: path.join(__dirname, jsonFile) };
    }
  }

  return null;
};

/**
 * Get authenticated Google Sheets client (returns null cleanly if credentials are unavailable)
 */
export const getSheetsClient = async () => {
  if (cachedSheetsClient) {
    return cachedSheetsClient;
  }

  const authConfig = getGoogleAuthConfig();
  if (!authConfig) {
    if (!hasLoggedMissingCredentials) {
      hasLoggedMissingCredentials = true;
      console.log(
        "[GoogleSheet] Optional Google Sheet sync disabled: no service account JSON file or GOOGLE_SERVICE_ACCOUNT_JSON environment variable configured."
      );
    }
    return null;
  }

  const auth = new google.auth.GoogleAuth({
    ...authConfig,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });

  cachedSheetsClient = google.sheets({ version: "v4", auth });
  return cachedSheetsClient;
};

/**
 * Format courses array into clean multiline string
 * Each course is on its own separate line (\n)
 */
export const formatCoursesString = (courses = []) => {
  if (!courses || !courses.length) return "N/A";

  return courses
    .map((c) => {
      const code = c.courseId || "";
      const title = c.courseTitle || "";
      const acr = c.facultyAcr ? ` [${c.facultyAcr}]` : "";
      return `${code}${title ? ` - ${title}` : ""}${acr}`.trim();
    })
    .filter(Boolean)
    .join("\n");
};

/**
 * Format date for sheet display (DD/MM/YYYY)
 */
export const formatDateString = (dateVal) => {
  if (!dateVal) {
    const today = new Date();
    const day = String(today.getDate()).padStart(2, "0");
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const year = today.getFullYear();
    return `${day}/${month}/${year}`;
  }
  try {
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return String(dateVal);
    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
  } catch {
    return String(dateVal);
  }
};

/**
 * Get sheet tab name directly without extra network request
 */
export const getSheetTabName = async () => {
  return TAB_NAME;
};

/**
 * Map application data to Google Sheet row array based on column structure:
 * Column A: Student ID
 * Column B: Department
 * Column C: Application Submit Date
 * Column D: Name
 * Column E: Exam Type
 * Column F: Semester
 * Column G: Section
 * Column H: Courses (multiline \n)
 * Column I: Reason
 * Column J: Authority status
 */
export const buildRowFromApplication = (application) => {
  return [
    application.studentId ? String(application.studentId).trim().toUpperCase() : "",
    application.department ? String(application.department).trim().toUpperCase() : "",
    formatDateString(application.createdAt || application.missedExamDate),
    application.name || "",
    application.missedExamType ? String(application.missedExamType).trim() : "",
    application.semester ? String(application.semester).trim().toUpperCase() : "",
    application.section ? String(application.section).trim().toUpperCase() : "",
    formatCoursesString(application.courses),
    application.reason || "",
    application.authorityStatus || "Pending",
  ];
};

/**
 * Refresh in-memory row index cache across ALL rows of the Google Sheet
 * Unique identity: (Student ID + Exam Type + Semester)
 */
const refreshApplicationRowCache = async (sheets) => {
  const response = await sheets.spreadsheets.values.get({
    spreadsheetId: SPREADSHEET_ID,
    range: `'${TAB_NAME}'!A:F`,
  });

  const rows = response.data.values || [];
  applicationRowCache.clear();

  // Row 1 (index 0) is header
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i] || [];
    const cellId = normalizeKeyPart(row[0]); // Column A: Student ID
    if (!cellId) continue;

    const cellExamType = normalizeKeyPart(row[4]); // Column E: Exam Type
    const cellSemester = normalizeKeyPart(row[5]); // Column F: Semester
    const compositeKey = buildApplicationUniqueKey(cellId, cellExamType, cellSemester);
    applicationRowCache.set(compositeKey, i + 1);
  }
};

/**
 * Locate exact 1-indexed row number in Google Sheet by (Student ID + Exam Type + Semester).
 * Falls back to full sheet scan when not found in cache so any existing row is accurately detected.
 */
export const findRowNumberByApplication = async (
  sheets,
  { studentId, missedExamType, semester },
  forceRefresh = false
) => {
  const sid = normalizeKeyPart(studentId);
  if (!sid) return null;

  const targetKey = buildApplicationUniqueKey(sid, missedExamType, semester);

  if (!forceRefresh && applicationRowCache.has(targetKey)) {
    return applicationRowCache.get(targetKey);
  }

  await refreshApplicationRowCache(sheets);
  return applicationRowCache.get(targetKey) || null;
};

/**
 * 1. Student applies (or re-submits):
 *    - If same (Student ID + Exam Type + Semester) already exists -> override/update that row.
 *    - If unique key differs (e.g. different Exam Type or Semester) -> append a new row.
 */
export const syncNewApplicationToSheet = async (application) => {
  const startTime = Date.now();
  try {
    if (!application || !application.studentId) return;

    const sheets = await getSheetsClient();
    if (!sheets) return;
    const studentId = String(application.studentId).trim();
    const compositeKey = buildApplicationUniqueKey(
      studentId,
      application.missedExamType,
      application.semester
    );

    if (!application.authorityStatus) {
      application.authorityStatus = "Pending";
    }

    const rowValues = buildRowFromApplication(application);

    // Check full sheet by composite key (Student ID + Exam Type + Semester)
    const existingRow = await findRowNumberByApplication(
      sheets,
      {
        studentId,
        missedExamType: application.missedExamType,
        semester: application.semester,
      },
      true
    );

    if (existingRow) {
      console.log(
        `[GoogleSheet] Matching application (${compositeKey}) found at row ${existingRow}. Overriding row...`
      );
      await sheets.spreadsheets.values.update({
        spreadsheetId: SPREADSHEET_ID,
        range: `'${TAB_NAME}'!A${existingRow}:J${existingRow}`,
        valueInputOption: "USER_ENTERED",
        requestBody: {
          values: [rowValues],
        },
      });
      applicationRowCache.set(compositeKey, existingRow);
      console.log(
        `[GoogleSheet] Row ${existingRow} updated for ${compositeKey} in ${Date.now() - startTime}ms`
      );
      return;
    }

    // Append new row (preserves previous rows for other semesters/exam types)
    const response = await sheets.spreadsheets.values.append({
      spreadsheetId: SPREADSHEET_ID,
      range: `'${TAB_NAME}'!A:J`,
      valueInputOption: "USER_ENTERED",
      insertDataOption: "INSERT_ROWS",
      requestBody: {
        values: [rowValues],
      },
    });

    const updatedRange = response.data.updates?.updatedRange || "";
    const match = updatedRange.match(/!A(\d+):/i) || updatedRange.match(/(\d+)$/);
    if (match && match[1]) {
      applicationRowCache.set(compositeKey, parseInt(match[1], 10));
    }

    console.log(
      `[GoogleSheet] New application row appended for ${compositeKey} (Status: ${application.authorityStatus}) in ${Date.now() - startTime}ms`
    );
  } catch (error) {
    console.error(
      `[GoogleSheet] Error syncing new application for student ${application?.studentId}:`,
      error.message
    );
  }
};

/**
 * 2. Authority approved or rejected: match exact (Student ID + Exam Type + Semester) row and update Column J
 */
export const syncAuthorityStatusToSheet = async (applicationOrStudentId, newAuthorityStatus) => {
  const startTime = Date.now();
  try {
    if (!applicationOrStudentId) return;

    const sheets = await getSheetsClient();
    if (!sheets) return;

    const isObj = typeof applicationOrStudentId === "object" && applicationOrStudentId !== null;
    const studentId = isObj ? applicationOrStudentId.studentId : applicationOrStudentId;
    const missedExamType = isObj ? applicationOrStudentId.missedExamType : "";
    const semester = isObj ? applicationOrStudentId.semester : "";

    if (!studentId) return;

    const cleanId = String(studentId).trim();
    const statusVal = newAuthorityStatus || "Pending";
    const compositeKey = buildApplicationUniqueKey(cleanId, missedExamType, semester);

    let rowNumber = await findRowNumberByApplication(
      sheets,
      { studentId: cleanId, missedExamType, semester },
      true
    );

    // Legacy fallback if called with bare studentId string without examType/semester
    if (!rowNumber && !missedExamType && !semester) {
      await refreshApplicationRowCache(sheets);
      const prefix = `${normalizeKeyPart(cleanId)}||`;
      for (const [key, rNum] of applicationRowCache.entries()) {
        if (key.startsWith(prefix)) {
          rowNumber = rNum;
          break;
        }
      }
    }

    if (!rowNumber) {
      console.log(
        `[GoogleSheet] Row not found for ${compositeKey} during status update. Pulling full application from DB...`
      );
      if (isObj && applicationOrStudentId.missedExamType) {
        await syncNewApplicationToSheet({
          ...applicationOrStudentId,
          authorityStatus: statusVal,
        });
      } else {
        const { default: StudentApplication } = await import("../models/StudentApplication.js");
        const app = await StudentApplication.findOne({ studentId: cleanId }).sort({ createdAt: -1 });
        if (app) {
          app.authorityStatus = statusVal;
          await syncNewApplicationToSheet(app);
        }
      }
      return;
    }

    // Update ONLY Column J (Authority status) for that exact matched application row
    await sheets.spreadsheets.values.update({
      spreadsheetId: SPREADSHEET_ID,
      range: `'${TAB_NAME}'!J${rowNumber}`,
      valueInputOption: "USER_ENTERED",
      requestBody: {
        values: [[statusVal]],
      },
    });

    console.log(
      `[GoogleSheet] Authority status updated to '${statusVal}' for ${compositeKey} at row ${rowNumber} in ${Date.now() - startTime}ms`
    );
  } catch (error) {
    console.error(`[GoogleSheet] Error updating Authority status:`, error.message);
  }
};

/**
 * 3. Student updates application: match exact (Student ID + Exam Type + Semester) row and update it;
 *    if not present yet, append a new row without overwriting other semesters/exam types.
 */
export const syncUpdatedApplicationToSheet = async (application) => {
  const startTime = Date.now();
  try {
    if (!application || !application.studentId) return;

    const sheets = await getSheetsClient();
    if (!sheets) return;
    const studentId = String(application.studentId).trim();
    const compositeKey = buildApplicationUniqueKey(
      studentId,
      application.missedExamType,
      application.semester
    );

    const rowNumber = await findRowNumberByApplication(
      sheets,
      {
        studentId,
        missedExamType: application.missedExamType,
        semester: application.semester,
      },
      true
    );

    const rowValues = buildRowFromApplication(application);

    if (!rowNumber) {
      console.log(
        `[GoogleSheet] Matching application (${compositeKey}) not found during update. Appending new row...`
      );
      await syncNewApplicationToSheet(application);
      return;
    }

    await sheets.spreadsheets.values.update({
      spreadsheetId: SPREADSHEET_ID,
      range: `'${TAB_NAME}'!A${rowNumber}:J${rowNumber}`,
      valueInputOption: "USER_ENTERED",
      requestBody: {
        values: [rowValues],
      },
    });

    applicationRowCache.set(compositeKey, rowNumber);
    console.log(
      `[GoogleSheet] Updated application data for ${compositeKey} at row ${rowNumber} in ${Date.now() - startTime}ms`
    );
  } catch (error) {
    console.error(
      `[GoogleSheet] Error syncing updated application for student ${application?.studentId}:`,
      error.message
    );
  }
};

/**
 * Bulk sync for startup reconciliation: checks uniqueness by (Student ID + Exam Type + Semester)
 */
export const syncAllApplicationsToSheet = async (applications = []) => {
  const startTime = Date.now();
  try {
    if (!applications || !applications.length) return { success: true, count: 0 };
    const sheets = await getSheetsClient();
    if (!sheets) return { success: false, skipped: true, count: 0 };

    await refreshApplicationRowCache(sheets);

    let count = 0;
    for (const app of applications) {
      if (!app || !app.studentId) continue;
      const compositeKey = buildApplicationUniqueKey(
        app.studentId,
        app.missedExamType,
        app.semester
      );
      if (!applicationRowCache.has(compositeKey)) {
        await syncNewApplicationToSheet(app);
        count++;
      }
    }

    if (count > 0) {
      console.log(`[GoogleSheet] Synced ${count} missing applications in ${Date.now() - startTime}ms`);
    }
    return { success: true, count };
  } catch (error) {
    console.error("[GoogleSheet] Bulk sync error:", error.message);
    return { success: false, error: error.message };
  }
};

export default {
  syncNewApplicationToSheet,
  syncUpdatedApplicationToSheet,
  syncAuthorityStatusToSheet,
  syncAllApplicationsToSheet,
};
