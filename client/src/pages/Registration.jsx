import { useState, useEffect } from "react";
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
// API CONFIGURATION
// ========================================

const API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  "https://cstu-smart-attendance.onrender.com/api";

// ========================================
// ORIGINAL ADMISSION SESSION OPTIONS
// ========================================

const SESSION_OPTIONS = Array.from(
  { length: 12 },
  (_, index) => {
    const startYear = 2020 + index;

    return `${startYear}-${startYear + 1}`;
  }
);

// ========================================
// SEMESTER OPTIONS
// ========================================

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
// GET ACADEMIC YEAR
// ========================================

const getAcademicYear = (semester) => {
  const semesterNumber = Number(
    String(semester).match(/^\d+/)?.[0]
  );

  if (
    !Number.isInteger(semesterNumber) ||
    semesterNumber < 1 ||
    semesterNumber > 8
  ) {
    return null;
  }

  return Math.ceil(semesterNumber / 2);
};

// ========================================
// GET YEAR ORDINAL
// ========================================

const getOrdinal = (number) => {
  if (number === 1) return "1st";
  if (number === 2) return "2nd";
  if (number === 3) return "3rd";

  return `${number}th`;
};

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
  currentBatch: "",
  semester: "",
  admissionSession: "",
  designation: "",
  password: "",
  confirmPassword: ""
};

// ========================================
// REGISTRATION COMPONENT
// ========================================

function Registration() {
  const navigate = useNavigate();

  // ========================================
  // FORM STATE
  // ========================================

  const [role, setRole] = useState("student");

  const [form, setForm] = useState(initialForm);

  // ========================================
  // DEPARTMENT STATE
  // ========================================

  const [departments, setDepartments] = useState([]);

  const [departmentsLoading, setDepartmentsLoading] =
    useState(true);

  const [departmentError, setDepartmentError] =
    useState("");

  // ========================================
  // ACADEMIC BATCH STATE
  // ========================================

  const [batches, setBatches] = useState([]);

  const [batchesLoading, setBatchesLoading] =
    useState(false);

  const [batchError, setBatchError] = useState("");

  // ========================================
  // SUBMISSION STATE
  // ========================================

  const [loading, setLoading] = useState(false);

  const [error, setError] = useState("");

  const [success, setSuccess] = useState("");

  // ========================================
  // LOAD ACTIVE DEPARTMENTS
  // ========================================

  useEffect(() => {
    const controller = new AbortController();

    const loadDepartments = async () => {
      try {
        setDepartmentsLoading(true);

        setDepartmentError("");

        const response = await axios.get(
          `${API_BASE_URL}/departments/public/active`,
          {
            signal: controller.signal,
            timeout: 30000
          }
        );

        const departmentList =
          response.data?.departments ||
          response.data?.data?.departments;

        if (!Array.isArray(departmentList)) {
          throw new Error(
            "Invalid department response from server."
          );
        }

        const activeDepartments = departmentList.filter(
          (department) =>
            department &&
            department.isActive === true &&
            department.departmentCode &&
            department.departmentName
        );

        setDepartments(activeDepartments);

      } catch (err) {
        if (!controller.signal.aborted) {
          console.error(
            "Department Loading Error:",
            err
          );

          setDepartmentError(
            err.response?.data?.message ||
            err.message ||
            "Failed to load departments. Please refresh."
          );
        }

      } finally {
        if (!controller.signal.aborted) {
          setDepartmentsLoading(false);
        }
      }
    };

    loadDepartments();

    return () => {
      controller.abort();
    };
  }, []);

  // ========================================
  // LOAD ACTIVE BATCHES BY DEPARTMENT
  // ========================================

  useEffect(() => {
    const controller = new AbortController();

    const loadBatches = async () => {
      if (role !== "student" || !form.department) {
        setBatches([]);
        setBatchesLoading(false);
        setBatchError("");

        return;
      }

      const selectedDepartment = departments.find(
        (department) =>
          department.departmentCode === form.department
      );

      if (!selectedDepartment?._id) {
        setBatches([]);
        setBatchError(
          "Please select a valid department."
        );

        return;
      }

      try {
        setBatchesLoading(true);

        setBatchError("");

        setBatches([]);

        const response = await axios.get(
          `${API_BASE_URL}/academic-batches/public/active`,
          {
            params: {
              departmentId: selectedDepartment._id
            },
            signal: controller.signal,
            timeout: 30000
          }
        );

        const batchList = response.data?.batches;

        if (!Array.isArray(batchList)) {
          throw new Error(
            "Invalid academic batch response from server."
          );
        }

        const activeBatches = batchList.filter(
          (batch) =>
            batch &&
            batch.isActive === true &&
            batch.department?.isActive === true &&
            String(batch.department?._id) ===
              String(selectedDepartment._id) &&
            batch.batchCode
        );

        setBatches(activeBatches);

        if (activeBatches.length === 0) {
          setBatchError(
            "No active academic batches found for this department."
          );
        }

      } catch (err) {
        if (!controller.signal.aborted) {
          console.error(
            "Academic Batch Loading Error:",
            err.response?.data || err.message
          );

          setBatchError(
            err.response?.data?.message ||
            err.message ||
            "Failed to load academic batches."
          );
        }

      } finally {
        if (!controller.signal.aborted) {
          setBatchesLoading(false);
        }
      }
    };

    loadBatches();

    return () => {
      controller.abort();
    };
  }, [form.department, departments, role]);

  // ========================================
  // SUCCESS REDIRECT
  // ========================================

  useEffect(() => {
    if (!success) return;

    const timer = setTimeout(() => {
      navigate("/login", {
        replace: true
      });
    }, 2500);

    return () => clearTimeout(timer);
  }, [success, navigate]);

  // ========================================
  // HANDLE INPUT CHANGE
  // ========================================

  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((previousForm) => ({
      ...previousForm,
      [name]: value
    }));

    setError("");
  };

  // ========================================
  // HANDLE DEPARTMENT CHANGE
  // ========================================

  const handleDepartmentChange = (e) => {
    const departmentCode = e.target.value;

    setForm((previousForm) => ({
      ...previousForm,
      department: departmentCode,
      currentBatch: ""
    }));

    setBatches([]);

    setBatchError("");

    setError("");
  };

  // ========================================
  // HANDLE ROLE CHANGE
  // ========================================

  const handleRoleChange = (selectedRole) => {
    if (loading || success) return;

    setRole(selectedRole);

    setForm(initialForm);

    setBatches([]);

    setBatchError("");

    setError("");

    setSuccess("");
  };

  // ========================================
  // HANDLE FORM SUBMIT
  // ========================================

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (loading || success) return;

    setError("");

    // ========================================
    // PASSWORD VALIDATION
    // ========================================

    if (form.password.length < 8) {
      setError(
        "Password must be at least 8 characters."
      );

      return;
    }

    if (form.password.length > 72) {
      setError(
        "Password cannot exceed 72 characters."
      );

      return;
    }

    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");

      return;
    }

    // ========================================
    // DEPARTMENT VALIDATION
    // ========================================

    const selectedDepartment = departments.find(
      (department) =>
        department.departmentCode === form.department
    );

    if (!selectedDepartment) {
      setError(
        "Please select a valid active department."
      );

      return;
    }

    let endpoint = "";

    let payload = {};

    // ========================================
    // STUDENT REGISTRATION
    // ========================================

    if (role === "student") {
      if (
        !form.name.trim() ||
        !form.studentId.trim() ||
        !form.email.trim() ||
        !form.phone.trim() ||
        !form.department ||
        !form.currentBatch ||
        !form.semester ||
        !form.admissionSession
      ) {
        setError(
          "Please complete all student information."
        );

        return;
      }

      // ======================================
      // VALIDATE SELECTED ACADEMIC BATCH
      // ======================================

      const selectedBatch = batches.find(
        (batch) =>
          String(batch._id) ===
          String(form.currentBatch)
      );

      if (!selectedBatch) {
        setError(
          "Please select a valid active academic batch."
        );

        return;
      }

      // ======================================
      // ORIGINAL ADMISSION SESSION
      // ======================================

      if (
        !SESSION_OPTIONS.includes(
          form.admissionSession
        )
      ) {
        setError(
          "Please select a valid original admission session."
        );

        return;
      }

      // ======================================
      // SEMESTER VALIDATION
      // ======================================

      const academicYear = getAcademicYear(
        form.semester
      );

      if (!academicYear) {
        setError(
          "Please select a valid semester."
        );

        return;
      }

      endpoint = "/auth/register/student";

      payload = {
        name: form.name.trim(),

        studentId: form.studentId.trim(),

        email: form.email.trim().toLowerCase(),

        phone: form.phone.trim(),

        department: selectedDepartment.departmentCode,

        // Send AcademicBatch MongoDB ID.
        // Backend will resolve the actual batchCode.

        currentBatch: selectedBatch._id,

        // Preserve original admission session.

        admissionSession: form.admissionSession,

        year: academicYear,

        semester: form.semester,

        password: form.password
      };
    }

    // ========================================
    // TEACHER REGISTRATION
    // ========================================

    else if (role === "teacher") {
      if (
        !form.name.trim() ||
        !form.teacherId.trim() ||
        !form.email.trim() ||
        !form.department ||
        !form.designation.trim()
      ) {
        setError(
          "Please complete all teacher information."
        );

        return;
      }

      endpoint = "/auth/register/teacher";

      payload = {
        name: form.name.trim(),

        teacherId: form.teacherId.trim(),

        email: form.email.trim().toLowerCase(),

        department: selectedDepartment.departmentCode,

        designation: form.designation.trim(),

        password: form.password
      };
    }

    else {
      setError("Invalid registration role.");

      return;
    }

    // ========================================
    // API REQUEST
    // ========================================

    try {
      setLoading(true);

      const response = await axios.post(
        `${API_BASE_URL}${endpoint}`,
        payload,
        {
          headers: {
            "Content-Type": "application/json"
          },
          timeout: 30000
        }
      );

      setSuccess(
        response.data?.message ||
        "Registration submitted successfully."
      );

      setForm(initialForm);

      setBatches([]);

    } catch (err) {
      console.error(
        "Registration Error:",
        err.response?.data || err.message
      );

      let errorMessage =
        "Registration failed. Please try again.";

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
          "Unable to connect to server. Check your internet connection.";
      }

      setError(errorMessage);

    } finally {
      setLoading(false);
    }
  };

  // ========================================
  // REGISTRATION PAGE UI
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

        {/* CSTU BRANDING */}

        <div className="registration-brand">

          <div className="registration-logo-wrapper">

            <CSTULogo className="registration-logo" />

          </div>

          <h1>
            CSTU Smart Attendance
          </h1>

          <p className="registration-university">
            Chandpur Science and Technology University
          </p>

          <div className="registration-divider"></div>

          <h2>
            Create Account
          </h2>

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
            disabled={loading || !!success}
          >
            Student
          </button>

          <button
            type="button"
            className={
              role === "teacher" ? "active" : ""
            }
            onClick={() => handleRoleChange("teacher")}
            disabled={loading || !!success}
          >
            Teacher
          </button>

        </div>

        {/* ERROR MESSAGE */}

        {error && (
          <div
            className="registration-error"
            role="alert"
            aria-live="polite"
          >
            {error}
          </div>
        )}

        {/* SUCCESS MESSAGE */}

        {success && (
          <div
            className="registration-success"
            role="status"
            aria-live="polite"
          >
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
              maxLength={100}
              autoComplete="name"
              required
              disabled={loading || !!success}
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
                maxLength={50}
                required
                disabled={loading || !!success}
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
                maxLength={50}
                required
                disabled={loading || !!success}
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
              autoComplete="email"
              maxLength={254}
              required
              disabled={loading || !!success}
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
                autoComplete="tel"
                maxLength={20}
                required
                disabled={loading || !!success}
              />

            </div>

          )}

          {/* DYNAMIC DEPARTMENT */}

          <div className="registration-field">

            <BookOpen size={18} />

            <select
              name="department"
              value={form.department}
              onChange={handleDepartmentChange}
              required
              disabled={
                loading ||
                !!success ||
                departmentsLoading ||
                departments.length === 0
              }
            >

              <option value="">
                {departmentsLoading
                  ? "Loading Departments..."
                  : departments.length === 0
                    ? "No Active Departments Available"
                    : "Select Department"}
              </option>

              {departments.map((department) => (

                <option
                  key={department._id}
                  value={department.departmentCode}
                >
                  {department.departmentName} (
                  {department.departmentCode})
                </option>

              ))}

            </select>

          </div>

          {/* DEPARTMENT ERROR */}

          {departmentError && (
            <div
              className="registration-error"
              role="alert"
            >
              {departmentError}
            </div>
          )}

          {/* STUDENT ACADEMIC INFORMATION */}

          {role === "student" ? (

            <>

              {/* CURRENT ACADEMIC BATCH */}

              <div className="registration-field">

                <BookOpen size={18} />

                <select
                  name="currentBatch"
                  value={form.currentBatch}
                  onChange={handleChange}
                  required
                  disabled={
                    loading ||
                    !!success ||
                    !form.department ||
                    batchesLoading ||
                    batches.length === 0
                  }
                >

                  <option value="">
                    {!form.department
                      ? "Select Department First"
                      : batchesLoading
                        ? "Loading Academic Batches..."
                        : batches.length === 0
                          ? "No Active Batches Available"
                          : "Select Current Academic Batch"}
                  </option>

                  {batches.map((batch) => (

                    <option
                      key={batch._id}
                      value={batch._id}
                    >
                      {batch.batchCode}
                    </option>

                  ))}

                </select>

              </div>

              {/* BATCH ERROR */}

              {batchError && form.department && (
                <div
                  className="registration-error"
                  role="alert"
                >
                  {batchError}
                </div>
              )}

              {/* CURRENT SEMESTER */}

              <div className="registration-field">

                <BookOpen size={18} />

                <select
                  name="semester"
                  value={form.semester}
                  onChange={handleChange}
                  required
                  disabled={loading || !!success}
                >

                  <option value="">
                    Select Current Semester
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

              {/* AUTOMATIC ACADEMIC YEAR */}

              {form.semester && (

                <div className="registration-field">

                  <BookOpen size={18} />

                  <input
                    type="text"
                    value={
                      getAcademicYear(form.semester)
                        ? `${getOrdinal(
                            getAcademicYear(form.semester)
                          )} Year`
                        : ""
                    }
                    readOnly
                    aria-label="Current Academic Year"
                  />

                </div>

              )}

              {/* ORIGINAL ADMISSION SESSION */}

              <div className="registration-field">

                <BookOpen size={18} />

                <select
                  name="admissionSession"
                  value={form.admissionSession}
                  onChange={handleChange}
                  required
                  disabled={loading || !!success}
                >

                  <option value="">
                    Select Original Admission Session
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

              <p className="registration-notice">
                Original Admission Session means the
                academic session in which you first
                enrolled at the university. Current
                Academic Batch means the batch you
                currently attend.
              </p>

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
                maxLength={100}
                required
                disabled={loading || !!success}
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
              maxLength={72}
              autoComplete="new-password"
              required
              disabled={loading || !!success}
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
              minLength={8}
              maxLength={72}
              autoComplete="new-password"
              required
              disabled={loading || !!success}
            />

          </div>

          {/* SUBMIT BUTTON */}

          <button
            type="submit"
            className="registration-submit"
            disabled={
              loading ||
              !!success ||
              departmentsLoading ||
              departments.length === 0 ||
              (role === "student" &&
                (!form.department ||
                  batchesLoading ||
                  batches.length === 0))
            }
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

export default Registration;