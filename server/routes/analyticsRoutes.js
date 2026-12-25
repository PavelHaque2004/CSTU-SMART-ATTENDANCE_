import express from "express";

// ============================================
// ANALYTICS CONTROLLER
// ============================================

import {
  getDashboardAnalytics,
  getDailyAnalytics,
  getCourseAnalytics,
  getLowAttendanceStudents,

  getStudentDashboard,
  getStudentCourseAnalytics,
  getStudentMonthlyAnalytics,
  getStudentAttendanceHistory

} from "../controllers/analyticsController.js";

// ============================================
// MIDDLEWARE
// ============================================

import protect from "../middleware/auth.js";
import authorizeRoles from "../middleware/roleAuth.js";

// ============================================
// ROUTER
// ============================================

const router = express.Router();


// ============================================
// AUTHENTICATION
// ============================================

// All analytics routes require login.
router.use(protect);


// ============================================
// ADMIN DASHBOARD ANALYTICS
// ============================================

// GET /api/analytics/admin-dashboard
router.get(
  "/admin-dashboard",
  authorizeRoles("admin"),
  getDashboardAnalytics
);


// ============================================
// ADMIN GENERAL ANALYTICS
// ============================================

// GET /api/analytics/dashboard
router.get(
  "/dashboard",
  authorizeRoles("admin"),
  getDashboardAnalytics
);


// ============================================
// ADMIN DAILY ANALYTICS
// ============================================

// GET /api/analytics/daily
router.get(
  "/daily",
  authorizeRoles("admin"),
  getDailyAnalytics
);


// ============================================
// ADMIN COURSE ANALYTICS
// ============================================

// GET /api/analytics/courses
router.get(
  "/courses",
  authorizeRoles("admin"),
  getCourseAnalytics
);


// ============================================
// ADMIN LOW ATTENDANCE STUDENTS
// ============================================

// GET /api/analytics/low-attendance
router.get(
  "/low-attendance",
  authorizeRoles("admin"),
  getLowAttendanceStudents
);


// ============================================
// STUDENT DASHBOARD
// ============================================

// GET /api/analytics/student-dashboard
router.get(
  "/student-dashboard",
  authorizeRoles("student"),
  getStudentDashboard
);


// ============================================
// STUDENT COURSE ANALYTICS
// ============================================

// GET /api/analytics/student-courses
router.get(
  "/student-courses",
  authorizeRoles("student"),
  getStudentCourseAnalytics
);


// ============================================
// STUDENT MONTHLY ANALYTICS
// ============================================

// GET /api/analytics/student-monthly
router.get(
  "/student-monthly",
  authorizeRoles("student"),
  getStudentMonthlyAnalytics
);


// ============================================
// STUDENT ATTENDANCE HISTORY
// ============================================

// GET /api/analytics/student-history
router.get(
  "/student-history",
  authorizeRoles("student"),
  getStudentAttendanceHistory
);


// ============================================
// EXPORT ROUTER
// ============================================

export default router;