import {
  getDashboardAnalytics
} from "./analyticsController.js";

// =====================================
// ADMIN DASHBOARD
// =====================================

export const getAdminDashboard = async (req, res) => {
  try {
    return await getDashboardAnalytics(req, res);
  } catch (error) {
    console.error("Admin Dashboard Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load dashboard statistics",
      error: error.message
    });
  }
};