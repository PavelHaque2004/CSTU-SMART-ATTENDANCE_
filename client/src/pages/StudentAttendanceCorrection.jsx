
import { useEffect, useState, useCallback } from "react";
import axios from "axios";

import {
  ClipboardCheck,
  Send,
  RefreshCw,
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle,
  CalendarDays
} from "lucide-react";

import StudentSidebar from "../components/StudentSidebar";
import "./StudentAttendanceCorrection.css";

const API = "https://cstu-smart-attendance.onrender.com/api";

function StudentAttendanceCorrection() {
  const token = localStorage.getItem("token");

  const [attendance, setAttendance] = useState([]);
  const [requests, setRequests] = useState([]);

  const [form, setForm] = useState({
    attendanceId: "",
    reason: "",
    requestedStatus: "Present"
  });

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const headers = {
    Authorization: `Bearer ${token}`
  };

  // =====================================
  // NORMALIZE API RESPONSE
  // =====================================
  const getArray = (data, key) => {
    if (Array.isArray(data)) return data;

    if (Array.isArray(data?.[key])) {
      return data[key];
    }

    if (Array.isArray(data?.data?.[key])) {
      return data.data[key];
    }

    if (Array.isArray(data?.data)) {
      return data.data;
    }

    return [];
  };

  // =====================================
  // LOAD ATTENDANCE AND REQUESTS
  // =====================================
  const loadData = useCallback(async () => {
    if (!token) {
      setError("Please login first.");
      return;
    }

    try {
      setLoading(true);
      setError("");

      const [attendanceRes, requestRes] = await Promise.all([
        axios.get(`${API}/attendance/my`, { headers }),
        axios.get(`${API}/attendance-corrections/my`, { headers })
      ]);

      console.log("Attendance API:", attendanceRes.data);
      console.log("Correction API:", requestRes.data);

      const attendanceData = getArray(
        attendanceRes.data,
        "attendance"
      );

      const requestData = getArray(
        requestRes.data,
        "requests"
      );

      setAttendance(attendanceData);
      setRequests(requestData);

    } catch (err) {
      console.error("Correction page loading error:", err);

      setError(
        err.response?.data?.message ||
        "Unable to load attendance records. Please check your server."
      );
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // =====================================
  // PENDING REQUEST ATTENDANCE IDS
  // =====================================
  const pendingAttendanceIds = requests
    .filter((request) => request.status === "Pending")
    .map((request) => {
      return String(
        request.attendance?._id ||
        request.attendance
      );
    });

  // =====================================
  // AVAILABLE ATTENDANCE
  // =====================================
  const availableAttendance = attendance.filter((item) => {
    return !pendingAttendanceIds.includes(String(item._id));
  });

  // =====================================
  // SUBMIT CORRECTION REQUEST
  // =====================================
  const handleSubmit = async (e) => {
    e.preventDefault();

    setMessage("");
    setError("");

    if (!form.attendanceId) {
      setError("Please select an attendance record.");
      return;
    }

    if (!form.reason.trim()) {
      setError("Please enter a reason for correction.");
      return;
    }

    if (form.reason.trim().length < 5) {
      setError("Please provide a more detailed reason.");
      return;
    }

    try {
      setSubmitting(true);

      const response = await axios.post(
        `${API}/attendance-corrections`,
        {
          attendanceId: form.attendanceId,
          reason: form.reason.trim(),
          requestedStatus: form.requestedStatus
        },
        { headers }
      );

      setMessage(
        response.data.message ||
        "Correction request submitted successfully."
      );

      setForm({
        attendanceId: "",
        reason: "",
        requestedStatus: "Present"
      });

      await loadData();

    } catch (err) {
      console.error("Submit correction error:", err);

      setError(
        err.response?.data?.message ||
        "Failed to submit correction request."
      );
    } finally {
      setSubmitting(false);
    }
  };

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
  // GET COURSE INFORMATION
  // =====================================
  const getCourseName = (item) => {
    const course = item?.course;

    if (!course) return "Course information unavailable";

    const code = course.courseCode || "";
    const name = course.courseName || "";

    if (code && name) {
      return `${code} - ${name}`;
    }

    return code || name || "Course";
  };

  // =====================================
  // STATUS BADGE
  // =====================================
  const getStatusBadge = (status) => {
    if (status === "Approved") {
      return (
        <span className="correction-status approved">
          <CheckCircle size={15} />
          Approved
        </span>
      );
    }

    if (status === "Rejected") {
      return (
        <span className="correction-status rejected">
          <XCircle size={15} />
          Rejected
        </span>
      );
    }

    return (
      <span className="correction-status pending">
        <Clock size={15} />
        Pending
      </span>
    );
  };

  // =====================================
  // SELECTED ATTENDANCE
  // =====================================
  const selectedAttendance = attendance.find(
    (item) => String(item._id) === String(form.attendanceId)
  );

  // =====================================
  // UI
  // =====================================
  return (
    <div className="student-dashboard-layout">

      <StudentSidebar />

      <main className="student-correction-main">

        {/* HEADER */}
        <header className="correction-header">

          <div>
            <h1>Attendance Correction</h1>

            <p>
              Request correction for incorrect attendance records.
            </p>
          </div>

          <button
            className="correction-refresh"
            onClick={loadData}
            disabled={loading}
          >
            <RefreshCw
              size={17}
              className={loading ? "spin" : ""}
            />

            {loading ? "Loading..." : "Refresh"}
          </button>

        </header>

        {/* SUCCESS MESSAGE */}
        {message && (
          <div className="correction-message success-message">
            <CheckCircle size={18} />
            {message}
          </div>
        )}

        {/* ERROR MESSAGE */}
        {error && (
          <div className="correction-message error-message">
            <XCircle size={18} />
            {error}
          </div>
        )}

        {/* ATTENDANCE SUMMARY */}
        <div className="correction-summary">

          <div className="correction-summary-card">
            <ClipboardCheck size={23} />

            <div>
              <h3>{attendance.length}</h3>
              <p>Total Records</p>
            </div>
          </div>

          <div className="correction-summary-card">
            <Clock size={23} />

            <div>
              <h3>
                {requests.filter(
                  (item) => item.status === "Pending"
                ).length}
              </h3>

              <p>Pending Requests</p>
            </div>
          </div>

          <div className="correction-summary-card">
            <CheckCircle size={23} />

            <div>
              <h3>
                {requests.filter(
                  (item) => item.status === "Approved"
                ).length}
              </h3>

              <p>Approved Requests</p>
            </div>
          </div>

        </div>

        {/* REQUEST FORM */}
        <section className="correction-card">

          <div className="correction-card-title">

            <ClipboardCheck size={22} />

            <div>
              <h2>Submit Correction Request</h2>

              <p>
                Select an attendance record and explain the issue.
              </p>
            </div>

          </div>

          <form onSubmit={handleSubmit}>

            {/* ATTENDANCE RECORD */}
            <div className="correction-form-group">

              <label>
                Select Attendance Record
                <span className="required">*</span>
              </label>

              <select
                value={form.attendanceId}
                onChange={(e) =>
                  setForm({
                    ...form,
                    attendanceId: e.target.value
                  })
                }
                required
                disabled={loading || availableAttendance.length === 0}
              >

                <option value="">
                  {loading
                    ? "Loading attendance records..."
                    : availableAttendance.length === 0
                    ? "No available attendance records"
                    : "Select an attendance record"}
                </option>

                {availableAttendance.map((item) => (

                  <option key={item._id} value={item._id}>

                    {getCourseName(item)}
                    {" | "}
                    {item.status}
                    {" | "}
                    {formatDate(item.markedAt || item.createdAt)}

                  </option>

                ))}

              </select>

              {availableAttendance.length === 0 && !loading && (
                <small className="field-info">
                  No attendance records are available for correction.
                  Attendance must be recorded before requesting correction.
                </small>
              )}

            </div>

            {/* SELECTED RECORD INFORMATION */}
            {selectedAttendance && (

              <div className="selected-attendance-info">

                <div>
                  <strong>Selected Course:</strong>
                  <span>{getCourseName(selectedAttendance)}</span>
                </div>

                <div>
                  <strong>Current Status:</strong>
                  <span>{selectedAttendance.status}</span>
                </div>

                <div>
                  <strong>Attendance Date:</strong>
                  <span>
                    {formatDate(
                      selectedAttendance.markedAt ||
                      selectedAttendance.createdAt
                    )}
                  </span>
                </div>

              </div>

            )}

            {/* REQUESTED STATUS */}
            <div className="correction-form-group">

              <label>
                Requested Attendance Status
                <span className="required">*</span>
              </label>

              <select
                value={form.requestedStatus}
                onChange={(e) =>
                  setForm({
                    ...form,
                    requestedStatus: e.target.value
                  })
                }
              >

                <option value="Present">Present</option>
                <option value="Absent">Absent</option>
                <option value="Late">Late</option>

              </select>

            </div>

            {/* REASON */}
            <div className="correction-form-group">

              <label>
                Reason for Correction
                <span className="required">*</span>
              </label>

              <textarea
                rows="4"
                placeholder="Explain why your attendance needs correction..."
                value={form.reason}
                onChange={(e) =>
                  setForm({
                    ...form,
                    reason: e.target.value
                  })
                }
                required
              />

              <small className="field-info">
                Please explain your problem clearly.
              </small>

            </div>

            {/* SUBMIT */}
            <button
              type="submit"
              className="correction-submit"
              disabled={submitting || loading}
            >

              <Send size={17} />

              {submitting
                ? "Submitting..."
                : "Submit Correction Request"}

            </button>

          </form>

        </section>

        {/* REQUEST HISTORY */}
        <section className="correction-card">

          <div className="correction-card-title">

            <Clock size={22} />

            <div>
              <h2>My Correction Requests</h2>

              <p>
                Track the status of your submitted requests.
              </p>
            </div>

          </div>

          {loading && requests.length === 0 ? (

            <div className="correction-empty">
              Loading requests...
            </div>

          ) : requests.length === 0 ? (

            <div className="correction-empty">

              <AlertCircle size={30} />

              <h3>No Correction Requests</h3>

              <p>
                You have not submitted any correction requests yet.
              </p>

            </div>

          ) : (

            <div className="correction-table-wrapper">

              <table className="correction-table">

                <thead>
                  <tr>
                    <th>Course</th>
                    <th>Current Status</th>
                    <th>Requested Status</th>
                    <th>Reason</th>
                    <th>Request Date</th>
                    <th>Review Status</th>
                  </tr>
                </thead>

                <tbody>

                  {requests.map((request) => (

                    <tr key={request._id}>

                      <td>
                        {getCourseName(request.attendance)}
                      </td>

                      <td>
                        {request.attendance?.status || "N/A"}
                      </td>

                      <td>
                        {request.requestedStatus}
                      </td>

                      <td className="correction-reason">
                        {request.reason}
                      </td>

                      <td>
                        {formatDate(request.createdAt)}
                      </td>

                      <td>
                        {getStatusBadge(request.status)}
                      </td>

                    </tr>

                  ))}

                </tbody>

              </table>

            </div>

          )}

        </section>

      </main>

    </div>
  );
}

export default StudentAttendanceCorrection;