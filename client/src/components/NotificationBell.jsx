
import { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";

import {
  Bell,
  CheckCheck,
  Trash2,
  X,
  ExternalLink,
  RefreshCw
} from "lucide-react";

import "./NotificationBell.css";

const API = "https://cstu-smart-attendance.onrender.com/api";

function NotificationBell() {
  const navigate = useNavigate();
  const wrapperRef = useRef(null);

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const [errorMessage, setErrorMessage] = useState("");

  const token = localStorage.getItem("token");

  // =====================================
  // API CONFIG
  // =====================================

  const getConfig = () => ({
    headers: {
      Authorization: `Bearer ${token}`
    }
  });

  // =====================================
  // LOAD NOTIFICATIONS
  // =====================================

  const loadNotifications = useCallback(async () => {
    if (!token) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }

    try {
      setLoading(true);
      setErrorMessage("");

      const response = await axios.get(
        `${API}/notifications/my`,
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      const data = response.data;

      const list =
        data.notifications ||
        data.data ||
        (Array.isArray(data) ? data : []);

      const validList = Array.isArray(list) ? list : [];

      setNotifications(validList);

      setUnreadCount(
        validList.filter(item => !item.isRead).length
      );

    } catch (error) {
      console.error(
        "Notification Fetch Error:",
        error.response?.data || error.message
      );

      setErrorMessage(
        error.response?.data?.message ||
        "Failed to load notifications."
      );

    } finally {
      setLoading(false);
    }
  }, [token]);

  // =====================================
  // INITIAL LOAD + AUTO REFRESH
  // =====================================

  useEffect(() => {
    loadNotifications();

    const interval = setInterval(() => {
      loadNotifications();
    }, 30000);

    return () => clearInterval(interval);
  }, [loadNotifications]);

  // =====================================
  // CLOSE DROPDOWN ON OUTSIDE CLICK
  // =====================================

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(event.target)
      ) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);

    return () => {
      document.removeEventListener(
        "mousedown",
        handleOutsideClick
      );
    };
  }, []);

  // =====================================
  // MARK SINGLE NOTIFICATION AS READ
  // =====================================

  const markAsRead = async (id) => {
    const selected = notifications.find(
      item => item._id === id
    );

    if (!selected || selected.isRead) {
      return;
    }

    try {
      await axios.patch(
        `${API}/notifications/${id}/read`,
        {},
        getConfig()
      );

      setNotifications(previous =>
        previous.map(item =>
          item._id === id
            ? { ...item, isRead: true }
            : item
        )
      );

      setUnreadCount(previous =>
        Math.max(0, previous - 1)
      );

    } catch (error) {
      console.error(
        "Mark Read Error:",
        error.response?.data || error.message
      );
    }
  };

  // =====================================
  // MARK ALL AS READ
  // =====================================

  const markAllAsRead = async () => {
    if (unreadCount === 0) return;

    try {
      await axios.patch(
        `${API}/notifications/read-all`,
        {},
        getConfig()
      );

      setNotifications(previous =>
        previous.map(item => ({
          ...item,
          isRead: true
        }))
      );

      setUnreadCount(0);

    } catch (error) {
      console.error(
        "Mark All Read Error:",
        error.response?.data || error.message
      );
    }
  };

  // =====================================
  // DELETE NOTIFICATION
  // =====================================

  const deleteNotification = async (id) => {
    const deleted = notifications.find(
      item => item._id === id
    );

    if (!deleted) return;

    try {
      await axios.delete(
        `${API}/notifications/${id}`,
        getConfig()
      );

      setNotifications(previous =>
        previous.filter(item => item._id !== id)
      );

      if (!deleted.isRead) {
        setUnreadCount(previous =>
          Math.max(0, previous - 1)
        );
      }

    } catch (error) {
      console.error(
        "Delete Notification Error:",
        error.response?.data || error.message
      );
    }
  };

  // =====================================
  // OPEN NOTIFICATION
  // =====================================

  const openNotification = async (item) => {
    if (!item.isRead) {
      await markAsRead(item._id);
    }

    setIsOpen(false);

    if (item.link) {
      navigate(item.link);
    }
  };

  // =====================================
  // TOGGLE DROPDOWN
  // =====================================

  const toggleDropdown = () => {
    setIsOpen(previous => !previous);
  };

  // =====================================
  // RENDER
  // =====================================

  return (
    <div
      className="notification-wrapper"
      ref={wrapperRef}
    >

      {/* NOTIFICATION BUTTON */}

      <button
        type="button"
        className="notification-bell-btn"
        onClick={toggleDropdown}
        aria-label="Notifications"
        aria-expanded={isOpen}
      >
        <Bell size={21} />

        {unreadCount > 0 && (
          <span className="notification-badge">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {/* NOTIFICATION DROPDOWN */}

      {isOpen && (

        <div className="notification-dropdown">

          {/* HEADER */}

          <div className="notification-header">

            <div>
              <h3>Notifications</h3>

              <p>
                {unreadCount} unread notifications
              </p>
            </div>

            <button
              type="button"
              className="notification-close-btn"
              onClick={() => setIsOpen(false)}
              aria-label="Close notifications"
            >
              <X size={19} />
            </button>

          </div>

          {/* MARK ALL AS READ */}

          {unreadCount > 0 && (

            <button
              type="button"
              className="notification-read-all"
              onClick={markAllAsRead}
            >
              <CheckCheck size={16} />
              Mark all as read
            </button>

          )}

          {/* NOTIFICATION LIST */}

          <div className="notification-list">

            {loading && notifications.length === 0 ? (

              <p className="notification-empty">
                Loading notifications...
              </p>

            ) : errorMessage && notifications.length === 0 ? (

              <p className="notification-empty">
                {errorMessage}
              </p>

            ) : notifications.length === 0 ? (

              <p className="notification-empty">
                No notifications available.
              </p>

            ) : (

              notifications.map(item => (

                <div
                  className={`notification-item ${
                    item.isRead ? "read" : "unread"
                  }`}
                  key={item._id}
                >

                  {/* NOTIFICATION CONTENT */}

                  <button
                    type="button"
                    className="notification-content"
                    onClick={() => openNotification(item)}
                  >

                    <div className="notification-item-top">

                      <strong>{item.title}</strong>

                      {!item.isRead && (
                        <span className="notification-unread-dot" />
                      )}

                    </div>

                    <p>{item.message}</p>

                    <small>
                      {item.createdAt
                        ? new Date(item.createdAt).toLocaleString()
                        : ""}
                    </small>

                    {item.link && (

                      <span className="notification-link">
                        Open <ExternalLink size={13} />
                      </span>

                    )}

                  </button>

                  {/* DELETE BUTTON */}

                  <button
                    type="button"
                    className="notification-delete-btn"
                    onClick={() => deleteNotification(item._id)}
                    title="Delete notification"
                    aria-label="Delete notification"
                  >
                    <Trash2 size={16} />
                  </button>

                </div>

              ))

            )}

          </div>

          {/* FOOTER */}

          <div className="notification-footer">

            <button
              type="button"
              onClick={loadNotifications}
              disabled={loading}
            >
              <RefreshCw
                size={14}
                className={loading ? "notification-spinning" : ""}
              />

              {loading ? "Refreshing..." : "Refresh Notifications"}
            </button>

          </div>

        </div>

      )}

    </div>
  );
}

export default NotificationBell;
