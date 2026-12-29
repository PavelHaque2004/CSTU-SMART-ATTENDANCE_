import express from "express";

import {
  createStudent,
  getStudents,
  getStudentById,
  updateStudent,
  deleteStudent,
  getMyStudentProfile
} from "../controllers/studentController.js";

import protect from "../middleware/auth.js";
import authorizeRoles from "../middleware/roleAuth.js";

const router = express.Router();

// ========================================
// AUTHENTICATION
// ========================================

router.use(protect);

// ========================================
// STUDENT: OWN PROFILE
// ========================================

router.get(
  "/me",
  authorizeRoles("student"),
  getMyStudentProfile
);

// ========================================
// ADMIN ONLY
// ========================================

router.use(authorizeRoles("admin"));

// CREATE STUDENT
router.post("/", createStudent);

// GET ALL STUDENTS
router.get("/", getStudents);

// GET SINGLE STUDENT
router.get("/:id", getStudentById);

// UPDATE STUDENT
router.put("/:id", updateStudent);

// DEACTIVATE / MARK AS DROPPED OUT
router.patch("/:id/deactivate", deleteStudent);

export default router;