import express from "express";

import {
  createRoutine,
  getRoutines,
  updateRoutine,
  deleteRoutine
} from "../controllers/routineController.js";
import protect from "../middleware/auth.js";
import authorizeRoles from "../middleware/roleAuth.js";
const router = express.Router();

router.get("/", protect, getRoutines);

router.post(
  "/",
  protect,
  authorizeRoles("admin"),
  createRoutine
);

router.put(
  "/:id",
  protect,
  authorizeRoles("admin"),
  updateRoutine
);

router.delete(
  "/:id",
  protect,
  authorizeRoles("admin"),
  deleteRoutine
);

export default router;