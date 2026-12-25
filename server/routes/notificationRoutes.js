import express from "express";

import {
  sendNotification,
  getMyNotifications,
  markNotificationRead,
  markAllRead,
  deleteNotification,
  deleteAllNotifications
} from "../controllers/notificationController.js";

import protect from "../middleware/auth.js";
import authorizeRoles from "../middleware/roleAuth.js";

const router = express.Router();


// =====================================================
// USER NOTIFICATION ROUTES
// =====================================================

// Get logged-in user's notifications
router.get(
  "/my",
  protect,
  getMyNotifications
);

// Mark all notifications as read
router.patch(
  "/read-all",
  protect,
  markAllRead
);

// Mark one notification as read
router.patch(
  "/:id/read",
  protect,
  markNotificationRead
);

// Delete all notifications
router.delete(
  "/delete-all",
  protect,
  deleteAllNotifications
);

// Delete one notification
router.delete(
  "/:id",
  protect,
  deleteNotification
);


// =====================================================
// ADMIN NOTIFICATION ROUTES
// =====================================================

// Admin sends notification to user, role or everyone
router.post(
  "/send",
  protect,
  authorizeRoles("admin"),
  sendNotification
);


export default router;