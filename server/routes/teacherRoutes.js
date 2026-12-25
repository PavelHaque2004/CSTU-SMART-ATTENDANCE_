import express from "express";

import {
  createTeacher,
  getTeachers,
  getTeacherById,
  updateTeacher,
  deleteTeacher,
  resetTeacherPassword,
  getTeacherDashboard,
  getTeacherAttendanceReport
} from "../controllers/teacherController.js";

import {
  getMyCourses
} from "../controllers/attendanceController.js";

import protect from "../middleware/auth.js";
import authorizeRoles from "../middleware/roleAuth.js";

const router = express.Router();

// ==================================
// PROTECT ALL ROUTES
// ==================================

router.use(protect);

// ==================================
// TEACHER DASHBOARD
// ==================================

router.get(
  "/dashboard",
  authorizeRoles("teacher"),
  getTeacherDashboard
);

// ==================================
// TEACHER ATTENDANCE REPORT
// ==================================

router.get(
  "/attendance-report",
  authorizeRoles("teacher"),
  getTeacherAttendanceReport
);

// ==================================
// TEACHER MY COURSES
// ==================================

router.get(
  "/my-courses",
  authorizeRoles("teacher"),
  getMyCourses
);

// ==================================
// ADMIN: TEACHER MANAGEMENT
// ==================================

// CREATE TEACHER
router.post(
  "/",
  authorizeRoles("admin"),
  createTeacher
);

// GET ALL TEACHERS
router.get(
  "/",
  authorizeRoles("admin"),
  getTeachers
);

// RESET TEACHER PASSWORD
router.put(
  "/:id/reset-password",
  authorizeRoles("admin"),
  resetTeacherPassword
);

// GET SINGLE TEACHER
router.get(
  "/:id",
  authorizeRoles("admin"),
  getTeacherById
);

// UPDATE TEACHER
router.put(
  "/:id",
  authorizeRoles("admin"),
  updateTeacher
);

// DEACTIVATE TEACHER
router.delete(
  "/:id",
  authorizeRoles("admin"),
  deleteTeacher
);

export default router;