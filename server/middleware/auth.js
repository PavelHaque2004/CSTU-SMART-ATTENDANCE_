
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import User from "../models/User.js";

// ========================================
// AUTHENTICATION MIDDLEWARE
// ========================================

const protect = async (req, res, next) => {

  try {

    // =====================================
    // 1. CHECK JWT SECRET
    // =====================================

    const JWT_SECRET = process.env.JWT_SECRET;

    if (
      typeof JWT_SECRET !== "string" ||
      JWT_SECRET.trim().length < 32
    ) {

      console.error(
        "JWT_SECRET is missing or too weak."
      );

      const error = new Error(
        "Server authentication configuration error."
      );

      error.statusCode = 500;

      return next(error);
    }

    // =====================================
    // 2. CHECK AUTHORIZATION HEADER
    // =====================================

    const authHeader = req.headers.authorization;

    if (
      typeof authHeader !== "string" ||
      !authHeader.startsWith("Bearer ")
    ) {

      return res.status(401).json({
        success: false,
        message: "Authentication required. Please login."
      });
    }

    // Extract token
    const token = authHeader.slice(7).trim();

    if (!token) {

      return res.status(401).json({
        success: false,
        message: "Authentication token is missing."
      });
    }

    // =====================================
    // 3. VERIFY JWT TOKEN
    // =====================================

    let decoded;

    try {

      decoded = jwt.verify(
        token,
        JWT_SECRET,
        {
          algorithms: ["HS256"]
        }
      );

    } catch (error) {

      if (error.name === "TokenExpiredError") {

        return res.status(401).json({
          success: false,
          message: "Session expired. Please login again."
        });
      }

      if (error.name === "NotBeforeError") {

        return res.status(401).json({
          success: false,
          message: "Authentication token is not active yet."
        });
      }

      return res.status(401).json({
        success: false,
        message: "Invalid authentication token."
      });
    }

    // =====================================
    // 4. VALIDATE TOKEN PAYLOAD
    // =====================================

    if (
      !decoded ||
      typeof decoded !== "object" ||
      typeof decoded.id !== "string" ||
      !/^[0-9a-fA-F]{24}$/.test(decoded.id) ||
      !mongoose.Types.ObjectId.isValid(decoded.id)
    ) {

      return res.status(401).json({
        success: false,
        message: "Invalid authentication credentials."
      });
    }

    // =====================================
    // 5. FIND USER
    // =====================================

    const user = await User.findById(decoded.id)
      .select("-password")
      .lean();

    if (!user) {

      return res.status(401).json({
        success: false,
        message: "User account not found. Please login again."
      });
    }

    // =====================================
    // 6. CHECK ACCOUNT STATUS
    // =====================================

    if (user.isActive !== true) {

      return res.status(403).json({
        success: false,
        message: "Your account is inactive. Contact Admin."
      });
    }

    // =====================================
    // 7. VALIDATE USER ROLE
    // =====================================

    const allowedRoles = [
      "admin",
      "teacher",
      "student"
    ];

    if (!allowedRoles.includes(user.role)) {

      return res.status(403).json({
        success: false,
        message: "Invalid user role."
      });
    }

    // =====================================
    // 8. CHECK REGISTRATION APPROVAL
    // =====================================

    if (user.role !== "admin") {

      if (user.verificationStatus !== "approved") {

        const message =
          user.verificationStatus === "rejected"
            ? "Your registration has been rejected. Contact Admin."
            : "Your account is waiting for Admin approval.";

        return res.status(403).json({
          success: false,
          message
        });
      }
    }

    // =====================================
    // 9. ATTACH USER TO REQUEST
    // =====================================

    req.user = user;

    // =====================================
    // 10. NEXT MIDDLEWARE
    // =====================================

    return next();

  } catch (error) {

    // Pass unexpected errors to global error handler
    console.error(
      "Authentication Middleware Error:",
      error.message
    );

    return next(error);
  }
};

// ========================================
// EXPORT
// ========================================

export default protect;
