import mongoose from "mongoose";

const qrSessionSchema = new mongoose.Schema(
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
      ref: "User",
      required: true
    },

    // =====================================
    // SESSION TITLE
    // =====================================

    sessionTitle: {
      type: String,
      required: true,
      trim: true
    },

    // =====================================
    // CLASSROOM
    // =====================================

    room: {
      type: String,
      trim: true,
      default: "Not specified"
    },

    // =====================================
    // QR TOKEN
    // =====================================

    qrToken: {
      type: String,
      default: null
    },

    qrExpiresAt: {
      type: Date,
      default: null
    },

    // =====================================
    // SESSION EXPIRY
    // =====================================

    sessionExpiresAt: {
      type: Date,
      required: true
    },

    // =====================================
    // SESSION STATUS
    // =====================================

    status: {
      type: String,
      enum: ["Active", "Completed", "Cancelled"],
      default: "Active"
    },

    // =====================================
    // ATTENDANCE COUNT
    // =====================================

    totalAttendance: {
      type: Number,
      default: 0,
      min: 0
    }
  },
  {
    timestamps: true
  }
);

// =====================================
// 1. TEACHER SESSION HISTORY
// =====================================

qrSessionSchema.index(
  {
    teacher: 1,
    createdAt: -1
  },
  {
    name: "qr_teacher_session_history"
  }
);

// =====================================
// 2. COURSE SESSION HISTORY
// =====================================

qrSessionSchema.index(
  {
    course: 1,
    createdAt: -1
  },
  {
    name: "qr_course_session_history"
  }
);

// =====================================
// 3. SESSION STATUS & EXPIRY
// =====================================

qrSessionSchema.index(
  {
    status: 1,
    sessionExpiresAt: 1
  },
  {
    name: "qr_session_status_expiry"
  }
);

// =====================================
// 4. QR TOKEN LOOKUP
// =====================================

qrSessionSchema.index(
  {
    qrToken: 1
  },
  {
    name: "qr_token_lookup",
    sparse: true
  }
);

// =====================================
// MODEL
// =====================================

const QRSession =
  mongoose.models.QRSession ||
  mongoose.model("QRSession", qrSessionSchema);

export default QRSession;