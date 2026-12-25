// ========================================
// ROLE-BASED AUTHORIZATION MIDDLEWARE
// CSTU SMART ATTENDANCE
// ========================================

const VALID_ROLES = [
  "admin",
  "teacher",
  "student"
];

const authorizeRoles = (...roles) => {

  // =====================================
  // 1. VALIDATE CONFIGURED ROLES
  // =====================================

  if (
    roles.length === 0 ||
    !roles.every((role) => VALID_ROLES.includes(role))
  ) {

    throw new Error(
      "Invalid or missing roles in authorizeRoles middleware configuration."
    );

  }

  // =====================================
  // 2. RETURN MIDDLEWARE
  // =====================================

  return (req, res, next) => {

    try {

      // =====================================
      // 3. CHECK AUTHENTICATION
      // =====================================

      if (!req.user || !req.user._id) {

        return res.status(401).json({
          success: false,
          message: "Authentication required. Please login."
        });

      }

      // =====================================
      // 4. CHECK USER ROLE
      // =====================================

      if (!VALID_ROLES.includes(req.user.role)) {

        return res.status(403).json({
          success: false,
          message: "Invalid user role."
        });

      }

      // =====================================
      // 5. CHECK AUTHORIZED ROLE
      // =====================================

      if (!roles.includes(req.user.role)) {

        return res.status(403).json({
          success: false,
          message: "You are not authorized to access this resource."
        });

      }

      // =====================================
      // 6. CHECK ACCOUNT STATUS
      // =====================================

      if (req.user.isActive !== true) {

        return res.status(403).json({
          success: false,
          message: "Your account is inactive. Contact Admin."
        });

      }

      // =====================================
      // 7. CHECK ADMIN APPROVAL
      // =====================================

      if (req.user.role !== "admin") {

        if (req.user.verificationStatus !== "approved") {

          return res.status(403).json({
            success: false,

            message:
              req.user.verificationStatus === "rejected"
                ? "Your registration has been rejected."
                : "Your account is waiting for Admin approval."

          });

        }

      }

      // =====================================
      // 8. ALLOW ACCESS
      // =====================================

      return next();

    } catch (error) {

      console.error(
        "Role Authorization Error:",
        error
      );

      return res.status(500).json({
        success: false,
        message: "Authorization processing failed."
      });

    }

  };

};

export default authorizeRoles;