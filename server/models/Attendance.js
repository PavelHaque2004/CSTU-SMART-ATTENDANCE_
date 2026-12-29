
import mongoose from "mongoose";

// ========================================
// ATTENDANCE SCHEMA
// CSTU SMART ATTENDANCE
// ========================================

const attendanceSchema = new mongoose.Schema(
  {

    // =====================================
    // 1. STUDENT
    // =====================================

    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      required: [true, "Student is required"]
    },

    // =====================================
    // 2. CLASS SESSION
    // =====================================

    classSession: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ClassSession",
      required: [true, "Class session is required"]
    },

    // =====================================
    // 3. COURSE
    // =====================================

    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Course",
      required: [true, "Course is required"]
    },

    // =====================================
    // 4. TEACHER
    // =====================================

    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Teacher",
      required: [true, "Teacher is required"]
    },

    // =====================================
    // 5. ATTENDANCE STATUS
    // =====================================

    status: {
      type: String,
      enum: {
        values: [
          "Present",
          "Absent",
          "Late"
        ],
        message: "Invalid attendance status"
      },
      default: "Present",
      required: true
    },

    // =====================================
    // 6. ATTENDANCE METHOD
    // =====================================

    attendanceMethod: {
      type: String,
      enum: {
        values: [
          "QR",
          "Manual",
          "Face"
        ],
        message: "Invalid attendance method"
      },
      default: "QR",
      required: true
    },

    // =====================================
    // 7. MARKED DATE
    // =====================================

    markedAt: {
      type: Date,
      default: Date.now,
      required: true,
      validate: {
        validator: function (value) {
          return (
            value instanceof Date &&
            !Number.isNaN(value.getTime())
          );
        },
        message: "Invalid attendance date"
      }
    }
  },
  {
    timestamps: true
  }
);

// ========================================
// PRE-VALIDATION
// ========================================

attendanceSchema.pre("validate", function () {

  // =====================================
  // NORMALIZE ATTENDANCE STATUS
  // =====================================

  if (typeof this.status === "string") {
    this.status = this.status.trim();
  }

  // =====================================
  // NORMALIZE ATTENDANCE METHOD
  // =====================================

  if (typeof this.attendanceMethod === "string") {
    this.attendanceMethod =
      this.attendanceMethod.trim();
  }
});

// ========================================
// INDEX 1: DUPLICATE ATTENDANCE PREVENTION
// ========================================
//
// One student can have only one attendance
// record for one class session.
//
// Historical records must never be deleted.

attendanceSchema.index(
  {
    student: 1,
    classSession: 1
  },
  {
    unique: true,
    name: "unique_student_class_session"
  }
);

// ========================================
// INDEX 2: STUDENT ATTENDANCE HISTORY
// ========================================

attendanceSchema.index(
  {
    student: 1,
    markedAt: -1
  },
  {
    name: "student_attendance_history"
  }
);

// ========================================
// INDEX 3: STUDENT STATUS ANALYTICS
// ========================================

attendanceSchema.index(
  {
    student: 1,
    status: 1,
    markedAt: -1
  },
  {
    name: "student_attendance_analytics"
  }
);

// ========================================
// INDEX 4: COURSE ATTENDANCE ANALYTICS
// ========================================

attendanceSchema.index(
  {
    course: 1,
    status: 1,
    markedAt: -1
  },
  {
    name: "course_attendance_analytics"
  }
);

// ========================================
// INDEX 5: TEACHER ATTENDANCE REPORT
// ========================================

attendanceSchema.index(
  {
    teacher: 1,
    markedAt: -1
  },
  {
    name: "teacher_attendance_history"
  }
);

// ========================================
// INDEX 6: CLASS SESSION ATTENDANCE
// ========================================

attendanceSchema.index(
  {
    classSession: 1,
    markedAt: -1
  },
  {
    name: "class_session_attendance"
  }
);

// ========================================
// MODEL EXPORT
// ========================================

const Attendance =
  mongoose.models.Attendance ||
  mongoose.model("Attendance", attendanceSchema);

export default Attendance;
