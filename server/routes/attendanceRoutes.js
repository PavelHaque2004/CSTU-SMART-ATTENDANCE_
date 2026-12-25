import express from "express";

import {
  startClass,
  generateQR,
  scanQR,
  endClass,
  getSessionAttendance,
  getMyAttendance,
  getMyCourses
} from "../controllers/attendanceController.js";

import protect from "../middleware/auth.js";
import authorizeRoles from "../middleware/roleAuth.js";

const router = express.Router();

// ========================================
// AUTHENTICATION
// All routes require login
// ========================================

router.use(protect);


// ========================================
// STUDENT ROUTES
// ========================================

// Scan QR and mark attendance
router.post(
  "/scan",
  authorizeRoles("student"),
  scanQR
);

// Get logged-in student's attendance history
router.get(
  "/my",
  authorizeRoles("student"),
  getMyAttendance
);


// ========================================
// TEACHER ROUTES
// ========================================

// Get teacher's assigned courses
router.get(
  "/my-courses",
  authorizeRoles("teacher"),
  getMyCourses
);

// Start a new class session
router.post(
  "/start",
  authorizeRoles("teacher"),
  startClass
);

// Generate dynamic QR code
router.get(
  "/qr/:sessionId",
  authorizeRoles("teacher"),
  generateQR
);

// End class session
router.post(
  "/end/:sessionId",
  authorizeRoles("teacher"),
  endClass
);

// Get attendance of a specific class session
router.get(
  "/session/:sessionId",
  authorizeRoles("teacher"),
  getSessionAttendance
);


// ========================================
// EXPORT ROUTER
// ========================================

export default router;