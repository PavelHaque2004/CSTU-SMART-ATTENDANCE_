
import { useEffect, useState, useCallback } from "react";
import axios from "axios";

import {
  BookOpen,
  Users,
  Play,
  Square,
  RefreshCw,
  LogOut,
  QrCode,
  Clock,
  CheckCircle,
  AlertCircle,
  CalendarDays,
  Activity,
  History,
  TrendingUp,
  FileText
} from "lucide-react";

import { useNavigate } from "react-router-dom";

import NotificationBell from "../components/NotificationBell";
import CSTULogo from "../components/CSTULogo";

import "./TeacherDashboard.css";

const API = "https://cstu-smart-attendance.onrender.com/api";

function TeacherDashboard() {
  const navigate = useNavigate();

  const token = localStorage.getItem("token");

  let user = null;

  try {
    user = JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    user = null;
  }

  // ========================================
  // API CONFIG
  // ========================================

  const getConfig = () => ({
    headers: {
      Authorization: `Bearer ${token}`
    }
  });

  // ========================================
  // STATES
  // ========================================

  const [courses, setCourses] = useState([]);
  const [dashboard, setDashboard] = useState(null);
  const [session, setSession] = useState(null);
  const [attendance, setAttendance] = useState([]);

  const [selectedCourse, setSelectedCourse] = useState("");

  const [form, setForm] = useState({
    sessionTitle: "",
    room: "",
    duration: 60
  });

  const [qrCode, setQrCode] = useState("");
  const [expiresIn, setExpiresIn] = useState(0);

  const [loading, setLoading] = useState(false);
  const [qrLoading, setQrLoading] = useState(false);
  const [dashboardLoading, setDashboardLoading] = useState(true);

  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("success");

  // ========================================
  // MESSAGE
  // ========================================

  const showMessage = (text, type = "success") => {
    setMessage(text);
    setMessageType(type);
  };

  // ========================================
  // LOAD ASSIGNED COURSES
  // ========================================

  const loadCourses = useCallback(async () => {
    try {
      const res = await axios.get(
        `${API}/attendance/my-courses`,
        getConfig()
      );

      setCourses(res.data.courses || []);
    } catch (error) {
      showMessage(
        error.response?.data?.message ||
          "Unable to load assigned courses.",
        "error"
      );
    }
  }, [token]);

  // ========================================
  // LOAD TEACHER DASHBOARD ANALYTICS
  // ========================================

  const loadDashboard = useCallback(async () => {
    try {
      setDashboardLoading(true);

      const res = await axios.get(
        `${API}/teachers/dashboard`,
        getConfig()
      );

      if (res.data.success) {
        setDashboard(res.data);
      }
    } catch (error) {
      console.error(
        "Dashboard loading error:",
        error.response?.data || error.message
      );

      showMessage(
        error.response?.data?.message ||
          "Unable to load dashboard analytics.",
        "error"
      );
    } finally {
      setDashboardLoading(false);
    }
  }, [token]);

  // ========================================
  // CREATE QR SESSION
  // ========================================

  const startClass = async (e) => {
    e.preventDefault();

    if (!selectedCourse) {
      showMessage("Please select a course.", "error");
      return;
    }

    if (!form.sessionTitle.trim()) {
      showMessage("Please enter class title.", "error");
      return;
    }

    try {
      setLoading(true);
      setMessage("");

      const res = await axios.post(
        `${API}/qr-attendance/sessions`,
        {
          courseId: selectedCourse,
          sessionTitle: form.sessionTitle.trim(),
          room: form.room,
          duration: Number(form.duration)
        },
        getConfig()
      );

      setSession(res.data.session);
      setQrCode("");
      setAttendance([]);
      setExpiresIn(0);

      setForm({
        sessionTitle: "",
        room: "",
        duration: 60
      });

      showMessage("Class session created successfully.");

      loadDashboard();
    } catch (error) {
      showMessage(
        error.response?.data?.message ||
          "Unable to create class session.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  };

  // ========================================
  // GENERATE DYNAMIC QR
  // ========================================

  const generateQR = useCallback(async () => {
    if (!session?._id) return;

    try {
      setQrLoading(true);

      const res = await axios.get(
        `${API}/qr-attendance/sessions/${session._id}/qr`,
        getConfig()
      );

      setQrCode(res.data.qrCode);

      setExpiresIn(
        Number(res.data.validitySeconds || 15)
      );
    } catch (error) {
      setQrCode("");

      showMessage(
        error.response?.data?.message ||
          "Unable to generate QR code.",
        "error"
      );
    } finally {
      setQrLoading(false);
    }
  }, [session?._id, token]);

  // ========================================
  // LOAD LIVE ATTENDANCE
  // ========================================

  const loadAttendance = useCallback(async () => {
    if (!session?._id) return;

    try {
      const res = await axios.get(
        `${API}/qr-attendance/sessions/${session._id}/attendance`,
        getConfig()
      );

      setAttendance(res.data.records || []);
    } catch (error) {
      console.error(
        "Attendance loading error:",
        error.response?.data || error.message
      );
    }
  }, [session?._id, token]);

  // ========================================
  // END CLASS
  // ========================================

  const endClass = async () => {
    if (!session?._id) return;

    const confirmed = window.confirm(
      "Are you sure you want to end this class?"
    );

    if (!confirmed) return;

    try {
      setLoading(true);

      await axios.patch(
        `${API}/qr-attendance/sessions/${session._id}/end`,
        {},
        getConfig()
      );

      setSession(null);
      setQrCode("");
      setAttendance([]);
      setExpiresIn(0);

      showMessage("Class ended successfully.");

      loadDashboard();
    } catch (error) {
      showMessage(
        error.response?.data?.message ||
          "Unable to end class.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  };

  // ========================================
  // LOGOUT
  // ========================================

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    navigate("/login");
  };

  // ========================================
  // ATTENDANCE REPORT
  // ========================================

  const openAttendanceReport = () => {
    navigate("/teacher/attendance-report");
  };

  // ========================================
  // INITIAL DATA LOADING
  // ========================================

  useEffect(() => {
    loadCourses();
    loadDashboard();
  }, [loadCourses, loadDashboard]);

  // ========================================
  // AUTOMATIC QR REFRESH
  // ========================================

  useEffect(() => {
    if (!session?._id) return;

    generateQR();

    const qrTimer = setInterval(() => {
      generateQR();
    }, 15000);

    return () => {
      clearInterval(qrTimer);
    };
  }, [session?._id, generateQR]);

  // ========================================
  // AUTOMATIC ATTENDANCE REFRESH
  // ========================================

  useEffect(() => {
    if (!session?._id) return;

    loadAttendance();

    const attendanceTimer = setInterval(() => {
      loadAttendance();
    }, 5000);

    return () => {
      clearInterval(attendanceTimer);
    };
  }, [session?._id, loadAttendance]);

  // ========================================
  // QR COUNTDOWN
  // ========================================

  useEffect(() => {
    if (!session?._id) return;

    const timer = setInterval(() => {
      setExpiresIn((previous) =>
        previous > 0 ? previous - 1 : 0
      );
    }, 1000);

    return () => clearInterval(timer);
  }, [session?._id]);

  // ========================================
  // DASHBOARD DATA
  // ========================================

  const overview = dashboard?.overview || {};

  const courseWiseStats = dashboard?.courseWiseStats || [];

  const recentSessions = dashboard?.recentSessions || [];

  const presentCount = attendance.length;

  // ========================================
  // FORMAT DATE
  // ========================================

  const formatDate = (date) => {
    if (!date) return "N/A";

    return new Date(date).toLocaleString("en-BD", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit"
    });
  };

  // ========================================
  // REFRESH DASHBOARD
  // ========================================

  const refreshDashboard = () => {
    loadCourses();
    loadDashboard();

    if (session?._id) {
      loadAttendance();
    }

    showMessage("Dashboard refreshed successfully.");
  };

  // ========================================
  // UI
  // ========================================

  return (
    <div className="teacher-dashboard">

      {/* ==================================
          HEADER
      ================================== */}

      <header className="teacher-header">

        <div className="teacher-brand">

          <CSTULogo className="teacher-brand-logo" />

          <div className="teacher-brand-text">
            <h2>CSTU Smart Attendance</h2>
            <p>Teacher Portal</p>
          </div>

        </div>

        <div className="teacher-header-actions">

          <NotificationBell />

          <button
            type="button"
            className="teacher-logout"
            onClick={logout}
          >
            <LogOut size={18} />
            Logout
          </button>

        </div>

      </header>

      {/* ==================================
          MAIN CONTENT
      ================================== */}

      <main className="teacher-main">

        {/* WELCOME */}

        <section className="teacher-welcome">

          <div>

            <span className="teacher-eyebrow">
              TEACHER DASHBOARD
            </span>

            <h1>
              Welcome,{" "}
              {dashboard?.teacher?.fullName ||
                user?.name ||
                user?.fullName ||
                "Teacher"}
            </h1>

            <p>
              Manage your courses and monitor student attendance.
            </p>

            {dashboard?.teacher?.department && (
              <span className="teacher-department">
                {dashboard.teacher.department}
                {" · "}
                {dashboard.teacher.designation}
              </span>
            )}

          </div>

          <div className="teacher-welcome-actions">

            <div className="teacher-date">
              <CalendarDays size={19} />

              {new Date().toLocaleDateString("en-BD", {
                day: "numeric",
                month: "long",
                year: "numeric"
              })}
            </div>

            <button
              type="button"
              className="teacher-report-btn"
              onClick={openAttendanceReport}
            >
              <FileText size={17} />
              Attendance Report
            </button>

            <button
              type="button"
              className="teacher-dashboard-refresh"
              onClick={refreshDashboard}
              disabled={dashboardLoading}
            >
              <RefreshCw
                size={17}
                className={dashboardLoading ? "spin" : ""}
              />

              Refresh
            </button>

          </div>

        </section>

        {/* MESSAGE */}

        {message && (
          <div className={`teacher-message ${messageType}`}>

            {messageType === "error"
              ? <AlertCircle size={19} />
              : <CheckCircle size={19} />
            }

            <span>{message}</span>

            <button
              type="button"
              onClick={() => setMessage("")}
            >
              ×
            </button>

          </div>
        )}

        {/* ==================================
            ANALYTICS STATISTICS
        ================================== */}

        <section className="teacher-stats">

          <div className="teacher-stat-card">
            <div className="teacher-stat-icon blue">
              <BookOpen size={24} />
            </div>

            <div>
              <p>Assigned Courses</p>
              <h2>
                {dashboardLoading
                  ? "..."
                  : overview.totalCourses ?? courses.length}
              </h2>
            </div>
          </div>

          <div className="teacher-stat-card">
            <div className="teacher-stat-icon green">
              <Users size={24} />
            </div>

            <div>
              <p>Total Students</p>
              <h2>
                {dashboardLoading
                  ? "..."
                  : overview.totalStudents ?? 0}
              </h2>
            </div>
          </div>

          <div className="teacher-stat-card">
            <div className="teacher-stat-icon purple">
              <QrCode size={24} />
            </div>

            <div>
              <p>Total QR Sessions</p>
              <h2>
                {dashboardLoading
                  ? "..."
                  : overview.totalSessions ?? 0}
              </h2>
            </div>
          </div>

          <div className="teacher-stat-card">
            <div className="teacher-stat-icon orange">
              <Activity size={24} />
            </div>

            <div>
              <p>Active Sessions</p>
              <h2>
                {dashboardLoading
                  ? "..."
                  : overview.activeSessions ?? 0}
              </h2>
            </div>
          </div>

          <div className="teacher-stat-card">
            <div className="teacher-stat-icon green">
              <CheckCircle size={24} />
            </div>

            <div>
              <p>Completed Sessions</p>
              <h2>
                {dashboardLoading
                  ? "..."
                  : overview.completedSessions ?? 0}
              </h2>
            </div>
          </div>

          <div className="teacher-stat-card">
            <div className="teacher-stat-icon blue">
              <CalendarDays size={24} />
            </div>

            <div>
              <p>Today's Sessions</p>
              <h2>
                {dashboardLoading
                  ? "..."
                  : overview.todaySessions ?? 0}
              </h2>
            </div>
          </div>

        </section>

        {/* LIVE PRESENT COUNT */}

        {session && (
          <section className="teacher-live-summary">

            <div>
              <span className="live-dot"></span>
              <strong>Current Class Attendance</strong>
            </div>

            <h2>
              {presentCount}
              <span> Students Present</span>
            </h2>

          </section>
        )}

        {/* ==================================
            CREATE NEW SESSION
        ================================== */}

        {!session ? (

          <section className="teacher-card">

            <div className="teacher-section-heading">

              <div>
                <span className="teacher-eyebrow">
                  ATTENDANCE MANAGEMENT
                </span>

                <h2>
                  <Play size={22} />
                  Start New Class
                </h2>

                <p>
                  Create a QR attendance session for your course.
                </p>
              </div>

            </div>

            <form
              className="teacher-session-form"
              onSubmit={startClass}
            >

              <div className="teacher-form-group full">

                <label>Select Course</label>

                <select
                  value={selectedCourse}
                  onChange={(e) =>
                    setSelectedCourse(e.target.value)
                  }
                  required
                >

                  <option value="">
                    Choose your assigned course
                  </option>

                  {courses.map((course) => (
                    <option
                      key={course._id}
                      value={course._id}
                    >
                      {course.courseCode} - {course.courseName}
                    </option>
                  ))}

                </select>

              </div>

              <div className="teacher-form-group">

                <label>Class Title</label>

                <input
                  type="text"
                  placeholder="Example: Introduction to Algorithms"
                  value={form.sessionTitle}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      sessionTitle: e.target.value
                    })
                  }
                  required
                />

              </div>

              <div className="teacher-form-group">

                <label>Classroom</label>

                <input
                  type="text"
                  placeholder="Example: Room 301"
                  value={form.room}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      room: e.target.value
                    })
                  }
                />

              </div>

              <div className="teacher-form-group">

                <label>Class Duration</label>

                <select
                  value={form.duration}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      duration: e.target.value
                    })
                  }
                >

                  <option value="30">30 Minutes</option>
                  <option value="45">45 Minutes</option>
                  <option value="60">60 Minutes</option>
                  <option value="90">90 Minutes</option>
                  <option value="120">120 Minutes</option>
                  <option value="180">180 Minutes</option>
                  <option value="240">240 Minutes</option>

                </select>

              </div>

              <div className="teacher-form-actions">

                <button
                  type="submit"
                  disabled={loading || courses.length === 0}
                >

                  <Play size={19} />

                  {loading
                    ? "Creating Session..."
                    : "Start Class & Generate QR"
                  }

                </button>

              </div>

              {courses.length === 0 && (
                <p className="teacher-empty-note">
                  No assigned courses found. Please check your course assignment.
                </p>
              )}

            </form>

          </section>

        ) : (

          /* ==================================
              LIVE CLASS
          ================================== */

          <>

            <section className="teacher-live-banner">

              <div>

                <span className="teacher-live-label">
                  <span className="live-dot"></span>
                  LIVE CLASS
                </span>

                <h2>{session.sessionTitle}</h2>

                <p>
                  Room: {session.room || "Not specified"}
                </p>

              </div>

              <button
                type="button"
                className="teacher-end-btn"
                onClick={endClass}
                disabled={loading}
              >

                <Square size={17} />

                {loading ? "Ending..." : "End Class"}

              </button>

            </section>

            <section className="teacher-live-grid">

              {/* QR CODE */}

              <div className="teacher-qr-card">

                <div className="teacher-card-title">
                  <QrCode size={22} />
                  <h2>Dynamic Attendance QR</h2>
                </div>

                <div className="teacher-qr-display">

                  {qrCode ? (

                    <img
                      src={qrCode}
                      alt="Dynamic Attendance QR"
                    />

                  ) : (

                    <div className="teacher-qr-loading">

                      <RefreshCw size={30} />

                      <p>
                        {qrLoading
                          ? "Generating QR Code..."
                          : "QR Code unavailable"
                        }
                      </p>

                    </div>

                  )}

                </div>

                <div className="teacher-qr-timer">

                  <Clock size={19} />

                  <strong>{expiresIn}s</strong>

                  <span>QR validity remaining</span>

                </div>

                <p className="teacher-qr-note">
                  QR automatically refreshes every 15 seconds.
                </p>

                <button
                  type="button"
                  className="teacher-refresh-btn"
                  onClick={generateQR}
                  disabled={qrLoading}
                >

                  <RefreshCw size={17} />
                  Refresh QR Now

                </button>

              </div>

              {/* LIVE ATTENDANCE */}

              <div className="teacher-attendance-card">

                <div className="teacher-attendance-heading">

                  <div>

                    <h2>
                      <Users size={22} />
                      Live Attendance
                    </h2>

                    <p>
                      Students who checked in successfully.
                    </p>

                  </div>

                  <span className="teacher-present-count">
                    {presentCount} Present
                  </span>

                </div>

                <div className="teacher-attendance-list">

                  {attendance.length === 0 ? (

                    <div className="teacher-empty-attendance">

                      <Users size={38} />

                      <h3>No Attendance Yet</h3>

                      <p>
                        Waiting for students to scan the QR code.
                      </p>

                    </div>

                  ) : (

                    attendance.map((item) => (

                      <div
                        className="teacher-student-row"
                        key={item._id}
                      >

                        <div className="teacher-student-avatar">

                          {(item.student?.name ||
                            item.student?.fullName ||
                            item.student?.email ||
                            "S"
                          )
                            .charAt(0)
                            .toUpperCase()}

                        </div>

                        <div className="teacher-student-info">

                          <strong>
                            {item.student?.name ||
                              item.student?.fullName ||
                              item.student?.email ||
                              "Student"}
                          </strong>

                          <p>
                            {item.student?.email || "Student"}
                          </p>

                        </div>

                        <span className="teacher-present-badge">

                          <CheckCircle size={15} />
                          Present

                        </span>

                      </div>

                    ))

                  )}

                </div>

                <button
                  type="button"
                  className="teacher-refresh-attendance"
                  onClick={loadAttendance}
                >

                  <RefreshCw size={16} />
                  Refresh Attendance

                </button>

              </div>

            </section>

          </>

        )}

        {/* ==================================
            COURSE-WISE STATISTICS
        ================================== */}

        <section className="teacher-courses">

          <div className="teacher-courses-heading">

            <div>

              <h2>
                <TrendingUp size={22} />
                Course-wise Statistics
              </h2>

              <p>
                Student enrollment and class session overview.
              </p>

            </div>

          </div>

          {dashboardLoading ? (

            <div className="teacher-no-courses">
              Loading course statistics...
            </div>

          ) : courseWiseStats.length === 0 ? (

            <div className="teacher-no-courses">
              No course statistics available.
            </div>

          ) : (

            <div className="teacher-course-grid">

              {courseWiseStats.map((course) => (

                <div
                  className="teacher-course-card"
                  key={course.courseId}
                >

                  <div className="teacher-course-icon">
                    <BookOpen size={23} />
                  </div>

                  <span>{course.courseCode}</span>

                  <h3>{course.courseName}</h3>

                  <p>
                    {course.department || "Department not specified"}
                  </p>

                  <div className="teacher-course-credit">
                    Credit: {course.credit ?? "N/A"}
                  </div>

                  <div className="teacher-course-stat-list">

                    <div>
                      <Users size={16} />
                      <span>Total Students</span>
                      <strong>{course.totalStudents}</strong>
                    </div>

                    <div>
                      <QrCode size={16} />
                      <span>Total Sessions</span>
                      <strong>{course.totalSessions}</strong>
                    </div>

                    <div>
                      <CheckCircle size={16} />
                      <span>Completed</span>
                      <strong>{course.completedSessions}</strong>
                    </div>

                    <div>
                      <Activity size={16} />
                      <span>Active</span>
                      <strong>{course.activeSessions}</strong>
                    </div>

                  </div>

                </div>

              ))}

            </div>

          )}

        </section>

        {/* ==================================
            RECENT CLASS SESSIONS
        ================================== */}

        <section className="teacher-recent-sessions">

          <div className="teacher-courses-heading">

            <div>

              <h2>
                <History size={22} />
                Recent Class Sessions
              </h2>

              <p>
                Your latest QR attendance sessions.
              </p>

            </div>

          </div>

          {dashboardLoading ? (

            <div className="teacher-no-courses">
              Loading recent sessions...
            </div>

          ) : recentSessions.length === 0 ? (

            <div className="teacher-no-courses">
              No class sessions found yet.
            </div>

          ) : (

            <div className="teacher-recent-list">

              {recentSessions.map((item) => (

                <div
                  className="teacher-recent-item"
                  key={item._id}
                >

                  <div className="teacher-recent-icon">
                    <BookOpen size={22} />
                  </div>

                  <div className="teacher-recent-info">

                    <h3>{item.sessionTitle}</h3>

                    <p>
                      {item.course?.courseCode || "Course"}
                      {" · "}
                      {item.course?.courseName || "Unknown Course"}
                    </p>

                    <span>
                      <CalendarDays size={14} />
                      {formatDate(item.createdAt)}
                    </span>

                    <span>
                      <Users size={14} />
                      {item.totalAttendance || 0} Present
                    </span>

                  </div>

                  <div
                    className={`teacher-session-status ${
                      item.status === "Completed"
                        ? "completed"
                        : item.status === "Active"
                          ? "active"
                          : "cancelled"
                    }`}
                  >

                    {item.status}

                  </div>

                </div>

              ))}

            </div>

          )}

        </section>

        {/* ==================================
            ASSIGNED COURSES
        ================================== */}

        <section className="teacher-courses">

          <div className="teacher-courses-heading">

            <div>

              <h2>
                <BookOpen size={22} />
                My Assigned Courses
              </h2>

              <p>
                Courses assigned to your teacher profile.
              </p>

            </div>

            <button
              type="button"
              onClick={loadCourses}
            >

              <RefreshCw size={17} />
              Refresh

            </button>

          </div>

          <div className="teacher-course-grid">

            {courses.length === 0 ? (

              <div className="teacher-no-courses">
                No assigned courses available.
              </div>

            ) : (

              courses.map((course) => (

                <div
                  className="teacher-course-card"
                  key={course._id}
                >

                  <div className="teacher-course-icon">
                    <BookOpen size={23} />
                  </div>

                  <span>{course.courseCode}</span>

                  <h3>{course.courseName}</h3>

                  <p>
                    {course.department || "Department not specified"}
                  </p>

                  <div className="teacher-course-credit">
                    Credit: {course.credit ?? "N/A"}
                  </div>

                </div>

              ))

            )}

          </div>

        </section>

      </main>

    </div>
  );
}

export default TeacherDashboard;
