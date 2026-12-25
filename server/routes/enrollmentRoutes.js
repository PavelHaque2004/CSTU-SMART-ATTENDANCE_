import express from "express";

import {
  enrollStudent,
  bulkEnrollStudents,
  getCourseStudents,
  getEnrollments,
  removeEnrollment,
  getMyEnrolledCourses
} from "../controllers/enrollmentController.js";

import protect from "../middleware/auth.js";
import authorizeRoles from "../middleware/roleAuth.js";

const router = express.Router();

router.use(protect);

// Student's own courses
router.get(
  "/my",
  authorizeRoles("student"),
  getMyEnrolledCourses
);

// Admin operations
router.get(
  "/",
  authorizeRoles("admin"),
  getEnrollments
);

router.post(
  "/",
  authorizeRoles("admin"),
  enrollStudent
);

router.post(
  "/bulk",
  authorizeRoles("admin"),
  bulkEnrollStudents
);

router.get(
  "/course/:courseId/students",
  authorizeRoles("admin", "teacher"),
  getCourseStudents
);

router.delete(
  "/:id",
  authorizeRoles("admin"),
  removeEnrollment
);

export default router;