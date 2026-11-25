import express from "express";

import {
  applyStudentApplication,
  getAllApplications,
  getApplicationById,
  removeApplication,
  removeAllApplications,
  upload,
  getMyApplication,
  updateApplicationStatus,
  updateConsiderAmount,
  downloadAdmitCard,
  grantSpecialPermissionFromEmail,
  grantSpecialPermissionAuth,
  grantStudentSpecialPermission
} from "../controllers/studentApplicationController.js";

import authMiddleware from "../middleware/authMiddlware.js";

import {
  UpdateStudentApplication,
  uploadUpdatePDF
} from "../controllers/UpdateControllers/studentApplicationUpdateController.js";

const router = express.Router();

router.get("/grant-special-permission", grantSpecialPermissionFromEmail);

router.post("/apply", authMiddleware, upload.single("attachment"), applyStudentApplication);

router.get("/", authMiddleware, getAllApplications);

router.get("/application-view/:id", authMiddleware, getApplicationById);

router.delete("/application-remove-all", authMiddleware, removeAllApplications);

router.delete("/application-remove/:id", authMiddleware, removeApplication);

router.put("/update-status/:id", authMiddleware, updateApplicationStatus);

router.put("/grant-permission/:id", authMiddleware, grantSpecialPermissionAuth);

router.put("/grant-student-permission/:studentDocId", authMiddleware, grantStudentSpecialPermission);

router.put("/application-update", authMiddleware, uploadUpdatePDF.single("attachment"), UpdateStudentApplication);

router.put("/update-consider-amount/:id", authMiddleware, updateConsiderAmount);

router.get("/my-application", authMiddleware, getMyApplication);

router.get("/download-admit-card", authMiddleware, downloadAdmitCard);


export default router;