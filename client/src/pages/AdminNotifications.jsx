import { useEffect, useState } from "react";
import axios from "axios";
import "./AdminNotifications.css";
import {
  Bell,
  Send,
  Mail,
  Users,
  RefreshCw,
  CheckCircle,
  AlertCircle,
  Trash2,
  ArrowLeft
} from "lucide-react";
import { useNavigate } from "react-router-dom";

const API = "https://cstu-smart-attendance.onrender.com/api";

const AdminNotifications = () => {
  const navigate = useNavigate();

  const token = localStorage.getItem("token");

  const [form, setForm] = useState({
    title: "",
    message: "",
    type: "General",
    targetRole: "all",
    recipient: "",
    link: "",
    sendEmail: false
  });

  const [notifications, setNotifications] = useState([]);
  const [users, setUsers] = useState([]);

  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);

  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");

  const headers = {
    Authorization: `Bearer ${token}`
  };

  // =====================================
  // FETCH USERS
  // =====================================

  const fetchUsers = async () => {
    try {
      // This endpoint must return active users with _id, name,
      // email and role. We will connect it to your backend next.
      const response = await axios.get(
        `${API}/admin/users`,
        { headers }
      );

      setUsers(response.data.users || response.data || []);

    } catch (err) {
      console.error("Users Fetch Error:", err);
    }
  };

  // =====================================
  // FETCH NOTIFICATIONS
  // =====================================

  const fetchNotifications = async () => {
    try {
      setLoading(true);

      const response = await axios.get(
        `${API}/notifications/my`,
        { headers }
      );

      setNotifications(
        response.data.notifications || []
      );

    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to load notifications"
      );

    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
    fetchNotifications();
  }, []);

  // =====================================
  // FORM CHANGE
  // =====================================

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;

    setForm(prev => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value
    }));
  };

  // =====================================
  // SEND NOTIFICATION
  // =====================================

  const handleSubmit = async (e) => {
    e.preventDefault();

    setSuccess("");
    setError("");

    if (!form.title.trim() || !form.message.trim()) {
      setError("Title and message are required");
      return;
    }

    if (
      form.targetRole === "specific" &&
      !form.recipient
    ) {
      setError("Please select a recipient");
      return;
    }

    try {
      setSending(true);

      const payload = {
        title: form.title,
        message: form.message,
        type: form.type,
        targetRole:
          form.targetRole === "specific"
            ? undefined
            : form.targetRole,
        recipient:
          form.targetRole === "specific"
            ? form.recipient
            : undefined,
        link: form.link,
        sendEmail: form.sendEmail
      };

      const response = await axios.post(
        `${API}/notifications/send`,
        payload,
        { headers }
      );

      setSuccess(
        `${response.data.message}. ` +
        `Recipients: ${response.data.totalRecipients || 1}. ` +
        `Emails sent: ${response.data.successfulEmails ?? (response.data.emailSent ? 1 : 0)}.`
      );

      setForm({
        title: "",
        message: "",
        type: "General",
        targetRole: "all",
        recipient: "",
        link: "",
        sendEmail: false
      });

      await fetchNotifications();

    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Notification sending failed"
      );

    } finally {
      setSending(false);
    }
  };

  // =====================================
  // DELETE NOTIFICATION
  // =====================================

  const deleteNotification = async (id) => {
    if (!window.confirm("Delete this notification?")) {
      return;
    }

    try {
      await axios.delete(
        `${API}/notifications/${id}`,
        { headers }
      );

      fetchNotifications();

    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Delete failed"
      );
    }
  };

  // =====================================
  // DATE FORMAT
  // =====================================

  const formatDate = (date) => {
    return new Date(date).toLocaleString();
  };

  return (
    <div className="admin-notification-page">

      {/* HEADER */}

      <div className="notification-header">

        <div>
          <h1>
            <Bell size={28} />
            Notification Management
          </h1>

          <p>
            Manage CSTU Smart Attendance notifications
          </p>
        </div>

        <button
          className="notification-back-btn"
          onClick={() => navigate("/admin")}
        >
          <ArrowLeft size={17} />
          Dashboard
        </button>

      </div>


      {/* ALERTS */}

      {success && (
        <div className="notification-success">
          <CheckCircle size={19} />
          {success}
        </div>
      )}

      {error && (
        <div className="notification-error">
          <AlertCircle size={19} />
          {error}
        </div>
      )}


      {/* SEND NOTIFICATION */}

      <div className="notification-form-card">

        <div className="notification-card-title">
          <Send size={21} />
          <h2>Send New Notification</h2>
        </div>

        <form onSubmit={handleSubmit}>

          <div className="notification-form-grid">

            {/* TITLE */}

            <div className="notification-field full">
              <label>Notification Title</label>

              <input
                type="text"
                name="title"
                placeholder="Enter notification title"
                value={form.title}
                onChange={handleChange}
                maxLength={150}
                required
              />
            </div>


            {/* TYPE */}

            <div className="notification-field">
              <label>Notification Type</label>

              <select
                name="type"
                value={form.type}
                onChange={handleChange}
              >
                <option value="General">General</option>
                <option value="Attendance">Attendance</option>
                <option value="Routine">Routine</option>
                <option value="Exam">Exam</option>
                <option value="Warning">Warning</option>
                <option value="System">System</option>
                <option value="LowAttendance">Low Attendance</option>
                <option value="CriticalAttendance">Critical Attendance</option>
                <option value="Correction">Correction</option>
                <option value="Registration">Registration</option>
                <option value="ClassReminder">Class Reminder</option>
              </select>
            </div>


            {/* RECIPIENT */}

            <div className="notification-field">
              <label>Send To</label>

              <select
                name="targetRole"
                value={form.targetRole}
                onChange={handleChange}
              >
                <option value="all">All Users</option>
                <option value="student">All Students</option>
                <option value="teacher">All Teachers</option>
                <option value="specific">Specific User</option>
              </select>
            </div>


            {/* SPECIFIC USER */}

            {form.targetRole === "specific" && (
              <div className="notification-field full">
                <label>Select User</label>

                <select
                  name="recipient"
                  value={form.recipient}
                  onChange={handleChange}
                  required
                >
                  <option value="">Select a user</option>

                  {users.map(user => (
                    <option
                      key={user._id}
                      value={user._id}
                    >
                      {user.fullName || user.name || user.email}
                      {" - "}
                      {user.role}
                    </option>
                  ))}
                </select>

                {users.length === 0 && (
                  <small>
                    User list is unavailable. The backend user-list endpoint
                    needs to be connected.
                  </small>
                )}
              </div>
            )}


            {/* MESSAGE */}

            <div className="notification-field full">
              <label>Message</label>

              <textarea
                name="message"
                placeholder="Write your notification message..."
                value={form.message}
                onChange={handleChange}
                rows="5"
                maxLength={5000}
                required
              />
            </div>


            {/* LINK */}

            <div className="notification-field full">
              <label>Optional Frontend Link</label>

              <input
                type="text"
                name="link"
                placeholder="/student/attendance-analytics"
                value={form.link}
                onChange={handleChange}
              />
            </div>

          </div>


          {/* EMAIL OPTION */}

          <label className="notification-email-option">

            <input
              type="checkbox"
              name="sendEmail"
              checked={form.sendEmail}
              onChange={handleChange}
            />

            <span className="email-option-icon">
              <Mail size={21} />
            </span>

            <span>
              <strong>Also send Email Notification</strong>
              <small>
                Send an email to the selected recipients
              </small>
            </span>

          </label>


          {/* SUBMIT */}

          <button
            type="submit"
            className="notification-send-btn"
            disabled={sending}
          >
            {sending ? (
              <>
                <RefreshCw size={18} className="notification-spin" />
                Sending...
              </>
            ) : (
              <>
                <Send size={18} />
                Send Notification
              </>
            )}
          </button>

        </form>

      </div>


      {/* HISTORY */}

      <div className="notification-history-card">

        <div className="notification-history-header">

          <div>
            <h2>
              <Users size={21} />
              My Notifications
            </h2>

            <p>Notifications visible to the logged-in admin</p>
          </div>

          <button
            onClick={fetchNotifications}
            disabled={loading}
            className="notification-refresh-btn"
          >
            <RefreshCw size={17} />
            Refresh
          </button>

        </div>


        {loading ? (
          <p className="notification-empty">
            Loading notifications...
          </p>
        ) : notifications.length === 0 ? (
          <p className="notification-empty">
            No notifications found.
          </p>
        ) : (

          <div className="notification-history-list">

            {notifications.map(item => (

              <div
                className="notification-history-item"
                key={item._id}
              >

                <div className="notification-history-content">

                  <div className="notification-history-top">
                    <h3>{item.title}</h3>

                    <span className="notification-type-badge">
                      {item.type}
                    </span>
                  </div>

                  <p>{item.message}</p>

                  <small>
                    {formatDate(item.createdAt)}
                  </small>

                  <div className="notification-history-status">
                    <span>
                      {item.isRead ? "Read" : "Unread"}
                    </span>

                    <span>
                      {item.emailSent
                        ? "Email sent"
                        : "Email not sent"}
                    </span>
                  </div>

                </div>

                <button
                  className="notification-delete-btn"
                  onClick={() => deleteNotification(item._id)}
                  title="Delete notification"
                >
                  <Trash2 size={18} />
                </button>

              </div>

            ))}

          </div>

        )}

      </div>

    </div>
  );
};

export default AdminNotifications;