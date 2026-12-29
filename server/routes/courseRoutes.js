import express from "express";

import {
  createCourse,
  getCourses,
  getCourseById,
  updateCourse,
  deleteCourse,
  getCourseStats,
  getCourseCatalog,
  activateCourse,
  deactivateCourse
} from "../controllers/courseController.js";

import protect from "../middleware/auth.js";
import authorizeRoles from "../middleware/roleAuth.js";

const router = express.Router();

// ========================================
// AUTHENTICATION
// All course routes require authentication
// ========================================

router.use(protect);

// ========================================
// ADMIN ONLY ROUTES
// ========================================

// GET OFFICIAL COURSE CATALOG
// GET /api/courses/catalog

router.get(
  "/catalog",
  authorizeRoles("admin"),
  getCourseCatalog
);

// GET COURSE STATISTICS
// GET /api/courses/stats

router.get(
  "/stats",
  authorizeRoles("admin"),
  getCourseStats
);

// GET ALL COURSES
// GET /api/courses

router.get(
  "/",
  authorizeRoles("admin"),
  getCourses
);

// CREATE COURSE
// POST /api/courses

router.post(
  "/",
  authorizeRoles("admin"),
  createCourse
);

// ACTIVATE COURSE
// PATCH /api/courses/:id/activate

router.patch(
  "/:id/activate",
  authorizeRoles("admin"),
  activateCourse
);

// DEACTIVATE COURSE
// PATCH /api/courses/:id/deactivate

router.patch(
  "/:id/deactivate",
  authorizeRoles("admin"),
  deactivateCourse
);

// DELETE COURSE (SOFT DELETE)
// DELETE /api/courses/:id

router.delete(
  "/:id",
  authorizeRoles("admin"),
  deleteCourse
);

// GET COURSE BY ID
// GET /api/courses/:id

router.get(
  "/:id",
  authorizeRoles("admin"),
  getCourseById
);

// UPDATE COURSE
// PUT /api/courses/:id

router.put(
  "/:id",
  authorizeRoles("admin"),
  updateCourse
);

export default router;