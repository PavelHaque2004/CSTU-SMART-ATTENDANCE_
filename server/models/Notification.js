import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    // =====================================
    // NOTIFICATION RECIPIENT
    // =====================================

    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },

    // =====================================
    // TARGET ROLE
    // =====================================

    targetRole: {
      type: String,
      enum: ["admin", "teacher", "student", "all"],
      default: "all"
    },

    // =====================================
    // NOTIFICATION TITLE
    // =====================================

    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200
    },

    // =====================================
    // NOTIFICATION MESSAGE
    // =====================================

    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 5000
    },

    // =====================================
    // NOTIFICATION TYPE
    // =====================================

    type: {
      type: String,
      enum: [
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
      ],
      default: "General"
    },

    // =====================================
    // READ STATUS
    // =====================================

    isRead: {
      type: Boolean,
      default: false
    },

    readAt: {
      type: Date,
      default: null
    },

    // =====================================
    // EMAIL STATUS
    // =====================================

    emailSent: {
      type: Boolean,
      default: false
    },

    emailSentAt: {
      type: Date,
      default: null
    },

    // =====================================
    // FRONTEND LINK
    // =====================================

    link: {
      type: String,
      trim: true,
      default: "",
      maxlength: 500
    }
  },
  {
    timestamps: true
  }
);

// =====================================
// 1. USER NOTIFICATION HISTORY
// =====================================

notificationSchema.index(
  {
    recipient: 1,
    createdAt: -1
  },
  {
    name: "notification_recipient_history"
  }
);

// =====================================
// 2. UNREAD NOTIFICATIONS
// =====================================

notificationSchema.index(
  {
    recipient: 1,
    isRead: 1,
    createdAt: -1
  },
  {
    name: "notification_unread_lookup"
  }
);

// =====================================
// 3. ROLE-BASED NOTIFICATIONS
// =====================================

notificationSchema.index(
  {
    targetRole: 1,
    createdAt: -1
  },
  {
    name: "notification_role_history"
  }
);

// =====================================
// 4. EMAIL DELIVERY TRACKING
// =====================================

notificationSchema.index(
  {
    emailSent: 1,
    createdAt: -1
  },
  {
    name: "notification_email_status"
  }
);

// =====================================
// MODEL
// =====================================

const Notification =
  mongoose.models.Notification ||
  mongoose.model("Notification", notificationSchema);

export default Notification;