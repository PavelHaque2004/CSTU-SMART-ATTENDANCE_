import React, { useEffect, useState, useCallback } from "react";
import {
  ClipboardCheck,
  RefreshCw,
  CheckCircle,
  XCircle,
  Clock,
  Search,
  AlertCircle
} from "lucide-react";

import api from "../services/api";
import "./AdminAttendanceCorrections.css";

const AdminAttendanceCorrections = () => {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState("");
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // =====================================
  // LOAD CORRECTION REQUESTS
  // =====================================

  const fetchRequests = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/attendance-corrections");

      const data = response.data;

      setRequests(
        data.requests ||
        data.corrections ||
        data.data ||
        []
      );
    } catch (err) {
      console.error("Correction request loading error:", err);

      setError(
        err.response?.data?.message ||
        "Unable to load attendance correction requests."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  // =====================================
  // APPROVE / REJECT REQUEST
  // =====================================

  const handleReview = async (id, decision) => {
    const action = decision === "Approved" ? "approve" : "reject";

    const confirmed = window.confirm(
      `Are you sure you want to ${action} this attendance correction request?`
    );

    if (!confirmed) return;

    try {
      setActionLoading(id);
      setError("");
      setSuccess("");

      await api.patch(
        `/attendance-corrections/${id}/review`,
        {
          decision
        }
      );

      setSuccess(
        `Attendance correction request ${decision.toLowerCase()} successfully.`
      );

      await fetchRequests();
    } catch (err) {
      console.error("Review error:", err);

      setError(
        err.response?.data?.message ||
        "Unable to review this request."
      );
    } finally {
      setActionLoading("");
    }
  };

  // =====================================
  // FILTER REQUESTS
  // =====================================

  const filteredRequests = requests.filter((request) => {
    const matchesFilter =
      filter === "All" || request.status === filter;

    const studentName =
      request.student?.fullName ||
      request.student?.name ||
      "";

    const studentId =
      request.student?.studentId || "";

    const courseName =
      request.attendance?.course?.courseName || "";

    const courseCode =
      request.attendance?.course?.courseCode || "";

    const searchText = [
      studentName,
      studentId,
      courseName,
      courseCode
    ].join(" ").toLowerCase();

    const matchesSearch = searchText.includes(
      search.toLowerCase()
    );

    return matchesFilter && matchesSearch;
  });

  // =====================================
  // SUMMARY
  // =====================================

  const totalRequests = requests.length;

  const pendingRequests = requests.filter(
    (r) => r.status === "Pending"
  ).length;

  const approvedRequests = requests.filter(
    (r) => r.status === "Approved"
  ).length;

  const rejectedRequests = requests.filter(
    (r) => r.status === "Rejected"
  ).length;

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
  // STATUS BADGE
  // =====================================

  const renderStatus = (status) => {
    const statusClass = status?.toLowerCase() || "pending";

    return (
      <span className={`correction-status ${statusClass}`}>
        {status === "Approved" && <CheckCircle size={14} />}
        {status === "Rejected" && <XCircle size={14} />}
        {status === "Pending" && <Clock size={14} />}

        {status || "Pending"}
      </span>
    );
  };

  // =====================================
  // UI
  // =====================================

  return (
    <div className="admin-corrections-page">

      {/* HEADER */}

      <div className="corrections-header">
        <div>
          <div className="corrections-title">
            <ClipboardCheck size={28} />

            <div>
              <h1>Attendance Corrections</h1>

              <p>
                Review and manage student attendance correction requests.
              </p>
            </div>
          </div>
        </div>

        <button
          className="corrections-refresh-btn"
          onClick={fetchRequests}
          disabled={loading}
        >
          <RefreshCw size={17} />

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
            <h3>{totalRequests}</h3>
            <p>Total Requests</p>
          </div>
        </div>

        <div className="correction-stat-card">
          <div className="correction-stat-icon pending">
            <Clock size={23} />
          </div>

          <div>
            <h3>{pendingRequests}</h3>
            <p>Pending</p>
          </div>
        </div>

        <div className="correction-stat-card">
          <div className="correction-stat-icon approved">
            <CheckCircle size={23} />
          </div>

          <div>
            <h3>{approvedRequests}</h3>
            <p>Approved</p>
          </div>
        </div>

        <div className="correction-stat-card">
          <div className="correction-stat-icon rejected">
            <XCircle size={23} />
          </div>

          <div>
            <h3>{rejectedRequests}</h3>
            <p>Rejected</p>
          </div>
        </div>

      </div>

      {/* REQUEST TABLE */}

      <div className="correction-content">

        <div className="correction-content-header">

          <div>
            <h2>Correction Requests</h2>

            <p>
              Manage student attendance correction applications.
            </p>
          </div>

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

          {["All", "Pending", "Approved", "Rejected"].map(
            (item) => (
              <button
                key={item}
                className={
                  filter === item ? "active" : ""
                }
                onClick={() => setFilter(item)}
              >
                {item}

                {item === "Pending" && (
                  <span>{pendingRequests}</span>
                )}
              </button>
            )
          )}

        </div>

        {/* TABLE */}

        {loading ? (

          <div className="correction-loading">
            <RefreshCw className="spin" size={28} />
            <p>Loading correction requests...</p>
          </div>

        ) : filteredRequests.length === 0 ? (

          <div className="correction-empty">
            <ClipboardCheck size={45} />

            <h3>No Requests Found</h3>

            <p>
              There are no attendance correction requests matching your search.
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
                  <th>Request Date</th>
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
                            {student.fullName
                              ?.charAt(0)
                              ?.toUpperCase() || "S"}
                          </div>

                          <div>
                            <strong>
                              {student.fullName || "Unknown Student"}
                            </strong>

                            <small>
                              {student.studentId || "No Student ID"}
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
                          {course.courseName || ""}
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
                        {renderStatus(request.status)}
                      </td>

                      {/* ACTION */}

                      <td>
                        {request.status === "Pending" ? (

                          <div className="correction-actions">

                            <button
                              className="approve-btn"
                              disabled={actionLoading === request._id}
                              onClick={() =>
                                handleReview(
                                  request._id,
                                  "Approved"
                                )
                              }
                              title="Approve Request"
                            >
                              {actionLoading === request._id
                                ? "..."
                                : <CheckCircle size={17} />}
                            </button>

                            <button
                              className="reject-btn"
                              disabled={actionLoading === request._id}
                              onClick={() =>
                                handleReview(
                                  request._id,
                                  "Rejected"
                                )
                              }
                              title="Reject Request"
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