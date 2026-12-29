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
// 1. AUTHENTICATION
// ========================================

router.use(protect);

// ========================================
// 2. ADMIN ONLY
// ========================================

router.use(authorizeRoles("admin"));

// ========================================
// 3. CREATE CURRICULUM
// POST /api/curricula
// ========================================

router.post(
  "/",
  createCurriculum
);

// ========================================
// 4. GET ALL CURRICULA
// GET /api/curricula
// ========================================

router.get(
  "/",
  getCurricula
);

// ========================================
// 5. GET CURRICULUM BY ID
// GET /api/curricula/:id
// ========================================

router.get(
  "/:id",
  getCurriculumById
);

// ========================================
// 6. UPDATE CURRICULUM
// PUT /api/curricula/:id
// ========================================

router.put(
  "/:id",
  updateCurriculum
);

// ========================================
// 7. DEACTIVATE CURRICULUM
// PATCH /api/curricula/:id/deactivate
// ========================================

router.patch(
  "/:id/deactivate",
  deactivateCurriculum
);

// ========================================
// 8. ACTIVATE CURRICULUM
// PATCH /api/curricula/:id/activate
// ========================================

router.patch(
  "/:id/activate",
  activateCurriculum
);

export default router;