import React, { useEffect, useState } from "react";
import api from "../services/api";

import {
  BookOpen,
  Users,
  CalendarDays,
  CheckCircle,
  XCircle,
  TrendingUp,
  RefreshCw,
  Search,
  FileText,
  FileSpreadsheet,
  Printer
} from "lucide-react";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";

import "./TeacherAttendanceReport.css";

function TeacherAttendanceReport() {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [filters, setFilters] = useState({
    courseId: "",
    startDate: "",
    endDate: ""
  });

  const [activeTab, setActiveTab] = useState("courses");

  // ========================================
  // LOAD REPORT
  // ========================================

  const loadReport = async (customFilters = filters) => {
    try {
      setLoading(true);
      setError("");

      const params = {};

      if (customFilters.courseId) {
        params.courseId = customFilters.courseId;
      }

      if (customFilters.startDate) {
        params.startDate = customFilters.startDate;
      }

      if (customFilters.endDate) {
        params.endDate = customFilters.endDate;
      }

      const response = await api.get(
        "/teachers/attendance-report",
        { params }
      );

      setReport(response.data);
    } catch (err) {
      console.error("Attendance report error:", err);

      setError(
        err.response?.data?.message ||
        "Failed to load attendance report."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReport();
  }, []);

  // ========================================
  // FILTERS
  // ========================================

  const handleFilter = () => {
    loadReport(filters);
  };

  const resetFilters = () => {
    const emptyFilters = {
      courseId: "",
      startDate: "",
      endDate: ""
    };

    setFilters(emptyFilters);
    loadReport(emptyFilters);
  };

  // ========================================
  // REPORT DATA
  // ========================================

  const overview = report?.overview || {};

  const courseReports = report?.courseReports || [];
  const studentReports = report?.studentReports || [];
  const sessionReports = report?.sessionReports || [];

  const percentage = Number(
    overview.attendancePercentage || 0
  );

  // ========================================
  // HELPER FUNCTIONS
  // ========================================

  const getStudentName = (student) => {
    return (
      student?.fullName ||
      student?.name ||
      student?.email ||
      "Unknown Student"
    );
  };

  const getCourseName = (course) => {
    if (typeof course === "string") return course;

    return (
      course?.courseName ||
      course?.name ||
      "Course"
    );
  };

  const getPercentageClass = (value) => {
    const number = Number(value || 0);

    if (number >= 75) return "report-good";
    if (number >= 50) return "report-average";

    return "report-low";
  };

  // ========================================
  // EXPORT DATA HELPERS
  // ========================================

  const getCourseRows = () => {
    return courseReports.map((item) => [
      item.courseCode || item.course?.courseCode || "N/A",
      getCourseName(item.course || item.courseName),
      item.totalStudents ?? 0,
      item.totalSessions ?? 0,
      item.present ?? 0,
      item.absent ?? 0,
      `${Number(item.attendancePercentage || 0).toFixed(2)}%`
    ]);
  };

  const getStudentRows = () => {
    return studentReports.map((item) => [
      getStudentName(item),
      item.studentId || "N/A",
      item.email || "N/A",
      item.courses?.length ?? 0,
      item.totalClasses ?? 0,
      item.present ?? 0,
      item.absent ?? 0,
      `${Number(item.attendancePercentage || 0).toFixed(2)}%`
    ]);
  };

  const getSessionRows = () => {
    return sessionReports.map((item) => [
      item.sessionTitle || "N/A",
      item.courseCode || "N/A",
      item.createdAt
        ? new Date(item.createdAt).toLocaleDateString()
        : "N/A",
      item.totalStudents ?? 0,
      item.present ?? 0,
      item.absent ?? 0,
      `${Number(item.attendancePercentage || 0).toFixed(2)}%`
    ]);
  };

  // ========================================
  // EXPORT EXCEL
  // ========================================

  const exportExcel = () => {
    try {
      if (!report) {
        alert("No report data available.");
        return;
      }

      const workbook = XLSX.utils.book_new();

      // OVERVIEW SHEET

      const overviewData = [
        ["CSTU SMART ATTENDANCE SYSTEM"],
        ["TEACHER ATTENDANCE REPORT"],
        [],
        ["Total Courses", overview.totalCourses ?? 0],
        ["Total Students", overview.totalStudents ?? 0],
        ["Total Sessions", overview.totalSessions ?? 0],
        ["Present", overview.present ?? 0],
        ["Absent", overview.absent ?? 0],
        [
          "Attendance Percentage",
          `${percentage.toFixed(2)}%`
        ]
      ];

      XLSX.utils.book_append_sheet(
        workbook,
        XLSX.utils.aoa_to_sheet(overviewData),
        "Overview"
      );

      // COURSE SHEET

      const courseData = [
        [
          "Course Code",
          "Course Name",
          "Students",
          "Sessions",
          "Present",
          "Absent",
          "Attendance %"
        ],
        ...getCourseRows()
      ];

      XLSX.utils.book_append_sheet(
        workbook,
        XLSX.utils.aoa_to_sheet(courseData),
        "Course Report"
      );

      // STUDENT SHEET

      const studentData = [
        [
          "Student Name",
          "Student ID",
          "Email",
          "Courses",
          "Total Classes",
          "Present",
          "Absent",
          "Attendance %"
        ],
        ...getStudentRows()
      ];

      XLSX.utils.book_append_sheet(
        workbook,
        XLSX.utils.aoa_to_sheet(studentData),
        "Student Report"
      );

      // SESSION SHEET

      const sessionData = [
        [
          "Session Title",
          "Course Code",
          "Date",
          "Students",
          "Present",
          "Absent",
          "Attendance %"
        ],
        ...getSessionRows()
      ];

      XLSX.utils.book_append_sheet(
        workbook,
        XLSX.utils.aoa_to_sheet(sessionData),
        "Session Report"
      );

      const date = new Date().toISOString().slice(0, 10);

      XLSX.writeFile(
        workbook,
        `CSTU_Attendance_Report_${date}.xlsx`
      );

    } catch (error) {
      console.error("Excel export error:", error);
      alert("Unable to export Excel report.");
    }
  };

  // ========================================
  // EXPORT PDF
  // ========================================

  const exportPDF = () => {
    try {
      if (!report) {
        alert("No report data available.");
        return;
      }

      const doc = new jsPDF("landscape");

      const date = new Date().toLocaleString();

      // HEADER

      doc.setFontSize(18);
      doc.text("CSTU SMART ATTENDANCE SYSTEM", 14, 18);

      doc.setFontSize(13);
      doc.text("Teacher Attendance Report", 14, 27);

      doc.setFontSize(10);

      doc.text(`Generated: ${date}`, 14, 35);

      doc.text(
        `Total Courses: ${overview.totalCourses ?? 0}`,
        14,
        44
      );

      doc.text(
        `Total Students: ${overview.totalStudents ?? 0}`,
        85,
        44
      );

      doc.text(
        `Total Sessions: ${overview.totalSessions ?? 0}`,
        165,
        44
      );

      doc.text(
        `Present: ${overview.present ?? 0}`,
        14,
        52
      );

      doc.text(
        `Absent: ${overview.absent ?? 0}`,
        85,
        52
      );

      doc.text(
        `Attendance: ${percentage.toFixed(2)}%`,
        165,
        52
      );

      // COURSE REPORT

      autoTable(doc, {
        startY: 62,

        head: [[
          "Course Code",
          "Course Name",
          "Students",
          "Sessions",
          "Present",
          "Absent",
          "Attendance %"
        ]],

        body: getCourseRows(),

        theme: "grid",

        styles: {
          fontSize: 8,
          cellPadding: 3
        },

        headStyles: {
          fillColor: [37, 99, 235]
        },

        didDrawPage: () => {
          doc.setFontSize(9);
          doc.text(
            "CSTU Smart Attendance System",
            14,
            doc.internal.pageSize.height - 8
          );
        }
      });

      // STUDENT REPORT

      doc.addPage("landscape");

      doc.setFontSize(15);
      doc.text("Student-wise Attendance Report", 14, 18);

      autoTable(doc, {
        startY: 25,

        head: [[
          "Student Name",
          "Student ID",
          "Email",
          "Courses",
          "Total Classes",
          "Present",
          "Absent",
          "Attendance %"
        ]],

        body: getStudentRows(),

        theme: "grid",

        styles: {
          fontSize: 7,
          cellPadding: 2
        },

        headStyles: {
          fillColor: [22, 163, 74]
        }
      });

      // SESSION REPORT

      doc.addPage("landscape");

      doc.setFontSize(15);
      doc.text("Session-wise Attendance Report", 14, 18);

      autoTable(doc, {
        startY: 25,

        head: [[
          "Session Title",
          "Course Code",
          "Date",
          "Students",
          "Present",
          "Absent",
          "Attendance %"
        ]],

        body: getSessionRows(),

        theme: "grid",

        styles: {
          fontSize: 8,
          cellPadding: 3
        },

        headStyles: {
          fillColor: [124, 58, 237]
        }
      });

      doc.save(
        `CSTU_Attendance_Report_${new Date()
          .toISOString()
          .slice(0, 10)}.pdf`
      );

    } catch (error) {
      console.error("PDF export error:", error);
      alert("Unable to export PDF report.");
    }
  };

  // ========================================
  // PRINT REPORT
  // ========================================

  const printReport = () => {
    window.print();
  };

  // ========================================
  // LOADING SCREEN
  // ========================================

  if (loading && !report) {
    return (
      <div className="attendance-report-loading">
        <RefreshCw className="report-spin" size={30} />
        <p>Loading attendance report...</p>
      </div>
    );
  }

  // ========================================
  // MAIN UI
  // ========================================

  return (
    <div className="teacher-attendance-report">

      {/* HEADER */}

      <div className="report-header">

        <div>
          <h1>Attendance Report</h1>

          <p>
            View course-wise, student-wise and session-wise
            attendance statistics.
          </p>
        </div>

        <button
          className="report-refresh-btn"
          onClick={() => loadReport()}
          disabled={loading}
        >
          <RefreshCw
            size={17}
            className={loading ? "report-spin" : ""}
          />
          Refresh
        </button>

      </div>

      {/* EXPORT BUTTONS */}

      <div className="report-export-actions">

        <button
          type="button"
          className="report-export-btn pdf"
          onClick={exportPDF}
          disabled={loading || !report}
        >
          <FileText size={17} />
          Download PDF
        </button>

        <button
          type="button"
          className="report-export-btn excel"
          onClick={exportExcel}
          disabled={loading || !report}
        >
          <FileSpreadsheet size={17} />
          Download Excel
        </button>

        <button
          type="button"
          className="report-export-btn print"
          onClick={printReport}
          disabled={loading || !report}
        >
          <Printer size={17} />
          Print Report
        </button>

      </div>

      {/* ERROR */}

      {error && (
        <div className="report-error">
          {error}
        </div>
      )}

      {/* FILTERS */}

      <div className="report-filter-card">

        <div className="report-filter-title">
          <Search size={20} />
          <h3>Filter Attendance</h3>
        </div>

        <div className="report-filter-grid">

          <div>
            <label>Course</label>

            <select
              value={filters.courseId}
              onChange={(e) =>
                setFilters({
                  ...filters,
                  courseId: e.target.value
                })
              }
            >
              <option value="">All Courses</option>

              {courseReports.map((course, index) => (
                <option
                  key={course.courseId || course._id || index}
                  value={course.courseId || course._id}
                >
                  {course.courseCode || "Course"} -{" "}
                  {getCourseName(course.course || course.courseName)}
                </option>
              ))}

            </select>
          </div>

          <div>
            <label>Start Date</label>

            <input
              type="date"
              value={filters.startDate}
              onChange={(e) =>
                setFilters({
                  ...filters,
                  startDate: e.target.value
                })
              }
            />
          </div>

          <div>
            <label>End Date</label>

            <input
              type="date"
              value={filters.endDate}
              onChange={(e) =>
                setFilters({
                  ...filters,
                  endDate: e.target.value
                })
              }
            />
          </div>

        </div>

        <div className="report-filter-actions">

          <button
            className="report-apply-btn"
            onClick={handleFilter}
            disabled={loading}
          >
            Apply Filter
          </button>

          <button
            className="report-reset-btn"
            onClick={resetFilters}
            disabled={loading}
          >
            Reset
          </button>

        </div>

      </div>

      {/* OVERVIEW */}

      <div className="report-section-title">
        <h2>Attendance Overview</h2>
      </div>

      <div className="report-overview-grid">

        <div className="report-stat-card">
          <div className="report-stat-icon blue">
            <BookOpen size={23} />
          </div>

          <div>
            <p>Total Courses</p>
            <h2>{overview.totalCourses || 0}</h2>
          </div>
        </div>

        <div className="report-stat-card">
          <div className="report-stat-icon purple">
            <Users size={23} />
          </div>

          <div>
            <p>Total Students</p>
            <h2>{overview.totalStudents || 0}</h2>
          </div>
        </div>

        <div className="report-stat-card">
          <div className="report-stat-icon orange">
            <CalendarDays size={23} />
          </div>

          <div>
            <p>Total Sessions</p>
            <h2>{overview.totalSessions || 0}</h2>
          </div>
        </div>

        <div className="report-stat-card">
          <div className="report-stat-icon green">
            <CheckCircle size={23} />
          </div>

          <div>
            <p>Present</p>
            <h2>{overview.present || 0}</h2>
          </div>
        </div>

        <div className="report-stat-card">
          <div className="report-stat-icon red">
            <XCircle size={23} />
          </div>

          <div>
            <p>Absent</p>
            <h2>{overview.absent || 0}</h2>
          </div>
        </div>

        <div className="report-stat-card">
          <div className="report-stat-icon teal">
            <TrendingUp size={23} />
          </div>

          <div>
            <p>Attendance Rate</p>
            <h2>{percentage.toFixed(2)}%</h2>
          </div>
        </div>

      </div>

      {/* ATTENDANCE PROGRESS */}

      <div className="report-progress-card">

        <div className="report-progress-heading">
          <h3>Overall Attendance Percentage</h3>
          <strong>{percentage.toFixed(2)}%</strong>
        </div>

        <div className="report-progress-track">

          <div
            className="report-progress-fill"
            style={{
              width: `${Math.min(100, Math.max(0, percentage))}%`
            }}
          />

        </div>

      </div>

      {/* REPORT TABS */}

      <div className="report-tabs">

        <button
          className={activeTab === "courses" ? "active" : ""}
          onClick={() => setActiveTab("courses")}
        >
          Course-wise Report
        </button>

        <button
          className={activeTab === "students" ? "active" : ""}
          onClick={() => setActiveTab("students")}
        >
          Student-wise Report
        </button>

        <button
          className={activeTab === "sessions" ? "active" : ""}
          onClick={() => setActiveTab("sessions")}
        >
          Session-wise Report
        </button>

      </div>

      {/* COURSE REPORT */}

      {activeTab === "courses" && (
        <div className="report-table-card">

          <div className="report-table-heading">
            <h3>
              <BookOpen size={19} />
              Course-wise Attendance
            </h3>
          </div>

          <div className="report-table-wrapper">

            <table>
              <thead>
                <tr>
                  <th>Course</th>
                  <th>Students</th>
                  <th>Sessions</th>
                  <th>Present</th>
                  <th>Absent</th>
                  <th>Percentage</th>
                </tr>
              </thead>

              <tbody>

                {courseReports.length > 0 ? (
                  courseReports.map((course, index) => (

                    <tr key={course.courseId || index}>

                      <td>
                        <strong>
                          {course.courseCode || "N/A"}
                        </strong>

                        <small>
                          {getCourseName(course.course || course.courseName)}
                        </small>
                      </td>

                      <td>{course.totalStudents || 0}</td>

                      <td>{course.totalSessions || 0}</td>

                      <td className="present-text">
                        {course.present || 0}
                      </td>

                      <td className="absent-text">
                        {course.absent || 0}
                      </td>

                      <td>
                        <span
                          className={`report-badge ${getPercentageClass(
                            course.attendancePercentage
                          )}`}
                        >
                          {Number(
                            course.attendancePercentage || 0
                          ).toFixed(2)}%
                        </span>
                      </td>

                    </tr>

                  ))
                ) : (
                  <tr>
                    <td colSpan="6" className="report-empty">
                      No course report available.
                    </td>
                  </tr>
                )}

              </tbody>
            </table>

          </div>
        </div>
      )}

      {/* STUDENT REPORT */}

      {activeTab === "students" && (
        <div className="report-table-card">

          <div className="report-table-heading">
            <h3>
              <Users size={19} />
              Student-wise Attendance
            </h3>
          </div>

          <div className="report-table-wrapper">

            <table>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Student ID</th>
                  <th>Courses</th>
                  <th>Total Classes</th>
                  <th>Present</th>
                  <th>Absent</th>
                  <th>Percentage</th>
                </tr>
              </thead>

              <tbody>

                {studentReports.length > 0 ? (
                  studentReports.map((student, index) => (

                    <tr key={student.studentId || index}>

                      <td>
                        <strong>
                          {getStudentName(student)}
                        </strong>

                        <small>
                          {student.email || ""}
                        </small>
                      </td>

                      <td>{student.studentId || "N/A"}</td>

                      <td>
                        {student.courses?.length || 0}
                      </td>

                      <td>{student.totalClasses || 0}</td>

                      <td className="present-text">
                        {student.present || 0}
                      </td>

                      <td className="absent-text">
                        {student.absent || 0}
                      </td>

                      <td>
                        <span
                          className={`report-badge ${getPercentageClass(
                            student.attendancePercentage
                          )}`}
                        >
                          {Number(
                            student.attendancePercentage || 0
                          ).toFixed(2)}%
                        </span>
                      </td>

                    </tr>

                  ))
                ) : (
                  <tr>
                    <td colSpan="7" className="report-empty">
                      No student report available.
                    </td>
                  </tr>
                )}

              </tbody>
            </table>

          </div>
        </div>
      )}

      {/* SESSION REPORT */}

      {activeTab === "sessions" && (
        <div className="report-table-card">

          <div className="report-table-heading">
            <h3>
              <FileText size={19} />
              Session-wise Attendance
            </h3>
          </div>

          <div className="report-table-wrapper">

            <table>
              <thead>
                <tr>
                  <th>Session</th>
                  <th>Course</th>
                  <th>Date</th>
                  <th>Students</th>
                  <th>Present</th>
                  <th>Absent</th>
                  <th>Percentage</th>
                </tr>
              </thead>

              <tbody>

                {sessionReports.length > 0 ? (
                  sessionReports.map((session, index) => (

                    <tr key={session.sessionId || index}>

                      <td>
                        <strong>
                          {session.sessionTitle || "Class Session"}
                        </strong>
                      </td>

                      <td>
                        {session.courseCode || "N/A"}
                      </td>

                      <td>
                        {session.createdAt
                          ? new Date(
                              session.createdAt
                            ).toLocaleDateString()
                          : "N/A"}
                      </td>

                      <td>{session.totalStudents || 0}</td>

                      <td className="present-text">
                        {session.present || 0}
                      </td>

                      <td className="absent-text">
                        {session.absent || 0}
                      </td>

                      <td>
                        <span
                          className={`report-badge ${getPercentageClass(
                            session.attendancePercentage
                          )}`}
                        >
                          {Number(
                            session.attendancePercentage || 0
                          ).toFixed(2)}%
                        </span>
                      </td>

                    </tr>

                  ))
                ) : (
                  <tr>
                    <td colSpan="7" className="report-empty">
                      No session report available.
                    </td>
                  </tr>
                )}

              </tbody>
            </table>

          </div>
        </div>
      )}

      {/* FOOTER */}

      <div className="report-footer">
        CSTU Smart Attendance System
      </div>

    </div>
  );
}

export default TeacherAttendanceReport;