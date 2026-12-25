import express from "express";

import {
  getAttendanceReport,
  exportAttendanceExcel,
  exportAttendancePDF
} from "../controllers/reportController.js";

import protect from "../middleware/auth.js";
import authorizeRoles from "../middleware/roleAuth.js";

const router = express.Router();

router.use(protect);
router.use(authorizeRoles("admin"));

router.get("/attendance", getAttendanceReport);

router.get("/attendance/excel", exportAttendanceExcel);

router.get("/attendance/pdf", exportAttendancePDF);

export default router;