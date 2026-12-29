
import mongoose from "mongoose";

// ========================================
// QR SESSION SCHEMA
// ========================================

const qrSessionSchema = new mongoose.Schema(
  {
    // =====================================
    // 1. COURSE
    // =====================================

    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Course",
      required: [true, "Course is required"]
    },

    // =====================================
    // 2. TEACHER
    // =====================================

    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Teacher is required"]
    },

    // =====================================
    // 3. SESSION TITLE
    // =====================================

    sessionTitle: {
      type: String,
      required: [true, "Session title is required"],
      trim: true,
      minlength: [2, "Session title must be at least 2 characters"],
      maxlength: [200, "Session title cannot exceed 200 characters"]
    },

    // =====================================
    // 4. CLASSROOM
    // =====================================

    room: {
      type: String,
      trim: true,
      default: "Not specified",
      maxlength: [50, "Room cannot exceed 50 characters"]
    },

    // =====================================
    // 5. QR TOKEN
    // =====================================

    qrToken: {
      type: String,
      default: null,
      trim: true,
      maxlength: 500
    },

    // =====================================
    // 6. QR TOKEN EXPIRY
    // =====================================

    qrExpiresAt: {
      type: Date,
      default: null
    },

    // =====================================
    // 7. SESSION EXPIRY
    // =====================================

    sessionExpiresAt: {
      type: Date,
      required: [true, "Session expiry is required"]
    },

    // =====================================
    // 8. SESSION STATUS
    // =====================================

    status: {
      type: String,
      enum: {
        values: [
          "Active",
          "Completed",
          "Cancelled"
        ],
        message: "Invalid QR session status"
      },
      default: "Active",
      required: true
    },

    // =====================================
    // 9. TOTAL ATTENDANCE
    // =====================================

    totalAttendance: {
      type: Number,
      default: 0,
      required: true,
      min: [0, "Attendance count cannot be negative"],
      validate: {
        validator: Number.isInteger,
        message: "Attendance count must be a whole number"
      }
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

qrSessionSchema.pre("validate", function () {

  // =====================================
  // SESSION TITLE
  // =====================================

  if (this.sessionTitle) {
    this.sessionTitle = this.sessionTitle.trim();
  }

  // =====================================
  // ROOM
  // =====================================

  if (this.room) {
    this.room = this.room.trim();
  }

  // =====================================
  // QR TOKEN VALIDATION
  // =====================================

  const hasToken = Boolean(this.qrToken);
  const hasQrExpiry = Boolean(this.qrExpiresAt);

  if (hasToken !== hasQrExpiry) {
    this.invalidate(
      "qrToken",
      "QR token and QR expiry must be provided together"
    );
  }

  // =====================================
  // QR EXPIRY VALIDATION
  // =====================================

  if (
    this.qrExpiresAt &&
    Number.isNaN(this.qrExpiresAt.getTime())
  ) {
    this.invalidate(
      "qrExpiresAt",
      "Invalid QR expiry date"
    );
  }

  // =====================================
  // SESSION EXPIRY VALIDATION
  // =====================================

  if (
    this.sessionExpiresAt &&
    Number.isNaN(this.sessionExpiresAt.getTime())
  ) {
    this.invalidate(
      "sessionExpiresAt",
      "Invalid session expiry date"
    );
  }

  // =====================================
  // QR EXPIRY VS SESSION EXPIRY
  // =====================================

  if (
    this.qrExpiresAt &&
    this.sessionExpiresAt &&
    this.qrExpiresAt > this.sessionExpiresAt
  ) {
    this.invalidate(
      "qrExpiresAt",
      "QR expiry cannot be later than session expiry"
    );
  }

  // =====================================
  // COMPLETED / CANCELLED SESSION
  // =====================================

  if (
    this.status === "Completed" ||
    this.status === "Cancelled"
  ) {
    this.qrToken = null;
    this.qrExpiresAt = null;
  }
});

// ========================================
// INDEX 1: TEACHER SESSION HISTORY
// ========================================

qrSessionSchema.index(
  {
    teacher: 1,
    createdAt: -1
  },
  {
    name: "qr_teacher_session_history"
  }
);

// ========================================
// INDEX 2: COURSE SESSION HISTORY
// ========================================

qrSessionSchema.index(
  {
    course: 1,
    createdAt: -1
  },
  {
    name: "qr_course_session_history"
  }
);

// ========================================
// INDEX 3: SESSION STATUS & EXPIRY
// ========================================

qrSessionSchema.index(
  {
    status: 1,
    sessionExpiresAt: 1
  },
  {
    name: "qr_session_status_expiry"
  }
);

// ========================================
// INDEX 4: QR TOKEN LOOKUP
// ========================================

qrSessionSchema.index(
  {
    qrToken: 1
  },
  {
    name: "qr_token_lookup",
    sparse: true
  }
);

// ========================================
// MODEL REGISTRATION
// ========================================

const QRSession =
  mongoose.models.QRSession ||
  mongoose.model(
    "QRSession",
    qrSessionSchema
  );

export default QRSession;
