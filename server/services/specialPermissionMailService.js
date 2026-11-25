import User from "../models/User.js";
import { sendEmail } from "./emailService.js";

/**
 * Builds modern HTML table rows for courses
 */
const buildCourseRows = (courses = []) => {
  if (!courses.length) {
    return `
      <tr>
        <td colspan="3" style="padding: 10px 14px; text-align: center; color: #94a3b8; font-style: italic;">No course information available</td>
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

/**
 * Modern Permission Request Email for Department Head / Coordinator
 */
const buildPermissionMailHtml = ({
  application,
  recipient,
  studentUser,
  specialExamCount,
  token,
}) => {
  const serverUrl =
    process.env.SERVER_URL ||
    process.env.BACKEND_URL ||
    "https://spm-1-u37a.onrender.com";

  const grantUrl = `${serverUrl}/api/student-application/grant-special-permission?token=${token}&appId=${application._id}`;

  const studentEmail =
    studentUser?.email || application.user?.email || "Not Provided";

  const attemptNumber = (Number(specialExamCount) || 5) + 1;

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <title>Special Exam Permission Request</title>
    </head>
    <body style="margin: 0; padding: 0; background-color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1e293b;">
      <table width="100%" cellpadding="0" cellspacing="0" style="padding: 30px 15px;">
        <tr>
          <td align="center">
            <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 640px; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 18px rgba(0, 0, 0, 0.06); border: 1px solid #e2e8f0;">
              
              <!-- Brand Header -->
              <tr>
                <td style="background: linear-gradient(135deg, #b91c1c 0%, #dc2626 100%); padding: 28px 24px; text-align: center; color: #ffffff;">
                  <div style="font-size: 13px; text-transform: uppercase; letter-spacing: 1.5px; opacity: 0.9; margin-bottom: 6px; font-weight: 600;">Northern University Bangladesh</div>
                  <h1 style="margin: 0; font-size: 22px; font-weight: 700; letter-spacing: 0.3px;">Special Examination Permission Request</h1>
                  <p style="margin: 6px 0 0; font-size: 14px; opacity: 0.95;">Student Attended 5+ Times • Physical Verification Required</p>
                </td>
              </tr>

              <!-- Main Body -->
              <tr>
                <td style="padding: 30px 26px;">
                  <p style="margin: 0 0 16px; font-size: 15px; color: #334155;">
                    Respected <strong>${recipient.name || "Authority"}</strong> (${recipient.designation || "Department Authority"}),
                  </p>

                  <!-- Warning Alert Box -->
                  <div style="background-color: #fef2f2; border-left: 4px solid #ef4444; border-radius: 6px; padding: 16px; margin-bottom: 22px;">
                    <p style="margin: 0; font-size: 14.5px; color: #991b1b; font-weight: 700;">
                      ⚠️ Student Has Participated in ${specialExamCount} Special Exams
                    </p>
                    <p style="margin: 6px 0 0; font-size: 13.5px; color: #7f1d1d; line-height: 1.5;">
                      Student <strong>${application.name}</strong> (${application.studentId}) is applying for attempt <strong>#${attemptNumber}</strong>. The student has been directed to visit the department physically with necessary supporting documentation.
                    </p>
                  </div>

                  <!-- Details Table -->
                  <h3 style="margin: 0 0 10px; font-size: 14px; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; font-weight: 700;">
                    Student & Exam Application Summary
                  </h3>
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
                      <td style="padding: 10px 14px; color: #64748b; font-weight: 600; border-bottom: 1px solid #e2e8f0;">Student Email</td>
                      <td style="padding: 10px 14px; color: #2563eb; border-bottom: 1px solid #e2e8f0;">${studentEmail}</td>
                    </tr>
                    <tr>
                      <td style="padding: 10px 14px; color: #64748b; font-weight: 600; border-bottom: 1px solid #e2e8f0;">Department</td>
                      <td style="padding: 10px 14px; color: #0f172a; border-bottom: 1px solid #e2e8f0;">${application.department}</td>
                    </tr>
                    <tr style="background-color: #f8fafc;">
                      <td style="padding: 10px 14px; color: #64748b; font-weight: 600; border-bottom: 1px solid #e2e8f0;">Semester / Section</td>
                      <td style="padding: 10px 14px; color: #0f172a; border-bottom: 1px solid #e2e8f0;">${application.semester} (Section: ${application.section})</td>
                    </tr>
                    <tr>
                      <td style="padding: 10px 14px; color: #64748b; font-weight: 600; border-bottom: 1px solid #e2e8f0;">Exam Type</td>
                      <td style="padding: 10px 14px; color: #0f172a; text-transform: capitalize; border-bottom: 1px solid #e2e8f0;">${application.missedExamType}</td>
                    </tr>
                    <tr style="background-color: #f8fafc;">
                      <td style="padding: 10px 14px; color: #64748b; font-weight: 600; border-bottom: 1px solid #e2e8f0;">Calculated Fine</td>
                      <td style="padding: 10px 14px; color: #0f172a; font-weight: 700; border-bottom: 1px solid #e2e8f0;">${application.totalFine} BDT</td>
                    </tr>
                    <tr>
                      <td style="padding: 10px 14px; color: #64748b; font-weight: 600;">Stated Reason</td>
                      <td style="padding: 10px 14px; color: #334155; font-style: italic;">"${application.reason || "N/A"}"</td>
                    </tr>
                  </table>

                  <!-- Applied Courses -->
                  <h3 style="margin: 0 0 10px; font-size: 14px; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; font-weight: 700;">
                    Applied Missed Courses
                  </h3>
                  <table width="100%" cellpadding="0" cellspacing="0" style="border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden; margin-bottom: 26px; font-size: 13.5px;">
                    <thead>
                      <tr style="background-color: #0f172a; color: #ffffff;">
                        <th style="padding: 10px 14px; text-align: left; font-size: 12.5px; text-transform: uppercase; letter-spacing: 0.5px;">Course Code</th>
                        <th style="padding: 10px 14px; text-align: left; font-size: 12.5px; text-transform: uppercase; letter-spacing: 0.5px;">Course Title</th>
                        <th style="padding: 10px 14px; text-align: left; font-size: 12.5px; text-transform: uppercase; letter-spacing: 0.5px;">Faculty</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${buildCourseRows(application.courses)}
                    </tbody>
                  </table>

                  <!-- Call to Action -->
                  <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 20px; text-align: center;">
                    <p style="margin: 0 0 14px; font-size: 14px; color: #475569;">
                      Upon reviewing the student's physical application and documentation, you can authorize this exam request below:
                    </p>
                    <a href="${grantUrl}" style="display: inline-block; background-color: #16a34a; color: #ffffff; text-decoration: none; padding: 12px 28px; border-radius: 6px; font-weight: 700; font-size: 14.5px; box-shadow: 0 4px 12px rgba(22, 163, 74, 0.25);">
                      ✓ Authorize & Grant Special Permission
                    </a>
                  </div>
                </td>
              </tr>

              <!-- Footer -->
              <tr>
                <td style="background-color: #f8fafc; border-top: 1px solid #e2e8f0; padding: 18px 24px; text-align: center; color: #94a3b8; font-size: 12px;">
                  This is an automated notification from Northern University Bangladesh Special Exam Management System.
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

/**
 * Modern Confirmation Email Sent to Student when Permission is Granted
 */
const buildStudentPermissionGrantedMailHtml = ({
  application,
  student,
  granterName,
  granterDesignation,
}) => {
  const baseUrl = process.env.FRONTEND_URL || "https://spm-2-j7gf.onrender.com";
  const viewLink = `${baseUrl}/student-dashboard/current-application`;

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <title>Special Exam Permission Granted</title>
    </head>
    <body style="margin: 0; padding: 0; background-color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1e293b;">
      <table width="100%" cellpadding="0" cellspacing="0" style="padding: 30px 15px;">
        <tr>
          <td align="center">
            <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 620px; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 18px rgba(0, 0, 0, 0.06); border: 1px solid #e2e8f0;">
              
              <tr>
                <td style="background: linear-gradient(135deg, #15803d 0%, #16a34a 100%); padding: 26px 24px; text-align: center; color: #ffffff;">
                  <div style="font-size: 13px; text-transform: uppercase; letter-spacing: 1.5px; opacity: 0.9; margin-bottom: 6px; font-weight: 600;">Northern University Bangladesh</div>
                  <h1 style="margin: 0; font-size: 22px; font-weight: 700;">Special Exam Permission Granted</h1>
                  <p style="margin: 6px 0 0; font-size: 14px; opacity: 0.95;">Your application has been authorized by the department</p>
                </td>
              </tr>

              <tr>
                <td style="padding: 28px 24px;">
                  <p style="margin: 0 0 16px; font-size: 15px; color: #334155;">
                    Dear <strong>${student.name || application.name}</strong>,
                  </p>

                  <div style="background-color: #f0fdf4; border-left: 4px solid #16a34a; border-radius: 6px; padding: 14px 16px; margin-bottom: 20px;">
                    <p style="margin: 0; font-size: 14px; color: #166534; font-weight: 600;">
                      ✓ Special Examination Permission Approved
                    </p>
                    <p style="margin: 6px 0 0; font-size: 13.5px; color: #14532d; line-height: 1.5;">
                      Your physical request for participation in special exams (5+ attempts) has been officially granted by <strong>${granterName}</strong> (${granterDesignation}). Your application is now active and forwarded to your course faculties for verification.
                    </p>
                  </div>

                  <table width="100%" cellpadding="0" cellspacing="0" style="border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden; margin-bottom: 22px; font-size: 13.5px;">
                    <tr style="background-color: #f8fafc;">
                      <td style="padding: 8px 12px; width: 40%; color: #64748b; font-weight: 600;">Student ID:</td>
                      <td style="padding: 8px 12px; color: #0f172a; font-weight: 700;">${application.studentId}</td>
                    </tr>
                    <tr>
                      <td style="padding: 8px 12px; color: #64748b; font-weight: 600;">Department:</td>
                      <td style="padding: 8px 12px; color: #0f172a;">${application.department}</td>
                    </tr>
                    <tr style="background-color: #f8fafc;">
                      <td style="padding: 8px 12px; color: #64748b; font-weight: 600;">Exam Type:</td>
                      <td style="padding: 8px 12px; color: #0f172a; text-transform: capitalize;">${application.missedExamType}</td>
                    </tr>
                    <tr>
                      <td style="padding: 8px 12px; color: #64748b; font-weight: 600;">Authorized By:</td>
                      <td style="padding: 8px 12px; color: #0f172a;">${granterName} (${granterDesignation})</td>
                    </tr>
                  </table>

                  <div style="text-align: center; margin-top: 24px;">
                    <a href="${viewLink}" style="display: inline-block; background-color: #2563eb; color: #ffffff; text-decoration: none; padding: 12px 26px; border-radius: 6px; font-weight: 600; font-size: 14px; box-shadow: 0 4px 12px rgba(37, 99, 235, 0.25);">
                      Track Your Application Status
                    </a>
                  </div>
                </td>
              </tr>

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

/**
 * Sends special permission email to department Head and Coordinator when student has attended 5+ times
 */
export const notifyAuthoritySpecialPermission = async ({
  application,
  studentUser,
  specialExamCount,
  token,
}) => {
  try {
    if (!application || !token) {
      console.error("notifyAuthoritySpecialPermission: Missing application or token");
      return;
    }

    // Specifically target Department Head and Coordinator of the same department
    let recipients = await User.find({
      department: application.department,
      role: "authority",
      designation: { $in: ["Department Head", "Coordinator"] },
      email: { $exists: true, $ne: "" },
    });

    // Fallback: If no users have those specific designations set, find all authorities for department
    if (!recipients.length) {
      recipients = await User.find({
        department: application.department,
        role: "authority",
        email: { $exists: true, $ne: "" },
      });
    }

    // Global fallback
    if (!recipients.length) {
      recipients = await User.find({
        role: "authority",
        email: { $exists: true, $ne: "" },
      });
    }

    if (!recipients.length) {
      console.warn(
        `No authority found to receive special permission mail for department ${application.department}`
      );
      return;
    }

    const subject = `[Action Required] ${application.studentId} 5+ Special Exam Permission Request`;

    for (const recipient of recipients) {
      try {
        const html = buildPermissionMailHtml({
          application,
          recipient,
          studentUser,
          specialExamCount,
          token,
        });

        await sendEmail({
          to: recipient.email,
          subject,
          html,
        });

        console.log(
          `Special permission email sent to ${recipient.email} (${recipient.designation || "Authority"}) for student ${application.studentId}`
        );
      } catch (err) {
        console.error(
          `Failed sending special permission email to ${recipient.email}:`,
          err.message
        );
      }
    }
  } catch (error) {
    console.error("notifyAuthoritySpecialPermission Error:", error);
  }
};

/**
 * Sends confirmation email to student when permission is granted
 */
export const notifyStudentSpecialPermissionGranted = async ({
  application,
  studentUser,
  granterUser,
}) => {
  try {
    const studentEmail = studentUser?.email || application?.user?.email;
    if (!studentEmail) return;

    const granterName = granterUser?.name || "Department Head";
    const granterDesignation = granterUser?.designation || granterUser?.role || "Authority";

    const html = buildStudentPermissionGrantedMailHtml({
      application,
      student: studentUser || application,
      granterName,
      granterDesignation,
    });

    await sendEmail({
      to: studentEmail,
      subject: `Special Examination Permission Granted (${application.studentId})`,
      html,
    });

    console.log(`Permission granted confirmation email sent to ${studentEmail}`);
  } catch (error) {
    console.error("notifyStudentSpecialPermissionGranted Error:", error);
  }
};
