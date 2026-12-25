import express from "express";

import {
  createCorrectionRequest,
  getMyCorrectionRequests,
  getAllCorrectionRequests,
  reviewCorrectionRequest
} from "../controllers/attendanceCorrectionController.js";

import protect from "../middleware/auth.js";
import authorizeRoles from "../middleware/roleAuth.js";

const router = express.Router();

router.use(protect);

router.post(
  "/",
  authorizeRoles("student"),
  createCorrectionRequest
);

router.get(
  "/my",
  authorizeRoles("student"),
  getMyCorrectionRequests
);

router.get(
  "/",
  authorizeRoles("admin"),
  getAllCorrectionRequests
);

router.patch(
  "/:id/review",
  authorizeRoles("admin"),
  reviewCorrectionRequest
);

export default router;