
import React, { useEffect, useState, useCallback } from "react";
import { NavLink, useNavigate } from "react-router-dom";

import api from "../services/api";
import CSTULogo from "../components/CSTULogo";
import NotificationBell from "../components/NotificationBell";

import {
  LayoutDashboard,
  Users,
  GraduationCap,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  BarChart3,
  LogOut,
  Bell,
  Menu,
  X,
  Building2,
  FileSpreadsheet,
  FileText,
  RefreshCw,
  TrendingUp,
  UserCheck,
  UserX,
  Clock,
  Activity,
  AlertTriangle
} from "lucide-react";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from "recharts";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";

import "./AdminDashboard.css";

// =====================================
// SIDEBAR MENU
// =====================================

const menuItems = [
  {
    name: "Dashboard",
    path: "/admin",
    icon: LayoutDashboard,
    end: true
  },
  {
    name: "Registration Approvals",
    path: "/admin/approvals",
    icon: ClipboardList
  },
  {
    name: "Attendance Correction",
    path: "/admin/attendance-corrections",
    icon: ClipboardCheck
  },
  {
    name: "Students",
    path: "/admin/students",
    icon: Users
  },
  {
    name: "Teachers",
    path: "/admin/teachers",
    icon: GraduationCap
  },
  {
    name: "Departments",
    path: "/admin/departments",
    icon: Building2
  },
  {
    name: "Courses",
    path: "/admin/courses",
    icon: BookOpen
  },
  {
    name: "Enrollments",
    path: "/admin/enrollments",
    icon: ClipboardCheck
  },
  {
    name: "Class Routine",
    path: "/admin/routines",
    icon: CalendarDays
  },
  {
    name: "Attendance Analytics",
    path: "/admin/analytics",
    icon: BarChart3
  },
  {
    name: "Low Attendance Alert",
    path: "/admin/low-attendance",
    icon: AlertTriangle
  },
  {
    name: "Attendance Reports",
    path: "/admin/reports",
    icon: FileSpreadsheet
  },
  {
    name: "Notifications",
    path: "/admin/notifications",
    icon: Bell
  }
];

// =====================================
// DEFAULT STATISTICS
// =====================================

const initialStatistics = {
  totalStudents: 0,
  totalTeachers: 0,
  totalCourses: 0,
  totalDepartments: 0,
  totalAttendance: 0,
  present: 0,
  absent: 0,
  late: 0,
  attendancePercentage: 0
};

const initialToday = {
  totalRecords: 0,
  present: 0
};

// =====================================
// STAT CARD
// =====================================

function StatCard({
  title,
  value,
  icon: Icon,
  color,
  subtitle,
  loading
}) {
  return (
    <div className="admin-stat-card">

      <div className={`admin-stat-icon ${color}`}>
        <Icon size={25} />
      </div>

      <div className="admin-stat-info">

        <p>{title}</p>

        <h2>
          {loading
            ? "..."
            : Number(value || 0).toLocaleString()}
        </h2>

        <span>{subtitle}</span>

      </div>

    </div>
  );
}

// =====================================
// SAFE NUMBER HELPER
// =====================================

const safeNumber = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};

// =====================================
// DATE FORMAT HELPER
// =====================================

const formatDate = (date) => {
  if (!date) return "N/A";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return "N/A";
  }

  return parsedDate.toLocaleString("en-BD", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
};

// =====================================
// MAIN COMPONENT
// =====================================

function AdminDashboard() {

  const navigate = useNavigate();

  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [loading, setLoading] = useState(true);

  const [refreshing, setRefreshing] = useState(false);

  const [error, setError] = useState("");

  const [statistics, setStatistics] = useState(
    initialStatistics
  );

  const [today, setToday] = useState(
    initialToday
  );

  const [monthlyAttendance, setMonthlyAttendance] = useState([]);

  const [recentAttendance, setRecentAttendance] = useState([]);

  // =====================================
  // ADMIN INFORMATION
  // =====================================

  const adminName = (() => {
    try {
      const user = JSON.parse(
        localStorage.getItem("user") || "{}"
      );

      return (
        user.fullName ||
        user.name ||
        user.email ||
        "Administrator"
      );

    } catch {
      return "Administrator";
    }
  })();

  // =====================================
  // STUDENT NAME
  // =====================================

  const getStudentName = (record) => {

    return (
      record?.student?.fullName ||
      record?.student?.user?.fullName ||
      record?.student?.user?.name ||
      record?.student?.name ||
      record?.student?.studentId ||
      record?.student?.user?.email ||
      record?.student?.email ||
      "Unknown Student"
    );

  };

  // =====================================
  // COURSE NAME
  // =====================================

  const getCourseName = (record) => {

    return (
      record?.course?.courseCode ||
      record?.course?.courseName ||
      record?.course?.courseTitle ||
      record?.course?.name ||
      "Unknown Course"
    );

  };

  // =====================================
  // FETCH DASHBOARD DATA
  // =====================================

  const fetchDashboard = useCallback(async (isRefresh = false) => {

    try {

      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      const response = await api.get(
        "/analytics/admin-dashboard"
      );

      const data = response.data;

      if (!data || data.success !== true) {

        throw new Error(
          data?.message || "Unable to load dashboard"
        );

      }

      // =====================================
      // STATISTICS
      // =====================================

      const stats = data.statistics || {};

      setStatistics({

        totalStudents: safeNumber(stats.totalStudents),

        totalTeachers: safeNumber(stats.totalTeachers),

        totalCourses: safeNumber(stats.totalCourses),

        totalDepartments: safeNumber(stats.totalDepartments),

        totalAttendance: safeNumber(stats.totalAttendance),

        present: safeNumber(stats.present),

        absent: safeNumber(stats.absent),

        late: safeNumber(stats.late),

        attendancePercentage: Math.min(
          100,
          Math.max(
            0,
            safeNumber(stats.attendancePercentage)
          )
        )

      });

      // =====================================
      // TODAY ATTENDANCE
      // =====================================

      const todayData = data.today || {};

      setToday({

        totalRecords: safeNumber(todayData.totalRecords),

        present: safeNumber(todayData.present)

      });

      // =====================================
      // MONTHLY ATTENDANCE
      // =====================================

      const monthlyData = Array.isArray(data.monthlyAttendance)
        ? data.monthlyAttendance
        : [];

      const formattedMonthlyData = monthlyData.map((item) => {

        let monthLabel = item.monthName || item.month;

        // Support old API response structure
        if (!monthLabel && item._id?.month && item._id?.year) {

          monthLabel = `${item._id.month}/${item._id.year}`;

        }

        return {

          ...item,

          month: monthLabel || "N/A",

          present: safeNumber(item.present),

          absent: safeNumber(item.absent),

          late: safeNumber(item.late),

          total: safeNumber(
            item.total ??
            (
              safeNumber(item.present) +
              safeNumber(item.absent) +
              safeNumber(item.late)
            )
          )

        };

      });

      setMonthlyAttendance(formattedMonthlyData);

      // =====================================
      // RECENT ATTENDANCE
      // =====================================

      setRecentAttendance(

        Array.isArray(data.recentAttendance)
          ? data.recentAttendance
          : []

      );

    } catch (err) {

      console.error("Admin Dashboard Error:", err);

      setError(
        err.response?.data?.message ||
        err.message ||
        "Dashboard data load failed"
      );

    } finally {

      setLoading(false);

      setRefreshing(false);

    }

  }, []);

  // =====================================
  // TODAY ATTENDANCE RATE
  // =====================================

  const todayPercentage = today.totalRecords > 0

    ? Math.min(
        100,
        Math.max(
          0,
          (today.present / today.totalRecords) * 100
        )
      )

    : 0;

  // =====================================
  // PDF EXPORT
  // =====================================

  const exportPDF = () => {

    try {

      const doc = new jsPDF();

      doc.setFontSize(18);

      doc.text(
        "CSTU Smart Attendance",
        14,
        18
      );

      doc.setFontSize(13);

      doc.text(
        "Admin Dashboard Report",
        14,
        28
      );

      doc.setFontSize(9);

      doc.text(
        `Generated: ${new Date().toLocaleString()}`,
        14,
        36
      );

      // SUMMARY

      autoTable(doc, {

        startY: 44,

        head: [
          ["Statistics", "Value"]
        ],

        body: [

          ["Total Students", statistics.totalStudents],

          ["Total Teachers", statistics.totalTeachers],

          ["Total Courses", statistics.totalCourses],

          ["Total Departments", statistics.totalDepartments],

          ["Total Attendance", statistics.totalAttendance],

          ["Present", statistics.present],

          ["Absent", statistics.absent],

          ["Late", statistics.late],

          [
            "Attendance Percentage",
            `${statistics.attendancePercentage.toFixed(2)}%`
          ]

        ]

      });

      // TODAY

      autoTable(doc, {

        startY: doc.lastAutoTable.finalY + 10,

        head: [
          ["Today's Attendance", "Value"]
        ],

        body: [

          ["Total Records", today.totalRecords],

          ["Present Records", today.present],

          [
            "Present Percentage",
            `${todayPercentage.toFixed(2)}%`
          ]

        ]

      });

      // MONTHLY ATTENDANCE

      autoTable(doc, {

        startY: doc.lastAutoTable.finalY + 10,

        head: [
          ["Month", "Present", "Absent", "Late", "Total"]
        ],

        body: monthlyAttendance.length > 0

          ? monthlyAttendance.map((item) => [

              item.month,

              item.present,

              item.absent,

              item.late,

              item.total

            ])

          : [["No data", "-", "-", "-", "-"]]

      });

      // RECENT ATTENDANCE

      autoTable(doc, {

        startY: doc.lastAutoTable.finalY + 10,

        head: [
          ["Student", "Course", "Status", "Date"]
        ],

        body: recentAttendance.length > 0

          ? recentAttendance.map((record) => [

              getStudentName(record),

              getCourseName(record),

              record.status || "Unknown",

              formatDate(
                record.markedAt || record.createdAt
              )

            ])

          : [["No records", "-", "-", "-"]],

        styles: {
          fontSize: 8,
          cellPadding: 2
        },

        columnStyles: {

          0: { cellWidth: 45 },

          1: { cellWidth: 35 },

          2: { cellWidth: 25 },

          3: { cellWidth: 65 }

        }

      });

      doc.save(
        "CSTU_Admin_Dashboard_Report.pdf"
      );

    } catch (err) {

      console.error("PDF Export Error:", err);

      alert("PDF export failed.");

    }

  };

  // =====================================
  // EXCEL EXPORT
  // =====================================

  const exportExcel = () => {

    try {

      const workbook = XLSX.utils.book_new();

      // SUMMARY SHEET

      const summaryData = [

        ["CSTU Smart Attendance - Admin Report"],

        ["Generated", new Date().toLocaleString()],

        [],

        ["Statistics", "Value"],

        ["Total Students", statistics.totalStudents],

        ["Total Teachers", statistics.totalTeachers],

        ["Total Courses", statistics.totalCourses],

        ["Total Departments", statistics.totalDepartments],

        ["Total Attendance", statistics.totalAttendance],

        ["Present", statistics.present],

        ["Absent", statistics.absent],

        ["Late", statistics.late],

        [
          "Attendance Percentage",
          `${statistics.attendancePercentage.toFixed(2)}%`
        ],

        [],

        ["Today's Attendance", ""],

        ["Total Records", today.totalRecords],

        ["Present Records", today.present],

        [
          "Present Percentage",
          `${todayPercentage.toFixed(2)}%`
        ]

      ];

      const summarySheet =
        XLSX.utils.aoa_to_sheet(summaryData);

      XLSX.utils.book_append_sheet(
        workbook,
        summarySheet,
        "Summary"
      );

      // MONTHLY ATTENDANCE SHEET

      const monthlyData = monthlyAttendance.map((item) => ({

        Month: item.month,

        Present: item.present,

        Absent: item.absent,

        Late: item.late,

        Total: item.total

      }));

      const monthlySheet = XLSX.utils.json_to_sheet(

        monthlyData.length > 0
          ? monthlyData
          : [{ Message: "No monthly attendance data" }]

      );

      XLSX.utils.book_append_sheet(
        workbook,
        monthlySheet,
        "Monthly Attendance"
      );

      // RECENT ATTENDANCE SHEET

      const recentData = recentAttendance.map((record) => ({

        Student: getStudentName(record),

        Course: getCourseName(record),

        Status: record.status || "Unknown",

        Method:
          record.attendanceMethod ||
          record.method ||
          "N/A",

        Date: formatDate(
          record.markedAt || record.createdAt
        )

      }));

      const recentSheet = XLSX.utils.json_to_sheet(

        recentData.length > 0
          ? recentData
          : [{ Message: "No attendance records found" }]

      );

      XLSX.utils.book_append_sheet(
        workbook,
        recentSheet,
        "Recent Attendance"
      );

      XLSX.writeFile(
        workbook,
        "CSTU_Admin_Dashboard_Report.xlsx"
      );

    } catch (err) {

      console.error("Excel Export Error:", err);

      alert("Excel export failed.");

    }

  };

  // =====================================
  // INITIAL LOAD + AUTO REFRESH
  // =====================================

  useEffect(() => {

    fetchDashboard();

    const interval = setInterval(() => {

      fetchDashboard(true);

    }, 30000);

    return () => clearInterval(interval);

  }, [fetchDashboard]);

  // =====================================
  // LOGOUT
  // =====================================

  const handleLogout = () => {

    localStorage.removeItem("token");

    localStorage.removeItem("user");

    navigate("/login", {
      replace: true
    });

  };

  // =====================================
  // RENDER
  // =====================================

  return (

    <div className="admin-container">

      {/* MOBILE OVERLAY */}

      {sidebarOpen && (

        <div
          className="admin-overlay"
          onClick={() => setSidebarOpen(false)}
        />

      )}

      {/* SIDEBAR */}

      <aside
        className={`admin-sidebar ${
          sidebarOpen ? "open" : ""
        }`}
      >

        {/* LOGO */}

        <div className="admin-logo">

          <CSTULogo />

          <div className="admin-logo-text">

            <h2>CSTU</h2>

            <span>SMART ATTENDANCE</span>

          </div>

          <button
            className="sidebar-close"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
          >

            <X size={22} />

          </button>

        </div>

        <div className="sidebar-section-title">
          MAIN MENU
        </div>

        {/* NAVIGATION */}

        <nav className="admin-menu">

          {menuItems.map((item) => {

            const Icon = item.icon;

            return (

              <NavLink
                key={item.path}
                to={item.path}
                end={item.end}
                className={({ isActive }) =>
                  `admin-menu-item ${
                    isActive ? "active" : ""
                  }`
                }
                onClick={() => setSidebarOpen(false)}
              >

                <Icon size={19} />

                <span>{item.name}</span>

              </NavLink>

            );

          })}

        </nav>

        {/* SIDEBAR BOTTOM */}

        <div className="admin-sidebar-bottom">

          <div className="admin-profile">

            <div className="admin-avatar">

              {String(adminName).charAt(0).toUpperCase()}

            </div>

            <div className="admin-profile-info">

              <strong>{adminName}</strong>

              <span>Administrator</span>

            </div>

          </div>

          <button
            className="admin-logout"
            onClick={handleLogout}
          >

            <LogOut size={19} />

            <span>Logout</span>

          </button>

        </div>

      </aside>

      {/* MAIN CONTENT */}

      <main className="admin-main">

        {/* TOPBAR */}

        <header className="admin-topbar">

          <div className="admin-topbar-left">

            <button
              className="admin-menu-toggle"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar"
            >

              <Menu size={24} />

            </button>

            <div>

              <h1>Admin Dashboard</h1>

              <p>Welcome back, {adminName}</p>

            </div>

          </div>

          <div className="admin-topbar-right">

            {/* REFRESH */}

            <button
              className="admin-refresh-btn"
              onClick={() => fetchDashboard(true)}
              disabled={refreshing}
            >

              <RefreshCw
                size={17}
                className={
                  refreshing ? "refresh-spin" : ""
                }
              />

              {refreshing ? "Refreshing..." : "Refresh"}

            </button>

            {/* PDF */}

            <button
              className="admin-export-btn pdf"
              onClick={exportPDF}
              disabled={loading || !!error}
            >

              <FileText size={17} />

              PDF

            </button>

            {/* EXCEL */}

            <button
              className="admin-export-btn excel"
              onClick={exportExcel}
              disabled={loading || !!error}
            >

              <FileSpreadsheet size={17} />

              Excel

            </button>

            {/* NOTIFICATION */}

            <div className="admin-notification">

              <NotificationBell />

            </div>

          </div>

        </header>

        {/* CONTENT */}

        <div className="admin-content">

          {/* WELCOME */}

          <div className="admin-welcome">

            <div>

              <h2>Dashboard Overview</h2>

              <p>
                Monitor your university attendance management system.
              </p>

            </div>

            <div className="admin-live-status">

              <span></span>

              {error
                ? "Connection Error"
                : "Dashboard"}

            </div>

          </div>

          {/* ERROR */}

          {error && (

            <div className="admin-error">

              <p>{error}</p>

              <button
                onClick={() => fetchDashboard(true)}
              >

                Try Again

              </button>

            </div>

          )}

          {/* STATISTICS */}

          <div className="admin-stats-grid">

            <StatCard
              title="Total Students"
              value={statistics.totalStudents}
              icon={Users}
              color="blue"
              subtitle="Registered students"
              loading={loading}
            />

            <StatCard
              title="Total Teachers"
              value={statistics.totalTeachers}
              icon={GraduationCap}
              color="purple"
              subtitle="Registered teachers"
              loading={loading}
            />

            <StatCard
              title="Total Courses"
              value={statistics.totalCourses}
              icon={BookOpen}
              color="orange"
              subtitle="Available courses"
              loading={loading}
            />

            <StatCard
              title="Departments"
              value={statistics.totalDepartments}
              icon={Building2}
              color="green"
              subtitle="Active departments"
              loading={loading}
            />

          </div>

          {/* ATTENDANCE OVERVIEW */}

          <div className="admin-section-heading">

            <div>

              <h2>Attendance Overview</h2>

              <p>Overall attendance statistics</p>

            </div>

          </div>

          <div className="admin-attendance-grid">

            {/* PRESENT */}

            <div className="admin-attendance-card">

              <div className="attendance-card-icon green">

                <UserCheck size={23} />

              </div>

              <div>

                <span>Present</span>

                <h2>
                  {statistics.present.toLocaleString()}
                </h2>

              </div>

            </div>

            {/* ABSENT */}

            <div className="admin-attendance-card">

              <div className="attendance-card-icon red">

                <UserX size={23} />

              </div>

              <div>

                <span>Absent</span>

                <h2>
                  {statistics.absent.toLocaleString()}
                </h2>

              </div>

            </div>

            {/* LATE */}

            <div className="admin-attendance-card">

              <div className="attendance-card-icon orange">

                <Clock size={23} />

              </div>

              <div>

                <span>Late</span>

                <h2>
                  {statistics.late.toLocaleString()}
                </h2>

              </div>

            </div>

            {/* ATTENDANCE RATE */}

            <div className="admin-attendance-card">

              <div className="attendance-card-icon blue">

                <TrendingUp size={23} />

              </div>

              <div>

                <span>Attendance Rate</span>

                <h2>
                  {statistics.attendancePercentage.toFixed(2)}%
                </h2>

              </div>

            </div>

          </div>

          {/* CHART + TODAY */}

          <div className="admin-dashboard-middle">

            {/* MONTHLY CHART */}

            <div className="admin-panel admin-chart-panel">

              <div className="admin-panel-header">

                <div>

                  <h3>Monthly Attendance</h3>

                  <p>
                    Attendance overview for last 6 months
                  </p>

                </div>

                <Activity size={22} />

              </div>

              <div className="admin-chart-container">

                {monthlyAttendance.length > 0 ? (

                  <ResponsiveContainer
                    width="100%"
                    height={300}
                  >

                    <AreaChart data={monthlyAttendance}>

                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="#e5e7eb"
                      />

                      <XAxis
                        dataKey="month"
                        tick={{ fontSize: 11 }}
                      />

                      <YAxis
                        allowDecimals={false}
                        tick={{ fontSize: 11 }}
                      />

                      <Tooltip />

                      <Legend />

                      <Area
                        type="monotone"
                        dataKey="present"
                        name="Present"
                        stroke="#16a34a"
                        fill="#16a34a"
                        fillOpacity={0.15}
                      />

                      <Area
                        type="monotone"
                        dataKey="absent"
                        name="Absent"
                        stroke="#dc2626"
                        fill="#dc2626"
                        fillOpacity={0.10}
                      />

                      <Area
                        type="monotone"
                        dataKey="late"
                        name="Late"
                        stroke="#f59e0b"
                        fill="#f59e0b"
                        fillOpacity={0.10}
                      />

                    </AreaChart>

                  </ResponsiveContainer>

                ) : (

                  <div className="admin-empty-chart">

                    {loading
                      ? "Loading attendance data..."
                      : "No monthly attendance data available"}

                  </div>

                )}

              </div>

            </div>

            {/* TODAY SUMMARY */}

            <div className="admin-panel admin-today-panel">

              <div className="admin-panel-header">

                <div>

                  <h3>Today's Attendance</h3>

                  <p>Today's recorded attendance</p>

                </div>

                <CalendarDays size={22} />

              </div>

              <div className="today-total">

                <span>Total Records</span>

                <h1>
                  {today.totalRecords.toLocaleString()}
                </h1>

              </div>

              <div className="today-progress">

                <div className="today-progress-info">

                  <span>Present Records</span>

                  <strong>
                    {today.present.toLocaleString()}
                  </strong>

                </div>

                <div className="today-progress-bar">

                  <div
                    style={{
                      width: `${todayPercentage}%`
                    }}
                  />

                </div>

              </div>

              <div className="today-percentage">

                {todayPercentage.toFixed(1)}%

                <span>Present today</span>

              </div>

            </div>

          </div>

          {/* LOW ATTENDANCE QUICK ACCESS */}

          <div className="admin-low-attendance-panel">

            <div className="admin-low-attendance-info">

              <div className="admin-low-attendance-icon">

                <AlertTriangle size={25} />

              </div>

              <div>

                <h3>Low Attendance Alert</h3>

                <p>
                  Check students whose attendance is below 75%.
                </p>

              </div>

            </div>

            <button
              onClick={() => navigate("/admin/low-attendance")}
              className="admin-low-attendance-btn"
            >

              View Students

            </button>

          </div>

          {/* RECENT ATTENDANCE */}

          <div className="admin-panel admin-recent-panel">

            <div className="admin-panel-header">

              <div>

                <h3>Recent Attendance Records</h3>

                <p>Latest attendance activities</p>

              </div>

              <button
                className="admin-view-all"
                onClick={() => navigate("/admin/reports")}
              >

                View Reports

              </button>

            </div>

            <div className="admin-table-wrapper">

              <table className="admin-table">

                <thead>

                  <tr>

                    <th>Student</th>

                    <th>Course</th>

                    <th>Status</th>

                    <th>Date & Time</th>

                  </tr>

                </thead>

                <tbody>

                  {recentAttendance.length > 0 ? (

                    recentAttendance.map((record, index) => (

                      <tr key={record._id || index}>

                        <td>
                          {getStudentName(record)}
                        </td>

                        <td>
                          {getCourseName(record)}
                        </td>

                        <td>

                          <span
                            className={`attendance-status ${String(
                              record.status || ""
                            ).toLowerCase()}`}
                          >

                            {record.status || "Unknown"}

                          </span>

                        </td>

                        <td>

                          {formatDate(
                            record.markedAt || record.createdAt
                          )}

                        </td>

                      </tr>

                    ))

                  ) : (

                    <tr>

                      <td
                        colSpan="4"
                        className="admin-no-records"
                      >

                        {loading
                          ? "Loading records..."
                          : "No attendance records found"}

                      </td>

                    </tr>

                  )}

                </tbody>

              </table>

            </div>

          </div>

          {/* FOOTER */}

          <footer className="admin-footer">

            <p>

              © {new Date().getFullYear()} CSTU Smart Attendance
              Management System. All rights reserved.

            </p>

            <span>

              System Status:{" "}

              <strong>
                {error ? "Disconnected" : "Connected"}
              </strong>

            </span>

          </footer>

        </div>

      </main>

    </div>

  );

}

export default AdminDashboard;
