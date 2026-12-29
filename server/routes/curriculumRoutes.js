import express from "express";

import {
  createCurriculum,
  getCurricula,
  getCurriculumById,
  updateCurriculum,
  deactivateCurriculum,
  activateCurriculum
} from "../controllers/curriculumController.js";

import protect from "../middleware/auth.js";
import authorizeRoles from "../middleware/roleAuth.js";

const router = express.Router();

// ========================================
// AUTHENTICATION
// ========================================

router.use(protect);

// ========================================
// ADMIN ONLY ROUTES
// ========================================

// Create Curriculum
router.post(
  "/",
  authorizeRoles("admin"),
  createCurriculum
);

// Get All Curricula
router.get(
  "/",
  authorizeRoles("admin"),
  getCurricula
);

// Get Curriculum By ID
router.get(
  "/:id",
  authorizeRoles("admin"),
  getCurriculumById
);

// Update Curriculum
router.put(
  "/:id",
  authorizeRoles("admin"),
  updateCurriculum
);

// Deactivate Curriculum (Soft Delete)
router.patch(
  "/:id/deactivate",
  authorizeRoles("admin"),
  deactivateCurriculum
);

// Activate Curriculum
router.patch(
  "/:id/activate",
  authorizeRoles("admin"),
  activateCurriculum
);

export default router;