import { useEffect, useState, useCallback } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";

import {
  AlertTriangle,
  ArrowLeft,
  RefreshCw,
  Users,
  Search,
  TrendingDown,
  CheckCircle,
  Clock,
  FileText,
  FileSpreadsheet,
  LogOut
} from "lucide-react";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";

import "./LowAttendanceStudents.css";

const API = "https://cstu-smart-attendance.onrender.com/api";

function LowAttendanceStudents() {
  const navigate = useNavigate();

  const token = localStorage.getItem("token");

  const [students, setStudents] = useState([]);
  const [total, setTotal] = useState(0);
  const [minimumPercentage, setMinimumPercentage] = useState(75);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // =====================================
  // LOAD LOW ATTENDANCE STUDENTS
  // =====================================

  const loadStudents = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await axios.get(
        `${API}/analytics/low-attendance`,
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      setStudents(response.data.students || []);
      setTotal(response.data.total || 0);

      setMinimumPercentage(
        response.data.minimumPercentage ?? 75
      );

    } catch (err) {
      console.error("Low Attendance Error:", err);

      setError(
        err.response?.data?.message ||
        "Unable to load low attendance students."
      );

    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  // =====================================
  // STUDENT SEARCH
  // =====================================

  const filteredStudents = students.filter((item) => {
    const student = item.student || {};

    const text = [
      student.fullName,
      student.studentId,
      student.department
    ].join(" ").toLowerCase();

    return text.includes(search.toLowerCase());
  });

  // =====================================
  // SUMMARY
  // =====================================

  const averageAttendance = students.length
    ? (
        students.reduce(
          (sum, item) => sum + Number(item.percentage || 0),
          0
        ) / students.length
      ).toFixed(2)
    : "0.00";

  const getStatus = (percentage) => {
    if (percentage < 40) return "Critical";
    if (percentage < 60) return "Very Low";
    return "Low";
  };

  // =====================================
  // EXPORT DATA
  // =====================================

  const getExportData = () => {
    return filteredStudents.map((item, index) => {
      const student = item.student || {};

      return {
        "Serial": index + 1,
        "Student Name": student.fullName || "Unknown",
        "Student ID": student.studentId || "N/A",
        "Department": student.department || "N/A",
        "Present": item.present || 0,
        "Late": item.late || 0,
        "Total Classes": item.total || 0,
        "Attendance (%)": Number(item.percentage || 0),
        "Status": getStatus(Number(item.percentage || 0))
      };
    });
  };

  // =====================================
  // PDF EXPORT
  // =====================================

  const exportPDF = () => {
    if (!filteredStudents.length) {
      alert("No student data available to export.");
      return;
    }

    const doc = new jsPDF({
      orientation: "landscape"
    });

    doc.setFontSize(18);

    doc.text(
      "CSTU SMART ATTENDANCE",
      14,
      18
    );

    doc.setFontSize(14);

    doc.text(
      "Low Attendance Students Report",
      14,
      28
    );

    doc.setFontSize(10);

    doc.text(
      `Minimum Required Attendance: ${minimumPercentage}%`,
      14,
      38
    );

    doc.text(
      `Total Low Attendance Students: ${filteredStudents.length}`,
      14,
      44
    );

    doc.text(
      `Average Attendance: ${averageAttendance}%`,
      14,
      50
    );

    const rows = getExportData().map((item) => [
      item.Serial,
      item["Student Name"],
      item["Student ID"],
      item.Department,
      item.Present,
      item.Late,
      item["Total Classes"],
      `${item["Attendance (%)"]}%`,
      item.Status
    ]);

    autoTable(doc, {
      startY: 58,

      head: [[
        "#",
        "Student Name",
        "Student ID",
        "Department",
        "Present",
        "Late",
        "Total",
        "Attendance",
        "Status"
      ]],

      body: rows,

      theme: "grid",

      styles: {
        fontSize: 8,
        cellPadding: 3
      },

      headStyles: {
        fillColor: [30, 41, 59]
      }
    });

    doc.save("CSTU-Low-Attendance-Report.pdf");
  };

  // =====================================
  // EXCEL EXPORT
  // =====================================

  const exportExcel = () => {
    if (!filteredStudents.length) {
      alert("No student data available to export.");
      return;
    }

    const exportData = getExportData();

    const summaryData = [
      {
        "Report": "CSTU Low Attendance Report",
        "Minimum Required (%)": minimumPercentage,
        "Total Low Attendance Students": filteredStudents.length,
        "Average Attendance (%)": averageAttendance,
        "Generated Date": new Date().toLocaleDateString()
      }
    ];

    const workbook = XLSX.utils.book_new();

    const summarySheet = XLSX.utils.json_to_sheet(summaryData);

    const studentSheet = XLSX.utils.json_to_sheet(exportData);

    XLSX.utils.book_append_sheet(
      workbook,
      summarySheet,
      "Summary"
    );

    XLSX.utils.book_append_sheet(
      workbook,
      studentSheet,
      "Low Attendance Students"
    );

    XLSX.writeFile(
      workbook,
      "CSTU-Low-Attendance-Report.xlsx"
    );
  };

  // =====================================
  // LOGOUT
  // =====================================

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    navigate("/login");
  };

  // =====================================
  // UI
  // =====================================

  return (
    <div className="low-attendance-page">

      {/* HEADER */}

      <header className="low-attendance-header">

        <div className="low-attendance-brand">

          <AlertTriangle size={30} />

          <div>
            <h2>CSTU Smart Attendance</h2>
            <p>Admin Panel</p>
          </div>

        </div>

        <div className="low-attendance-header-actions">

          <button
            className="low-back-btn"
            onClick={() => navigate(-1)}
          >
            <ArrowLeft size={17} />
            Back
          </button>

          <button
            className="low-logout-btn"
            onClick={logout}
          >
            <LogOut size={17} />
            Logout
          </button>

        </div>

      </header>

      <main className="low-attendance-main">

        {/* PAGE TITLE */}

        <section className="low-attendance-title">

          <div>

            <span className="low-eyebrow">
              STUDENT PERFORMANCE
            </span>

            <h1>Low Attendance Alert</h1>

            <p>
              Students whose attendance is below the
              required percentage.
            </p>

          </div>

          <button
            className="low-refresh-btn"
            onClick={loadStudents}
            disabled={loading}
          >
            <RefreshCw
              size={17}
              className={loading ? "low-spin" : ""}
            />
            Refresh
          </button>

        </section>

        {/* ERROR */}

        {error && (
          <div className="low-error-message">
            <AlertTriangle size={19} />
            {error}
          </div>
        )}

        {/* SUMMARY CARDS */}

        <section className="low-summary-grid">

          <div className="low-summary-card">

            <div className="low-summary-icon red">
              <Users size={24} />
            </div>

            <div>
              <p>Low Attendance Students</p>
              <h2>{loading ? "..." : total}</h2>
            </div>

          </div>

          <div className="low-summary-card">

            <div className="low-summary-icon orange">
              <AlertTriangle size={24} />
            </div>

            <div>
              <p>Minimum Required</p>
              <h2>{minimumPercentage}%</h2>
            </div>

          </div>

          <div className="low-summary-card">

            <div className="low-summary-icon purple">
              <TrendingDown size={24} />
            </div>

            <div>
              <p>Average Attendance</p>
              <h2>{averageAttendance}%</h2>
            </div>

          </div>

        </section>

        {/* STUDENT TABLE */}

        <section className="low-attendance-content">

          <div className="low-table-heading">

            <div>

              <h2>
                <AlertTriangle size={21} />
                Students Requiring Attention
              </h2>

              <p>
                Attendance below {minimumPercentage}%
              </p>

            </div>

            <div className="low-search-box">

              <Search size={18} />

              <input
                type="text"
                placeholder="Search student..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />

            </div>

          </div>

          {/* EXPORT BUTTONS */}

          <div className="low-export-actions">

            <button
              className="low-export-btn pdf"
              onClick={exportPDF}
              disabled={loading || filteredStudents.length === 0}
            >
              <FileText size={18} />
              Export PDF
            </button>

            <button
              className="low-export-btn excel"
              onClick={exportExcel}
              disabled={loading || filteredStudents.length === 0}
            >
              <FileSpreadsheet size={18} />
              Export Excel
            </button>

          </div>

          {/* LOADING */}

          {loading ? (

            <div className="low-loading">

              <RefreshCw className="low-spin" size={28} />

              <p>Loading attendance data...</p>

            </div>

          ) : filteredStudents.length === 0 ? (

            <div className="low-empty-state">

              {students.length === 0 ? (
                <CheckCircle size={48} />
              ) : (
                <Search size={48} />
              )}

              <h3>
                {students.length === 0
                  ? "No Low Attendance Students"
                  : "No Matching Students"}
              </h3>

              <p>
                {students.length === 0
                  ? "All listed students meet the minimum attendance requirement, or no eligible attendance records are available."
                  : "Try searching with another name or student ID."}
              </p>

            </div>

          ) : (

            <div className="low-table-wrapper">

              <table className="low-attendance-table">

                <thead>

                  <tr>
                    <th>#</th>
                    <th>Student</th>
                    <th>Student ID</th>
                    <th>Department</th>
                    <th>Present</th>
                    <th>Late</th>
                    <th>Total</th>
                    <th>Attendance</th>
                    <th>Status</th>
                  </tr>

                </thead>

                <tbody>

                  {filteredStudents.map((item, index) => {

                    const student = item.student || {};

                    const percentage = Number(
                      item.percentage || 0
                    );

                    return (

                      <tr key={student._id || index}>

                        <td>{index + 1}</td>

                        <td>
                          <div className="low-student-name">

                            <div className="low-avatar">
                              {(student.fullName || "S")
                                .charAt(0)
                                .toUpperCase()}
                            </div>

                            <strong>
                              {student.fullName || "Unknown"}
                            </strong>

                          </div>
                        </td>

                        <td>
                          {student.studentId || "N/A"}
                        </td>

                        <td>
                          {student.department || "N/A"}
                        </td>

                        <td>
                          <span className="low-present">
                            {item.present || 0}
                          </span>
                        </td>

                        <td>
                          <span className="low-late">
                            {item.late || 0}
                          </span>
                        </td>

                        <td>
                          {item.total || 0}
                        </td>

                        <td>

                          <div className="low-percentage-cell">

                            <strong>{percentage}%</strong>

                            <div className="low-progress">

                              <div
                                className="low-progress-fill"
                                style={{
                                  width: `${Math.min(
                                    Math.max(percentage, 0),
                                    100
                                  )}%`
                                }}
                              />

                            </div>

                          </div>

                        </td>

                        <td>

                          <span
                            className={`low-status ${getStatus(
                              percentage
                            ).toLowerCase().replace(" ", "-")}`}
                          >
                            {getStatus(percentage)}
                          </span>

                        </td>

                      </tr>

                    );

                  })}

                </tbody>

              </table>

            </div>

          )}

          {/* FOOTER */}

          <div className="low-table-footer">
            Showing {filteredStudents.length} of {total} low attendance students
          </div>

        </section>

      </main>

    </div>
  );
}

export default LowAttendanceStudents;