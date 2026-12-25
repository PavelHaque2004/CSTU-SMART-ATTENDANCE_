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

router.use(protect);

// STUDENT: OWN PROFILE
router.get(
  "/me",
  authorizeRoles("student"),
  getMyStudentProfile
);

// ADMIN ONLY
router.use(authorizeRoles("admin"));

router.post("/", createStudent);

router.get("/", getStudents);

router.get("/:id", getStudentById);

router.put("/:id", updateStudent);

router.delete("/:id", deleteStudent);

export default router;