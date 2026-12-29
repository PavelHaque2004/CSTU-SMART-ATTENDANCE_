
import mongoose from "mongoose";

// ========================================
// QR ATTENDANCE SCHEMA
// ========================================

const qrAttendanceSchema = new mongoose.Schema(
  {
    // =====================================
    // QR SESSION
    // =====================================

    session: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "QRSession",
      required: [true, "QR session is required"]
    },

    // =====================================
    // STUDENT
    // =====================================

    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Student is required"]
    },

    // =====================================
    // ATTENDANCE STATUS
    // =====================================

    status: {
      type: String,
      enum: {
        values: ["Present"],
        message: "Invalid QR attendance status"
      },
      default: "Present",
      required: true
    },

    // =====================================
    // ATTENDANCE TIME
    // =====================================

    markedAt: {
      type: Date,
      default: Date.now,
      required: true
    },

    // =====================================
    // ATTENDANCE METHOD
    // =====================================

    method: {
      type: String,
      enum: {
        values: ["QR"],
        message: "QR attendance method must be QR"
      },
      default: "QR",
      required: true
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

qrAttendanceSchema.pre("validate", function () {
  if (
    this.markedAt &&
    Number.isNaN(this.markedAt.getTime())
  ) {
    this.invalidate(
      "markedAt",
      "Invalid attendance date"
    );
  }
});

// ========================================
// INDEX 1: PREVENT DUPLICATE ATTENDANCE
// ========================================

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

// ========================================
// INDEX 2: SESSION ATTENDANCE HISTORY
// ========================================

qrAttendanceSchema.index(
  {
    session: 1,
    markedAt: -1
  },
  {
    name: "qr_session_attendance_history"
  }
);

// ========================================
// INDEX 3: STUDENT ATTENDANCE HISTORY
// ========================================

qrAttendanceSchema.index(
  {
    student: 1,
    markedAt: -1
  },
  {
    name: "qr_student_attendance_history"
  }
);

// ========================================
// MODEL REGISTRATION
// ========================================

const QRAttendance =
  mongoose.models.QRAttendance ||
  mongoose.model(
    "QRAttendance",
    qrAttendanceSchema
  );

export default QRAttendance;
