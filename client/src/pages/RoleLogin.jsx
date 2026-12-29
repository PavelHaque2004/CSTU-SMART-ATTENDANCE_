import { useState } from "react";
import axios from "axios";
import { useNavigate, Link } from "react-router-dom";

import {
  Lock,
  Mail,
  LogIn
} from "lucide-react";

import CSTULogo from "../components/CSTULogo";

import "./RoleLogin.css";

// ========================================
// API CONFIGURATION
// ========================================

const API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  "https://cstu-smart-attendance.onrender.com/api";

// ========================================
// ROLE DASHBOARD
// ========================================

const ROLE_ROUTES = {
  admin: "/admin",
  teacher: "/teacher",
  student: "/student"
};

// ========================================
// ROLE LOGIN COMPONENT
// ========================================

function RoleLogin() {
  const navigate = useNavigate();

  // ========================================
  // FORM STATE
  // ========================================

  const [form, setForm] = useState({
    email: "",
    password: ""
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // ========================================
  // HANDLE INPUT CHANGE
  // ========================================

  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((previousForm) => ({
      ...previousForm,
      [name]: value
    }));

    if (error) {
      setError("");
    }
  };

  // ========================================
  // HANDLE LOGIN
  // ========================================

  const handleLogin = async (e) => {
    e.preventDefault();

    if (loading) return;

    try {
      setLoading(true);
      setError("");

      // ========================================
      // INPUT VALIDATION
      // ========================================

      const email = form.email.trim().toLowerCase();
      const password = form.password;

      if (!email || !password) {
        setError("Please enter your email and password.");
        return;
      }

      // ========================================
      // API REQUEST
      // ========================================

      const response = await axios.post(
        `${API_BASE_URL}/auth/login`,
        {
          email,
          password
        },
        {
          headers: {
            "Content-Type": "application/json"
          },
          timeout: 30000
        }
      );

      // ========================================
      // RESPONSE VALIDATION
      // ========================================

      const { token, user } = response.data || {};

      if (!token || !user || typeof user !== "object") {
        throw new Error(
          "Invalid login response from server."
        );
      }

      // ========================================
      // ROLE VALIDATION
      // ========================================

      const dashboard = ROLE_ROUTES[user.role];

      if (!dashboard) {
        throw new Error(
          "Your account has an invalid user role."
        );
      }

      // ========================================
      // USER STATUS VALIDATION
      // ========================================

      if (user.isActive === false) {
        throw new Error(
          "Your account is inactive. Please contact the administrator."
        );
      }

      if (
        user.role !== "admin" &&
        user.verificationStatus &&
        user.verificationStatus !== "approved"
      ) {
        throw new Error(
          "Your account is waiting for administrator approval."
        );
      }

      // ========================================
      // SAVE AUTHENTICATION DATA
      // ========================================

      localStorage.setItem("token", token);

      localStorage.setItem(
        "user",
        JSON.stringify(user)
      );

      // ========================================
      // ROLE BASED NAVIGATION
      // ========================================

      navigate(dashboard, {
        replace: true
      });

    } catch (err) {
      console.error(
        "Login Error:",
        err.response?.data || err.message
      );

      // ========================================
      // ERROR MESSAGE
      // ========================================

      let errorMessage =
        "Login failed. Please check your credentials.";

      if (err.response) {
        errorMessage =
          err.response.data?.message ||
          err.response.data?.error ||
          errorMessage;

      } else if (err.code === "ECONNABORTED") {
        errorMessage =
          "Request timeout. Please try again.";

      } else if (err.message === "Network Error") {
        errorMessage =
          "Unable to connect to server. Please check your internet connection.";

      } else if (err.message) {
        errorMessage = err.message;
      }

      setError(errorMessage);

    } finally {
      setLoading(false);
    }
  };

  // ========================================
  // LOGIN PAGE UI
  // ========================================

  return (
    <div className="role-login-page">

      <div className="role-login-card">

        {/* ========================================
            CSTU BRANDING
        ======================================== */}

        <div className="role-login-brand">

          <div className="role-login-logo-wrapper">

            <CSTULogo className="role-login-logo" />

          </div>

          <h1>
            CSTU Smart Attendance
          </h1>

          <p className="role-login-university">
            Chandpur Science and Technology University
          </p>

          <div className="role-login-divider"></div>

          <p className="role-login-subtitle">
            Sign in to your university account
          </p>

        </div>

        {/* ========================================
            ERROR MESSAGE
        ======================================== */}

        {error && (
          <div
            className="role-login-error"
            role="alert"
            aria-live="polite"
          >
            {error}
          </div>
        )}

        {/* ========================================
            LOGIN FORM
        ======================================== */}

        <form onSubmit={handleLogin}>

          {/* EMAIL */}

          <div className="role-login-input">

            <Mail size={19} />

            <input
              type="email"
              name="email"
              placeholder="University Email"
              value={form.email}
              onChange={handleChange}
              autoComplete="username"
              required
              disabled={loading}
            />

          </div>

          {/* PASSWORD */}

          <div className="role-login-input">

            <Lock size={19} />

            <input
              type="password"
              name="password"
              placeholder="Password"
              value={form.password}
              onChange={handleChange}
              autoComplete="current-password"
              required
              disabled={loading}
            />

          </div>

          {/* LOGIN BUTTON */}

          <button
            type="submit"
            disabled={loading}
          >

            <LogIn size={19} />

            {loading ? "Signing in..." : "Login"}

          </button>

        </form>

        {/* ========================================
            REGISTRATION LINK
        ======================================== */}

        <div className="role-login-register">

          <span>
            Don't have an account?
          </span>

          <Link to="/register">
            Register Now
          </Link>

        </div>

        {/* ========================================
            FOOTER
        ======================================== */}

        <div className="role-login-footer">

          <p>
            CSTU Smart Attendance System
          </p>

          <span>
            Chandpur Science and Technology University
          </span>

        </div>

      </div>

    </div>
  );
}

export default RoleLogin;