
import mongoose from "mongoose";

// ========================================
// CLASS SESSION SCHEMA
// CSTU SMART ATTENDANCE
// ========================================

const classSessionSchema = new mongoose.Schema(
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
      ref: "Teacher",
      required: [true, "Teacher is required"]
    },

    // =====================================
    // 3. SESSION TITLE
    // =====================================

    sessionTitle: {
      type: String,
      trim: true,
      default: "",
      maxlength: [
        200,
        "Session title cannot exceed 200 characters"
      ]
    },

    // Backward compatibility
    topic: {
      type: String,
      trim: true,
      default: "",
      maxlength: [
        200,
        "Topic cannot exceed 200 characters"
      ]
    },

    // =====================================
    // 4. CLASS DATE
    // =====================================

    date: {
      type: Date,
      default: Date.now,
      required: true
    },

    // =====================================
    // 5. CLASS START TIME
    // =====================================

    startTime: {
      type: Date,
      default: Date.now,
      required: true
    },

    // =====================================
    // 6. CLASS END TIME
    // =====================================

    endTime: {
      type: Date,
      default: null
    },

    // =====================================
    // 7. CLASSROOM
    // =====================================

    room: {
      type: String,
      trim: true,
      default: "",
      maxlength: [
        100,
        "Room cannot exceed 100 characters"
      ]
    },

    // =====================================
    // 8. QR VERSION CONTROL
    // =====================================

    qrVersion: {
      type: Number,
      default: 0,
      min: [
        0,
        "QR version cannot be negative"
      ],
      validate: {
        validator: Number.isInteger,
        message: "QR version must be an integer"
      }
    },

    // =====================================
    // 9. QR TOKEN
    // =====================================

    qrToken: {
      type: String,
      default: null,
      select: false
    },

    // =====================================
    // 10. QR EXPIRY
    // =====================================

    qrExpiresAt: {
      type: Date,
      default: null
    },

    // =====================================
    // 11. SESSION STATUS
    // =====================================

    status: {
      type: String,
      enum: {
        values: [
          "Scheduled",
          "Active",
          "Completed",
          "Cancelled"
        ],
        message: "Invalid class session status"
      },
      default: "Scheduled"
    }
  },
  {
    timestamps: true
  }
);

// ========================================
// PRE-VALIDATION
// ========================================

classSessionSchema.pre("validate", function () {

  // =====================================
  // 1. SESSION TITLE SYNCHRONIZATION
  // =====================================

  if (!this.sessionTitle && this.topic) {
    this.sessionTitle = this.topic;
  }

  if (!this.topic && this.sessionTitle) {
    this.topic = this.sessionTitle;
  }

  if (this.sessionTitle) {
    this.sessionTitle = this.sessionTitle.trim();
  }

  if (this.topic) {
    this.topic = this.topic.trim();
  }

  // =====================================
  // 2. NORMALIZE ROOM
  // =====================================

  if (this.room) {
    this.room = this.room.trim();
  }

  // =====================================
  // 3. VALIDATE CLASS TIMING
  // =====================================

  if (
    this.startTime &&
    this.endTime &&
    this.endTime <= this.startTime
  ) {
    this.invalidate(
      "endTime",
      "Class end time must be later than start time."
    );
  }

  // =====================================
  // 4. VALIDATE QR INFORMATION
  // =====================================

  const hasQrToken = Boolean(this.qrToken);
  const hasQrExpiry = Boolean(this.qrExpiresAt);

  if (hasQrToken !== hasQrExpiry) {
    this.invalidate(
      "qrToken",
      "QR token and expiry must be provided together."
    );
  }

  if (
    this.qrExpiresAt &&
    (
      !(this.qrExpiresAt instanceof Date) ||
      Number.isNaN(this.qrExpiresAt.getTime())
    )
  ) {
    this.invalidate(
      "qrExpiresAt",
      "Invalid QR expiry date."
    );
  }

  // =====================================
  // 5. VALIDATE QR VERSION
  // =====================================

  if (
    !Number.isInteger(this.qrVersion) ||
    this.qrVersion < 0
  ) {
    this.invalidate(
      "qrVersion",
      "QR version must be a non-negative integer."
    );
  }

  // =====================================
  // 6. COMPLETED SESSION VALIDATION
  // =====================================

  if (
    this.status === "Completed" &&
    this.endTime &&
    this.endTime <= this.startTime
  ) {
    this.invalidate(
      "endTime",
      "Completed session must have a valid end time."
    );
  }
});

// ========================================
// INDEX 1: COURSE SESSION HISTORY
// ========================================

classSessionSchema.index(
  {
    course: 1,
    date: -1
  },
  {
    name: "course_session_history"
  }
);

// ========================================
// INDEX 2: TEACHER SESSION FILTERING
// ========================================

classSessionSchema.index(
  {
    teacher: 1,
    status: 1
  },
  {
    name: "teacher_session_status"
  }
);

// ========================================
// INDEX 3: SESSION STATUS & TIME
// ========================================

classSessionSchema.index(
  {
    status: 1,
    startTime: -1
  },
  {
    name: "session_status_start_time"
  }
);

// ========================================
// MODEL EXPORT
// ========================================

const ClassSession =
  mongoose.models.ClassSession ||
  mongoose.model("ClassSession", classSessionSchema);

export default ClassSession;
