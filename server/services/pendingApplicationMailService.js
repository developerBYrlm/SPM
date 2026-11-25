import StudentApplication from "../models/StudentApplication.js";
import User from "../models/User.js";
import PendingMailLog from "../models/PendingMailLog.js";
import { sendEmail } from "./emailService.js";

// Change value to uppercase format
const normalize = (value) => value?.toString().trim().toUpperCase() || "";

// Get user role in lowercase
const getUserRole = (user) => user.role?.toString().trim().toLowerCase() || "";

// Build application view link
const buildApplicationViewLink = (applicationId, targetType) => {
  const baseUrl = process.env.FRONTEND_URL || "https://spm-2-j7gf.onrender.com";

  if (targetType === "faculty") {
    return `${baseUrl}/faculty-dashboard/application/application-view/${applicationId}`;
  }

  if (targetType === "authority") {
    return `${baseUrl}/authority-dashboard/application/application-view/${applicationId}`;
  }

  return `${baseUrl}/login`;
};

// Get courses for the receiver
const getCoursesForRecipient = ({ application, targetType, facultyAcr }) => {
  const courses = application.courses || [];

  if (targetType === "faculty") {
    return courses.filter(
      (course) => normalize(course.facultyAcr) === normalize(facultyAcr)
    );
  }

  return courses;
};

// Build course table rows
const buildCourseRows = ({ application, targetType, facultyAcr }) => {
  const courses = getCoursesForRecipient({
    application,
    targetType,
    facultyAcr,
  });

  if (!courses.length) {
    return `
      <tr>
        <td colspan="3" style="padding: 10px 14px; text-align: center; color: #94a3b8; font-style: italic;">No course details found</td>
      </tr>
    `;
  }

  return courses
    .map(
      (course, i) => `
    <tr style="background-color: ${i % 2 === 0 ? "#ffffff" : "#f8fafc"};">
      <td style="padding: 10px 14px; border-bottom: 1px solid #e2e8f0; font-weight: 600; color: #0f172a;">${course.courseId || "N/A"}</td>
      <td style="padding: 10px 14px; border-bottom: 1px solid #e2e8f0; color: #334155;">${course.courseTitle || "N/A"}</td>
      <td style="padding: 10px 14px; border-bottom: 1px solid #e2e8f0; color: #2563eb; font-weight: 600;">${course.facultyAcr || "N/A"}</td>
    </tr>
  `
    )
    .join("");
};

// Build modern pending application email
const buildPendingMailHtml = ({
  application,
  recipient,
  targetType,
  facultyAcr,
}) => {
  const viewLink = buildApplicationViewLink(application._id, targetType);
  const targetText =
    targetType === "authority"
      ? `Authority Review & Recommendation (${recipient.designation || "Authority"})`
      : `Faculty Course Verification (${facultyAcr || "Course Faculty"})`;

  const courseSectionTitle =
    targetType === "faculty"
      ? "Your Assigned Pending Courses"
      : "Application Courses";

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <title>Pending Special Exam Application</title>
    </head>
    <body style="margin: 0; padding: 0; background-color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1e293b;">
      <table width="100%" cellpadding="0" cellspacing="0" style="padding: 30px 15px;">
        <tr>
          <td align="center">
            <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 620px; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 18px rgba(0, 0, 0, 0.06); border: 1px solid #e2e8f0;">
              
              <!-- Header -->
              <tr>
                <td style="background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%); padding: 26px 24px; text-align: center; color: #ffffff;">
                  <div style="font-size: 13px; text-transform: uppercase; letter-spacing: 1.5px; opacity: 0.9; margin-bottom: 6px; font-weight: 600;">Northern University Bangladesh</div>
                  <h1 style="margin: 0; font-size: 22px; font-weight: 700;">Pending Special Exam Application</h1>
                  <p style="margin: 6px 0 0; font-size: 14px; opacity: 0.95;">Action Required</p>
                </td>
              </tr>

              <!-- Content -->
              <tr>
                <td style="padding: 28px 24px;">
                  <p style="margin: 0 0 16px; font-size: 15px; color: #334155;">
                    Respected <strong>${recipient.name || "Colleague"}</strong>,
                  </p>
                  <p style="margin: 0 0 20px; font-size: 14.5px; color: #475569; line-height: 1.6;">
                    A student has submitted an application for the upcoming Special Examination that requires your <strong>${targetText}</strong>.
                  </p>

                  <!-- Info Table -->
                  <table width="100%" cellpadding="0" cellspacing="0" style="border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden; margin-bottom: 22px; font-size: 13.5px;">
                    <tr style="background-color: #f8fafc;">
                      <td style="padding: 10px 14px; width: 36%; color: #64748b; font-weight: 600; border-bottom: 1px solid #e2e8f0;">Student ID</td>
                      <td style="padding: 10px 14px; color: #0f172a; font-weight: 700; border-bottom: 1px solid #e2e8f0;">${application.studentId}</td>
                    </tr>
                    <tr>
                      <td style="padding: 10px 14px; color: #64748b; font-weight: 600; border-bottom: 1px solid #e2e8f0;">Student Name</td>
                      <td style="padding: 10px 14px; color: #0f172a; border-bottom: 1px solid #e2e8f0;">${application.name}</td>
                    </tr>
                    <tr style="background-color: #f8fafc;">
                      <td style="padding: 10px 14px; color: #64748b; font-weight: 600; border-bottom: 1px solid #e2e8f0;">Department</td>
                      <td style="padding: 10px 14px; color: #0f172a; border-bottom: 1px solid #e2e8f0;">${application.department}</td>
                    </tr>
                    <tr>
                      <td style="padding: 10px 14px; color: #64748b; font-weight: 600; border-bottom: 1px solid #e2e8f0;">Exam Type</td>
                      <td style="padding: 10px 14px; color: #0f172a; text-transform: capitalize; border-bottom: 1px solid #e2e8f0;">${application.missedExamType}</td>
                    </tr>
                    <tr style="background-color: #f8fafc;">
                      <td style="padding: 10px 14px; color: #64748b; font-weight: 600;">Action Purpose</td>
                      <td style="padding: 10px 14px; color: #2563eb; font-weight: 700;">${targetText}</td>
                    </tr>
                  </table>

                  <!-- Courses Table -->
                  <h3 style="margin: 0 0 10px; font-size: 14px; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; font-weight: 700;">
                    ${courseSectionTitle}
                  </h3>
                  <table width="100%" cellpadding="0" cellspacing="0" style="border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden; margin-bottom: 26px; font-size: 13.5px;">
                    <thead>
                      <tr style="background-color: #0f172a; color: #ffffff;">
                        <th style="padding: 10px 14px; text-align: left; font-size: 12.5px;">Course Code</th>
                        <th style="padding: 10px 14px; text-align: left; font-size: 12.5px;">Course Title</th>
                        <th style="padding: 10px 14px; text-align: left; font-size: 12.5px;">Faculty</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${buildCourseRows({ application, targetType, facultyAcr })}
                    </tbody>
                  </table>

                  <!-- Action CTA -->
                  <div style="text-align: center; margin-top: 24px;">
                    <a href="${viewLink}" style="display: inline-block; background-color: #2563eb; color: #ffffff; text-decoration: none; padding: 12px 28px; border-radius: 6px; font-weight: 600; font-size: 14.5px; box-shadow: 0 4px 12px rgba(37, 99, 235, 0.25);">
                      Review Application in Dashboard
                    </a>
                  </div>
                </td>
              </tr>

              <!-- Footer -->
              <tr>
                <td style="background-color: #f8fafc; border-top: 1px solid #e2e8f0; padding: 16px 24px; text-align: center; color: #94a3b8; font-size: 12px;">
                  Special Exam Application System • Northern University Bangladesh
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
  `;
};

// Get authority users from application department (Department Head and Coordinator)
const getAuthorityRecipients = async (application) => {
  // First look for Department Head and Coordinator
  let users = await User.find({
    department: application.department,
    role: "authority",
    designation: { $in: ["Department Head", "Coordinator"] },
    email: { $exists: true, $ne: "" },
  });

  // Fallback to all authorities if designations are not yet set
  if (!users.length) {
    users = await User.find({
      department: application.department,
      role: "authority",
      email: { $exists: true, $ne: "" },
    });
  }

  return users;
};

// Get pending faculty users
const getFacultyRecipients = async (application) => {
  const pendingFacultyAcronyms = [
    ...new Set(
      application.facultyStatuses
        ?.filter((statusItem) => statusItem.status === "Pending")
        .map((statusItem) => normalize(statusItem.facultyAcr))
        .filter(Boolean)
    ),
  ];

  if (!pendingFacultyAcronyms.length) {
    return [];
  }

  const facultyUsers = await User.find({
    role: { $regex: /^faculty$/i },
    department: application.department,
    email: { $exists: true, $ne: "" },
  });

  const matchedUsers = [];

  for (const facultyAcr of pendingFacultyAcronyms) {
    const matchedUser = facultyUsers.find(
      (user) => normalize(user.userID) === facultyAcr
    );

    if (matchedUser) {
      matchedUsers.push({
        user: matchedUser,
        facultyAcr,
      });
    } else {
      console.log(`Faculty with acronym ${facultyAcr} not found in department ${application.department}`);
    }
  }

  return matchedUsers;
};

// Send mail to recipient and record in log
const sendPendingMailToRecipient = async ({
  application,
  recipient,
  targetType,
  facultyAcr = "",
}) => {
  const subject =
    targetType === "authority"
      ? `[Action Required] New Special Exam Application: ${application.studentId}`
      : `[Action Required] Pending Course Verification (${facultyAcr}): ${application.studentId}`;

  const html = buildPendingMailHtml({
    application,
    recipient,
    targetType,
    facultyAcr,
  });

  let mailLog = await PendingMailLog.findOne({
    application: application._id,
    recipient: recipient._id,
    targetType,
    facultyAcr,
  });

  if (mailLog?.mailStatus === "Sent") {
    console.log(`Mail already sent to ${recipient.email} for application ${application._id}`);
    return;
  }

  if (!mailLog) {
    mailLog = new PendingMailLog({
      application: application._id,
      recipient: recipient._id,
      recipientEmail: recipient.email,
      targetType,
      facultyAcr,
      mailStatus: "Pending",
    });
    await mailLog.save();
  }

  try {
    await sendEmail({
      to: recipient.email,
      subject,
      html,
    });

    mailLog.mailStatus = "Sent";
    mailLog.errorMessage = "";
    await mailLog.save();

    console.log(`Pending notification mail sent to ${recipient.email} (${targetType})`);
  } catch (error) {
    mailLog.mailStatus = "Failed";
    mailLog.errorMessage = error.message;
    await mailLog.save();

    console.error(`Pending notification mail failed for ${recipient.email}:`, error);
  }
};

// Main function to notify pending application users
export const notifyPendingApplicationUsers = async (applicationId) => {
  try {
    const application = await StudentApplication.findById(applicationId);
    if (!application) {
      console.log("notifyPendingApplicationUsers: Application not found");
      return;
    }

    // If application requires 5+ physical permission and it hasn't been granted, do not notify faculty yet!
    if (application.requiresSpecialPermission && !application.specialPermissionGranted) {
      console.log(`Application ${application.studentId} requires 5+ permission. Faculty will be notified after permission is granted.`);
      return;
    }

    // 1. Send mail to Authority (Department Head & Coordinator)
    const authorityRecipients = await getAuthorityRecipients(application);
    for (const authorityUser of authorityRecipients) {
      await sendPendingMailToRecipient({
        application,
        recipient: authorityUser,
        targetType: "authority",
      });
    }

    // 2. Send mail to Faculty
    const facultyRecipients = await getFacultyRecipients(application);
    for (const item of facultyRecipients) {
      await sendPendingMailToRecipient({
        application,
        recipient: item.user,
        targetType: "faculty",
        facultyAcr: item.facultyAcr,
      });
    }
  } catch (error) {
    console.error("notifyPendingApplicationUsers Error:", error);
  }
};
