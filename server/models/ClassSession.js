import mongoose from "mongoose";

const classSessionSchema = new mongoose.Schema(
  {
    // =====================================
    // COURSE
    // =====================================

    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Course",
      required: true
    },

    // =====================================
    // TEACHER
    // =====================================

    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Teacher",
      required: true
    },

    // =====================================
    // SESSION TITLE
    // =====================================

    sessionTitle: {
      type: String,
      trim: true,
      default: ""
    },

    // Backward compatibility
    topic: {
      type: String,
      trim: true,
      default: ""
    },

    // =====================================
    // CLASS DATE
    // =====================================

    date: {
      type: Date,
      default: Date.now
    },

    // =====================================
    // CLASS TIME
    // =====================================

    startTime: {
      type: Date,
      default: Date.now
    },

    endTime: {
      type: Date,
      default: null
    },

    // =====================================
    // CLASSROOM
    // =====================================

    room: {
      type: String,
      trim: true,
      default: ""
    },

    // =====================================
    // QR VERSION CONTROL
    // =====================================

    qrVersion: {
      type: Number,
      default: 0,
      min: 0
    },

    qrToken: {
      type: String,
      default: null
    },

    qrExpiresAt: {
      type: Date,
      default: null
    },

    // =====================================
    // SESSION STATUS
    // =====================================

    status: {
      type: String,
      enum: [
        "Scheduled",
        "Active",
        "Completed",
        "Cancelled"
      ],
      default: "Scheduled"
    }
  },
  {
    timestamps: true
  }
);

// =====================================
// BACKWARD COMPATIBILITY
// =====================================

classSessionSchema.pre("validate", function () {
  if (!this.sessionTitle && this.topic) {
    this.sessionTitle = this.topic;
  }

  if (!this.topic && this.sessionTitle) {
    this.topic = this.sessionTitle;
  }
});

// =====================================
// 1. COURSE SESSION HISTORY
// =====================================

classSessionSchema.index(
  {
    course: 1,
    date: -1
  },
  {
    name: "course_session_history"
  }
);

// =====================================
// 2. TEACHER SESSION FILTERING
// =====================================

classSessionSchema.index(
  {
    teacher: 1,
    status: 1
  },
  {
    name: "teacher_session_status"
  }
);

// =====================================
// 3. SESSION STATUS & TIME
// =====================================

classSessionSchema.index(
  {
    status: 1,
    startTime: -1
  },
  {
    name: "session_status_start_time"
  }
);

// =====================================
// MODEL
// =====================================

const ClassSession =
  mongoose.models.ClassSession ||
  mongoose.model("ClassSession", classSessionSchema);

export default ClassSession;