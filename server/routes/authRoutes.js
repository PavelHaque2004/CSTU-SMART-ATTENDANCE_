import express from "express";

// ========================================
// AUTH CONTROLLERS
// ========================================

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


// ========================================
// MIDDLEWARE
// ========================================

import protect from "../middleware/auth.js";

import authorizeRoles from "../middleware/roleAuth.js";

import {
  loginLimiter,
  registrationLimiter
} from "../middleware/rateLimiter.js";


const router = express.Router();


// =====================================================
// PUBLIC AUTH ROUTES
// =====================================================

// Student Registration
router.post(
  "/register",
  registrationLimiter,
  registerStudent
);


// Student Registration (Explicit Route)
router.post(
  "/register/student",
  registrationLimiter,
  registerStudent
);


// Teacher Registration
router.post(
  "/register/teacher",
  registrationLimiter,
  registerTeacher
);


// User Login
router.post(
  "/login",
  loginLimiter,
  loginUser
);


// =====================================================
// PROTECTED USER ROUTES
// =====================================================

// Get Logged-in User
router.get(
  "/me",
  protect,
  getMe
);


// =====================================================
// ADMIN REGISTRATION MANAGEMENT
// =====================================================

// Get Pending Registrations
router.get(
  "/pending-registrations",
  protect,
  authorizeRoles("admin"),
  getPendingRegistrations
);


// Get Registration History
router.get(
  "/registrations",
  protect,
  authorizeRoles("admin"),
  getRegistrationHistory
);


// Approve Registration
router.patch(
  "/approve/:id",
  protect,
  authorizeRoles("admin"),
  approveRegistration
);


// Reject Registration
router.patch(
  "/reject/:id",
  protect,
  authorizeRoles("admin"),
  rejectRegistration
);


// =====================================================
// EXPORT ROUTER
// =====================================================

export default router;