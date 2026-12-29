
import express from "express";

import {
  createCorrectionRequest,
  getMyCorrectionRequests,
  getAllCorrectionRequests,
  reviewCorrectionRequest
} from "../controllers/attendanceCorrectionController.js";

import protect from "../middleware/auth.js";
import authorizeRoles from "../middleware/roleAuth.js";

const router = express.Router();

// ========================================
// AUTHENTICATION
// ========================================

router.use(protect);

// ========================================
// STUDENT ROUTES
// ========================================

// Create attendance correction request
router.post(
  "/",
  authorizeRoles("student"),
  createCorrectionRequest
);

// Get logged-in student's correction history
router.get(
  "/my",
  authorizeRoles("student"),
  getMyCorrectionRequests
);

// ========================================
// ADMIN ROUTES
// ========================================

// Get all correction requests
router.get(
  "/",
  authorizeRoles("admin"),
  getAllCorrectionRequests
);

// Approve or reject correction request
router.patch(
  "/:id/review",
  authorizeRoles("admin"),
  reviewCorrectionRequest
);

// ========================================
// EXPORT
// ========================================

export default router;
