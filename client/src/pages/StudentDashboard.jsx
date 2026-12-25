
import { useEffect, useState, useCallback } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import CSTULogo from "../components/CSTULogo";
import NotificationBell from "../components/NotificationBell";
import StudentSidebar from "../components/StudentSidebar";

import {
  QrCode,
  History,
  GraduationCap,
  Camera,
  CheckCircle,
  BarChart3,
  RefreshCw,
  Users,
  XCircle,
  Clock,
  TrendingUp,
  LogOut
} from "lucide-react";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip
} from "recharts";

import "./StudentDashboard.css";

const API = "https://cstu-smart-attendance.onrender.com/api";

function StudentDashboard() {
  const navigate = useNavigate();

  const user = JSON.parse(
    localStorage.getItem("user") || "null"
  );

  const token = localStorage.getItem("token");

  const config = {
    headers: {
      Authorization: `Bearer ${token}`
    }
  };

  const [attendance, setAttendance] = useState([]);

  const [summary, setSummary] = useState({
    totalClasses: 0,
    totalMarked: 0,
    present: 0,
    absent: 0,
    late: 0,
    attendancePercentage: 0
  });

  const [monthlyData, setMonthlyData] = useState([]);
  const [courseData, setCourseData] = useState([]);
  const [warning, setWarning] = useState("");

  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  // =========================================
  // LOAD DASHBOARD DATA
  // =========================================

  const loadDashboard = useCallback(async () => {
    try {
      setLoading(true);
      setMessage("");

      const results = await Promise.allSettled([
        axios.get(
          `${API}/analytics/student-dashboard`,
          config
        ),

        axios.get(
          `${API}/analytics/student-monthly?months=6`,
          config
        ),

        axios.get(
          `${API}/analytics/student-courses`,
          config
        ),

        axios.get(
          `${API}/analytics/student-history?page=1&limit=10`,
          config
        )
      ]);

      // DASHBOARD SUMMARY

      if (results[0].status === "fulfilled") {
        const response = results[0].value.data;

        setSummary({
          totalClasses:
            response.summary?.totalClasses || 0,

          totalMarked:
            response.summary?.totalMarked || 0,

          present:
            response.summary?.present || 0,

          absent:
            response.summary?.absent || 0,

          late:
            response.summary?.late || 0,

          attendancePercentage:
            response.summary?.attendancePercentage || 0
        });

        setWarning(response.warning || "");
      }

      // MONTHLY ANALYTICS

      if (results[1].status === "fulfilled") {
        const data = results[1].value.data.data || [];

        const formattedMonthlyData = data.map((item) => ({
          ...item,

          monthKey: item.month
            ? `${item.year}-${String(item.month).padStart(2, "0")}`
            : item._id
        }));

        setMonthlyData(formattedMonthlyData);
      }

      // COURSE ANALYTICS

      if (results[2].status === "fulfilled") {
        setCourseData(
          results[2].value.data.data || []
        );
      }

      // ATTENDANCE HISTORY

      if (results[3].status === "fulfilled") {
        setAttendance(
          results[3].value.data.data || []
        );
      }

      const failed = results.filter(
        result => result.status === "rejected"
      );

      if (failed.length === results.length) {
        setMessage("Unable to load dashboard data.");
      }

      failed.forEach((result) => {
        if (result.status === "rejected") {
          console.error(
            "Dashboard API Error:",
            result.reason?.response?.data ||
            result.reason.message
          );
        }
      });

    } catch (error) {
      console.error("Dashboard Error:", error);

      setMessage(
        error.response?.data?.message ||
        "Unable to load dashboard."
      );

    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  // =========================================
  // LOGOUT
  // =========================================

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    navigate("/login");
  };

  // =========================================
  // FORMAT MONTH
  // =========================================

  const formatMonth = (month) => {
    if (!month) return "";

    const [year, monthNumber] = month.split("-");

    const date = new Date(
      Number(year),
      Number(monthNumber) - 1
    );

    return date.toLocaleString("en-US", {
      month: "short"
    });
  };

  // =========================================
  // SUMMARY CARDS
  // =========================================

  const cards = [
    {
      title: "Total Classes",
      value: summary.totalClasses,
      icon: Users,
      className: "total"
    },
    {
      title: "Present",
      value: summary.present,
      icon: CheckCircle,
      className: "present"
    },
    {
      title: "Absent",
      value: summary.absent,
      icon: XCircle,
      className: "absent"
    },
    {
      title: "Late",
      value: summary.late,
      icon: Clock,
      className: "late"
    }
  ];

  // =========================================
  // ATTENDANCE PERCENTAGE
  // =========================================

  const percentage = Math.min(
    Number(summary.attendancePercentage) || 0,
    100
  );

  return (
    <div className="student-dashboard-layout">

      {/* SIDEBAR */}

      <StudentSidebar />

      <div className="student-dashboard">

        {/* HEADER */}

        <header className="student-header">

          <div className="student-brand">

  <CSTULogo className="student-brand-logo" />

  <div className="student-brand-text">
    <h2>CSTU Smart Attendance</h2>
    <p>Student Portal</p>
  </div>

</div>

          {/* NOTIFICATION + LOGOUT */}

          <div className="student-header-actions">

            <NotificationBell />

            <button onClick={logout}>
              <LogOut size={17} />
              Logout
            </button>

          </div>

        </header>

        <main className="student-main">

          {/* WELCOME */}

          <section className="student-welcome">

            <div>
              <h1>
                Hello, {
                  user?.name ||
                  user?.fullName ||
                  "Student"
                }!
              </h1>

              <p>
                Welcome to your attendance dashboard.
              </p>
            </div>

            <div className="student-total">

              <TrendingUp size={25} />

              <div>
                <h2>{percentage}%</h2>
                <p>Attendance Rate</p>
              </div>

            </div>

          </section>

          {/* ERROR MESSAGE */}

          {message && (
            <div className="student-message">
              {message}
            </div>
          )}

          {/* ATTENDANCE WARNING */}

          {!loading && warning && (
            <div className="student-message">
              {warning}
            </div>
          )}

          {/* SUMMARY CARDS */}

          <section className="student-stats-grid">

            {cards.map((card) => {

              const Icon = card.icon;

              return (
                <div
                  className={`student-stat-card ${card.className}`}
                  key={card.title}
                >

                  <div className="student-stat-icon">
                    <Icon size={25} />
                  </div>

                  <div>
                    <p>{card.title}</p>

                    <h2>
                      {loading ? "..." : card.value}
                    </h2>
                  </div>

                </div>
              );

            })}

          </section>

          {/* OVERALL ATTENDANCE */}

          <section className="student-percentage-card">

            <div className="student-section-heading">

              <div>
                <h2>Overall Attendance</h2>

                <p>
                  Your overall attendance performance
                </p>
              </div>

              <TrendingUp size={25} />

            </div>

            <div className="student-progress-info">

              <h1>
                {loading ? "..." : percentage + "%"}
              </h1>

              <span>
                Required attendance: 75%
              </span>

            </div>

            <div className="student-progress-track">

              <div
                className="student-progress-fill"
                style={{
                  width: `${percentage}%`
                }}
              />

            </div>

            <p className="student-progress-message">

              {percentage >= 75
                ? "Great! Your attendance is above the required limit."
                : "Warning! Your attendance is below the required 75%."}

            </p>

          </section>

          {/* QUICK ACTIONS */}

          <section className="student-quick-actions">

            <div className="student-action-card">

              <div className="student-action-icon">
                <QrCode size={27} />
              </div>

              <h3>QR Attendance</h3>

              <p>
                Scan your teacher's classroom QR code
                to mark your attendance.
              </p>

              <button
                onClick={() =>
                  navigate("/student/qr-scanner")
                }
                className="student-scan-btn"
              >
                <Camera size={18} />
                Open QR Scanner
              </button>

            </div>

            <div className="student-action-card">

              <div className="student-action-icon">
                <BarChart3 size={27} />
              </div>

              <h3>Attendance Analytics</h3>

              <p>
                Check your attendance percentage,
                course-wise performance and reports.
              </p>

              <button
                onClick={() =>
                  navigate("/student/attendance-analytics")
                }
                className="student-analytics-btn"
              >
                <BarChart3 size={18} />
                View Analytics
              </button>

            </div>

          </section>

          {/* MONTHLY CHART */}

          <section className="student-chart-card">

            <div className="student-section-heading">

              <div>
                <h2>Monthly Attendance</h2>

                <p>
                  Your attendance activity over the last 6 months
                </p>
              </div>

              <BarChart3 size={25} />

            </div>

            <div className="student-chart-container">

              {loading ? (

                <p>Loading chart...</p>

              ) : monthlyData.length === 0 ? (

                <p className="student-empty">
                  No monthly attendance data available.
                </p>

              ) : (

                <ResponsiveContainer width="100%" height={280}>

                  <AreaChart data={monthlyData}>

                    <CartesianGrid strokeDasharray="3 3" />

                    <XAxis
                      dataKey="monthKey"
                      tickFormatter={formatMonth}
                    />

                    <YAxis allowDecimals={false} />

                    <Tooltip
                      labelFormatter={formatMonth}
                    />

                    <Area
                      type="monotone"
                      dataKey="present"
                      name="Present"
                      stroke="#16a34a"
                      fill="#86efac"
                    />

                    <Area
                      type="monotone"
                      dataKey="absent"
                      name="Absent"
                      stroke="#dc2626"
                      fill="#fca5a5"
                    />

                    <Area
                      type="monotone"
                      dataKey="late"
                      name="Late"
                      stroke="#d97706"
                      fill="#fcd34d"
                    />

                  </AreaChart>

                </ResponsiveContainer>

              )}

            </div>

          </section>

          {/* COURSE ANALYTICS */}

          <section className="student-course-section">

            <div className="student-section-heading">

              <div>
                <h2>Course-wise Attendance</h2>

                <p>
                  Your attendance performance in each course
                </p>
              </div>

              <GraduationCap size={25} />

            </div>

            <div className="student-course-grid">

              {loading ? (

                <p>Loading courses...</p>

              ) : courseData.length === 0 ? (

                <p className="student-empty">
                  No course analytics available.
                </p>

              ) : (

                courseData.map((course) => (

                  <div
                    className="student-course-card"
                    key={course.courseId}
                  >

                    <h3>
                      {course.courseCode}
                    </h3>

                    <p>
                      {course.courseName}
                    </p>

                    <div className="student-course-percentage">

                      <strong>
                        {course.attendancePercentage || 0}%
                      </strong>

                      <span>
                        Attendance
                      </span>

                    </div>

                    <div className="student-progress-track">

                      <div
                        className="student-progress-fill"
                        style={{
                          width: `${Math.min(
                            course.attendancePercentage || 0,
                            100
                          )}%`
                        }}
                      />

                    </div>

                    <div className="student-course-details">

                      <span>
                        Present: {course.present || 0}
                      </span>

                      <span>
                        Absent: {course.absent || 0}
                      </span>

                      <span>
                        Late: {course.late || 0}
                      </span>

                    </div>

                  </div>

                ))

              )}

            </div>

          </section>

          {/* ATTENDANCE HISTORY */}

          <section className="student-history">

            <div className="student-history-heading">

              <h2>
                <History size={22} />
                My Attendance History
              </h2>

              <button
                onClick={loadDashboard}
                className="student-refresh-btn"
                disabled={loading}
              >
                <RefreshCw size={17} />
                Refresh
              </button>

            </div>

            <div className="student-history-table">

              <table>

                <thead>
                  <tr>
                    <th>Course</th>
                    <th>Teacher</th>
                    <th>Date</th>
                    <th>Status</th>
                  </tr>
                </thead>

                <tbody>

                  {loading ? (

                    <tr>
                      <td colSpan="4">
                        Loading attendance records...
                      </td>
                    </tr>

                  ) : attendance.length === 0 ? (

                    <tr>
                      <td colSpan="4">
                        No attendance records found.
                      </td>
                    </tr>

                  ) : (

                    attendance.map((item) => {

                      const course = item.session?.course;

                      return (
                        <tr key={item._id}>

                          <td>
                            {course?.courseCode || "-"}
                            <br />
                            {course?.courseName || ""}
                          </td>

                          <td>
                            {item.session?.teacher?.fullName || "-"}
                          </td>

                          <td>
                            {item.markedAt
                              ? new Date(
                                  item.markedAt
                                ).toLocaleDateString()
                              : item.session?.createdAt
                                ? new Date(
                                    item.session.createdAt
                                  ).toLocaleDateString()
                                : "-"}
                          </td>

                          <td>

                            <span
                              className={`student-status ${
                                item.status?.toLowerCase() || ""
                              }`}
                            >
                              {item.status || "Absent"}
                            </span>

                          </td>

                        </tr>
                      );

                    })

                  )}

                </tbody>

              </table>

            </div>

          </section>

        </main>

      </div>

    </div>
  );
}

export default StudentDashboard;
