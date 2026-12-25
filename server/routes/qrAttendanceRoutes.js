import express from "express";

import protect from "../middleware/auth.js";
import authorizeRoles from "../middleware/roleAuth.js";

import {

  createQRSession,

  generateQRCode,

  studentQRCheckIn,

  getMyQRSessions,

  getSessionAttendance,

  endQRSession,

  getMyAttendanceHistory,

  getMyAttendanceAnalytics

} from "../controllers/qrAttendanceController.js";


const router = express.Router();


// All routes require authentication

router.use(protect);


// =====================================================
// TEACHER AND ADMIN ROUTES
// =====================================================

router.post(

  "/sessions",

  authorizeRoles("teacher", "admin"),

  createQRSession

);


router.get(

  "/sessions",

  authorizeRoles("teacher", "admin"),

  getMyQRSessions

);


router.get(

  "/sessions/:id/qr",

  authorizeRoles("teacher", "admin"),

  generateQRCode

);


router.get(

  "/sessions/:id/attendance",

  authorizeRoles("teacher", "admin"),

  getSessionAttendance

);


router.patch(

  "/sessions/:id/end",

  authorizeRoles("teacher", "admin"),

  endQRSession

);


// =====================================================
// STUDENT ROUTES
// =====================================================

router.post(

  "/check-in",

  authorizeRoles("student"),

  studentQRCheckIn

);


router.get(

  "/student/history",

  authorizeRoles("student"),

  getMyAttendanceHistory

);


router.get(

  "/student/analytics",

  authorizeRoles("student"),

  getMyAttendanceAnalytics

);


export default router;