import { useState } from "react";
import {
  FileSpreadsheet,
  FileText,
  Search,
  RefreshCw,
  Download
} from "lucide-react";

import api from "../services/api";
import "./AttendanceReports.css";

export default function AttendanceReports() {
  const [filters, setFilters] = useState({
    courseId: "",
    studentId: "",
    startDate: "",
    endDate: "",
    status: ""
  });

  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);

  const loadReport = async () => {
    try {
      setLoading(true);

      const { data } = await api.get("/reports/attendance", {
        params: filters
      });

      setRecords(data.records || data.attendance || []);
    } catch (error) {
      alert(error.response?.data?.message || "Failed to load report");
    } finally {
      setLoading(false);
    }
  };

  const exportFile = async (type) => {
    try {
      const response = await api.get(
        `/reports/attendance/${type}`,
        {
          params: filters,
          responseType: "blob"
        }
      );

      const blob = new Blob([response.data]);
      const url = window.URL.createObjectURL(blob);

      const link = document.createElement("a");
      link.href = url;
      link.download = `attendance-report.${type === "excel" ? "xlsx" : "pdf"}`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.URL.revokeObjectURL(url);
    } catch (error) {
      alert("Export failed. Check report API.");
    }
  };

  const resetFilters = () => {
    setFilters({
      courseId: "",
      studentId: "",
      startDate: "",
      endDate: "",
      status: ""
    });

    setRecords([]);
  };

  return (
    <div className="reports-page">

      <div className="reports-header">
        <div>
          <h1>Attendance Reports</h1>
          <p>Search, monitor and export attendance records</p>
        </div>

        <div className="report-export-buttons">
          <button onClick={() => exportFile("excel")}>
            <FileSpreadsheet size={18} />
            Excel
          </button>

          <button onClick={() => exportFile("pdf")}>
            <FileText size={18} />
            PDF
          </button>
        </div>
      </div>

      <div className="report-filter-card">
        <h3>Filter Attendance Records</h3>

        <div className="report-filter-grid">

          <input
            placeholder="Course ID"
            value={filters.courseId}
            onChange={(e) =>
              setFilters({ ...filters, courseId: e.target.value })
            }
          />

          <input
            placeholder="Student ID"
            value={filters.studentId}
            onChange={(e) =>
              setFilters({ ...filters, studentId: e.target.value })
            }
          />

          <input
            type="date"
            value={filters.startDate}
            onChange={(e) =>
              setFilters({ ...filters, startDate: e.target.value })
            }
          />

          <input
            type="date"
            value={filters.endDate}
            onChange={(e) =>
              setFilters({ ...filters, endDate: e.target.value })
            }
          />

          <select
            value={filters.status}
            onChange={(e) =>
              setFilters({ ...filters, status: e.target.value })
            }
          >
            <option value="">All Status</option>
            <option value="Present">Present</option>
            <option value="Absent">Absent</option>
            <option value="Late">Late</option>
          </select>

        </div>

        <div className="report-filter-actions">
          <button onClick={loadReport}>
            <Search size={17} />
            Generate Report
          </button>

          <button onClick={resetFilters}>
            <RefreshCw size={17} />
            Reset
          </button>
        </div>
      </div>

      <div className="report-table-card">

        <div className="report-table-header">
          <h3>Attendance Records</h3>
          <span>{records.length} Records</span>
        </div>

        {loading ? (
          <p>Loading report...</p>
        ) : (
          <div className="report-table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Course</th>
                  <th>Teacher</th>
                  <th>Date</th>
                  <th>Status</th>
                </tr>
              </thead>

              <tbody>
                {records.map((record) => (
                  <tr key={record._id}>
                    <td>
                      {record.student?.fullName ||
                        record.student?.studentId ||
                        "Unknown"}
                    </td>

                    <td>
                      {record.course?.courseCode ||
                        record.course?.courseName ||
                        "Unknown"}
                    </td>

                    <td>
                      {record.teacher?.fullName ||
                        record.teacher?.teacherId ||
                        "—"}
                    </td>

                    <td>
                      {record.markedAt
                        ? new Date(record.markedAt).toLocaleDateString()
                        : record.createdAt
                          ? new Date(record.createdAt).toLocaleDateString()
                          : "—"}
                    </td>

                    <td>
                      <span className={`report-status ${
                        (record.status || "").toLowerCase()
                      }`}>
                        {record.status || "Unknown"}
                      </span>
                    </td>
                  </tr>
                ))}

                {records.length === 0 && (
                  <tr>
                    <td colSpan="5">
                      No records loaded. Generate a report to view data.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

      </div>
    </div>
  );
}