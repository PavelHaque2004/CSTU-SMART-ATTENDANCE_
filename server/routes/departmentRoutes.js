import express from "express";

// =====================================================
// DEPARTMENT CONTROLLERS
// =====================================================

import {
  createDepartment,
  getDepartments,
  getDepartmentById,
  updateDepartment,
  deactivateDepartment,
  activateDepartment,
  deleteDepartment,
  getActiveDepartments
} from "../controllers/departmentController.js";

// =====================================================
// MIDDLEWARE
// =====================================================

import protect from "../middleware/auth.js";
import authorizeRoles from "../middleware/roleAuth.js";

// =====================================================
// ROUTER
// =====================================================

const router = express.Router();

// =====================================================
// 1. PUBLIC ROUTES
// =====================================================

// GET ACTIVE DEPARTMENTS
// Used by Student and Teacher Registration.
// Authentication is not required.

router.get(
  "/public/active",
  getActiveDepartments
);

// =====================================================
// 2. ADMIN AUTHENTICATION
// =====================================================

router.use(protect);

router.use(
  authorizeRoles("admin")
);

// =====================================================
// 3. ADMIN DEPARTMENT MANAGEMENT
// =====================================================

// CREATE DEPARTMENT
// POST /api/departments

router.post(
  "/",
  createDepartment
);

// GET ALL DEPARTMENTS
// GET /api/departments

router.get(
  "/",
  getDepartments
);

// GET SINGLE DEPARTMENT
// GET /api/departments/:id

router.get(
  "/:id",
  getDepartmentById
);

// UPDATE DEPARTMENT NAME
// PUT /api/departments/:id

router.put(
  "/:id",
  updateDepartment
);

// =====================================================
// 4. ACTIVATE / DEACTIVATE
// =====================================================

// DEACTIVATE DEPARTMENT
// PATCH /api/departments/:id/deactivate

router.patch(
  "/:id/deactivate",
  deactivateDepartment
);

// ACTIVATE DEPARTMENT
// PATCH /api/departments/:id/activate

router.patch(
  "/:id/activate",
  activateDepartment
);

// =====================================================
// 5. BACKWARD COMPATIBILITY
// =====================================================

// DELETE REQUEST ONLY DEACTIVATES.
// Permanent deletion is not allowed.

// DELETE /api/departments/:id

router.delete(
  "/:id",
  deleteDepartment
);

// =====================================================
// EXPORT
// =====================================================

export default router;