
import User from "../models/User.js";

// =====================================================
// ADMIN: GET ALL ACTIVE STUDENTS AND TEACHERS
// Supports Pagination, Search and Filtering
// =====================================================

export const getAdminUsers = async (req, res) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);

    const limit = Math.min(
      100,
      Math.max(1, Number.parseInt(req.query.limit, 10) || 20)
    );

    const skip = (page - 1) * limit;

    const { search, role } = req.query;

    const filter = {
      role: {
        $in: ["student", "teacher"]
      },
      isActive: true
    };

    // Role filter
    if (role && ["student", "teacher"].includes(role)) {
      filter.role = role;
    }

    // Search filter
    if (search && typeof search === "string") {
      const searchText = search.trim().slice(0, 100);

      if (searchText) {
        const escapedSearch = searchText.replace(
          /[.*+?^${}()|[\]\\]/g,
          "\\$&"
        );

        filter.$or = [
          { name: { $regex: escapedSearch, $options: "i" } },
          { email: { $regex: escapedSearch, $options: "i" } }
        ];
      }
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
      message: "Users fetched successfully",
      totalUsers,
      totalPages: Math.ceil(totalUsers / limit),
      currentPage: page,
      limit,
      users
    });

  } catch (error) {
    console.error("Get Admin Users Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch users"
    });
  }
};
