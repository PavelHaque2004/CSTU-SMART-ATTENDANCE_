
import mongoose from "mongoose";

// ========================================
// NOTIFICATION SCHEMA
// ========================================

const notificationSchema = new mongoose.Schema(
  {

    // =====================================
    // 1. NOTIFICATION RECIPIENT
    // =====================================

    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },

    // =====================================
    // 2. TARGET ROLE
    // =====================================

    targetRole: {
      type: String,
      enum: {
        values: [
          "admin",
          "teacher",
          "student",
          "all"
        ],
        message: "Invalid notification target role"
      },
      default: "all"
    },

    // =====================================
    // 3. NOTIFICATION TITLE
    // =====================================

    title: {
      type: String,
      required: [true, "Notification title is required"],
      trim: true,
      minlength: [2, "Title must be at least 2 characters"],
      maxlength: [
        200,
        "Title cannot exceed 200 characters"
      ]
    },

    // =====================================
    // 4. NOTIFICATION MESSAGE
    // =====================================

    message: {
      type: String,
      required: [true, "Notification message is required"],
      trim: true,
      minlength: [1, "Message cannot be empty"],
      maxlength: [
        5000,
        "Message cannot exceed 5000 characters"
      ]
    },

    // =====================================
    // 5. NOTIFICATION TYPE
    // =====================================

    type: {
      type: String,

      enum: {
        values: [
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
        message: "Invalid notification type"
      },

      default: "General"
    },

    // =====================================
    // 6. READ STATUS
    // =====================================

    isRead: {
      type: Boolean,
      default: false,
      required: true
    },

    readAt: {
      type: Date,
      default: null
    },

    // =====================================
    // 7. EMAIL STATUS
    // =====================================

    emailSent: {
      type: Boolean,
      default: false,
      required: true
    },

    emailSentAt: {
      type: Date,
      default: null
    },

    // =====================================
    // 8. FRONTEND LINK
    // =====================================

    link: {
      type: String,
      trim: true,
      default: "",
      maxlength: [
        500,
        "Notification link cannot exceed 500 characters"
      ]
    }
  },
  {
    timestamps: true,
    versionKey: false
  }
);

// ========================================
// PRE-VALIDATION
// ========================================

notificationSchema.pre("validate", function () {

  // =====================================
  // READ STATUS VALIDATION
  // =====================================

  if (this.isRead && !this.readAt) {
    this.readAt = new Date();
  }

  if (!this.isRead) {
    this.readAt = null;
  }

  // =====================================
  // EMAIL STATUS VALIDATION
  // =====================================

  if (this.emailSent && !this.emailSentAt) {
    this.emailSentAt = new Date();
  }

  if (!this.emailSent) {
    this.emailSentAt = null;
  }

  // =====================================
  // RECIPIENT AND ROLE VALIDATION
  // =====================================

  // A notification can be:
  // 1. Personal: recipient is provided.
  // 2. Role-based: recipient is null and targetRole
  //    identifies the intended audience.

  if (this.recipient && this.targetRole === "all") {
    this.invalidate(
      "targetRole",
      "Personal notifications should not target all roles."
    );
  }
});

// ========================================
// INDEX 1: USER NOTIFICATION HISTORY
// ========================================

notificationSchema.index(
  {
    recipient: 1,
    createdAt: -1
  },
  {
    name: "notification_recipient_history"
  }
);

// ========================================
// INDEX 2: UNREAD NOTIFICATIONS
// ========================================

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

// ========================================
// INDEX 3: ROLE-BASED NOTIFICATIONS
// ========================================

notificationSchema.index(
  {
    targetRole: 1,
    createdAt: -1
  },
  {
    name: "notification_role_history"
  }
);

// ========================================
// INDEX 4: EMAIL DELIVERY TRACKING
// ========================================

notificationSchema.index(
  {
    emailSent: 1,
    createdAt: -1
  },
  {
    name: "notification_email_status"
  }
);

// ========================================
// MODEL EXPORT
// ========================================

const Notification =
  mongoose.models.Notification ||
  mongoose.model(
    "Notification",
    notificationSchema
  );

export default Notification;
