import React, {
  useCallback,
  useEffect,
  useState
} from "react";

import api from "../services/api";

import {
  Users,
  CheckCircle,
  XCircle,
  TrendingUp,
  RefreshCw,
  BookOpen,
  CalendarDays,
  AlertCircle,
  Clock,
  Download,
  FileSpreadsheet,
  FileText
} from "lucide-react";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";

import "./StudentAttendanceAnalytics.css";

function StudentAttendanceAnalytics() {

  const [analytics, setAnalytics] = useState(null);
  const [history, setHistory] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  // =====================================
  // FETCH ANALYTICS
  // =====================================

  const fetchAnalytics = useCallback(async (isRefresh = false) => {
    try {

      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      const results = await Promise.allSettled([

        api.get("/qr-attendance/student/analytics"),

        api.get("/qr-attendance/student/history?limit=100")

      ]);

      // ANALYTICS RESPONSE

      if (results[0].status === "fulfilled") {

        const data = results[0].value.data;

        if (!data?.success) {
          throw new Error(
            data?.message || "Unable to load analytics."
          );
        }

        setAnalytics(data);

      } else {

        throw results[0].reason;

      }

      // HISTORY RESPONSE

      if (results[1].status === "fulfilled") {

        const data = results[1].value.data;

        setHistory(
          Array.isArray(data?.records)
            ? data.records
            : []
        );

      } else {

        console.error(
          "Attendance History Error:",
          results[1].reason
        );

        setHistory([]);

      }

    } catch (err) {

      console.error("Attendance Analytics Error:", err);

      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to load attendance analytics."
      );

    } finally {

      setLoading(false);
      setRefreshing(false);

    }

  }, []);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  // =====================================
  // FORMAT DATE
  // =====================================

  const formatDate = (date) => {

    if (!date) return "N/A";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return "N/A";
    }

    return parsedDate.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric"
    });

  };

  // =====================================
  // SAFE PERCENTAGE
  // =====================================

  const getPercentage = (value) => {

    const percentage = Number(value);

    if (!Number.isFinite(percentage)) {
      return 0;
    }

    return Math.min(
      100,
      Math.max(0, percentage)
    );

  };

  // =====================================
  // CSV ESCAPE
  // =====================================

  const escapeCSV = (value) => {

    return `"${String(value ?? "").replace(/"/g, '""')}"`;

  };

  // =====================================
  // PREPARE HISTORY DATA
  // =====================================

  const getHistoryRows = () => {

    return history.map((record) => ({

      "Course Code":
        record.session?.course?.courseCode || "N/A",

      "Course Name":
        record.session?.course?.courseName || "N/A",

      "Session":
        record.session?.sessionTitle || "Class Session",

      "Attendance Date":
        formatDate(record.markedAt || record.session?.createdAt),

      "Status":
        record.status || "Present",

      "Method":
        record.method || "QR"

    }));

  };

  // =====================================
  // EXPORT CSV
  // =====================================

  const exportCSV = () => {

    if (!history.length) {
      alert("No attendance records available.");
      return;
    }

    const rows = [
      Object.keys(getHistoryRows()[0]),

      ...getHistoryRows().map(item =>
        Object.values(item)
      )

    ];

    const csvContent = rows
      .map(row =>
        row.map(escapeCSV).join(",")
      )
      .join("\r\n");

    const blob = new Blob(
      ["\uFEFF" + csvContent],
      {
        type: "text/csv;charset=utf-8;"
      }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;
    link.download = "CSTU_Attendance_Report.csv";

    document.body.appendChild(link);

    link.click();

    document.body.removeChild(link);

    URL.revokeObjectURL(url);

  };

  // =====================================
  // EXPORT EXCEL
  // =====================================

  const exportExcel = () => {

    if (!analytics) {
      alert("Analytics data is not available.");
      return;
    }

    try {

      const student = analytics.student || {};
      const overview = analytics.overview || {};

      const workbook = XLSX.utils.book_new();

      // SHEET 1: STUDENT SUMMARY

      const summaryData = [

        ["CSTU STUDENT ATTENDANCE REPORT"],
        [],

        ["Student Name", student.name || "N/A"],
        ["Student ID", student.studentId || "N/A"],
        ["Department", student.department || "N/A"],
        ["Batch", student.batch || "N/A"],
        ["Semester", student.semester || "N/A"],

        [],

        ["Attendance Summary", "Value"],

        ["Total Classes", overview.totalClasses || 0],
        ["Present", overview.present || 0],
        ["Absent", overview.absent || 0],
        ["Late", overview.late || 0],
        ["Attendance Percentage", `${overview.percentage || 0}%`]

      ];

      const summarySheet = XLSX.utils.aoa_to_sheet(summaryData);

      summarySheet["!cols"] = [
        { wch: 28 },
        { wch: 25 }
      ];

      XLSX.utils.book_append_sheet(
        workbook,
        summarySheet,
        "Summary"
      );

      // SHEET 2: COURSE ANALYTICS

      const courseRows = (analytics.courses || []).map(course => ({

        "Course Code": course.courseCode || "N/A",

        "Course Name": course.courseName || "N/A",

        "Total Classes": course.totalClasses || 0,

        "Present": course.present || 0,

        "Absent": course.absent || 0,

        "Attendance Percentage": `${course.percentage || 0}%`

      }));

      const courseSheet = XLSX.utils.json_to_sheet(
        courseRows.length
          ? courseRows
          : [{
              Message: "No course data available"
            }]
      );

      courseSheet["!cols"] = [
        { wch: 18 },
        { wch: 30 },
        { wch: 15 },
        { wch: 12 },
        { wch: 12 },
        { wch: 24 }
      ];

      XLSX.utils.book_append_sheet(
        workbook,
        courseSheet,
        "Course Analytics"
      );

      // SHEET 3: MONTHLY ANALYTICS

      const monthlyRows = (analytics.monthly || []).map(item => ({

        "Month": item.month || "N/A",

        "Year": item.year || "N/A",

        "Total Classes": item.totalClasses || 0,

        "Present": item.present || 0,

        "Absent": item.absent || 0,

        "Percentage": `${item.percentage || 0}%`

      }));

      const monthlySheet = XLSX.utils.json_to_sheet(
        monthlyRows.length
          ? monthlyRows
          : [{
              Message: "No monthly data available"
            }]
      );

      XLSX.utils.book_append_sheet(
        workbook,
        monthlySheet,
        "Monthly Analytics"
      );

      // SHEET 4: ATTENDANCE HISTORY

      const historyRows = getHistoryRows();

      const historySheet = XLSX.utils.json_to_sheet(
        historyRows.length
          ? historyRows
          : [{
              Message: "No attendance history available"
            }]
      );

      historySheet["!cols"] = [
        { wch: 18 },
        { wch: 30 },
        { wch: 22 },
        { wch: 20 },
        { wch: 15 },
        { wch: 12 }
      ];

      XLSX.utils.book_append_sheet(
        workbook,
        historySheet,
        "Attendance History"
      );

      XLSX.writeFile(
        workbook,
        "CSTU_Student_Attendance_Report.xlsx"
      );

    } catch (error) {

      console.error("Excel Export Error:", error);

      alert("Failed to export Excel report.");

    }

  };

  // =====================================
  // EXPORT PDF
  // =====================================

  const exportPDF = () => {

    if (!analytics) {
      alert("Analytics data is not available.");
      return;
    }

    try {

      const doc = new jsPDF();

      const student = analytics.student || {};
      const overview = analytics.overview || {};

      // TITLE

      doc.setFontSize(18);

      doc.text(
        "CSTU STUDENT ATTENDANCE REPORT",
        14,
        20
      );

      doc.setFontSize(10);

      doc.text(
        "Chandpur Science and Technology University",
        14,
        28
      );

      // STUDENT INFORMATION

      autoTable(doc, {

        startY: 36,

        head: [
          ["Student Information", "Details"]
        ],

        body: [

          ["Student Name", student.name || "N/A"],

          ["Student ID", student.studentId || "N/A"],

          ["Department", student.department || "N/A"],

          ["Batch", student.batch || "N/A"],

          ["Semester", student.semester || "N/A"]

        ],

        theme: "grid",

        styles: {
          fontSize: 9
        }

      });

      // ATTENDANCE SUMMARY

      autoTable(doc, {

        startY: doc.lastAutoTable.finalY + 10,

        head: [
          ["Attendance Summary", "Value"]
        ],

        body: [

          ["Total Classes", overview.totalClasses || 0],

          ["Present", overview.present || 0],

          ["Absent", overview.absent || 0],

          ["Late", overview.late || 0],

          [
            "Attendance Percentage",
            `${overview.percentage || 0}%`
          ]

        ],

        theme: "grid",

        styles: {
          fontSize: 9
        }

      });

      // COURSE ANALYTICS

      const courseRows = (analytics.courses || []).map(course => [

        course.courseCode || "N/A",

        course.courseName || "N/A",

        course.totalClasses || 0,

        course.present || 0,

        course.absent || 0,

        `${course.percentage || 0}%`

      ]);

      doc.addPage();

      doc.setFontSize(15);

      doc.text(
        "Course-wise Attendance",
        14,
        20
      );

      autoTable(doc, {

        startY: 28,

        head: [[
          "Code",
          "Course",
          "Total",
          "Present",
          "Absent",
          "Percentage"
        ]],

        body: courseRows.length
          ? courseRows
          : [["-", "No course data", "-", "-", "-", "-"]],

        theme: "striped",

        styles: {
          fontSize: 8
        }

      });

      // MONTHLY ANALYTICS

      doc.setFontSize(15);

      doc.text(
        "Monthly Attendance",
        14,
        doc.lastAutoTable.finalY + 15
      );

      const monthlyRows = (analytics.monthly || []).map(item => [

        item.month || "N/A",

        item.year || "N/A",

        item.totalClasses || 0,

        item.present || 0,

        item.absent || 0,

        `${item.percentage || 0}%`

      ]);

      autoTable(doc, {

        startY: doc.lastAutoTable.finalY + 20,

        head: [[
          "Month",
          "Year",
          "Total",
          "Present",
          "Absent",
          "Percentage"
        ]],

        body: monthlyRows.length
          ? monthlyRows
          : [["-", "-", "-", "-", "-", "-"]],

        theme: "grid",

        styles: {
          fontSize: 8
        }

      });

      // ATTENDANCE HISTORY

      doc.addPage();

      doc.setFontSize(15);

      doc.text(
        "Attendance History",
        14,
        20
      );

      const historyRows = getHistoryRows().map(item => [

        item["Course Code"],

        item["Course Name"],

        item["Session"],

        item["Attendance Date"],

        item["Status"],

        item["Method"]

      ]);

      autoTable(doc, {

        startY: 28,

        head: [[
          "Code",
          "Course",
          "Session",
          "Date",
          "Status",
          "Method"
        ]],

        body: historyRows.length
          ? historyRows
          : [["-", "-", "No records", "-", "-", "-"]],

        theme: "striped",

        styles: {
          fontSize: 7,
          overflow: "linebreak"
        },

        columnStyles: {
          1: {
            cellWidth: 35
          },

          2: {
            cellWidth: 30
          }
        }

      });

      // PAGE NUMBER

      const pageCount = doc.internal.getNumberOfPages();

      for (let i = 1; i <= pageCount; i++) {

        doc.setPage(i);

        doc.setFontSize(8);

        doc.text(
          `Page ${i} of ${pageCount}`,
          190,
          285,
          {
            align: "right"
          }
        );

      }

      doc.save(
        "CSTU_Student_Attendance_Report.pdf"
      );

    } catch (error) {

      console.error("PDF Export Error:", error);

      alert("Failed to export PDF report.");

    }

  };

  // =====================================
  // LOADING
  // =====================================

  if (loading) {

    return (

      <div className="attendance-analytics-loading">

        <RefreshCw
          className="analytics-spinner"
          size={35}
        />

        <h3>Loading Attendance Analytics...</h3>

        <p>
          Please wait while we prepare your attendance report.
        </p>

      </div>

    );

  }

  // =====================================
  // ERROR
  // =====================================

  if (error && !analytics) {

    return (

      <div className="attendance-analytics-error">

        <AlertCircle size={40} />

        <h3>Something Went Wrong</h3>

        <p>{error}</p>

        <button
          type="button"
          onClick={() => fetchAnalytics()}
        >

          <RefreshCw size={17} />

          Try Again

        </button>

      </div>

    );

  }

  // =====================================
  // ANALYTICS DATA
  // =====================================

  const student = analytics?.student || {};

  const overview = analytics?.overview || {};

  const courses = Array.isArray(analytics?.courses)
    ? analytics.courses
    : [];

  const monthly = Array.isArray(analytics?.monthly)
    ? analytics.monthly
    : [];

  const percentage = getPercentage(
    overview.percentage
  );

  const totalClasses = Number(
    overview.totalClasses
  ) || 0;

  const present = Number(
    overview.present
  ) || 0;

  const absent = Number(
    overview.absent
  ) || 0;

  const late = Number(
    overview.late
  ) || 0;

  // =====================================
  // MAIN UI
  // =====================================

  return (

    <div className="attendance-analytics-page">

      {/* HEADER */}

      <div className="analytics-page-header">

        <div>

          <h1>Attendance Analytics</h1>

          <p>
            Track your attendance performance and academic progress.
          </p>

        </div>

        <button
          type="button"
          className="analytics-refresh-btn"
          onClick={() => fetchAnalytics(true)}
          disabled={refreshing}
        >

          <RefreshCw
            size={17}
            className={refreshing ? "analytics-spinner" : ""}
          />

          {refreshing
            ? "Refreshing..."
            : "Refresh Report"}

        </button>

      </div>

      {/* ERROR */}

      {error && analytics && (

        <div className="analytics-inline-error">

          <AlertCircle size={18} />

          <span>{error}</span>

        </div>

      )}

      {/* STUDENT PROFILE */}

      <div className="analytics-student-card">

        <div className="analytics-student-avatar">

          {student.name?.charAt(0)?.toUpperCase() || "S"}

        </div>

        <div className="analytics-student-info">

          <h2>{student.name || "Student"}</h2>

          <p>
            Student ID: {student.studentId || "N/A"}
          </p>

          <p>
            {student.department || "Department"}
            {" | "}
            Batch: {student.batch || "N/A"}
            {" | "}
            Semester: {student.semester || "N/A"}
          </p>

        </div>

        <div className="analytics-overall-badge">

          <span>Overall Attendance</span>

          <strong>
            {percentage.toFixed(1)}%
          </strong>

        </div>

      </div>

      {/* OVERVIEW CARDS */}

      <div className="analytics-stats-grid">

        <div className="analytics-stat-card blue">

          <div className="analytics-stat-icon">
            <Users size={23} />
          </div>

          <div>
            <p>Total Classes</p>
            <h2>{totalClasses}</h2>
          </div>

        </div>

        <div className="analytics-stat-card green">

          <div className="analytics-stat-icon">
            <CheckCircle size={23} />
          </div>

          <div>
            <p>Present Classes</p>
            <h2>{present}</h2>
          </div>

        </div>

        <div className="analytics-stat-card red">

          <div className="analytics-stat-icon">
            <XCircle size={23} />
          </div>

          <div>
            <p>Absent Classes</p>
            <h2>{absent}</h2>
          </div>

        </div>

        <div className="analytics-stat-card purple">

          <div className="analytics-stat-icon">
            <TrendingUp size={23} />
          </div>

          <div>
            <p>Attendance Rate</p>
            <h2>{percentage.toFixed(1)}%</h2>
          </div>

        </div>

      </div>

      {/* OVERALL PROGRESS */}

      <div className="analytics-panel">

        <div className="analytics-panel-heading">

          <div>

            <h2>Overall Attendance Progress</h2>

            <p>
              Your overall attendance performance.
            </p>

          </div>

          <TrendingUp size={23} />

        </div>

        <div className="analytics-progress-info">

          <span>Attendance Percentage</span>

          <strong>
            {percentage.toFixed(1)}%
          </strong>

        </div>

        <div className="analytics-progress-track">

          <div
            className="analytics-progress-fill"
            style={{
              width: `${percentage}%`
            }}
          />

        </div>

        <p className="analytics-progress-note">

          {totalClasses === 0

            ? "No completed classes available."

            : percentage >= 75

              ? "Good! You are maintaining the required attendance level."

              : "Warning! Your attendance is below 75%. Attend more classes."

          }

        </p>

      </div>

      {/* COURSE-WISE ANALYTICS */}

      <div className="analytics-panel">

        <div className="analytics-panel-heading">

          <div>

            <h2>Course-wise Attendance</h2>

            <p>
              Attendance statistics for each enrolled course.
            </p>

          </div>

          <BookOpen size={23} />

        </div>

        {courses.length === 0 ? (

          <div className="analytics-empty">

            <BookOpen size={35} />

            <p>No course attendance data available.</p>

          </div>

        ) : (

          <div className="analytics-course-list">

            {courses.map((course, index) => {

              const coursePercentage = getPercentage(
                course.percentage
              );

              return (

                <div
                  className="analytics-course-card"
                  key={course.courseId || index}
                >

                  <div className="analytics-course-top">

                    <div>

                      <h3>
                        {course.courseCode || "Course"}
                      </h3>

                      <p>
                        {course.courseName || "Course Name"}
                      </p>

                    </div>

                    <strong
                      className={
                        coursePercentage >= 75
                          ? "course-good"
                          : "course-low"
                      }
                    >
                      {coursePercentage.toFixed(1)}%
                    </strong>

                  </div>

                  <div className="analytics-course-progress">

                    <div
                      style={{
                        width: `${coursePercentage}%`
                      }}
                    />

                  </div>

                  <div className="analytics-course-details">

                    <span>
                      Total: {Number(course.totalClasses) || 0}
                    </span>

                    <span>
                      Present: {Number(course.present) || 0}
                    </span>

                    <span>
                      Absent: {Number(course.absent) || 0}
                    </span>

                  </div>

                </div>

              );

            })}

          </div>

        )}

      </div>

      {/* MONTHLY ANALYTICS */}

      <div className="analytics-panel">

        <div className="analytics-panel-heading">

          <div>

            <h2>Monthly Attendance Report</h2>

            <p>
              Last six months attendance performance.
            </p>

          </div>

          <CalendarDays size={23} />

        </div>

        {monthly.length === 0 ? (

          <div className="analytics-empty">

            <CalendarDays size={35} />

            <p>No monthly data available.</p>

          </div>

        ) : (

          <div className="analytics-monthly-grid">

            {monthly.map((item, index) => {

              const monthPercentage = getPercentage(
                item.percentage
              );

              return (

                <div
                  className="analytics-month-card"
                  key={`${item.month}-${item.year}-${index}`}
                >

                  <h3>{item.month || "Month"}</h3>

                  <p>{item.year || ""}</p>

                  <strong>
                    {monthPercentage.toFixed(1)}%
                  </strong>

                  <div className="analytics-month-progress">

                    <div
                      style={{
                        width: `${monthPercentage}%`
                      }}
                    />

                  </div>

                  <span>
                    {Number(item.present) || 0}
                    {" / "}
                    {Number(item.totalClasses) || 0}
                    {" Present"}
                  </span>

                </div>

              );

            })}

          </div>

        )}

      </div>

      {/* ATTENDANCE HISTORY */}

      <div className="analytics-panel">

        <div className="analytics-panel-heading">

          <div>

            <h2>Attendance History</h2>

            <p>
              Your recent QR attendance records.
            </p>

          </div>

          <div className="analytics-export-actions">

            <button
              type="button"
              className="analytics-export-btn"
              onClick={exportPDF}
            >

              <FileText size={17} />

              PDF

            </button>

            <button
              type="button"
              className="analytics-export-btn excel"
              onClick={exportExcel}
            >

              <FileSpreadsheet size={17} />

              Excel

            </button>

            <button
              type="button"
              className="analytics-export-btn csv"
              onClick={exportCSV}
              disabled={history.length === 0}
            >

              <Download size={17} />

              CSV

            </button>

          </div>

        </div>

        {history.length === 0 ? (

          <div className="analytics-empty">

            <Clock size={35} />

            <p>No attendance records found.</p>

          </div>

        ) : (

          <div className="analytics-table-wrapper">

            <table className="analytics-table">

              <thead>

                <tr>
                  <th>Course</th>
                  <th>Session</th>
                  <th>Date</th>
                  <th>Status</th>
                  <th>Method</th>
                </tr>

              </thead>

              <tbody>

                {history.map((record) => (

                  <tr key={record._id}>

                    <td>

                      <strong>
                        {record.session?.course?.courseCode || "N/A"}
                      </strong>

                      <small>
                        {record.session?.course?.courseName || ""}
                      </small>

                    </td>

                    <td>
                      {record.session?.sessionTitle || "Class Session"}
                    </td>

                    <td>
                      {formatDate(
                        record.markedAt ||
                        record.session?.createdAt
                      )}
                    </td>

                    <td>

                      <span
                        className={
                          record.status === "Present"
                            ? "analytics-present-badge"
                            : record.status === "Late"
                              ? "analytics-late-badge"
                              : "analytics-status-badge"
                        }
                      >

                        {record.status || "Present"}

                      </span>

                    </td>

                    <td>
                      {record.method || "QR"}
                    </td>

                  </tr>

                ))}

              </tbody>

            </table>

          </div>

        )}

      </div>

    </div>

  );

}

export default StudentAttendanceAnalytics;