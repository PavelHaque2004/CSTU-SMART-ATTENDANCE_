
import User from "../models/User.js";

// ==========================================
// ADMIN: GET USERS FOR NOTIFICATION
// Pagination + Search + Role Filter
// ==========================================

export const getNotificationUsers = async (req, res) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);

    const limit = Math.min(
      100,
      Math.max(1, Number.parseInt(req.query.limit, 10) || 20)
    );

    const skip = (page - 1) * limit;

    const filter = {
      role: { $in: ["student", "teacher"] },
      isActive: true
    };

    if (["student", "teacher"].includes(req.query.role)) {
      filter.role = req.query.role;
    }

    if (typeof req.query.search === "string" && req.query.search.trim()) {
      const search = req.query.search.trim().slice(0, 100);

      const escapedSearch = search.replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );

      filter.$or = [
        { name: { $regex: escapedSearch, $options: "i" } },
        { email: { $regex: escapedSearch, $options: "i" } }
      ];
    }

    const [users, totalUsers] = await Promise.all([
      User.find(filter)
        .select("name email role verificationStatus")
        .sort({ role: 1, name: 1, _id: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),

      User.countDocuments(filter)
    ]);

    return res.status(200).json({
      success: true,
      message: "Notification users fetched successfully",
      totalUsers,
      totalPages: Math.ceil(totalUsers / limit),
      currentPage: page,
      limit,
      users
    });

  } catch (error) {
    console.error("Get Notification Users Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch notification users"
    });
  }
};
