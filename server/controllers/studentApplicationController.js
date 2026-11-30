import StudentApplication from "../models/StudentApplication.js";
import User from "../models/User.js";
import Student from "../models/Student.js";
import multer from "multer";
import path from "path";
import { fileURLToPath } from "url";
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
import fs from "fs";
import PDFDocument from "pdfkit";
import ExamSchedule from "../models/ExamSchedule.js";
import crypto from "crypto";
import { notifyPendingApplicationUsers } from "../services/pendingApplicationMailService.js";
import {
  notifyStudentApplicationStatusChanged,
  notifyControllerOfRecommendation,
} from "../services/applicationStatusMailService.js";
import {
  notifyAuthoritySpecialPermission,
  notifyStudentSpecialPermissionGranted,
} from "../services/specialPermissionMailService.js";
import {
  syncNewApplicationToSheet,
  syncAuthorityStatusToSheet
} from "../googleSheet/googleSheetService.js";

// Execute slow external I/O (emails, Google Sheets) asynchronously after DB save so API responds immediately
const dispatchBackground = (label, fn) => {
  setImmediate(async () => {
    try {
      await fn();
    } catch (err) {
      console.error(`[BackgroundTask:${label}] error:`, err?.message || err);
    }
  });
};

// PDF upload
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "uploads/studentApplications");
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + path.extname(file.originalname));
  }
});

export const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    if (file.mimetype === "application/pdf") {
      cb(null, true);
    } else {
      cb(new Error("Only PDF files allowed"));
    }
  }
});

const getFacultyAcronym = async (user) => {
  console.log("User inside getFacultyAcronym:", user);

  if (!user || !user.userID) {
    return "";
  }

  return user.userID.toString().trim().toUpperCase();
};

const buildFacultyStatuses = courses => {
  const uniqueFacultyAcronyms = [
    ...new Set(
      courses
        ?.map(course => course.facultyAcr?.trim().toUpperCase())
        .filter(Boolean)
    )
  ];

  return uniqueFacultyAcronyms.map(acr => ({
    facultyAcr: acr,
    status: "Pending"
  }));
};

const ensureFacultyStatuses = async application => {
  if (!application.facultyStatuses || application.facultyStatuses.length === 0) {
    application.facultyStatuses = buildFacultyStatuses(application.courses);
    await application.save();
  }

  return application;
};



// Apply student application
export const applyStudentApplication = async (req, res) => {
  try {
    const {
      missedExamType,
      missedExamDate,
      semester,
      section,
      department,
      reason,
      courses,
      totalFine
    } = req.body;

    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found"
      });
    }

    // const alreadyApplied = await StudentApplication.findOne({
    //   user: user._id
    // });

    // if (alreadyApplied) {
    //   return res.status(400).json({
    //     success: false,
    //     message: "Application already submitted"
    //   });
    // }

    if (!courses) {
      return res.status(400).json({
        success: false,
        message: "Courses are required"
      });
    }

    let parsedCourses;

    try {
      parsedCourses = JSON.parse(courses);
    } catch (error) {
      console.error(error);
      return res.status(400).json({
        success: false,
        message: "Invalid courses format"
      });
    }

    const fixedCourses = parsedCourses.map(course => ({
      courseTitle: course.courseTitle || "",
      facultyAcr: course.facultyAcr?.trim().toUpperCase() || "",
      courseId: course.courseId?.trim().toUpperCase() || "",
      missedExamDate: course.missedExamDate,
      fine: course.fine || 2000
    }));

    const facultyStatuses = buildFacultyStatuses(fixedCourses);

    // Check student previous special exam participation count
    const studentProfile = await Student.findOne({ user: user._id });
    const specialExamCount = studentProfile ? Number(studentProfile.specialExamCount) || 0 : 0;

    // Students who already attended 5 or more times need Head of Department (Authority) permission for 6th+ attempt
    const requiresSpecialPermission = specialExamCount >= 5;
    const specialPermissionToken = requiresSpecialPermission
      ? crypto.randomBytes(32).toString("hex")
      : null;
    const specialPermissionGranted = !requiresSpecialPermission;

    const normalizedSemester = String(semester || "").trim().toUpperCase();
    const normalizedSection = String(section || "").trim().toUpperCase();

    const application = new StudentApplication({
      user: user._id,
      studentId: user.userID,
      name: user.name,
      missedExamType,
      missedExamDate,
      semester: normalizedSemester,
      section: normalizedSection,
      department,
      reason,
      courses: fixedCourses,
      facultyStatuses,
      totalFine: Number(totalFine) || fixedCourses.length * 2000,
      attachment: req.file ? req.file.path : null,
      specialExamCounted: false,
      specialExamCountAtSubmission: specialExamCount,
      requiresSpecialPermission,
      specialPermissionGranted,
      specialPermissionToken
    });

    await application.save();

    // Run notifications and Google Sheet backup asynchronously so submission responds immediately
    dispatchBackground("apply-notifications-and-sheet", async () => {
      await Promise.allSettled([
        requiresSpecialPermission
          ? notifyAuthoritySpecialPermission({
              application,
              studentUser: user,
              specialExamCount,
              token: specialPermissionToken,
            })
          : notifyPendingApplicationUsers(application._id),
        syncNewApplicationToSheet(application),
      ]);
    });

    res.status(201).json({
      success: true,
      message: "Application submitted successfully",
      application,
      requiresSpecialPermission,
      specialExamCount,
      warningMessage: requiresSpecialPermission
        ? "You already attend 5 times on special exam and now you meet on Head of department to approve your application with necessary documents IF you have!"
        : null
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      success: false,
      error: "Already applied server error"
    });
  }
};

// Get all applications
export const getAllApplications = async (req, res) => {
  try {
    const loggedUser = req.user || (await User.findById(req.user.id));

    if (!loggedUser) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    let query = {};
    let currentFacultyAcr = "";

    const userRole = loggedUser.role?.toLowerCase();

    if (userRole === "faculty") {
      currentFacultyAcr = await getFacultyAcronym(loggedUser);

      console.log("currentFacultyAcr =", currentFacultyAcr);

      if (!currentFacultyAcr) {
        return res.status(400).json({
          success: false,
          message: "Faculty acronym not found",
        });
      }

      query = {
        department: loggedUser.department,
        $and: [
          {
            $or: [
              {
                "facultyStatuses.facultyAcr": {
                  $regex: `^${currentFacultyAcr}$`,
                  $options: "i",
                },
              },
              {
                "courses.facultyAcr": {
                  $regex: `^${currentFacultyAcr}$`,
                  $options: "i",
                },
              },
            ],
          },
          {
            $or: [
              { requiresSpecialPermission: { $ne: true } },
              { specialPermissionGranted: true },
            ],
          },
        ],
      };
    } else if (userRole === "acad") {
      query = {
        department: loggedUser.department,
        $or: [
          { requiresSpecialPermission: { $ne: true } },
          { specialPermissionGranted: true },
        ],
      };
    } else if (userRole === "authority") {
      query = {
        department: loggedUser.department,
      };
    }

    console.log("==============================");
    console.log("Logged User:", loggedUser);
    console.log("Faculty Acronym:", currentFacultyAcr);
    console.log("Department:", loggedUser.department);
    console.log("Query:", JSON.stringify(query, null, 2));

    const applications = await StudentApplication.find(query)
      .populate("user", "name userID email role department profileImage designation")
      .populate("approvedByAuthority", "name userID email role department designation")
      .populate("headRecommendation.recommendedBy", "name userID designation")
      .populate("coordinatorRecommendation.recommendedBy", "name userID designation")
      .populate("deanRecommendation.recommendedBy", "name userID designation")
      .sort({ createdAt: -1 });

    console.log("Applications Found:", applications.length);

    applications.forEach((app) => {
      console.log("--------------------------------");
      console.log("Student:", app.studentId);
      console.log("Courses:", app.courses);
      console.log("Faculty Statuses:", app.facultyStatuses);
    });

    for (const app of applications) {
      await ensureFacultyStatuses(app);
    }

    res.status(200).json({
      success: true,
      currentFacultyAcr,
      applications,
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
};

// Get single application
export const getApplicationById = async (req, res) => {
  try {
    const loggedUser = req.user || (await User.findById(req.user.id));

    if (!loggedUser) {
      return res.status(404).json({
        success: false,
        message: "User not found"
      });
    }

    let application = await StudentApplication.findById(req.params.id)
      .populate("user", "name userID email role department profileImage designation")
      .populate("approvedByAuthority", "name userID email role department designation")
      .populate("headRecommendation.recommendedBy", "name userID designation")
      .populate("coordinatorRecommendation.recommendedBy", "name userID designation")
      .populate("deanRecommendation.recommendedBy", "name userID designation");

    if (!application) {
      return res.status(404).json({
        success: false,
        error: "Application not found"
      });
    }

    application = await ensureFacultyStatuses(application);

    let currentFacultyAcr = "";

    if (loggedUser.role?.toLowerCase() === "faculty") {
      currentFacultyAcr = await getFacultyAcronym(loggedUser);
    }

    res.status(200).json({
      success: true,
      currentFacultyAcr,
      application
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      success: false,
      error: error.message
    });
  }
};

// Remove single application
export const removeApplication = async (req, res) => {
  try {
    const application = await StudentApplication.findById(
      req.params.id
    );

    if (!application) {
      return res.status(404).json({
        success: false,
        message: "Application not found"
      });
    }

    if (
      application.attachment &&
      fs.existsSync(application.attachment)
    ) {
      fs.unlinkSync(application.attachment);
    }

    await application.deleteOne();

    return res.status(200).json({
      success: true,
      message:
        "Application removed successfully. Special exam count was preserved."
    });
  } catch (error) {
    console.error("Remove application error:", error);

    return res.status(500).json({
      success: false,
      error: error.message
    });
  }
};

// Remove all applications
export const removeAllApplications = async (req, res) => {
  try {
    const applications = await StudentApplication.find();

    for (const application of applications) {
      if (
        application.attachment &&
        fs.existsSync(application.attachment)
      ) {
        fs.unlinkSync(application.attachment);
      }
    }

    await StudentApplication.deleteMany({});

    return res.status(200).json({
      success: true,
      message:
        "All applications removed successfully. Student special exam counts were preserved."
    });
  } catch (error) {
    console.error(
      "Remove all applications error:",
      error
    );

    return res.status(500).json({
      success: false,
      error: error.message
    });
  }
};
// Get own application
export const getMyApplication = async (req, res) => {
  try {
    let application = await StudentApplication.findOne({
      user: req.user.id
    })
      .sort({ createdAt: -1 })
      .populate("user", "name userID email role department profileImage designation")
      .populate("approvedByAuthority", "name userID email role department designation")
      .populate("headRecommendation.recommendedBy", "name userID designation")
      .populate("coordinatorRecommendation.recommendedBy", "name userID designation")
      .populate("deanRecommendation.recommendedBy", "name userID designation");

    if (!application) {
      return res.status(404).json({
        success: false,
        error: "Application not found"
      });
    }

    application = await ensureFacultyStatuses(application);

    res.status(200).json({
      success: true,
      application
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      success: false,
      error: error.message
    });
  }
};

// Update student application status
export const updateApplicationStatus = async (req, res) => {
  try {
    const { status, comment = "" } = req.body;

    const allowedStatuses = [
      "approved_by_authority",
      "rejected_by_authority",
      "approved_by_controller",
      "rejected_by_controller",
      "approved_by_faculty",
      "rejected_by_faculty",
      "recommend_by_head",
      "unrecommend_by_head",
      "recommended_by_head",
      "unrecommended_by_head",
      "recommend_by_coordinator",
      "unrecommend_by_coordinator",
      "recommended_by_coordinator",
      "unrecommended_by_coordinator",
      "recommend_by_dean",
      "unrecommend_by_dean",
      "recommended_by_dean",
      "unrecommended_by_dean",
      "recommend",
      "unrecommend",
      "recommended",
      "unrecommended"
    ];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid application status"
      });
    }

    const loggedUser = req.user || (await User.findById(req.user.id));

    if (!loggedUser) {
      return res.status(404).json({
        success: false,
        message: "Logged user not found"
      });
    }

    let application = await StudentApplication.findById(req.params.id);

    if (!application) {
      return res.status(404).json({
        success: false,
        message: "Application not found"
      });
    }

    let statusChanged = false;
    let changedRole = "";
    let changedStatus = "";
    let recommendationEmailPayload = null;
    let shouldSyncAuthoritySheet = false;

    const userRole = loggedUser.role?.toLowerCase();
    const designation = loggedUser.designation || "";

    // ==========================================
    // 1. SUB-AUTHORITY RECOMMENDATIONS
    // (Department Head, Coordinator, Dean of the Faculty)
    // ==========================================
    const isRecommendationAction =
      status.includes("recommend") ||
      status.includes("recommended") ||
      status.includes("unrecommend") ||
      status.includes("unrecommended");

    if (isRecommendationAction) {
      if (userRole !== "authority") {
        return res.status(403).json({
          success: false,
          message: "Only authority members can submit recommendations"
        });
      }

      // Determine which sub-authority is recommending
      let targetSubRole = "";
      if (status.includes("head") || designation === "Department Head") {
        targetSubRole = "head";
      } else if (status.includes("coordinator") || designation === "Coordinator") {
        targetSubRole = "coordinator";
      } else if (status.includes("dean") || designation === "Dean of the Faculty") {
        targetSubRole = "dean";
      } else {
        // Fallback for general authority without explicit designation
        targetSubRole = "head";
      }

      const recStatus =
        status.includes("unrecommend") || status.includes("unrecommended")
          ? "Unrecommended"
          : "Recommended";

      if (targetSubRole === "head") {
        application.headRecommendation = {
          status: recStatus,
          recommendedBy: loggedUser._id,
          recommendedByName: loggedUser.name,
          recommendedAt: new Date(),
          comment: comment || ""
        };
        application.markModified("headRecommendation");
        changedRole = `Department Head (${loggedUser.name})`;
      } else if (targetSubRole === "coordinator") {
        application.coordinatorRecommendation = {
          status: recStatus,
          recommendedBy: loggedUser._id,
          recommendedByName: loggedUser.name,
          recommendedAt: new Date(),
          comment: comment || ""
        };
        application.markModified("coordinatorRecommendation");
        changedRole = `Coordinator (${loggedUser.name})`;
      } else if (targetSubRole === "dean") {
        application.deanRecommendation = {
          status: recStatus,
          recommendedBy: loggedUser._id,
          recommendedByName: loggedUser.name,
          recommendedAt: new Date(),
          comment: comment || ""
        };
        application.markModified("deanRecommendation");
        changedRole = `Dean of the Faculty (${loggedUser.name})`;
      }

      statusChanged = true;
      changedStatus = recStatus;

      // Queue Controller recommendation email for non-blocking background delivery AFTER save
      recommendationEmailPayload = {
        applicationId: application._id,
        recommenderUser: loggedUser,
        recommendationType: recStatus
      };
    }

    // ==========================================
    // 2. CONTROLLER OF EXAMINATION DECISION (Approval / Rejection)
    // ==========================================
    else if (
      status === "approved_by_controller" ||
      status === "rejected_by_controller" ||
      status === "approved_by_authority" ||
      status === "rejected_by_authority"
    ) {
      if (userRole !== "authority") {
        return res.status(403).json({
          success: false,
          message: "Only an authority user can approve or reject this application"
        });
      }

      // Check if user is Department Head, Coordinator, or Dean
      // Only Controller of Examination (or legacy authority with no designation) can execute final approval/rejection!
      if (
        designation &&
        designation !== "Controller of Examination" &&
        designation !== null
      ) {
        return res.status(403).json({
          success: false,
          message: `As ${designation}, your role is to Recommend or Unrecommend. Only the Controller of Examination can issue final Approval or Rejection.`
        });
      }

      if (status === "approved_by_controller" || status === "approved_by_authority") {
        const studentProfile = await Student.findOne({
          user: application.user
        }).populate({
          path: "user",
          select: "role"
        });

        if (
          !studentProfile ||
          !studentProfile.user ||
          studentProfile.user.role?.toLowerCase() !== "student"
        ) {
          return res.status(404).json({
            success: false,
            message: "Valid student profile not found for this application"
          });
        }

        const wasAlreadyApproved = application.authorityStatus === "Approved";
        application.authorityStatus = "Approved";
        application.approvedByAuthority = loggedUser._id;

        if (application.specialExamCounted !== true) {
          const updatedStudent = await Student.findOneAndUpdate(
            {
              _id: studentProfile._id,
              user: application.user
            },
            {
              $inc: {
                specialExamCount: 1
              }
            },
            {
              new: true,
              runValidators: true
            }
          );

          if (!updatedStudent) {
            return res.status(500).json({
              success: false,
              message:
                "Application approval failed because student special exam count could not be updated"
            });
          }

          application.specialExamCounted = true;

          console.log("Special exam count increased:", {
            studentId: updatedStudent.studentId,
            specialExamCount: updatedStudent.specialExamCount,
            applicationId: application._id.toString()
          });
        } else {
          console.log(
            "Special exam count already recorded for application:",
            application._id.toString()
          );
        }

        statusChanged =
          !wasAlreadyApproved ||
          application.approvedByAuthority?.toString() !==
            loggedUser._id.toString();

        changedRole = `Controller of Examination (${loggedUser.name})`;
        changedStatus = "Approved";
      } else {
        // Rejection
        statusChanged = application.authorityStatus !== "Rejected";
        application.authorityStatus = "Rejected";
        application.approvedByAuthority = null;

        changedRole = `Controller of Examination (${loggedUser.name})`;
        changedStatus = "Rejected";
      }

      // Queue Google Sheet sync for non-blocking background execution
      shouldSyncAuthoritySheet = true;
    }

    // ==========================================
    // 3. FACULTY COURSE APPROVAL OR REJECTION
    // ==========================================
    else if (
      status === "approved_by_faculty" ||
      status === "rejected_by_faculty"
    ) {
      if (userRole !== "faculty") {
        return res.status(403).json({
          success: false,
          message: "Only faculty can update faculty status"
        });
      }

      const facultyAcr = await getFacultyAcronym(loggedUser);

      if (!facultyAcr) {
        return res.status(400).json({
          success: false,
          message: "Faculty acronym not found"
        });
      }

      if (
        !application.facultyStatuses ||
        application.facultyStatuses.length === 0
      ) {
        application.facultyStatuses = buildFacultyStatuses(
          application.courses
        );
      }

      const facultyStatus = application.facultyStatuses.find(
        item =>
          item.facultyAcr?.trim().toUpperCase() === facultyAcr
      );

      if (!facultyStatus) {
        return res.status(403).json({
          success: false,
          message: `This application is not assigned to faculty ${facultyAcr}`
        });
      }

      const newFacultyStatus =
        status === "approved_by_faculty" ? "Approved" : "Rejected";

      statusChanged = facultyStatus.status !== newFacultyStatus;
      facultyStatus.status = newFacultyStatus;

      application.markModified("facultyStatuses");

      changedRole = `Faculty (${facultyAcr})`;
      changedStatus = newFacultyStatus;
    }

    application.markModified("approvedByAuthority");
    await application.save();

    await application.populate([
      { path: "approvedByAuthority", select: "name email userID role department designation" },
      { path: "user", select: "name email userID role department designation" },
      { path: "headRecommendation.recommendedBy", select: "name userID designation" },
      { path: "coordinatorRecommendation.recommendedBy", select: "name userID designation" },
      { path: "deanRecommendation.recommendedBy", select: "name userID designation" }
    ]);

    // Dispatch emails and Google Sheet sync asynchronously after DB save so response is instant
    if (recommendationEmailPayload || shouldSyncAuthoritySheet || statusChanged) {
      const appIdForBg = application._id;
      const sheetSyncAppPayload = {
        studentId: application.studentId,
        missedExamType: application.missedExamType,
        semester: application.semester,
        department: application.department,
        name: application.name,
        section: application.section,
        courses: application.courses,
        reason: application.reason,
        createdAt: application.createdAt,
        missedExamDate: application.missedExamDate,
        authorityStatus: application.authorityStatus,
      };
      const authStatusForSheet = application.authorityStatus;
      const userIdForMail = loggedUser._id;

      dispatchBackground("status-update-side-effects", async () => {
        const jobs = [];
        if (recommendationEmailPayload) {
          jobs.push(notifyControllerOfRecommendation(recommendationEmailPayload));
        }
        if (shouldSyncAuthoritySheet) {
          jobs.push(syncAuthorityStatusToSheet(sheetSyncAppPayload, authStatusForSheet));
        }
        if (statusChanged) {
          jobs.push(
            notifyStudentApplicationStatusChanged({
              applicationId: appIdForBg,
              changedByUserId: userIdForMail,
              changedRole,
              changedStatus
            })
          );
        }
        await Promise.allSettled(jobs);
      });
    }

    return res.status(200).json({
      success: true,
      message: statusChanged
        ? "Status updated successfully"
        : "Status was already updated",
      application
    });
  } catch (error) {
    console.error("Update application status error:", error);
    return res.status(500).json({
      success: false,
      error: error.message
    });
  }
};

// Consider amount
export const updateConsiderAmount = async (req, res) => {
  try {
    const { percentage } = req.body;

    const application = await StudentApplication.findById(req.params.id);

    if (!application) {
      return res.status(404).json({
        success: false,
        message: "Application not found"
      });
    }

    const originalFine = application.totalFine;
    const newFine = Math.round(originalFine * (percentage / 100));

    application.totalFine = newFine;

    await application.save();

    res.status(200).json({
      success: true,
      message: "Consider amount updated",
      application
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
};

// Download professional A4 admit card PDF
export const downloadAdmitCard = async (req, res) => {
  try {
    // ==========================================
    // APPLICATION INFORMATION
    // ==========================================

    const application = await StudentApplication.findOne({
      user: req.user.id
    })
      .sort({ createdAt: -1 })
      .populate(
        "user",
        "name userID email department profileImage"
      )
      .populate(
        "approvedByAuthority",
        "name email userID role department designation"
      );

    if (!application) {
      return res.status(404).json({
        success: false,
        message: "Application not found"
      });
    }

    if (application.authorityStatus !== "Approved") {
      return res.status(403).json({
        success: false,
        message:
          "Admit card is available only after authority approval"
      });
    }

    if (!application.approvedByAuthority?.name) {
      return res.status(409).json({
        success: false,
        message:
          "Approving authority information is missing. Please ask the authority to approve the application again."
      });
    }

    const approvingAuthorityName =
      application.approvedByAuthority.name;

    // ==========================================
    // FACULTY NAME MAP
    // ==========================================

    const facultyUsers = await User.find({
      role: {
        $regex: /^faculty$/i
      }
    }).select("name userID");

    const facultyMap = {};

    facultyUsers.forEach((faculty) => {
      const facultyAcronym = faculty.userID
        ?.toString()
        .trim()
        .toUpperCase();

      if (facultyAcronym) {
        facultyMap[facultyAcronym] = faculty.name;
      }
    });

    // ==========================================
    // SPECIAL EXAM SCHEDULE
    // ==========================================

    const examSchedule = await ExamSchedule.findOne({
      department: application.department
    });

    // ==========================================
    // FONT AND IMAGE PATHS
    // ==========================================

    const signatureFontPath = path.resolve(
      __dirname,
      "../assets/fonts/GreatVibes-Regular.ttf"
    );

    const stampPath = path.resolve(
      __dirname,
      "../assets/approved-stamp.png"
    );

    const nubLogoPath = path.resolve(
      __dirname,
      "../assets/nub-logo.png"
    );

    console.log("Signature font path:", signatureFontPath);
    console.log(
      "Signature font exists:",
      fs.existsSync(signatureFontPath)
    );

    console.log("Stamp path:", stampPath);
    console.log(
      "Stamp exists:",
      fs.existsSync(stampPath)
    );

    let hasSignatureFont = false;

    // ==========================================
    // RESPONSE HEADERS
    // ==========================================

    res.setHeader(
      "Content-Type",
      "application/pdf"
    );

    res.setHeader(
      "Content-Disposition",
      `attachment; filename="special-exam-admit-card-${application.studentId}.pdf"`
    );

    // ==========================================
    // PDF INITIALIZATION
    // ==========================================

    const doc = new PDFDocument({
      size: "A4",
      margin: 0,
      bufferPages: true,
      info: {
        Title: "Special Exam Admit Card",
        Author: "Northern University Bangladesh",
        Subject:
          `Special Exam Admit Card for ${application.studentId}`
      }
    });

    // Register signature font if exists
    if (fs.existsSync(signatureFontPath)) {
      try {
        doc.registerFont(
          "SignatureFont",
          signatureFontPath
        );
        hasSignatureFont = true;
      } catch (fErr) {
        console.warn("SignatureFont registration warning:", fErr.message);
      }
    }

    doc.pipe(res);

    // ==========================================
    // PAGE SETTINGS
    // ==========================================

    const pageWidth = doc.page.width;
    const pageHeight = doc.page.height;

    const leftMargin = 40;
    const rightMargin = 40;

    const contentWidth =
      pageWidth - leftMargin - rightMargin;

    const navyColor = "#1B367C";
    const primaryColor = "#1E293B";
    const mutedColor = "#64748B";
    const borderColor = "#CBD5E1";
    const lightBackground = "#F8FAFC";
    const greenColor = "#008C2E";
    const greenBg = "#E8F7EE";

    // Outer double border frame for official A4 certificate look
    doc
      .rect(22, 22, pageWidth - 44, pageHeight - 44)
      .lineWidth(1.4)
      .strokeColor(navyColor)
      .stroke();

    doc
      .rect(26, 26, pageWidth - 52, pageHeight - 52)
      .lineWidth(0.5)
      .strokeColor("#94A3B8")
      .stroke();

    // ==========================================
    // HELPER FUNCTIONS
    // ==========================================

    const safeText = (value) => {
      if (
        value === undefined ||
        value === null ||
        value === ""
      ) {
        return "N/A";
      }

      return String(value);
    };

    const formatPdfDate = (date) => {
      if (!date) {
        return "N/A";
      }

      const parsedDate = new Date(date);

      if (Number.isNaN(parsedDate.getTime())) {
        return "N/A";
      }

      return parsedDate.toLocaleDateString(
        "en-GB",
        {
          day: "2-digit",
          month: "short",
          year: "numeric"
        }
      );
    };

    const fitText = (
      text,
      x,
      y,
      width,
      options = {}
    ) => {
      const value = safeText(text);

      let fontSize =
        options.fontSize || 10;

      const minimumFontSize =
        options.minimumFontSize || 7;

      const selectedFont =
        options.font || "Helvetica";

      doc
        .font(selectedFont)
        .fontSize(fontSize);

      while (
        doc.widthOfString(value) > width &&
        fontSize > minimumFontSize
      ) {
        fontSize -= 0.5;

        doc
          .font(selectedFont)
          .fontSize(fontSize);
      }

      doc
        .fillColor(
          options.color || primaryColor
        )
        .text(
          value,
          x,
          y,
          {
            width,
            align:
              options.align || "left",
            lineBreak: false,
            ellipsis: true
          }
        );
    };

    const drawSectionTitle = (
      number,
      title,
      y
    ) => {
      doc
        .rect(leftMargin, y + 1, 3.5, 11)
        .fillColor(navyColor)
        .fill();

      doc
        .font("Helvetica-Bold")
        .fontSize(10.2)
        .fillColor(navyColor)
        .text(
          `${number}. ${title.toUpperCase()}`,
          leftMargin + 9,
          y,
          {
            width: contentWidth - 9,
            lineBreak: false
          }
        );

      return y + 17;
    };

    const drawInfoLine = (
      label,
      value,
      x,
      y,
      labelWidth = 84,
      totalWidth = 235,
      valueColor = primaryColor,
      valueFont = "Helvetica"
    ) => {
      doc
        .font("Helvetica-Bold")
        .fontSize(8.5)
        .fillColor(mutedColor)
        .text(
          `${label}:`,
          x,
          y,
          {
            width: labelWidth,
            lineBreak: false
          }
        );

      fitText(
        value,
        x + labelWidth,
        y,
        totalWidth - labelWidth,
        {
          font: valueFont,
          fontSize: 8.8,
          minimumFontSize: 7,
          color: valueColor
        }
      );
    };

    // ==========================================
    // UNIVERSITY HEADER & LOGO BANNER
    // ==========================================

    let currentY = 34;
    let logoRendered = false;

    if (fs.existsSync(nubLogoPath)) {
      try {
        const logoBoxWidth = 196;
        const logoBoxHeight = 96;
        const logoX = (pageWidth - logoBoxWidth) / 2;

        doc.image(nubLogoPath, logoX, currentY, {
          fit: [logoBoxWidth, logoBoxHeight],
          align: "center",
          valign: "center"
        });

        currentY += logoBoxHeight + 6;
        logoRendered = true;
      } catch (logoError) {
        console.error(
          "University logo could not be loaded:",
          logoError.message
        );
      }
    }

    if (!logoRendered) {
      doc
        .font("Helvetica-Bold")
        .fontSize(18)
        .fillColor(navyColor)
        .text(
          "NORTHERN UNIVERSITY BANGLADESH",
          leftMargin,
          currentY + 12,
          {
            width: contentWidth,
            align: "center",
            lineBreak: false
          }
        );

      doc
        .font("Helvetica-Oblique")
        .fontSize(8.5)
        .fillColor(mutedColor)
        .text(
          "Knowledge for Innovation and Change",
          leftMargin,
          currentY + 34,
          {
            width: contentWidth,
            align: "center",
            lineBreak: false
          }
        );

      currentY += 58;
    }

    // Navy Title Ribbon Banner
    const ribbonHeight = 24;
    doc
      .rect(leftMargin, currentY, contentWidth, ribbonHeight)
      .fillColor(navyColor)
      .fill();

    // Subtle green underline bar below title ribbon
    doc
      .rect(leftMargin, currentY + ribbonHeight, contentWidth, 2)
      .fillColor(greenColor)
      .fill();

    doc
      .font("Helvetica-Bold")
      .fontSize(11)
      .fillColor("#FFFFFF")
      .text(
        "SPECIAL EXAMINATION ADMIT CARD",
        leftMargin,
        currentY + 6.5,
        {
          width: contentWidth,
          align: "center",
          lineBreak: false
        }
      );

    currentY += ribbonHeight + 10;

    // Document Metadata Sub-bar
    const admitRefYear = new Date(
      application.updatedAt ||
        application.createdAt ||
        Date.now()
    ).getFullYear();
    const admitRefCode = `NUB-${safeText(application.studentId)}-${admitRefYear}`;
    const issuedDateText = formatPdfDate(new Date());

    doc
      .font("Helvetica-Bold")
      .fontSize(8)
      .fillColor(mutedColor)
      .text(
        `Admit Ref: ${admitRefCode}`,
        leftMargin,
        currentY + 2,
        {
          width: 240,
          lineBreak: false
        }
      );

    // Approved status badge on top-right of sub-bar
    const badgeWidth = 70;
    const badgeHeight = 14;
    const badgeX = pageWidth - rightMargin - badgeWidth;

    doc
      .roundedRect(badgeX, currentY, badgeWidth, badgeHeight, 3)
      .fillAndStroke(greenBg, greenColor);

    doc
      .font("Helvetica-Bold")
      .fontSize(7.5)
      .fillColor(greenColor)
      .text(
        "APPROVED",
        badgeX,
        currentY + 3.5,
        {
          width: badgeWidth,
          align: "center",
          lineBreak: false
        }
      );

    doc
      .font("Helvetica")
      .fontSize(8)
      .fillColor(mutedColor)
      .text(
        `Issued: ${issuedDateText}`,
        badgeX - 135,
        currentY + 2.5,
        {
          width: 126,
          align: "right",
          lineBreak: false
        }
      );

    currentY += 20;

    // ==========================================
    // 1. STUDENT INFORMATION
    // ==========================================

    currentY = drawSectionTitle(
      1,
      "Student Information",
      currentY
    );

    const infoCardHeight = 76;

    doc
      .rect(
        leftMargin,
        currentY,
        contentWidth,
        infoCardHeight
      )
      .fillAndStroke(lightBackground, borderColor);

    doc
      .rect(leftMargin, currentY, 3, infoCardHeight)
      .fillColor(navyColor)
      .fill();

    const firstColumnX = leftMargin + 14;
    const secondColumnX =
      leftMargin + contentWidth * 0.51;
    const col1TotalWidth = contentWidth * 0.46;
    const col2TotalWidth = contentWidth * 0.45;

    let infoRowY = currentY + 13;

    drawInfoLine(
      "Name",
      application.name ||
        application.user?.name,
      firstColumnX,
      infoRowY,
      78,
      col1TotalWidth,
      primaryColor,
      "Helvetica-Bold"
    );

    drawInfoLine(
      "Student ID",
      application.studentId ||
        application.user?.userID,
      secondColumnX,
      infoRowY,
      78,
      col2TotalWidth,
      navyColor,
      "Helvetica-Bold"
    );

    infoRowY += 20;

    drawInfoLine(
      "Department",
      application.department,
      firstColumnX,
      infoRowY,
      78,
      col1TotalWidth
    );

    drawInfoLine(
      "Semester",
      application.semester,
      secondColumnX,
      infoRowY,
      78,
      col2TotalWidth
    );

    infoRowY += 20;

    drawInfoLine(
      "Section",
      application.section,
      firstColumnX,
      infoRowY,
      78,
      col1TotalWidth
    );

    drawInfoLine(
      "Exam Type",
      application.missedExamType,
      secondColumnX,
      infoRowY,
      78,
      col2TotalWidth
    );

    currentY += infoCardHeight + 16;

    // ==========================================
    // 2. MISSED EXAM TABLE
    // ==========================================

    currentY = drawSectionTitle(
      2,
      "Missed Exam(s)",
      currentY
    );

    const tableX = leftMargin;
    const tableWidth = contentWidth;

    const slColumnWidth = tableWidth * 0.08;
    const courseColumnWidth = tableWidth * 0.42;
    const dateColumnWidth = tableWidth * 0.20;
    const facultyColumnWidth = tableWidth * 0.30;

    const slColumnX = tableX;
    const courseColumnX = slColumnX + slColumnWidth;
    const dateColumnX = courseColumnX + courseColumnWidth;
    const facultyColumnX = dateColumnX + dateColumnWidth;

    const headerHeight = 24;
    const rowHeight = 24;

    // Table header navy background
    doc
      .rect(
        tableX,
        currentY,
        tableWidth,
        headerHeight
      )
      .fillAndStroke(navyColor, navyColor);

    // Subtle vertical dividers inside header
    [courseColumnX, dateColumnX, facultyColumnX].forEach((colX) => {
      doc
        .moveTo(colX, currentY)
        .lineTo(colX, currentY + headerHeight)
        .lineWidth(0.5)
        .strokeColor("#3B5998")
        .stroke();
    });

    fitText(
      "SL",
      slColumnX + 2,
      currentY + 7.5,
      slColumnWidth - 4,
      {
        font: "Helvetica-Bold",
        fontSize: 8.5,
        minimumFontSize: 7,
        align: "center",
        color: "#FFFFFF"
      }
    );

    fitText(
      "Course ID & Name",
      courseColumnX + 8,
      currentY + 7.5,
      courseColumnWidth - 16,
      {
        font: "Helvetica-Bold",
        fontSize: 8.5,
        minimumFontSize: 7,
        align: "left",
        color: "#FFFFFF"
      }
    );

    fitText(
      "Missed Date",
      dateColumnX + 4,
      currentY + 7.5,
      dateColumnWidth - 8,
      {
        font: "Helvetica-Bold",
        fontSize: 8.5,
        minimumFontSize: 7,
        align: "center",
        color: "#FFFFFF"
      }
    );

    fitText(
      "Faculty Name (Acronym)",
      facultyColumnX + 6,
      currentY + 7.5,
      facultyColumnWidth - 12,
      {
        font: "Helvetica-Bold",
        fontSize: 8.5,
        minimumFontSize: 7,
        align: "center",
        color: "#FFFFFF"
      }
    );

    currentY += headerHeight;

    // ==========================================
    // COURSE ROWS
    // ==========================================

    const courses = Array.isArray(
      application.courses
    )
      ? application.courses
      : [];

    courses.forEach((course, idx) => {
      const facultyAcronym =
        course.facultyAcr
          ?.toString()
          .trim()
          .toUpperCase() || "N/A";

      const facultyName =
        facultyMap[facultyAcronym] ||
        "N/A";

      const courseId =
        safeText(course.courseId);

      const courseTitle =
        safeText(course.courseTitle);

      const courseText =
        `${courseTitle} (${courseId})`;

      const missedDate = formatPdfDate(
        course.missedExamDate ||
          application.missedExamDate
      );

      const facultyText =
        facultyName === "N/A"
          ? facultyAcronym
          : `${facultyName} (${facultyAcronym})`;

      const rowBg = idx % 2 === 1 ? lightBackground : "#FFFFFF";

      // Row background & border
      doc
        .rect(
          tableX,
          currentY,
          tableWidth,
          rowHeight
        )
        .fillAndStroke(rowBg, borderColor);

      // Column divider lines
      [courseColumnX, dateColumnX, facultyColumnX].forEach((colX) => {
        doc
          .moveTo(colX, currentY)
          .lineTo(colX, currentY + rowHeight)
          .lineWidth(0.6)
          .strokeColor(borderColor)
          .stroke();
      });

      fitText(
        String(idx + 1).padStart(2, "0"),
        slColumnX + 2,
        currentY + 7.5,
        slColumnWidth - 4,
        {
          font: "Helvetica-Bold",
          fontSize: 8.5,
          minimumFontSize: 7,
          align: "center",
          color: mutedColor
        }
      );

      fitText(
        courseText,
        courseColumnX + 8,
        currentY + 7.5,
        courseColumnWidth - 16,
        {
          font: "Helvetica",
          fontSize: 8.5,
          minimumFontSize: 6.5,
          align: "left"
        }
      );

      fitText(
        missedDate,
        dateColumnX + 4,
        currentY + 7.5,
        dateColumnWidth - 8,
        {
          font: "Helvetica",
          fontSize: 8.5,
          minimumFontSize: 7,
          align: "center"
        }
      );

      fitText(
        facultyText,
        facultyColumnX + 6,
        currentY + 7.5,
        facultyColumnWidth - 12,
        {
          font: "Helvetica",
          fontSize: 8.5,
          minimumFontSize: 6.5,
          align: "center"
        }
      );

      currentY += rowHeight;
    });

    if (courses.length === 0) {
      doc
        .rect(
          tableX,
          currentY,
          tableWidth,
          rowHeight
        )
        .fillAndStroke("#FFFFFF", borderColor);

      doc
        .font("Helvetica")
        .fontSize(8.5)
        .fillColor(mutedColor)
        .text(
          "No missed course information found",
          tableX,
          currentY + 7.5,
          {
            width: tableWidth,
            align: "center",
            lineBreak: false
          }
        );

      currentY += rowHeight;
    }

    currentY += 16;

    // ==========================================
    // 3. SPECIAL EXAM DETAILS
    // ==========================================

    currentY = drawSectionTitle(
      3,
      "Special Exam Details",
      currentY
    );

    const detailsCardHeight = 56;

    doc
      .rect(
        leftMargin,
        currentY,
        contentWidth,
        detailsCardHeight
      )
      .fillAndStroke(lightBackground, borderColor);

    doc
      .moveTo(leftMargin + contentWidth * 0.5, currentY + 8)
      .lineTo(
        leftMargin + contentWidth * 0.5,
        currentY + detailsCardHeight - 8
      )
      .lineWidth(0.6)
      .strokeColor(borderColor)
      .stroke();

    const authorityDesignation = safeText(
      application.approvedByAuthority?.designation ||
        "Controller of Examinations"
    );

    drawInfoLine(
      "Special Exam Date",
      examSchedule?.specialExamStartDate
        ? formatPdfDate(
            examSchedule.specialExamStartDate
          )
        : "To be announced",
      leftMargin + 14,
      currentY + 13,
      106,
      contentWidth * 0.45,
      navyColor,
      "Helvetica-Bold"
    );

    drawInfoLine(
      "Application Deadline",
      examSchedule?.applicationDeadlineDate
        ? formatPdfDate(
            examSchedule.applicationDeadlineDate
          )
        : "N/A",
      leftMargin + 14,
      currentY + 33,
      106,
      contentWidth * 0.45
    );

    drawInfoLine(
      "Approved By",
      approvingAuthorityName,
      leftMargin + contentWidth * 0.52,
      currentY + 13,
      82,
      contentWidth * 0.45,
      greenColor,
      "Helvetica-Bold"
    );

    drawInfoLine(
      "Authority",
      authorityDesignation,
      leftMargin + contentWidth * 0.52,
      currentY + 33,
      82,
      contentWidth * 0.45
    );

    currentY += detailsCardHeight + 16;

    // ==========================================
    // 4. IMPORTANT INSTRUCTIONS
    // ==========================================

    const instructionsHeight = 82;

    doc
      .rect(
        leftMargin,
        currentY,
        contentWidth,
        instructionsHeight
      )
      .fillAndStroke("#FFFFFF", borderColor);

    doc
      .rect(leftMargin, currentY, 3, instructionsHeight)
      .fillColor(greenColor)
      .fill();

    doc
      .font("Helvetica-Bold")
      .fontSize(8.5)
      .fillColor(navyColor)
      .text(
        "IMPORTANT INSTRUCTIONS FOR EXAMINEES",
        leftMargin + 14,
        currentY + 9,
        {
          width: contentWidth - 28,
          lineBreak: false
        }
      );

    const instructionsList = [
      "1. Bring a printed copy of this Admit Card and your valid University Student ID card to the examination hall.",
      "2. Report to the designated examination hall at least 15 minutes before the scheduled examination start time.",
      "3. Mobile phones, smartwatches, programmable calculators, and unauthorized materials are strictly prohibited.",
      "4. Contact the respective Department or Exam Controller Office prior to the exam for any discrepancy."
    ];

    let instrY = currentY + 25;
    instructionsList.forEach((line) => {
      fitText(
        line,
        leftMargin + 14,
        instrY,
        contentWidth - 26,
        {
          font: "Helvetica",
          fontSize: 7.7,
          minimumFontSize: 6.5,
          color: "#334155"
        }
      );
      instrY += 13;
    });

    currentY += instructionsHeight + 18;

    // ==========================================
    // APPROVAL AND SINGLE SIGNATURE AREA
    // ==========================================

    const footerY = pageHeight - 40;
    const signatureStartY = Math.max(currentY, footerY - 102);

    // Bottom-left electronic verification note
    const verifyBoxWidth = 228;
    const verifyBoxHeight = 52;
    const verifyBoxY = signatureStartY + 18;

    doc
      .rect(
        leftMargin,
        verifyBoxY,
        verifyBoxWidth,
        verifyBoxHeight
      )
      .fillAndStroke(lightBackground, borderColor);

    doc
      .font("Helvetica-Bold")
      .fontSize(7.8)
      .fillColor(greenColor)
      .text(
        "ELECTRONICALLY VERIFIED ADMIT CARD",
        leftMargin + 10,
        verifyBoxY + 9,
        {
          width: verifyBoxWidth - 20,
          lineBreak: false
        }
      );

    doc
      .font("Helvetica")
      .fontSize(7.2)
      .fillColor(mutedColor)
      .text(
        `Ref: ${admitRefCode}  |  Issued: ${issuedDateText}`,
        leftMargin + 10,
        verifyBoxY + 23,
        {
          width: verifyBoxWidth - 20,
          lineBreak: false
        }
      );

    doc
      .font("Helvetica")
      .fontSize(7)
      .fillColor(mutedColor)
      .text(
        "Authorized by Northern University Bangladesh",
        leftMargin + 10,
        verifyBoxY + 35,
        {
          width: verifyBoxWidth - 20,
          lineBreak: false
        }
      );

    // Optional Approved Stamp overlay on left side if file exists
    if (fs.existsSync(stampPath)) {
      try {
        doc
          .save()
          .opacity(0.85)
          .image(
            stampPath,
            leftMargin + 145,
            signatureStartY + 8,
            {
              width: 72
            }
          )
          .restore();
      } catch (stampError) {
        console.error(
          "Approved stamp could not be loaded:",
          stampError.message
        );
      }
    }

    // Bottom-right Single Signature Block
    const approvalBlockWidth = 215;
    const approvalBlockX =
      pageWidth -
      rightMargin -
      approvalBlockWidth;

    let sigY = signatureStartY;

    doc
      .font("Helvetica")
      .fontSize(8)
      .fillColor(mutedColor)
      .text(
        "Approved by:",
        approvalBlockX,
        sigY,
        {
          width: approvalBlockWidth,
          align: "center",
          lineBreak: false
        }
      );

    sigY += 10;

    // Single green signature-style authority name
    doc
      .font(hasSignatureFont ? "SignatureFont" : "Helvetica-Bold")
      .fontSize(hasSignatureFont ? 28 : 16)
      .fillColor(greenColor)
      .text(
        approvingAuthorityName,
        approvalBlockX,
        sigY,
        {
          width: approvalBlockWidth,
          height: 44,
          align: "center",
          lineBreak: false
        }
      );

    sigY += 35;

    // Signature divider line
    doc
      .moveTo(
        approvalBlockX + 20,
        sigY
      )
      .lineTo(
        approvalBlockX +
          approvalBlockWidth -
          20,
        sigY
      )
      .lineWidth(0.8)
      .strokeColor(navyColor)
      .stroke();

    sigY += 5;

    doc
      .font("Helvetica-Bold")
      .fontSize(8)
      .fillColor(navyColor)
      .text(
        "Authorized Signature",
        approvalBlockX,
        sigY,
        {
          width: approvalBlockWidth,
          align: "center",
          lineBreak: false
        }
      );

    sigY += 10;

    fitText(
      authorityDesignation,
      approvalBlockX + 10,
      sigY,
      approvalBlockWidth - 20,
      {
        font: "Helvetica",
        fontSize: 7.2,
        minimumFontSize: 6,
        align: "center",
        color: mutedColor
      }
    );

    // ==========================================
    // FOOTER
    // ==========================================

    doc
      .moveTo(
        leftMargin,
        footerY - 7
      )
      .lineTo(
        pageWidth - rightMargin,
        footerY - 7
      )
      .lineWidth(0.5)
      .strokeColor(borderColor)
      .stroke();

    doc
      .font("Helvetica")
      .fontSize(7)
      .fillColor(mutedColor)
      .text(
        "Northern University Bangladesh — Special Exam Management System  |  System-generated admit card (Print on A4 paper).",
        leftMargin,
        footerY,
        {
          width: contentWidth,
          align: "center",
          lineBreak: false
        }
      );

    // Finalize PDF
    doc.end();
  } catch (error) {
    console.error(
      "Download admit card error:",
      error
    );

    if (!res.headersSent) {
      return res.status(500).json({
        success: false,
        error: error.message
      });
    }

    try {
      res.end();
    } catch (streamError) {
      console.error(
        "PDF response close error:",
        streamError.message
      );
    }
  }
};

// Grant special permission when authority clicks the button in the permission request email
export const grantSpecialPermissionFromEmail = async (req, res) => {
  try {
    const { token, appId } = req.query;

    if (!token || !appId) {
      return res.status(400).send(`
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          <title>Special Exam Permission - Invalid Request</title>
          <style>
            body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background: #f8fafc; color: #1e293b; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 20px; }
            .card { background: #ffffff; max-width: 520px; width: 100%; border-radius: 12px; box-shadow: 0 10px 25px rgba(0,0,0,0.08); padding: 36px 30px; text-align: center; border-top: 5px solid #dc2626; }
            h2 { color: #dc2626; margin: 0 0 12px; font-size: 22px; }
            p { color: #475569; font-size: 15px; line-height: 1.6; margin: 0 0 20px; }
          </style>
        </head>
        <body>
          <div class="card">
            <h2>⚠️ Invalid Permission Link</h2>
            <p>The permission link is missing required authorization parameters or has expired.</p>
          </div>
        </body>
        </html>
      `);
    }

    const application = await StudentApplication.findById(appId);

    if (!application) {
      return res.status(404).send(`
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          <title>Special Exam Permission - Not Found</title>
          <style>
            body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background: #f8fafc; color: #1e293b; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 20px; }
            .card { background: #ffffff; max-width: 520px; width: 100%; border-radius: 12px; box-shadow: 0 10px 25px rgba(0,0,0,0.08); padding: 36px 30px; text-align: center; border-top: 5px solid #dc2626; }
            h2 { color: #dc2626; margin: 0 0 12px; font-size: 22px; }
            p { color: #475569; font-size: 15px; line-height: 1.6; margin: 0 0 20px; }
          </style>
        </head>
        <body>
          <div class="card">
            <h2>⚠️ Application Not Found</h2>
            <p>The requested student application could not be found in the database.</p>
          </div>
        </body>
        </html>
      `);
    }

    if (application.specialPermissionToken !== token) {
      return res.status(403).send(`
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          <title>Special Exam Permission - Unauthorized</title>
          <style>
            body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background: #f8fafc; color: #1e293b; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 20px; }
            .card { background: #ffffff; max-width: 520px; width: 100%; border-radius: 12px; box-shadow: 0 10px 25px rgba(0,0,0,0.08); padding: 36px 30px; text-align: center; border-top: 5px solid #dc2626; }
            h2 { color: #dc2626; margin: 0 0 12px; font-size: 22px; }
            p { color: #475569; font-size: 15px; line-height: 1.6; margin: 0 0 20px; }
          </style>
        </head>
        <body>
          <div class="card">
            <h2>⚠️ Invalid Token</h2>
            <p>This authorization token does not match the application record or has been superseded.</p>
          </div>
        </body>
        </html>
      `);
    }

    const frontendBaseUrl =
      process.env.FRONTEND_URL || "https://spm-2-j7gf.onrender.com";
    const pendingDashboardUrl = `${frontendBaseUrl}/authority-dashboard/students-applications-pending`;

    if (application.specialPermissionGranted === true) {
      return res.status(200).send(`
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          <title>Special Exam Permission - Already Granted</title>
          <style>
            body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background: #f8fafc; color: #1e293b; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 20px; }
            .card { background: #ffffff; max-width: 540px; width: 100%; border-radius: 12px; box-shadow: 0 10px 25px rgba(0,0,0,0.08); padding: 36px 30px; text-align: center; border-top: 5px solid #16a34a; }
            .icon { font-size: 48px; color: #16a34a; margin-bottom: 14px; }
            h2 { color: #0f172a; margin: 0 0 12px; font-size: 22px; font-weight: 700; }
            p { color: #475569; font-size: 15px; line-height: 1.6; margin: 0 0 20px; }
            .info-box { background: #f1f5f9; border-radius: 8px; padding: 14px 18px; margin: 18px 0; text-align: left; font-size: 14px; }
            .info-row { display: flex; justify-content: space-between; padding: 4px 0; }
            .btn { display: inline-block; background: #2563eb; color: #ffffff; text-decoration: none; padding: 12px 26px; font-size: 15px; font-weight: 600; border-radius: 6px; box-shadow: 0 4px 12px rgba(37,99,235,0.25); }
          </style>
        </head>
        <body>
          <div class="card">
            <div class="icon">✅</div>
            <h2>Permission Already Granted</h2>
            <p>You have already granted special examination permission for this student. The application is currently sorted in your Authority Pending List.</p>
            <div class="info-box">
              <div class="info-row"><strong>Student Name:</strong> <span>${application.name}</span></div>
              <div class="info-row"><strong>Student ID:</strong> <span>${application.studentId}</span></div>
              <div class="info-row"><strong>Department:</strong> <span>${application.department}</span></div>
              <div class="info-row"><strong>Status:</strong> <span>${application.authorityStatus}</span></div>
            </div>
            <a href="${pendingDashboardUrl}" class="btn">Open Pending Applications</a>
          </div>
        </body>
        </html>
      `);
    }

    // Grant permission
    application.specialPermissionGranted = true;
    application.specialPermissionGrantedAt = new Date();
    await application.save();

    // Now that permission is granted, notify assigned faculty so they can review courses
    try {
      await notifyPendingApplicationUsers(application._id);
    } catch (err) {
      console.error("notifyPendingApplicationUsers after email grant error:", err.message);
    }

    // Notify student that their 5+ physical permission request has been granted
    try {
      const studentUser = await User.findById(application.user);
      await notifyStudentSpecialPermissionGranted({
        application,
        studentUser,
        granterUser: { name: "Department Head / Coordinator", designation: "Department Authority" }
      });
    } catch (err) {
      console.error("notifyStudentSpecialPermissionGranted error:", err.message);
    }

    return res.status(200).send(`
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>Special Exam Permission - Granted</title>
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background: #f8fafc; color: #1e293b; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 20px; }
          .card { background: #ffffff; max-width: 540px; width: 100%; border-radius: 12px; box-shadow: 0 10px 25px rgba(0,0,0,0.08); padding: 36px 30px; text-align: center; border-top: 5px solid #16a34a; }
          .icon { font-size: 52px; color: #16a34a; margin-bottom: 14px; }
          h2 { color: #0f172a; margin: 0 0 10px; font-size: 22px; font-weight: 700; }
          .sub { color: #16a34a; font-weight: 600; font-size: 15px; margin: 0 0 16px; }
          p { color: #475569; font-size: 14.5px; line-height: 1.6; margin: 0 0 20px; }
          .info-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px 18px; margin: 18px 0; text-align: left; font-size: 14px; }
          .info-row { display: flex; justify-content: space-between; padding: 4px 0; }
          .btn { display: inline-block; background: #2563eb; color: #ffffff; text-decoration: none; padding: 12px 28px; font-size: 15px; font-weight: 600; border-radius: 6px; box-shadow: 0 4px 12px rgba(37,99,235,0.3); }
        </style>
      </head>
      <body>
        <div class="card">
          <div class="icon">🎉</div>
          <h2>Special Permission Granted!</h2>
          <div class="sub">Authority Authorization Successful</div>
          <p>
            You have granted permission for <strong>${application.name}</strong> (${application.studentId}) to participate in their special examination (5+ times exception).
          </p>
          <div class="info-box">
            <div class="info-row"><strong>Student ID:</strong> <span>${application.studentId}</span></div>
            <div class="info-row"><strong>Student Name:</strong> <span>${application.name}</span></div>
            <div class="info-row"><strong>Department:</strong> <span>${application.department}</span></div>
            <div class="info-row"><strong>Sorting:</strong> <span style="color:#16a34a;font-weight:600;">Visible to Faculty & ACAD</span></div>
          </div>
          <p style="font-size: 13.5px; color: #64748b;">
            This application is now visible to course faculties and listed in Pending lists for recommendation and Controller approval.
          </p>
          <a href="${pendingDashboardUrl}" class="btn">View in Authority Pending List</a>
        </div>
      </body>
      </html>
    `);

  } catch (error) {
    console.error("grantSpecialPermissionFromEmail error:", error);
    return res.status(500).send("Server error processing special permission");
  }
};

// Grant special permission directly by authenticated authority inside dashboard
export const grantSpecialPermissionAuth = async (req, res) => {
  try {
    const { id } = req.params;

    const loggedUser = req.user || (await User.findById(req.user.id));
    if (!loggedUser || loggedUser.role?.toLowerCase() !== "authority") {
      return res.status(403).json({
        success: false,
        message: "Only authority can grant special permission"
      });
    }

    const application = await StudentApplication.findById(id).populate("user");

    if (!application) {
      return res.status(404).json({
        success: false,
        message: "Application not found"
      });
    }

    application.specialPermissionGranted = true;
    application.specialPermissionGrantedAt = new Date();
    application.specialPermissionGrantedBy = loggedUser._id;
    await application.save();

    dispatchBackground("grant-permission-notifications", async () => {
      await Promise.allSettled([
        notifyPendingApplicationUsers(application._id),
        notifyStudentSpecialPermissionGranted({
          application,
          studentUser: application.user,
          granterUser: loggedUser,
        }),
      ]);
    });

    return res.status(200).json({
      success: true,
      message: "Special exam permission granted successfully. Application is now visible in Pending lists for faculty and ACAD.",
      application
    });
  } catch (error) {
    console.error("grantSpecialPermissionAuth error:", error);
    return res.status(500).json({
      success: false,
      error: error.message
    });
  }
};

// Grant special permission from Student List (by Student doc ID or studentId)
export const grantStudentSpecialPermission = async (req, res) => {
  try {
    const { studentDocId } = req.params;

    const loggedUser = req.user || (await User.findById(req.user.id));
    if (!loggedUser || loggedUser.role?.toLowerCase() !== "authority") {
      return res.status(403).json({
        success: false,
        message: "Only authority can grant special exam permission"
      });
    }

    // Find student
    let student = await Student.findById(studentDocId).populate("user");
    if (!student) {
      student = await Student.findOne({ studentId: studentDocId }).populate("user");
    }

    if (!student || !student.user) {
      return res.status(404).json({
        success: false,
        message: "Student not found"
      });
    }

    const count = Number(student.specialExamCount) || 0;
    if (count < 5) {
      return res.status(400).json({
        success: false,
        message: `Student has attended ${count} special exams. Special physical permission is only required when attempts exceed 5.`
      });
    }

    // Look for application requiring permission
    const application = await StudentApplication.findOne({
      user: student.user._id,
      requiresSpecialPermission: true,
      specialPermissionGranted: false,
    }).sort({ createdAt: -1 });

    if (application) {
      application.specialPermissionGranted = true;
      application.specialPermissionGrantedAt = new Date();
      application.specialPermissionGrantedBy = loggedUser._id;
      await application.save();

      dispatchBackground("grant-student-permission-notifications", async () => {
        await Promise.allSettled([
          notifyPendingApplicationUsers(application._id),
          notifyStudentSpecialPermissionGranted({
            application,
            studentUser: student.user,
            granterUser: loggedUser,
          }),
        ]);
      });

      return res.status(200).json({
        success: true,
        message: `Special exam permission successfully granted for student ${student.studentId} (${student.user.name})! Their application is now active and visible to course faculties.`,
        application
      });
    } else {
      return res.status(200).json({
        success: true,
        message: `Permission recorded for student ${student.studentId} (${student.user.name}). When they submit their application, it will be authorized.`
      });
    }
  } catch (error) {
    console.error("grantStudentSpecialPermission error:", error);
    return res.status(500).json({
      success: false,
      error: error.message
    });
  }
};


