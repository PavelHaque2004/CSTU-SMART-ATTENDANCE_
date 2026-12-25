import React, { useEffect, useState, useCallback } from "react";
import api from "../services/api";
import "./TeacherQRAttendance.css";

const TeacherQRAttendance = () => {
  const [courses, setCourses] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState("");

  const [sessionTitle, setSessionTitle] = useState("");
  const [room, setRoom] = useState("");
  const [duration, setDuration] = useState(60);

  const [session, setSession] = useState(null);
  const [qrCode, setQrCode] = useState("");
  const [expiresAt, setExpiresAt] = useState(null);

  const [attendance, setAttendance] = useState([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);

  const [countdown, setCountdown] = useState(15);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("");

  // SHOW MESSAGE
  const showMessage = (text, type = "success") => {
    setMessage(text);
    setMessageType(type);

    setTimeout(() => {
      setMessage("");
    }, 4000);
  };

  // LOAD COURSES
  const fetchCourses = useCallback(async () => {
    try {
      setLoading(true);

      const response = await api.get("/courses");

      const data =
        response.data.courses ||
        response.data.data ||
        [];

      setCourses(data);
    } catch (error) {
      console.error("Course loading error:", error);

      showMessage(
        error.response?.data?.message ||
        "Unable to load courses.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  // CREATE QR ATTENDANCE SESSION
  const createSession = async (e) => {
    e.preventDefault();

    if (!selectedCourse) {
      showMessage("Please select a course.", "error");
      return;
    }

    if (!sessionTitle.trim()) {
      showMessage("Please enter session title.", "error");
      return;
    }

    try {
      setCreating(true);

      const response = await api.post(
        "/qr-attendance/sessions",
        {
          courseId: selectedCourse,
          sessionTitle,
          room,
          duration: Number(duration)
        }
      );

      if (response.data.success) {
        setSession(response.data.session);

        setAttendance([]);
        setQrCode("");

        showMessage("Attendance session created successfully!");

        setSessionTitle("");
      }
    } catch (error) {
      console.error("Session creation error:", error);

      showMessage(
        error.response?.data?.message ||
        "Failed to create attendance session.",
        "error"
      );
    } finally {
      setCreating(false);
    }
  };

  // GENERATE / REFRESH QR
  const fetchQR = useCallback(async () => {
    if (!session?._id) return;

    try {
      const response = await api.get(
        `/qr-attendance/sessions/${session._id}/qr`
      );

      if (response.data.success) {
        setQrCode(response.data.qrCode);
        setExpiresAt(response.data.expiresAt);
        setCountdown(15);
      }
    } catch (error) {
      console.error("QR generation error:", error);
    }
  }, [session]);

  // FETCH ATTENDANCE
  const fetchAttendance = useCallback(async () => {
    if (!session?._id) return;

    try {
      const response = await api.get(
        `/qr-attendance/sessions/${session._id}/attendance`
      );

      if (response.data.success) {
        setAttendance(response.data.records || []);
      }
    } catch (error) {
      console.error("Attendance loading error:", error);
    }
  }, [session]);

  // END SESSION
  const endSession = async () => {
    if (!session?._id) return;

    const confirmEnd = window.confirm(
      "Are you sure you want to end this attendance session?"
    );

    if (!confirmEnd) return;

    try {
      await api.patch(
        `/qr-attendance/sessions/${session._id}/end`
      );

      setSession(null);
      setQrCode("");
      setAttendance([]);
      setExpiresAt(null);

      showMessage("Attendance session ended successfully!");
    } catch (error) {
      console.error("End session error:", error);

      showMessage(
        error.response?.data?.message ||
        "Unable to end session.",
        "error"
      );
    }
  };

  // LOAD COURSES ON PAGE LOAD
  useEffect(() => {
    fetchCourses();
  }, [fetchCourses]);

  // QR AUTO REFRESH + LIVE ATTENDANCE
  useEffect(() => {
    if (!session?._id) return;

    fetchQR();
    fetchAttendance();

    const qrInterval = setInterval(() => {
      fetchQR();
    }, 15000);

    const attendanceInterval = setInterval(() => {
      fetchAttendance();
    }, 5000);

    return () => {
      clearInterval(qrInterval);
      clearInterval(attendanceInterval);
    };
  }, [session?._id, fetchQR, fetchAttendance]);

  // COUNTDOWN
  useEffect(() => {
    if (!session || !qrCode) return;

    const timer = setInterval(() => {
      setCountdown((previous) =>
        previous <= 1 ? 0 : previous - 1
      );
    }, 1000);

    return () => clearInterval(timer);
  }, [qrCode, session]);

  // COURSE NAME
  const getCourseName = (course) => {
    if (!course) return "Unknown Course";

    if (typeof course === "string") {
      return course;
    }

    return (
      `${course.courseCode || ""} - ${
        course.courseName ||
        course.courseTitle ||
        course.name ||
        ""
      }`
    );
  };

  return (
    <div className="qr-attendance-page">

      {/* HEADER */}
      <div className="qr-page-header">
        <div>
          <h1>QR Code Attendance</h1>
          <p>
            Generate dynamic QR codes and monitor student
            attendance in real time.
          </p>
        </div>

        <button
          className="qr-btn qr-btn-secondary"
          onClick={fetchCourses}
          disabled={loading}
        >
          Refresh Courses
        </button>
      </div>

      {/* ALERT */}
      {message && (
        <div
          className={`qr-alert ${
            messageType === "error"
              ? "qr-alert-error"
              : "qr-alert-success"
          }`}
        >
          {message}
        </div>
      )}

      <div className="qr-content-grid">

        {/* CREATE SESSION */}
        <div className="qr-card">

          <h2>Create Attendance Session</h2>

          <form onSubmit={createSession}>

            <div className="qr-form-group">
              <label>Select Course</label>

              <select
                value={selectedCourse}
                onChange={(e) =>
                  setSelectedCourse(e.target.value)
                }
                required
              >
                <option value="">Choose Course</option>

                {courses.map((course) => (
                  <option
                    key={course._id}
                    value={course._id}
                  >
                    {getCourseName(course)}
                  </option>
                ))}
              </select>
            </div>

            <div className="qr-form-group">
              <label>Session Title</label>

              <input
                type="text"
                placeholder="Example: Database Management Class"
                value={sessionTitle}
                onChange={(e) =>
                  setSessionTitle(e.target.value)
                }
                required
              />
            </div>

            <div className="qr-form-group">
              <label>Classroom</label>

              <input
                type="text"
                placeholder="Example: Room 301"
                value={room}
                onChange={(e) =>
                  setRoom(e.target.value)
                }
              />
            </div>

            <div className="qr-form-group">
              <label>Session Duration (Minutes)</label>

              <select
                value={duration}
                onChange={(e) =>
                  setDuration(e.target.value)
                }
              >
                <option value="30">30 Minutes</option>
                <option value="45">45 Minutes</option>
                <option value="60">60 Minutes</option>
                <option value="90">90 Minutes</option>
                <option value="120">120 Minutes</option>
              </select>
            </div>

            <button
              type="submit"
              className="qr-btn qr-btn-primary"
              disabled={creating || !!session}
            >
              {creating
                ? "Creating..."
                : session
                ? "Session Running"
                : "Start Attendance Session"}
            </button>

          </form>
        </div>

        {/* QR CODE DISPLAY */}
        <div className="qr-card qr-display">

          <h2>Live QR Code</h2>

          {session && (
            <div className="qr-session-info">

              <p>
                <strong>Session:</strong>{" "}
                {session.sessionTitle}
              </p>

              <p>
                <strong>Room:</strong>{" "}
                {session.room || "Not specified"}
              </p>

              <p>
                <strong>Status:</strong> Active
              </p>

            </div>
          )}

          <div className="qr-image-container">

            {qrCode ? (
              <img
                src={qrCode}
                alt="Attendance QR Code"
              />
            ) : (
              <div className="qr-placeholder">
                {session
                  ? "Generating QR Code..."
                  : "Create a session to generate QR Code"}
              </div>
            )}

          </div>

          {qrCode && (
            <div
              className={`qr-countdown ${
                countdown <= 5 ? "expiring" : ""
              }`}
            >
              QR Refreshing in {countdown}s
            </div>
          )}

          {expiresAt && (
            <p>
              QR Expiry:{" "}
              {new Date(expiresAt).toLocaleTimeString()}
            </p>
          )}

          {session && (
            <button
              className="qr-btn qr-btn-danger"
              onClick={endSession}
            >
              End Attendance Session
            </button>
          )}

        </div>

      </div>

      {/* ATTENDANCE STATISTICS */}
      <div className="qr-card">

        <h2>Live Attendance Statistics</h2>

        <div className="qr-attendance-count">

          <span>Students Present</span>

          <h2>{attendance.length}</h2>

        </div>

        {/* ATTENDANCE TABLE */}
        <h2>Attendance Records</h2>

        <div className="qr-table-wrapper">

          <table className="qr-attendance-table">

            <thead>
              <tr>
                <th>#</th>
                <th>Student ID</th>
                <th>Student Name</th>
                <th>Time</th>
                <th>Status</th>
              </tr>
            </thead>

            <tbody>

              {attendance.length > 0 ? (
                attendance.map((record, index) => {

                  const student = record.student || {};

                  return (
                    <tr key={record._id || index}>

                      <td>{index + 1}</td>

                      <td>
                        {student.studentId ||
                          student.registrationNumber ||
                          "N/A"}
                      </td>

                      <td>
                        {student.fullName ||
                          student.name ||
                          "Unknown"}
                      </td>

                      <td>
                        {record.createdAt
                          ? new Date(
                              record.createdAt
                            ).toLocaleTimeString()
                          : "N/A"}
                      </td>

                      <td>
                        <span className="qr-status">
                          Present
                        </span>
                      </td>

                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="5">
                    <div className="qr-empty-state">
                      No attendance records available.
                    </div>
                  </td>
                </tr>
              )}

            </tbody>

          </table>

        </div>

      </div>

    </div>
  );
};

export default TeacherQRAttendance;