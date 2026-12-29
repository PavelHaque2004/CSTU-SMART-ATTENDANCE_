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
// Example: GET /api/academic-batches/public/active?departmentId=ID

router.get(
  "/public/active",
  (req, res, next) => {
    req.query.isActive = "true";
    next();
  },
  getAcademicBatches
);

// ========================================
// 2. AUTHENTICATION
// ========================================

router.use(protect);

// ========================================
// 3. ADMIN ONLY
// ========================================

router.use(authorizeRoles("admin"));

// ========================================
// 4. CREATE BATCH
// ========================================

router.post("/", createAcademicBatch);

// ========================================
// 5. GET ALL BATCHES
// ========================================

router.get("/", getAcademicBatches);

// ========================================
// 6. GET SINGLE BATCH
// ========================================

router.get("/:id", getAcademicBatchById);

// ========================================
// 7. UPDATE BATCH
// ========================================

router.put("/:id", updateAcademicBatch);

// ========================================
// 8. DEACTIVATE BATCH
// ========================================

router.patch(
  "/:id/deactivate",
  deactivateAcademicBatch
);

// ========================================
// 9. ACTIVATE BATCH
// ========================================

router.patch(
  "/:id/activate",
  activateAcademicBatch
);

// ========================================
// 10. BACKWARD COMPATIBILITY
// ========================================

// DELETE request performs soft deactivation.
// It never permanently deletes a batch.

router.delete(
  "/:id",
  deactivateAcademicBatch
);

export default router;