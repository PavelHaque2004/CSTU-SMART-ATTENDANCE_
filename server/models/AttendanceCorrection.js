import mongoose from "mongoose";

const attendanceCorrectionSchema = new mongoose.Schema(
  {
    // =====================================
    // STUDENT
    // =====================================

    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      required: true
    },

    // =====================================
    // ATTENDANCE RECORD
    // =====================================

    attendance: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Attendance",
      required: true
    },

    // =====================================
    // CORRECTION REASON
    // =====================================

    reason: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000
    },

    // =====================================
    // REQUESTED ATTENDANCE STATUS
    // =====================================

    requestedStatus: {
      type: String,
      enum: ["Present", "Absent", "Late"],
      required: true
    },

    // =====================================
    // REQUEST STATUS
    // =====================================

    status: {
      type: String,
      enum: ["Pending", "Approved", "Rejected"],
      default: "Pending"
    },

    // =====================================
    // ADMIN REVIEWER
    // =====================================

    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    }
  },
  {
    timestamps: true
  }
);

// =====================================
// 1. STUDENT CORRECTION HISTORY
// =====================================

attendanceCorrectionSchema.index(
  {
    student: 1,
    createdAt: -1
  },
  {
    name: "student_correction_history"
  }
);

// =====================================
// 2. ADMIN STATUS FILTERING
// =====================================

attendanceCorrectionSchema.index(
  {
    status: 1,
    createdAt: -1
  },
  {
    name: "correction_status_history"
  }
);

// =====================================
// 3. ATTENDANCE-WISE CORRECTION LOOKUP
// =====================================

attendanceCorrectionSchema.index(
  {
    attendance: 1
  },
  {
    name: "attendance_correction_lookup"
  }
);

// =====================================
// 4. REVIEWER HISTORY
// =====================================

attendanceCorrectionSchema.index(
  {
    reviewedBy: 1,
    updatedAt: -1
  },
  {
    name: "reviewer_correction_history"
  }
);

// =====================================
// MODEL
// =====================================

const AttendanceCorrection =
  mongoose.models.AttendanceCorrection ||
  mongoose.model(
    "AttendanceCorrection",
    attendanceCorrectionSchema
  );

export default AttendanceCorrection;