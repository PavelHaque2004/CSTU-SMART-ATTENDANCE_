
import React, { useEffect, useState, useCallback } from "react";

import {
  ClipboardCheck,
  RefreshCw,
  CheckCircle,
  XCircle,
  Clock,
  Search,
  AlertCircle,
  User
} from "lucide-react";

import api from "../services/api";
import "./AdminAttendanceCorrections.css";

const AdminAttendanceCorrections = () => {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState(null);

  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // =====================================
  // LOAD REQUESTS
  // =====================================

  const loadRequests = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/attendance-corrections");

      const data =
        response.data.requests ||
        response.data.corrections ||
        response.data.data ||
        [];

      setRequests(Array.isArray(data) ? data : []);

    } catch (err) {
      console.error("Correction loading error:", err);

      setError(
        err.response?.data?.message ||
        "Unable to load attendance correction requests."
      );

    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  // =====================================
  // APPROVE / REJECT
  // =====================================

  const handleReview = async (id, decision) => {
    const confirmed = window.confirm(
      `Are you sure you want to ${decision.toLowerCase()} this request?`
    );

    if (!confirmed) return;

    try {
      setProcessingId(id);
      setError("");
      setSuccess("");

      const response = await api.patch(
        `/attendance-corrections/${id}/review`,
        { decision }
      );

      setSuccess(
        response.data.message ||
        `Request ${decision.toLowerCase()} successfully.`
      );

      await loadRequests();

    } catch (err) {
      console.error("Review error:", err);

      setError(
        err.response?.data?.message ||
        "Unable to review this request."
      );

    } finally {
      setProcessingId(null);
    }
  };

  // =====================================
  // COUNTS
  // =====================================

  const total = requests.length;

  const pending = requests.filter(
    (r) => r.status === "Pending"
  ).length;

  const approved = requests.filter(
    (r) => r.status === "Approved"
  ).length;

  const rejected = requests.filter(
    (r) => r.status === "Rejected"
  ).length;

  // =====================================
  // FILTER
  // =====================================

  const filteredRequests = requests.filter((request) => {
    const studentName =
      request.student?.fullName || "";

    const studentId =
      request.student?.studentId || "";

    const courseName =
      request.attendance?.course?.courseName || "";

    const courseCode =
      request.attendance?.course?.courseCode || "";

    const searchText = search.toLowerCase();

    const matchesSearch = [
      studentName,
      studentId,
      courseName,
      courseCode
    ].some((value) =>
      value.toLowerCase().includes(searchText)
    );

    const matchesFilter =
      filter === "All" || request.status === filter;

    return matchesSearch && matchesFilter;
  });

  // =====================================
  // DATE FORMAT
  // =====================================

  const formatDate = (date) => {
    if (!date) return "N/A";

    return new Date(date).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric"
    });
  };

  // =====================================
  // STATUS CLASS
  // =====================================

  const getStatusClass = (status) => {
    if (status === "Approved") return "approved";
    if (status === "Rejected") return "rejected";

    return "pending";
  };

  // =====================================
  // UI
  // =====================================

  return (
    <div className="admin-corrections-page">

      {/* HEADER */}

      <div className="corrections-header">

        <div className="corrections-title">

          <ClipboardCheck size={32} />

          <div>
            <h1>Attendance Corrections</h1>

            <p>
              Manage and review student attendance correction requests.
            </p>
          </div>

        </div>

        <button
          className="corrections-refresh-btn"
          onClick={loadRequests}
          disabled={loading}
        >
          <RefreshCw
            size={17}
            className={loading ? "spin" : ""}
          />

          Refresh
        </button>

      </div>

      {/* ALERTS */}

      {error && (
        <div className="correction-alert error">
          <AlertCircle size={18} />
          {error}
        </div>
      )}

      {success && (
        <div className="correction-alert success">
          <CheckCircle size={18} />
          {success}
        </div>
      )}

      {/* SUMMARY CARDS */}

      <div className="correction-stats">

        <div className="correction-stat-card">

          <div className="correction-stat-icon total">
            <ClipboardCheck size={23} />
          </div>

          <div>
            <h3>{total}</h3>
            <p>Total Requests</p>
          </div>

        </div>

        <div className="correction-stat-card">

          <div className="correction-stat-icon pending">
            <Clock size={23} />
          </div>

          <div>
            <h3>{pending}</h3>
            <p>Pending Requests</p>
          </div>

        </div>

        <div className="correction-stat-card">

          <div className="correction-stat-icon approved">
            <CheckCircle size={23} />
          </div>

          <div>
            <h3>{approved}</h3>
            <p>Approved Requests</p>
          </div>

        </div>

        <div className="correction-stat-card">

          <div className="correction-stat-icon rejected">
            <XCircle size={23} />
          </div>

          <div>
            <h3>{rejected}</h3>
            <p>Rejected Requests</p>
          </div>

        </div>

      </div>

      {/* MAIN CONTENT */}

      <div className="correction-content">

        <div className="correction-content-header">

          <div>
            <h2>Correction Requests</h2>

            <p>
              Review student requests and update attendance records.
            </p>
          </div>

          {/* SEARCH */}

          <div className="correction-search">

            <Search size={18} />

            <input
              type="text"
              placeholder="Search student or course..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

          </div>

        </div>

        {/* FILTER BUTTONS */}

        <div className="correction-filters">

          <button
            className={filter === "All" ? "active" : ""}
            onClick={() => setFilter("All")}
          >
            All <span>{total}</span>
          </button>

          <button
            className={filter === "Pending" ? "active" : ""}
            onClick={() => setFilter("Pending")}
          >
            <Clock size={14} />
            Pending <span>{pending}</span>
          </button>

          <button
            className={filter === "Approved" ? "active" : ""}
            onClick={() => setFilter("Approved")}
          >
            <CheckCircle size={14} />
            Approved <span>{approved}</span>
          </button>

          <button
            className={filter === "Rejected" ? "active" : ""}
            onClick={() => setFilter("Rejected")}
          >
            <XCircle size={14} />
            Rejected <span>{rejected}</span>
          </button>

        </div>

        {/* TABLE */}

        {loading ? (

          <div className="correction-loading">
            <RefreshCw size={30} className="spin" />
            <p>Loading correction requests...</p>
          </div>

        ) : filteredRequests.length === 0 ? (

          <div className="correction-empty">

            <ClipboardCheck size={45} />

            <h3>No Requests Found</h3>

            <p>
              No attendance correction requests are available.
            </p>

          </div>

        ) : (

          <div className="correction-table-wrapper">

            <table className="correction-table">

              <thead>
                <tr>
                  <th>Student</th>
                  <th>Course</th>
                  <th>Current Status</th>
                  <th>Requested Status</th>
                  <th>Reason</th>
                  <th>Date</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>

                {filteredRequests.map((request) => {

                  const student = request.student || {};
                  const attendance = request.attendance || {};
                  const course = attendance.course || {};

                  return (

                    <tr key={request._id}>

                      {/* STUDENT */}

                      <td>
                        <div className="correction-student">

                          <div className="student-avatar">
                            <User size={18} />
                          </div>

                          <div>
                            <strong>
                              {student.fullName || "Unknown Student"}
                            </strong>

                            <small>
                              {student.studentId || "N/A"}
                            </small>
                          </div>

                        </div>
                      </td>

                      {/* COURSE */}

                      <td>
                        <strong>
                          {course.courseCode || "N/A"}
                        </strong>

                        <small className="course-name">
                          {course.courseName || "Unknown Course"}
                        </small>
                      </td>

                      {/* CURRENT STATUS */}

                      <td>
                        <span className="attendance-current">
                          {attendance.status || "N/A"}
                        </span>
                      </td>

                      {/* REQUESTED STATUS */}

                      <td>
                        <span className="attendance-requested">
                          {request.requestedStatus || "N/A"}
                        </span>
                      </td>

                      {/* REASON */}

                      <td>
                        <div className="correction-reason">
                          {request.reason || "No reason provided"}
                        </div>
                      </td>

                      {/* DATE */}

                      <td>
                        {formatDate(request.createdAt)}
                      </td>

                      {/* STATUS */}

                      <td>
                        <span
                          className={`correction-status ${getStatusClass(
                            request.status
                          )}`}
                        >
                          {request.status === "Approved" && (
                            <CheckCircle size={12} />
                          )}

                          {request.status === "Rejected" && (
                            <XCircle size={12} />
                          )}

                          {request.status === "Pending" && (
                            <Clock size={12} />
                          )}

                          {request.status}
                        </span>
                      </td>

                      {/* ACTION */}

                      <td>

                        {request.status === "Pending" ? (

                          <div className="correction-actions">

                            <button
                              className="approve-btn"
                              title="Approve"
                              disabled={processingId === request._id}
                              onClick={() =>
                                handleReview(
                                  request._id,
                                  "Approved"
                                )
                              }
                            >
                              <CheckCircle size={17} />
                            </button>

                            <button
                              className="reject-btn"
                              title="Reject"
                              disabled={processingId === request._id}
                              onClick={() =>
                                handleReview(
                                  request._id,
                                  "Rejected"
                                )
                              }
                            >
                              <XCircle size={17} />
                            </button>

                          </div>

                        ) : (

                          <span className="reviewed-text">
                            Reviewed
                          </span>

                        )}

                      </td>

                    </tr>

                  );

                })}

              </tbody>

            </table>

          </div>

        )}

      </div>

    </div>
  );
};

export default AdminAttendanceCorrections;
