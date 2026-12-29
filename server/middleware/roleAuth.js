
// ========================================
// ROLE-BASED AUTHORIZATION MIDDLEWARE
// CSTU SMART ATTENDANCE
// ========================================

// ========================================
// VALID USER ROLES
// ========================================

const VALID_ROLES = Object.freeze([
  "admin",
  "teacher",
  "student"
]);

// ========================================
// ROLE AUTHORIZATION
// ========================================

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
  // 2. RETURN AUTHORIZATION MIDDLEWARE
  // =====================================

  return (req, res, next) => {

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
    // 4. VALIDATE USER ROLE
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
    // 6. ALLOW ACCESS
    // =====================================

    return next();
  };
};

// ========================================
// EXPORT
// ========================================

export default authorizeRoles;
