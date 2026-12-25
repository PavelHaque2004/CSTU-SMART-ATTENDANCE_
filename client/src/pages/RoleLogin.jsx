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

function RoleLogin() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    email: "",
    password: ""
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // =====================================
  // HANDLE INPUT CHANGE
  // =====================================

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  };

  // =====================================
  // HANDLE LOGIN
  // =====================================

  const handleLogin = async (e) => {
    e.preventDefault();

    try {
      setLoading(true);
      setError("");

      const response = await axios.post(
        "https://cstu-smart-attendance.onrender.com/api/auth/login",
        form
      );

      const { token, user } = response.data;

      localStorage.setItem("token", token);
      localStorage.setItem("user", JSON.stringify(user));

      // ROLE BASED NAVIGATION

      if (user.role === "admin") {
        navigate("/admin");

      } else if (user.role === "teacher") {
        navigate("/teacher");

      } else if (user.role === "student") {
        navigate("/student");

      } else {
        setError("Unknown user role");
      }

    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Login failed. Please check your credentials."
      );

    } finally {
      setLoading(false);
    }
  };

  // =====================================
  // LOGIN PAGE UI
  // =====================================

  return (
    <div className="role-login-page">

      <div className="role-login-card">

        {/* OFFICIAL CSTU LOGO */}

        <div className="role-login-brand">

          <div className="role-login-logo-wrapper">
            <CSTULogo className="role-login-logo" />
          </div>

          <h1>CSTU Smart Attendance</h1>

          <p className="role-login-university">
            Chandpur Science and Technology University
          </p>

          <div className="role-login-divider"></div>

          <p className="role-login-subtitle">
            Sign in to your university account
          </p>

        </div>

        {/* ERROR MESSAGE */}

        {error && (
          <div className="role-login-error">
            {error}
          </div>
        )}

        {/* LOGIN FORM */}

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

        {/* REGISTRATION LINK */}

        <div className="role-login-register">

          <span>Don't have an account?</span>

          <Link to="/register">
            Register Now
          </Link>

        </div>

        {/* FOOTER */}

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