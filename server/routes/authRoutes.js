
import express from "express";

import {
  registerStudent,
  registerTeacher,
  loginUser,
  getMe,
  getPendingRegistrations,
  getRegistrationHistory,
  approveRegistration,
  rejectRegistration
} from "../controllers/authController.js";

import protect from "../middleware/auth.js";
import authorizeRoles from "../middleware/roleAuth.js";

const router = express.Router();

// ========================================
// PUBLIC ROUTES
// ========================================

// Student registration
router.post("/register/student", registerStudent);

// Teacher registration
router.post("/register/teacher", registerTeacher);

// Backward compatibility
router.post("/register", registerStudent);

// Login
router.post("/login", loginUser);

// ========================================
// AUTHENTICATED ROUTES
// ========================================

router.get("/me", protect, getMe);

// ========================================
// ADMIN ONLY ROUTES
// ========================================

router.get(
  "/admin/pending-registrations",
  protect,
  authorizeRoles("admin"),
  getPendingRegistrations
);

router.get(
  "/admin/registration-history",
  protect,
  authorizeRoles("admin"),
  getRegistrationHistory
);

router.patch(
  "/admin/approve/:id",
  protect,
  authorizeRoles("admin"),
  approveRegistration
);

router.patch(
  "/admin/reject/:id",
  protect,
  authorizeRoles("admin"),
  rejectRegistration
);

export default router;
