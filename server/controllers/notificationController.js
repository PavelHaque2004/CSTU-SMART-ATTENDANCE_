import mongoose from "mongoose";

import Notification from "../models/Notification.js";
import User from "../models/User.js";

// =============================================
// CONSTANTS
// =============================================

const ALLOWED_TYPES = [
  "General",
  "Attendance",
  "Routine",
  "Exam",
  "Warning",
  "System",
  "LowAttendance",
  "CriticalAttendance",
  "Correction",
  "Registration",
  "ClassReminder"
];

const ALLOWED_ROLES = [
  "all",
  "student",
  "teacher"
];

const MAX_BROADCAST_RECIPIENTS = 10000;
const EMAIL_BATCH_SIZE = 10;

// =============================================
// COMMON HELPERS
// =============================================

const isValidObjectId = (id) => {
  return (
    typeof id === "string" &&
    /^[a-f\d]{24}$/i.test(id)
  );
};

const getPagination = (query = {}) => {
  const page = Math.max(
    1,
    Number.parseInt(query.page, 10) || 1
  );

  const limit = Math.min(
    100,
    Math.max(
      1,
      Number.parseInt(query.limit, 10) || 20
    )
  );

  return {
    page,
    limit,
    skip: (page - 1) * limit
  };
};

const escapeHtml = (value = "") => {
  return String(value).replace(/[&<>"']/g, (char) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    };

    return entities[char];
  });
};

const validateNotificationInput = ({
  title,
  message,
  type,
  link
}) => {
  if (
    typeof title !== "string" ||
    typeof message !== "string"
  ) {
    return "Title and message must be text.";
  }

  if (!title.trim() || !message.trim()) {
    return "Title and message are required.";
  }

  if (title.trim().length > 150) {
    return "Title cannot exceed 150 characters.";
  }

  if (message.trim().length > 5000) {
    return "Message cannot exceed 5000 characters.";
  }

  if (!ALLOWED_TYPES.includes(type)) {
    return "Invalid notification type.";
  }

  if (
    typeof link !== "string" ||
    link.length > 500
  ) {
    return "Invalid notification link.";
  }

  // Only allow internal application paths.
  if (
    link &&
    (
      !link.startsWith("/") ||
      link.startsWith("//") ||
      /[\r\n\\]/.test(link)
    )
  ) {
    return "Notification link must be an internal application path.";
  }

  return null;
};

// =============================================
// EMAIL HELPER
// =============================================

const sendNotificationEmail = async (user, notification) => {
  try {
    if (!user.email) {
      return false;
    }

    // Load email module only when required.

    const emailModule = await import("../config/email.js");

    const sendEmail = emailModule.sendEmail;

    if (typeof sendEmail !== "function") {
      console.error("sendEmail function not found.");
      return false;
    }

    const htmlMessage = `
      <div style="font-family:Arial,sans-serif;padding:20px;">
        <h2>${escapeHtml(notification.title)}</h2>

        <p style="line-height:1.6;">
          ${escapeHtml(notification.message).replace(/\n/g, "<br>")}
        </p>

        ${
          notification.link
            ? `<p>
                <a href="${escapeHtml(
                  `${process.env.CLIENT_URL || ""}${notification.link}`
                )}">
                  Open Notification
                </a>
              </p>`
            : ""
        }

        <hr />

        <p>CSTU Smart Attendance System</p>
      </div>
    `;

    const success = await sendEmail({
      to: user.email,
      subject: notification.title,
      text: notification.message,
      html: htmlMessage
    });

    if (!success) {
      return false;
    }

    await Notification.updateOne(
      {
        _id: notification._id
      },
      {
        $set: {
          emailSent: true,
          emailSentAt: new Date()
        }
      }
    );

    return true;

  } catch (error) {
    console.error(
      "Notification Email Error:",
      error.message
    );

    return false;
  }
};

// =============================================
// EMAIL BATCH PROCESSOR
// =============================================

const sendEmailsInBatches = async (
  users,
  notifications
) => {
  let successfulEmails = 0;
  let failedEmails = 0;

  for (
    let start = 0;
    start < users.length;
    start += EMAIL_BATCH_SIZE
  ) {
    const userBatch = users.slice(
      start,
      start + EMAIL_BATCH_SIZE
    );

    const notificationBatch = notifications.slice(
      start,
      start + EMAIL_BATCH_SIZE
    );

    const results = await Promise.all(
      userBatch.map((user, index) =>
        sendNotificationEmail(
          user,
          notificationBatch[index]
        )
      )
    );

    for (const success of results) {
      if (success) {
        successfulEmails++;
      } else {
        failedEmails++;
      }
    }
  }

  return {
    successfulEmails,
    failedEmails
  };
};

// =============================================
// 1. ADMIN: SEND NOTIFICATION
// =============================================

export const sendNotification = async (req, res) => {
  try {
    const {
      title,
      message,
      type = "General",
      targetRole = "all",
      recipient,
      link = "",
      sendEmail: shouldSendEmail = false
    } = req.body;

    // Validate email option.

    if (typeof shouldSendEmail !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "sendEmail must be true or false."
      });
    }

    const validationError = validateNotificationInput({
      title,
      message,
      type,
      link
    });

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError
      });
    }

    let users = [];

    // =====================================
    // SPECIFIC USER NOTIFICATION
    // =====================================

    if (recipient) {
      if (!isValidObjectId(recipient)) {
        return res.status(400).json({
          success: false,
          message: "Invalid recipient ID."
        });
      }

      const user = await User.findOne({
        _id: recipient,
        isActive: true
      })
        .select("_id name email role")
        .lean();

      if (!user) {
        return res.status(404).json({
          success: false,
          message: "Recipient not found or inactive."
        });
      }

      users = [user];
    }

    // =====================================
    // ROLE-BASED BROADCAST
    // =====================================

    else {
      if (!ALLOWED_ROLES.includes(targetRole)) {
        return res.status(400).json({
          success: false,
          message: "Invalid target role."
        });
      }

      const filter = {
        isActive: true
      };

      if (targetRole !== "all") {
        filter.role = targetRole;
      }

      // Prevent unexpectedly huge broadcasts.

      const totalUsers = await User.countDocuments(filter);

      if (totalUsers === 0) {
        return res.status(404).json({
          success: false,
          message: "No active recipients found."
        });
      }

      if (totalUsers > MAX_BROADCAST_RECIPIENTS) {
        return res.status(413).json({
          success: false,
          message: "Recipient limit exceeded."
        });
      }

      users = await User.find(filter)
        .select("_id name email role")
        .sort({ _id: 1 })
        .lean();
    }

    if (!users.length) {
      return res.status(404).json({
        success: false,
        message: "No active recipients found."
      });
    }

    // =====================================
    // CREATE INDIVIDUAL NOTIFICATIONS
    // =====================================

    const notificationData = users.map((user) => ({
      recipient: user._id,
      targetRole: user.role,
      title: title.trim(),
      message: message.trim(),
      type,
      link: link.trim()
    }));

    const createdNotifications = await Notification.insertMany(
      notificationData,
      {
        ordered: true
      }
    );

    // =====================================
    // OPTIONAL EMAIL DELIVERY
    // =====================================

    let successfulEmails = 0;
    let failedEmails = 0;

    if (shouldSendEmail) {
      const emailResults = await sendEmailsInBatches(
        users,
        createdNotifications
      );

      successfulEmails = emailResults.successfulEmails;
      failedEmails = emailResults.failedEmails;
    }

    return res.status(201).json({
      success: true,
      message: "Notification sent successfully.",

      totalRecipients: users.length,

      successfulEmails,
      failedEmails,

      emailSent: successfulEmails > 0
    });

  } catch (error) {
    console.error("Send Notification Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to send notification."
    });
  }
};

// =============================================
// 2. GET MY NOTIFICATIONS
// =============================================

export const getMyNotifications = async (req, res) => {
  try {
    const { page, limit, skip } = getPagination(
      req.query
    );

    const filter = {
      recipient: req.user._id
    };

    const [notifications, total, unreadCount] =
      await Promise.all([
        Notification.find(filter)
          .sort({
            createdAt: -1,
            _id: -1
          })
          .skip(skip)
          .limit(limit)
          .lean(),

        Notification.countDocuments(filter),

        Notification.countDocuments({
          ...filter,
          isRead: false
        })
      ]);

    return res.status(200).json({
      success: true,

      total,
      unreadCount,

      pagination: {
        page,
        limit,
        totalPages: Math.ceil(total / limit)
      },

      notifications
    });

  } catch (error) {
    console.error("Get Notifications Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load notifications."
    });
  }
};

// =============================================
// 3. MARK SINGLE NOTIFICATION AS READ
// =============================================

export const markNotificationRead = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid notification ID."
      });
    }

    const notification = await Notification.findOneAndUpdate(
      {
        _id: id,
        recipient: req.user._id
      },
      {
        $set: {
          isRead: true
        },

        $setOnInsert: {}
      },
      {
        new: true,
        runValidators: true
      }
    );

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: "Notification not found."
      });
    }

    // Preserve the original read timestamp when already read.

    if (!notification.readAt) {
      notification.readAt = new Date();
      await notification.save();
    }

    return res.status(200).json({
      success: true,
      message: "Notification marked as read.",
      notification
    });

  } catch (error) {
    console.error("Mark Notification Read Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update notification."
    });
  }
};

// =============================================
// 4. MARK ALL NOTIFICATIONS AS READ
// =============================================

export const markAllRead = async (req, res) => {
  try {
    const now = new Date();

    const result = await Notification.updateMany(
      {
        recipient: req.user._id,
        isRead: false
      },
      {
        $set: {
          isRead: true,
          readAt: now
        }
      }
    );

    return res.status(200).json({
      success: true,
      message: "All notifications marked as read.",
      modifiedCount: result.modifiedCount
    });

  } catch (error) {
    console.error("Mark All Read Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update notifications."
    });
  }
};

// =============================================
// 5. DELETE SINGLE NOTIFICATION
// =============================================

export const deleteNotification = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid notification ID."
      });
    }

    const notification = await Notification.findOneAndDelete({
      _id: id,
      recipient: req.user._id
    });

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: "Notification not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Notification deleted successfully."
    });

  } catch (error) {
    console.error("Delete Notification Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete notification."
    });
  }
};

// =============================================
// 6. DELETE ALL MY NOTIFICATIONS
// =============================================

export const deleteAllNotifications = async (req, res) => {
  try {
    const result = await Notification.deleteMany({
      recipient: req.user._id
    });

    return res.status(200).json({
      success: true,
      message: "All notifications deleted successfully.",
      deletedCount: result.deletedCount
    });

  } catch (error) {
    console.error("Delete All Notifications Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete notifications."
    });
  }
};