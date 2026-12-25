import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";

import {
  ArrowLeft,
  RefreshCw,
  Search,
  UserCheck,
  UserX,
  Clock,
  GraduationCap,
  Users,
  CheckCircle,
  XCircle,
  Loader2
} from "lucide-react";

import api from "../services/api";
import "./RegistrationApprovals.css";

const RegistrationApprovals = () => {
  const navigate = useNavigate();

  // ==========================================
  // STATES
  // ==========================================

  const [registrations, setRegistrations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState(null);

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // ==========================================
  // FETCH PENDING REGISTRATIONS
  // ==========================================

  const fetchRegistrations = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get(
        "/auth/pending-registrations"
      );

      const data = response.data;

      const list = Array.isArray(data)
        ? data
        : data.registrations ||
          data.pendingRegistrations ||
          data.data ||
          [];

      setRegistrations(list);

    } catch (err) {
      console.error("Registration fetch error:", err);

      setError(
        err.response?.data?.message ||
        "Unable to load pending registrations."
      );

    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRegistrations();
  }, [fetchRegistrations]);

  // ==========================================
  // APPROVE REGISTRATION
  // ==========================================

  const handleApprove = async (userId) => {
    const confirmAction = window.confirm(
      "Are you sure you want to approve this registration?"
    );

    if (!confirmAction) return;

    try {
      setProcessingId(userId);
      setError("");
      setMessage("");

      await api.patch(`/auth/approve/${userId}`);

      setMessage("Registration approved successfully!");

      setRegistrations((prev) =>
        prev.filter((item) => {
          const user = item.user || item;
          return user._id !== userId;
        })
      );

    } catch (err) {
      console.error("Approval error:", err);

      setError(
        err.response?.data?.message ||
        "Failed to approve registration."
      );

    } finally {
      setProcessingId(null);
    }
  };

  // ==========================================
  // REJECT REGISTRATION
  // ==========================================

  const handleReject = async (userId) => {
    const confirmAction = window.confirm(
      "Are you sure you want to reject this registration?"
    );

    if (!confirmAction) return;

    try {
      setProcessingId(userId);
      setError("");
      setMessage("");

      await api.patch(`/auth/reject/${userId}`);

      setMessage("Registration rejected successfully!");

      setRegistrations((prev) =>
        prev.filter((item) => {
          const user = item.user || item;
          return user._id !== userId;
        })
      );

    } catch (err) {
      console.error("Rejection error:", err);

      setError(
        err.response?.data?.message ||
        "Failed to reject registration."
      );

    } finally {
      setProcessingId(null);
    }
  };

  // ==========================================
  // FILTER REGISTRATIONS
  // ==========================================

  const filteredRegistrations = registrations.filter((item) => {
    const user = item.user || item;
    const profile = item.profile || {};

    const role = user.role?.toLowerCase();

    const matchesFilter =
      filter === "all" || role === filter;

    const searchText = search.toLowerCase();

    const matchesSearch =
      (user.name || profile.fullName || "")
        .toLowerCase()
        .includes(searchText) ||

      (user.email || profile.email || "")
        .toLowerCase()
        .includes(searchText) ||

      (profile.studentId || profile.teacherId || "")
        .toLowerCase()
        .includes(searchText) ||

      (profile.department || "")
        .toLowerCase()
        .includes(searchText);

    return matchesFilter && matchesSearch;
  });

  // ==========================================
  // STATISTICS
  // ==========================================

  const studentCount = registrations.filter(
    (item) =>
      (item.user || item).role?.toLowerCase() === "student"
  ).length;

  const teacherCount = registrations.filter(
    (item) =>
      (item.user || item).role?.toLowerCase() === "teacher"
  ).length;

  // ==========================================
  // MAIN UI
  // ==========================================

  return (
    <div className="approval-page">

      {/* =====================================
          HEADER
      ===================================== */}

      <header className="approval-header">

        <div className="approval-header-left">

          {/* CSTU OFFICIAL LOGO */}

          <img
            src="/cstu-logo.png"
            alt="CSTU Official Logo"
            className="cstu-logo"
          />

          {/* BACK BUTTON */}

          <button
            className="approval-back-btn"
            onClick={() => navigate("/admin")}
            aria-label="Back to Admin Dashboard"
          >
            <ArrowLeft size={19} />
          </button>

          {/* HEADER TITLE */}

          <div>
            <h1>Registration Approvals</h1>

            <p>
              Review and manage student and teacher registrations.
            </p>
          </div>

        </div>

        {/* REFRESH BUTTON */}

        <button
          className="approval-refresh-btn"
          onClick={fetchRegistrations}
          disabled={loading}
        >
          <RefreshCw
            size={17}
            className={loading ? "approval-spinner" : ""}
          />

          Refresh
        </button>

      </header>

      {/* =====================================
          MAIN CONTENT
      ===================================== */}

      <main className="approval-content">

        {/* ALERT MESSAGES */}

        {message && (
          <div className="approval-alert success-alert">
            <CheckCircle size={19} />
            {message}
          </div>
        )}

        {error && (
          <div className="approval-alert error-alert">
            <XCircle size={19} />
            {error}
          </div>
        )}

        {/* =====================================
            STATISTICS
        ===================================== */}

        <section className="approval-stats">

          <div className="approval-stat-card">

            <div className="approval-stat-icon pending-icon">
              <Clock size={23} />
            </div>

            <div>
              <h3>{registrations.length}</h3>
              <p>Pending Requests</p>
            </div>

          </div>

          <div className="approval-stat-card">

            <div className="approval-stat-icon student-icon">
              <Users size={23} />
            </div>

            <div>
              <h3>{studentCount}</h3>
              <p>Student Requests</p>
            </div>

          </div>

          <div className="approval-stat-card">

            <div className="approval-stat-icon teacher-icon">
              <GraduationCap size={23} />
            </div>

            <div>
              <h3>{teacherCount}</h3>
              <p>Teacher Requests</p>
            </div>

          </div>

        </section>

        {/* =====================================
            REGISTRATION PANEL
        ===================================== */}

        <section className="approval-panel">

          <div className="approval-panel-heading">

            <div>
              <h2>Pending Registrations</h2>

              <p>
                Approve or reject new account requests.
              </p>
            </div>

          </div>

          {/* SEARCH AND FILTER */}

          <div className="approval-toolbar">

            <div className="approval-search">

              <Search size={19} />

              <input
                type="text"
                placeholder="Search by name, email, ID or department..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />

            </div>

            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="approval-filter"
            >
              <option value="all">
                All Registrations
              </option>

              <option value="student">
                Students
              </option>

              <option value="teacher">
                Teachers
              </option>

            </select>

          </div>

          {/* =====================================
              LOADING STATE
          ===================================== */}

          {loading ? (

            <div className="approval-loading">

              <Loader2
                className="approval-spinner"
                size={35}
              />

              <p>Loading registrations...</p>

            </div>

          ) : filteredRegistrations.length === 0 ? (

            /* =====================================
                EMPTY STATE
            ===================================== */

            <div className="approval-empty">

              <CheckCircle size={45} />

              <h3>No Pending Registrations</h3>

              <p>
                There are currently no registration requests to review.
              </p>

            </div>

          ) : (

            /* =====================================
                REGISTRATION TABLE
            ===================================== */

            <div className="approval-table-wrapper">

              <table className="approval-table">

                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Role</th>
                    <th>Email</th>
                    <th>ID</th>
                    <th>Department</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>

                  {filteredRegistrations.map((item) => {

                    const user = item.user || item;
                    const profile = item.profile || {};

                    const userId = user._id;
                    const role = user.role?.toLowerCase();

                    const name =
                      profile.fullName ||
                      user.name ||
                      "N/A";

                    const email =
                      profile.email ||
                      user.email ||
                      "N/A";

                    const profileId =
                      profile.studentId ||
                      profile.teacherId ||
                      "N/A";

                    const isProcessing =
                      processingId === userId;

                    return (

                      <tr key={userId}>

                        {/* NAME */}

                        <td>
                          <div className="approval-user">

                            <div className="approval-avatar">
                              {name.charAt(0).toUpperCase()}
                            </div>

                            <strong>{name}</strong>

                          </div>
                        </td>

                        {/* ROLE */}

                        <td>
                          <span
                            className={`approval-role ${role || ""}`}
                          >
                            {role || "N/A"}
                          </span>
                        </td>

                        {/* EMAIL */}

                        <td>{email}</td>

                        {/* STUDENT / TEACHER ID */}

                        <td>{profileId}</td>

                        {/* DEPARTMENT */}

                        <td>
                          {profile.department || "N/A"}
                        </td>

                        {/* STATUS */}

                        <td>
                          <span className="pending-badge">

                            <Clock size={13} />

                            Pending

                          </span>
                        </td>

                        {/* ACTIONS */}

                        <td>

                          <div className="approval-actions">

                            <button
                              className="approve-btn"
                              onClick={() => handleApprove(userId)}
                              disabled={isProcessing}
                            >

                              {isProcessing ? (
                                <Loader2
                                  size={15}
                                  className="approval-spinner"
                                />
                              ) : (
                                <UserCheck size={15} />
                              )}

                              Approve

                            </button>

                            <button
                              className="reject-btn"
                              onClick={() => handleReject(userId)}
                              disabled={isProcessing}
                            >

                              <UserX size={15} />

                              Reject

                            </button>

                          </div>

                        </td>

                      </tr>

                    );

                  })}

                </tbody>

              </table>

            </div>

          )}

        </section>

      </main>

    </div>
  );
};

export default RegistrationApprovals;