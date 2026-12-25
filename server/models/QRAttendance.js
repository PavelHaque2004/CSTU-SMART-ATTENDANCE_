import mongoose from "mongoose";

const qrAttendanceSchema = new mongoose.Schema(
  {
    // =====================================
    // QR SESSION
    // =====================================

    session: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "QRSession",
      required: true
    },

    // =====================================
    // STUDENT
    // =====================================

    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    // =====================================
    // ATTENDANCE STATUS
    // =====================================

    status: {
      type: String,
      enum: ["Present"],
      default: "Present"
    },

    // =====================================
    // ATTENDANCE TIME
    // =====================================

    markedAt: {
      type: Date,
      default: Date.now
    },

    // =====================================
    // ATTENDANCE METHOD
    // =====================================

    method: {
      type: String,
      enum: ["QR"],
      default: "QR"
    }
  },
  {
    timestamps: true
  }
);

// =====================================
// 1. PREVENT DUPLICATE ATTENDANCE
// =====================================

qrAttendanceSchema.index(
  {
    session: 1,
    student: 1
  },
  {
    unique: true,
    name: "unique_qr_session_student"
  }
);

// =====================================
// 2. SESSION-WISE ATTENDANCE
// =====================================

qrAttendanceSchema.index(
  {
    session: 1,
    markedAt: -1
  },
  {
    name: "qr_session_attendance_history"
  }
);

// =====================================
// 3. STUDENT-WISE ATTENDANCE HISTORY
// =====================================

qrAttendanceSchema.index(
  {
    student: 1,
    markedAt: -1
  },
  {
    name: "qr_student_attendance_history"
  }
);

// =====================================
// MODEL
// =====================================

const QRAttendance =
  mongoose.models.QRAttendance ||
  mongoose.model("QRAttendance", qrAttendanceSchema);

export default QRAttendance;