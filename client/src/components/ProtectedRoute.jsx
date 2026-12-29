import { Navigate, useLocation } from "react-router-dom";

// ========================================
// ROLE DASHBOARD ROUTES
// ========================================

const ROLE_HOME = {
  admin: "/admin",
  teacher: "/teacher",
  student: "/student"
};

// ========================================
// PROTECTED ROUTE
// ========================================

const ProtectedRoute = ({
  children,
  allowedRoles = []
}) => {

  const location = useLocation();

  // ========================================
  // GET AUTH DATA
  // ========================================

  const token = localStorage.getItem("token");

  let user = null;

  try {
    user = JSON.parse(
      localStorage.getItem("user") || "null"
    );
  } catch {
    localStorage.removeItem("user");
    localStorage.removeItem("token");
    user = null;
  }

  // ========================================
  // CHECK LOGIN
  // ========================================

  if (!token || !user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location }}
      />
    );
  }

  // ========================================
  // CHECK USER DATA
  // ========================================

  if (
    typeof user !== "object" ||
    !user.role ||
    !ROLE_HOME[user.role]
  ) {
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    return (
      <Navigate
        to="/login"
        replace
      />
    );
  }

  // ========================================
  // CHECK ACTIVE STATUS
  // ========================================

  if (user.isActive === false) {
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    return (
      <Navigate
        to="/login"
        replace
        state={{ message: "Your account is inactive." }}
      />
    );
  }

  // ========================================
  // CHECK APPROVAL STATUS
  // ========================================

  if (
    user.role !== "admin" &&
    user.verificationStatus &&
    user.verificationStatus !== "approved"
  ) {
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    return (
      <Navigate
        to="/login"
        replace
        state={{
          message: "Your account is not approved yet."
        }}
      />
    );
  }

  // ========================================
  // CHECK ROLE PERMISSION
  // ========================================

  if (
    allowedRoles.length > 0 &&
    !allowedRoles.includes(user.role)
  ) {
    return (
      <Navigate
        to={ROLE_HOME[user.role]}
        replace
      />
    );
  }

  // ========================================
  // ACCESS GRANTED
  // ========================================

  return children;
};

export default ProtectedRoute;