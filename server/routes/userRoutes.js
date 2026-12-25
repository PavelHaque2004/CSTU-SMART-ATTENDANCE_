import express from "express";

import {
  getAdminUsers
} from "../controllers/userController.js";

import protect from "../middleware/auth.js";
import authorizeRoles from "../middleware/roleAuth.js";

const router = express.Router();

// ADMIN: GET ALL STUDENTS AND TEACHERS
router.get(
  "/users",
  protect,
  authorizeRoles("admin"),
  getAdminUsers
);

export default router;