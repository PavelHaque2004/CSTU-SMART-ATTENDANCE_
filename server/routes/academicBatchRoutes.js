import express from "express";

import {
  createAcademicBatch,
  getAcademicBatches,
  getAcademicBatchById,
  updateAcademicBatch,
  deactivateAcademicBatch,
  activateAcademicBatch
} from "../controllers/academicBatchController.js";

import protect from "../middleware/auth.js";
import authorizeRoles from "../middleware/roleAuth.js";

const router = express.Router();

// ========================================
// 1. PUBLIC ACTIVE BATCHES
// ========================================

// Registration page can access active batches
// GET /api/academic-batches/public/active

router.get(
  "/public/active",
  getAcademicBatches
);

// ========================================
// 2. AUTHENTICATION
// All remaining routes require authentication
// ========================================

router.use(protect);

// ========================================
// 3. ADMIN ONLY
// ========================================

router.use(authorizeRoles("admin"));

// ========================================
// 4. CREATE BATCH
// POST /api/academic-batches
// ========================================

router.post(
  "/",
  createAcademicBatch
);

// ========================================
// 5. GET ALL BATCHES
// GET /api/academic-batches
// ========================================

router.get(
  "/",
  getAcademicBatches
);

// ========================================
// 6. GET SINGLE BATCH
// GET /api/academic-batches/:id
// ========================================

router.get(
  "/:id",
  getAcademicBatchById
);

// ========================================
// 7. UPDATE BATCH
// PUT /api/academic-batches/:id
// ========================================

router.put(
  "/:id",
  updateAcademicBatch
);

// ========================================
// 8. DEACTIVATE BATCH
// PATCH /api/academic-batches/:id/deactivate
// ========================================

router.patch(
  "/:id/deactivate",
  deactivateAcademicBatch
);

// ========================================
// 9. ACTIVATE BATCH
// PATCH /api/academic-batches/:id/activate
// ========================================

router.patch(
  "/:id/activate",
  activateAcademicBatch
);

// ========================================
// 10. BACKWARD COMPATIBILITY
// DELETE = SOFT DEACTIVATION
// ========================================

router.delete(
  "/:id",
  deactivateAcademicBatch
);

export default router;