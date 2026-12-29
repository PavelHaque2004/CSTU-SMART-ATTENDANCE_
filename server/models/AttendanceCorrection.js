
import mongoose from "mongoose";

// ========================================
// ATTENDANCE CORRECTION SCHEMA
// CSTU SMART ATTENDANCE
// ========================================

const attendanceCorrectionSchema = new mongoose.Schema(
  {

    // =====================================
    // 1. STUDENT
    // =====================================

    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      required: [true, "Student reference is required"]
    },

    // =====================================
    // 2. ATTENDANCE RECORD
    // =====================================

    attendance: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Attendance",
      required: [true, "Attendance reference is required"]
    },

    // =====================================
    // 3. CORRECTION REASON
    // =====================================

    reason: {
      type: String,
      required: [true, "Correction reason is required"],
      trim: true,
      minlength: [5, "Reason must be at least 5 characters"],
      maxlength: [1000, "Reason cannot exceed 1000 characters"]
    },

    // =====================================
    // 4. REQUESTED ATTENDANCE STATUS
    // =====================================

    requestedStatus: {
      type: String,
      enum: {
        values: [
          "Present",
          "Absent",
          "Late"
        ],
        message: "Invalid requested attendance status"
      },
      required: [true, "Requested status is required"]
    },

    // =====================================
    // 5. REQUEST STATUS
    // =====================================

    status: {
      type: String,
      enum: {
        values: [
          "Pending",
          "Approved",
          "Rejected"
        ],
        message: "Invalid correction request status"
      },
      default: "Pending",
      required: true
    },

    // =====================================
    // 6. ADMIN REVIEWER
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

// ========================================
// PRE-VALIDATION
// ========================================

attendanceCorrectionSchema.pre("validate", function () {

  // Normalize reason
  if (this.reason) {
    this.reason = this.reason.trim();
  }

  // Reviewed requests must have a reviewer.
  if (
    this.status !== "Pending" &&
    !this.reviewedBy
  ) {
    this.invalidate(
      "reviewedBy",
      "A reviewer is required for approved or rejected requests."
    );
  }

  // Pending requests should not have a reviewer.
  if (
    this.status === "Pending" &&
    this.reviewedBy
  ) {
    this.invalidate(
      "reviewedBy",
      "Pending requests cannot have a reviewer."
    );
  }
});

// ========================================
// INDEX 1: STUDENT CORRECTION HISTORY
// ========================================

attendanceCorrectionSchema.index(
  {
    student: 1,
    createdAt: -1
  },
  {
    name: "student_correction_history"
  }
);

// ========================================
// INDEX 2: ADMIN STATUS FILTERING
// ========================================

attendanceCorrectionSchema.index(
  {
    status: 1,
    createdAt: -1
  },
  {
    name: "correction_status_history"
  }
);

// ========================================
// INDEX 3: ATTENDANCE-WISE CORRECTION LOOKUP
// ========================================

attendanceCorrectionSchema.index(
  {
    attendance: 1
  },
  {
    name: "attendance_correction_lookup"
  }
);

// ========================================
// INDEX 4: REVIEWER HISTORY
// ========================================

attendanceCorrectionSchema.index(
  {
    reviewedBy: 1,
    updatedAt: -1
  },
  {
    name: "reviewer_correction_history"
  }
);

// ========================================
// INDEX 5: PREVENT MULTIPLE PENDING REQUESTS
// ========================================
//
// A student cannot create multiple pending
// correction requests for the same attendance.
//
// Approved and rejected historical requests
// remain preserved.

attendanceCorrectionSchema.index(
  {
    student: 1,
    attendance: 1
  },
  {
    unique: true,
    partialFilterExpression: {
      status: "Pending"
    },
    name: "unique_pending_student_attendance_correction"
  }
);

// ========================================
// MODEL EXPORT
// ========================================

const AttendanceCorrection =
  mongoose.models.AttendanceCorrection ||
  mongoose.model(
    "AttendanceCorrection",
    attendanceCorrectionSchema
  );

export default AttendanceCorrection;
