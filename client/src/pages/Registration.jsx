import { useState } from "react";
import axios from "axios";
import { Link, useNavigate } from "react-router-dom";

import {
  User,
  Mail,
  Lock,
  Phone,
  BookOpen,
  ArrowLeft
} from "lucide-react";

import CSTULogo from "../components/CSTULogo";

import "./Registration.css";

// ========================================
// DROPDOWN OPTIONS
// ========================================

const SESSION_OPTIONS = [
  "2020-2021",
  "2021-2022",
  "2022-2023",
  "2023-2024",
  "2024-2025",
  "2025-2026",
  "2026-2027"
];

const SEMESTER_OPTIONS = [
  "1st Semester",
  "2nd Semester",
  "3rd Semester",
  "4th Semester",
  "5th Semester",
  "6th Semester",
  "7th Semester",
  "8th Semester"
];

// ========================================
// INITIAL FORM
// ========================================

const initialForm = {
  name: "",
  studentId: "",
  teacherId: "",
  email: "",
  phone: "",
  department: "",
  batch: "",
  semester: "",
  session: "",
  designation: "",
  password: "",
  confirmPassword: ""
};

// ========================================
// REGISTRATION COMPONENT
// ========================================

function Registration() {
  const navigate = useNavigate();

  const [role, setRole] = useState("student");
  const [form, setForm] = useState(initialForm);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // ========================================
  // HANDLE INPUT CHANGE
  // ========================================

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  };

  // ========================================
  // HANDLE ROLE CHANGE
  // ========================================

  const handleRoleChange = (selectedRole) => {
    setRole(selectedRole);
    setForm(initialForm);

    setError("");
    setSuccess("");
  };

  // ========================================
  // HANDLE FORM SUBMIT
  // ========================================

  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess("");

    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (form.password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    if (role === "student") {
      if (!form.session || !form.semester) {
        setError(
          "Please select your session and semester."
        );
        return;
      }
    }

    const endpoint =
      role === "student"
        ? "/api/auth/register/student"
        : "/api/auth/register/teacher";

    const payload =
      role === "student"
        ? {
            name: form.name,
            studentId: form.studentId,
            email: form.email,
            phone: form.phone,
            department: form.department,
            batch: form.batch,
            semester: form.semester,
            session: form.session,
            password: form.password
          }
        : {
            name: form.name,
            teacherId: form.teacherId,
            email: form.email,
            department: form.department,
            designation: form.designation,
            password: form.password
          };

    try {
      setLoading(true);

      const response = await axios.post(
        `https://cstu-smart-attendance.onrender.com${endpoint}`,
        payload
      );

      setSuccess(
        response.data.message ||
        "Registration submitted successfully."
      );

      setForm(initialForm);

      setTimeout(() => {
        navigate("/login");
      }, 2500);

    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Registration failed. Please try again."
      );

    } finally {
      setLoading(false);
    }
  };

  // ========================================
  // REGISTRATION UI
  // ========================================

  return (
    <div className="registration-page">

      <div className="registration-card">

        {/* BACK TO LOGIN */}

        <Link
          to="/login"
          className="registration-back"
        >
          <ArrowLeft size={18} />
          Back to Login
        </Link>

        {/* OFFICIAL CSTU BRANDING */}

        <div className="registration-brand">

          <div className="registration-logo-wrapper">
            <CSTULogo className="registration-logo" />
          </div>

          <h1>CSTU Smart Attendance</h1>

          <p className="registration-university">
            Chandpur Science and Technology University
          </p>

          <div className="registration-divider"></div>

          <h2>Create Account</h2>

          <p className="registration-subtitle">
            Register for your university account
          </p>

        </div>

        {/* ROLE SELECTION */}

        <div className="registration-role-tabs">

          <button
            type="button"
            className={
              role === "student" ? "active" : ""
            }
            onClick={() => handleRoleChange("student")}
          >
            Student
          </button>

          <button
            type="button"
            className={
              role === "teacher" ? "active" : ""
            }
            onClick={() => handleRoleChange("teacher")}
          >
            Teacher
          </button>

        </div>

        {/* ERROR MESSAGE */}

        {error && (
          <div className="registration-error">
            {error}
          </div>
        )}

        {/* SUCCESS MESSAGE */}

        {success && (
          <div className="registration-success">
            {success}
            <br />
            Redirecting to Login...
          </div>
        )}

        {/* REGISTRATION FORM */}

        <form onSubmit={handleSubmit}>

          {/* FULL NAME */}

          <div className="registration-field">

            <User size={18} />

            <input
              type="text"
              name="name"
              placeholder="Full Name"
              value={form.name}
              onChange={handleChange}
              required
            />

          </div>

          {/* STUDENT ID / TEACHER ID */}

          {role === "student" ? (

            <div className="registration-field">

              <BookOpen size={18} />

              <input
                type="text"
                name="studentId"
                placeholder="Student ID"
                value={form.studentId}
                onChange={handleChange}
                required
              />

            </div>

          ) : (

            <div className="registration-field">

              <BookOpen size={18} />

              <input
                type="text"
                name="teacherId"
                placeholder="Teacher ID"
                value={form.teacherId}
                onChange={handleChange}
                required
              />

            </div>

          )}

          {/* EMAIL */}

          <div className="registration-field">

            <Mail size={18} />

            <input
              type="email"
              name="email"
              placeholder="University Email"
              value={form.email}
              onChange={handleChange}
              required
            />

          </div>

          {/* PHONE */}

          {role === "student" && (

            <div className="registration-field">

              <Phone size={18} />

              <input
                type="tel"
                name="phone"
                placeholder="Phone Number"
                value={form.phone}
                onChange={handleChange}
                required
              />

            </div>

          )}

          {/* DEPARTMENT */}

          <div className="registration-field">

            <BookOpen size={18} />

            <input
              type="text"
              name="department"
              placeholder="Department (e.g. ICT)"
              value={form.department}
              onChange={handleChange}
              required
            />

          </div>

          {/* STUDENT INFORMATION */}

          {role === "student" ? (

            <>

              {/* BATCH */}

              <div className="registration-field">

                <BookOpen size={18} />

                <input
                  type="text"
                  name="batch"
                  placeholder="Batch"
                  value={form.batch}
                  onChange={handleChange}
                  required
                />

              </div>

              {/* SEMESTER DROPDOWN */}

              <div className="registration-field">

                <BookOpen size={18} />

                <select
                  name="semester"
                  value={form.semester}
                  onChange={handleChange}
                  required
                >

                  <option value="">
                    Select Semester
                  </option>

                  {SEMESTER_OPTIONS.map((semester) => (

                    <option
                      key={semester}
                      value={semester}
                    >
                      {semester}
                    </option>

                  ))}

                </select>

              </div>

              {/* SESSION DROPDOWN */}

              <div className="registration-field">

                <BookOpen size={18} />

                <select
                  name="session"
                  value={form.session}
                  onChange={handleChange}
                  required
                >

                  <option value="">
                    Select Academic Session
                  </option>

                  {SESSION_OPTIONS.map((session) => (

                    <option
                      key={session}
                      value={session}
                    >
                      {session}
                    </option>

                  ))}

                </select>

              </div>

            </>

          ) : (

            /* TEACHER DESIGNATION */

            <div className="registration-field">

              <BookOpen size={18} />

              <input
                type="text"
                name="designation"
                placeholder="Designation (e.g. Lecturer)"
                value={form.designation}
                onChange={handleChange}
                required
              />

            </div>

          )}

          {/* PASSWORD */}

          <div className="registration-field">

            <Lock size={18} />

            <input
              type="password"
              name="password"
              placeholder="Password (minimum 8 characters)"
              value={form.password}
              onChange={handleChange}
              minLength={8}
              required
            />

          </div>

          {/* CONFIRM PASSWORD */}

          <div className="registration-field">

            <Lock size={18} />

            <input
              type="password"
              name="confirmPassword"
              placeholder="Confirm Password"
              value={form.confirmPassword}
              onChange={handleChange}
              required
            />

          </div>

          {/* SUBMIT BUTTON */}

          <button
            type="submit"
            className="registration-submit"
            disabled={loading || !!success}
          >

            {loading
              ? "Submitting..."
              : "Submit Registration"}

          </button>

        </form>

        {/* ADMIN APPROVAL NOTICE */}

        <div className="registration-notice">

          Your account will remain pending until an
          administrator approves your registration.

        </div>

        {/* FOOTER */}

        <div className="registration-footer">

          <p>CSTU Smart Attendance System</p>

          <span>
            Chandpur Science and Technology University
          </span>

        </div>

      </div>

    </div>
  );
}

export default Registration;