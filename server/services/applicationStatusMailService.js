import StudentApplication from "../models/StudentApplication.js";
import User from "../models/User.js";
import { sendEmail } from "./emailService.js";

// Build application view link
const buildStudentApplicationLink = () => {
  const baseUrl = process.env.FRONTEND_URL || "https://spm-2-j7gf.onrender.com";
  return `${baseUrl}/student-dashboard/current-application`;
};

// Build faculty status table rows
const buildFacultyStatusRows = (facultyStatuses = [], courses = []) => {
  if (!facultyStatuses.length) {
    return `
      <tr>
        <td colspan="4" style="padding: 10px 12px; text-align: center; color: #94a3b8; font-style: italic;">No faculty status available</td>
      </tr>
    `;
  }

  return facultyStatuses
    .map((item) => {
      const facultyAcr = item.facultyAcr?.trim().toUpperCase() || "N/A";
      const facultyCourses = courses.filter(
        (course) => course.facultyAcr?.trim().toUpperCase() === facultyAcr
      );

      const statusColor =
        item.status === "Approved"
          ? "#16a34a"
          : item.status === "Rejected"
          ? "#dc2626"
          : "#d97706";

      if (!facultyCourses.length) {
        return `
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="padding: 10px 12px; font-weight: 600;">${facultyAcr}</td>
            <td style="padding: 10px 12px; color: #64748b;">N/A</td>
            <td style="padding: 10px 12px; color: #64748b;">No course found</td>
            <td style="padding: 10px 12px; font-weight: 700; color: ${statusColor};">${item.status || "Pending"}</td>
          </tr>
        `;
      }

      return facultyCourses
        .map(
          (course, index) => `
        <tr style="border-bottom: 1px solid #e2e8f0; background-color: ${index % 2 === 0 ? "#ffffff" : "#f8fafc"};">
          <td style="padding: 10px 12px; font-weight: 600; color: #2563eb;">${index === 0 ? facultyAcr : ""}</td>
          <td style="padding: 10px 12px; font-weight: 600; color: #0f172a;">${course.courseId || "N/A"}</td>
          <td style="padding: 10px 12px; color: #334155;">${course.courseTitle || "N/A"}</td>
          <td style="padding: 10px 12px; font-weight: 700; color: ${statusColor};">${index === 0 ? item.status || "Pending" : ""}</td>
        </tr>
      `
        )
        .join("");
    })
    .join("");
};

// Build recommendations summary table
const buildRecommendationsSummaryHtml = (application) => {
  const getBadge = (status, byName) => {
    if (status === "Recommended") {
      return `<span style="background-color: #dcfce7; color: #15803d; padding: 4px 10px; border-radius: 999px; font-weight: 700; font-size: 12.5px;">✓ Recommended ${byName ? `(${byName})` : ""}</span>`;
    }
    if (status === "Unrecommended") {
      return `<span style="background-color: #fee2e2; color: #b91c1c; padding: 4px 10px; border-radius: 999px; font-weight: 700; font-size: 12.5px;">✗ Not Recommended ${byName ? `(${byName})` : ""}</span>`;
    }
    return `<span style="background-color: #f1f5f9; color: #64748b; padding: 4px 10px; border-radius: 999px; font-size: 12.5px;">— Pending</span>`;
  };

  return `
    <table width="100%" cellpadding="0" cellspacing="0" style="border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden; margin-bottom: 22px; font-size: 13.5px;">
      <tr style="background-color: #f8fafc;">
        <td style="padding: 10px 14px; width: 45%; color: #475569; font-weight: 600; border-bottom: 1px solid #e2e8f0;">Department Head Recommendation</td>
        <td style="padding: 10px 14px; border-bottom: 1px solid #e2e8f0;">${getBadge(application.headRecommendation?.status, application.headRecommendation?.recommendedByName)}</td>
      </tr>
      <tr>
        <td style="padding: 10px 14px; color: #475569; font-weight: 600; border-bottom: 1px solid #e2e8f0;">Coordinator Recommendation</td>
        <td style="padding: 10px 14px; border-bottom: 1px solid #e2e8f0;">${getBadge(application.coordinatorRecommendation?.status, application.coordinatorRecommendation?.recommendedByName)}</td>
      </tr>
      <tr style="background-color: #f8fafc;">
        <td style="padding: 10px 14px; color: #475569; font-weight: 600; border-bottom: 1px solid #e2e8f0;">Dean of the Faculty Recommendation</td>
        <td style="padding: 10px 14px; border-bottom: 1px solid #e2e8f0;">${getBadge(application.deanRecommendation?.status, application.deanRecommendation?.recommendedByName)}</td>
      </tr>
      <tr>
        <td style="padding: 10px 14px; color: #475569; font-weight: 600;">Final Controller Decision</td>
        <td style="padding: 10px 14px; font-weight: 700; color: ${application.authorityStatus === "Approved" ? "#16a34a" : application.authorityStatus === "Rejected" ? "#dc2626" : "#d97706"};">
          ${application.authorityStatus || "Pending"}
        </td>
      </tr>
    </table>
  `;
};

// Build modern student status update email
const buildStudentStatusMailHtml = ({
  application,
  student,
  changedBy,
  changedRole,
  changedStatus,
}) => {
  const viewLink = buildStudentApplicationLink();

  const isApproved =
    changedStatus?.toLowerCase().includes("approved") ||
    changedStatus?.toLowerCase().includes("recommended");
  const isRejected =
    changedStatus?.toLowerCase().includes("reject") ||
    changedStatus?.toLowerCase().includes("unrecommended");

  const headerGradient = isApproved
    ? "linear-gradient(135deg, #15803d 0%, #16a34a 100%)"
    : isRejected
    ? "linear-gradient(135deg, #b91c1c 0%, #dc2626 100%)"
    : "linear-gradient(135deg, #1e293b 0%, #334155 100%)";

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <title>Application Status Updated</title>
    </head>
    <body style="margin: 0; padding: 0; background-color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1e293b;">
      <table width="100%" cellpadding="0" cellspacing="0" style="padding: 30px 15px;">
        <tr>
          <td align="center">
            <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 640px; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 18px rgba(0, 0, 0, 0.06); border: 1px solid #e2e8f0;">
              
              <!-- Header -->
              <tr>
                <td style="background: ${headerGradient}; padding: 26px 24px; text-align: center; color: #ffffff;">
                  <div style="font-size: 13px; text-transform: uppercase; letter-spacing: 1.5px; opacity: 0.9; margin-bottom: 6px; font-weight: 600;">Northern University Bangladesh</div>
                  <h1 style="margin: 0; font-size: 22px; font-weight: 700;">Special Exam Application Status Update</h1>
                  <p style="margin: 6px 0 0; font-size: 14px; opacity: 0.95;">Status Change Notification</p>
                </td>
              </tr>

              <!-- Content -->
              <tr>
                <td style="padding: 28px 24px;">
                  <p style="margin: 0 0 16px; font-size: 15px; color: #334155;">
                    Dear <strong>${student.name || application.name || "Student"}</strong>,
                  </p>
                  <p style="margin: 0 0 20px; font-size: 14.5px; color: #475569; line-height: 1.6;">
                    Your Special Examination Application has received an update from <strong>${changedRole}</strong> (${changedBy}).
                  </p>

                  <!-- Highlight Box -->
                  <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px 20px; margin-bottom: 22px;">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                      <span style="font-size: 13px; color: #64748b; font-weight: 600; text-transform: uppercase;">Updated By:</span>
                      <span style="font-size: 14px; font-weight: 700; color: #0f172a;">${changedRole}</span>
                    </div>
                    <div style="display: flex; justify-content: space-between; align-items: center;">
                      <span style="font-size: 13px; color: #64748b; font-weight: 600; text-transform: uppercase;">New Status:</span>
                      <span style="font-size: 15px; font-weight: 800; color: ${isApproved ? "#16a34a" : isRejected ? "#dc2626" : "#2563eb"};">
                        ${changedStatus}
                      </span>
                    </div>
                  </div>

                  <!-- Application Summary -->
                  <h3 style="margin: 0 0 10px; font-size: 14px; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; font-weight: 700;">
                    Authorities & Recommendation Status
                  </h3>
                  ${buildRecommendationsSummaryHtml(application)}

                  <!-- Course Statuses -->
                  <h3 style="margin: 0 0 10px; font-size: 14px; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; font-weight: 700;">
                    Course-wise Faculty Review Status
                  </h3>
                  <table width="100%" cellpadding="0" cellspacing="0" style="border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden; margin-bottom: 26px; font-size: 13.5px;">
                    <thead>
                      <tr style="background-color: #0f172a; color: #ffffff;">
                        <th style="padding: 10px 12px; text-align: left; font-size: 12.5px;">Faculty</th>
                        <th style="padding: 10px 12px; text-align: left; font-size: 12.5px;">Course Code</th>
                        <th style="padding: 10px 12px; text-align: left; font-size: 12.5px;">Course Title</th>
                        <th style="padding: 10px 12px; text-align: left; font-size: 12.5px;">Review</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${buildFacultyStatusRows(application.facultyStatuses, application.courses)}
                    </tbody>
                  </table>

                  <!-- CTA Button -->
                  <div style="text-align: center; margin-top: 26px;">
                    <a href="${viewLink}" style="display: inline-block; background-color: #2563eb; color: #ffffff; text-decoration: none; padding: 12px 28px; border-radius: 6px; font-weight: 600; font-size: 14.5px; box-shadow: 0 4px 12px rgba(37, 99, 235, 0.25);">
                      View Application in Portal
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

// Send status email to student
export const notifyStudentApplicationStatusChanged = async ({
  applicationId,
  changedByUserId,
  changedRole,
  changedStatus,
}) => {
  try {
    const application = await StudentApplication.findById(applicationId);
    if (!application) return;

    const student = await User.findById(application.user);
    if (!student || !student.email) return;

    const changedByUser = await User.findById(changedByUserId);
    const changedBy = changedByUser?.name || changedByUser?.userID || "System";

    await sendEmail({
      to: student.email,
      subject: `Special Exam Application Update: ${changedStatus}`,
      html: buildStudentStatusMailHtml({
        application,
        student,
        changedBy,
        changedRole,
        changedStatus,
      }),
    });

    console.log(`Student status mail sent successfully to ${student.email}`);
  } catch (error) {
    console.error("notifyStudentApplicationStatusChanged Error:", error);
  }
};

// Notify Controller of Examination when an application is recommended
export const notifyControllerOfRecommendation = async ({
  applicationId,
  recommenderUser,
  recommendationType,
}) => {
  try {
    const application = await StudentApplication.findById(applicationId);
    if (!application) return;

    // Find Controller of Examination
    let controllers = await User.find({
      role: "authority",
      designation: "Controller of Examination",
      email: { $exists: true, $ne: "" },
    });

    // Fallback if no user explicitly has that designation
    if (!controllers.length) {
      controllers = await User.find({
        role: "authority",
        department: application.department,
        email: { $exists: true, $ne: "" },
      });
    }

    if (!controllers.length) return;

    const recommenderName = recommenderUser?.name || "Authority";
    const recommenderDesignation =
      recommenderUser?.designation || recommenderUser?.role || "Authority";

    const baseUrl = process.env.FRONTEND_URL || "https://spm-2-j7gf.onrender.com";
    const appUrl = `${baseUrl}/authority-dashboard/application/application-view/${application._id}`;

    for (const controller of controllers) {
      const subject = `[Action Required] ${application.studentId} Recommended by ${recommenderDesignation} - Ready for Controller Decision`;

      const html = `
        <!DOCTYPE html>
        <html>
        <head><meta charset="utf-8" /></head>
        <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f1f5f9; padding: 25px;">
          <div style="max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 10px; overflow: hidden; border: 1px solid #e2e8f0; box-shadow: 0 4px 12px rgba(0,0,0,0.06);">
            <div style="background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%); padding: 22px; color: #ffffff; text-align: center;">
              <h2 style="margin: 0; font-size: 20px;">Special Exam Application Recommendation</h2>
              <p style="margin: 4px 0 0; font-size: 13.5px; opacity: 0.9;">Controller of Examination Notification</p>
            </div>
            <div style="padding: 24px;">
              <p style="margin-top: 0;">Respected <strong>Controller of Examination</strong> (${controller.name}),</p>
              <div style="background-color: #f0fdf4; border-left: 4px solid #16a34a; padding: 14px; border-radius: 4px; margin-bottom: 18px;">
                <p style="margin: 0; font-size: 14px; color: #166534; font-weight: 700;">
                  ✓ Application ${recommendationType === "Recommended" ? "Recommended" : "Reviewed"} by ${recommenderDesignation}
                </p>
                <p style="margin: 6px 0 0; font-size: 13px; color: #14532d;">
                  <strong>${recommenderName}</strong> (${recommenderDesignation}) has marked this application as <strong>${recommendationType}</strong>.
                </p>
              </div>

              <table width="100%" cellpadding="0" cellspacing="0" style="border: 1px solid #e2e8f0; border-radius: 6px; font-size: 13.5px; margin-bottom: 20px;">
                <tr><td style="padding: 8px 12px; font-weight: 600; width: 35%; color: #64748b; border-bottom: 1px solid #e2e8f0;">Student ID:</td><td style="padding: 8px 12px; border-bottom: 1px solid #e2e8f0; font-weight: 700;">${application.studentId}</td></tr>
                <tr><td style="padding: 8px 12px; font-weight: 600; color: #64748b; border-bottom: 1px solid #e2e8f0;">Student Name:</td><td style="padding: 8px 12px; border-bottom: 1px solid #e2e8f0;">${application.name}</td></tr>
                <tr><td style="padding: 8px 12px; font-weight: 600; color: #64748b; border-bottom: 1px solid #e2e8f0;">Department:</td><td style="padding: 8px 12px; border-bottom: 1px solid #e2e8f0;">${application.department}</td></tr>
                <tr><td style="padding: 8px 12px; font-weight: 600; color: #64748b;">Exam Type:</td><td style="padding: 8px 12px; text-transform: capitalize;">${application.missedExamType}</td></tr>
              </table>

              <div style="text-align: center; margin-top: 22px;">
                <a href="${appUrl}" style="background-color: #2563eb; color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 6px; font-weight: 600; font-size: 14px; display: inline-block;">
                  Open & Take Final Action
                </a>
              </div>
            </div>
            <div style="background-color: #f8fafc; border-top: 1px solid #e2e8f0; padding: 14px; text-align: center; color: #94a3b8; font-size: 12px;">
              Special Exam Application System • Northern University Bangladesh
            </div>
          </div>
        </body>
        </html>
      `;

      await sendEmail({
        to: controller.email,
        subject,
        html,
      });
    }
  } catch (error) {
    console.error("notifyControllerOfRecommendation Error:", error);
  }
};
