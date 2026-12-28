import express from "express";

import {
  createCourse,
  getCourses,
  getCourseById,
  updateCourse,
  deleteCourse,
  getCourseStats,
  getCourseCatalog
} from "../controllers/courseController.js";

import protect from "../middleware/auth.js";
import authorizeRoles from "../middleware/roleAuth.js";

const router = express.Router();

// =====================================
// AUTHENTICATION
// =====================================

router.use(protect);

// =====================================
// COURSE CATALOG
// =====================================

// GET COURSE CATALOG
// Must be before /:id
router.get(
  "/catalog",
  authorizeRoles("admin"),
  getCourseCatalog
);

// =====================================
// COURSE STATISTICS
// =====================================

router.get(
  "/stats",
  authorizeRoles("admin"),
  getCourseStats
);

// =====================================
// GET ALL COURSES
// =====================================

router.get(
  "/",
  authorizeRoles("admin"),
  getCourses
);

// =====================================
// GET COURSE BY ID
// =====================================

router.get(
  "/:id",
  authorizeRoles("admin"),
  getCourseById
);

// =====================================
// CREATE COURSE
// =====================================

router.post(
  "/",
  authorizeRoles("admin"),
  createCourse
);

// =====================================
// UPDATE COURSE
// =====================================

router.put(
  "/:id",
  authorizeRoles("admin"),
  updateCourse
);

// =====================================
// DELETE COURSE
// =====================================

router.delete(
  "/:id",
  authorizeRoles("admin"),
  deleteCourse
);

export default router;