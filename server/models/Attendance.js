import mongoose from "mongoose";

const attendanceSchema = new mongoose.Schema(
  {
    // =====================================
    // STUDENT
    // =====================================

    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      required: [true, "Student is required"]
    },

    // =====================================
    // CLASS SESSION
    // =====================================

    classSession: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ClassSession",
      required: [true, "Class session is required"]
    },

    // =====================================
    // COURSE
    // =====================================

    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Course",
      required: [true, "Course is required"]
    },

    // =====================================
    // TEACHER
    // =====================================

    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Teacher",
      required: [true, "Teacher is required"]
    },

    // =====================================
    // ATTENDANCE STATUS
    // =====================================

    status: {
      type: String,
      enum: ["Present", "Absent", "Late"],
      default: "Present",
      required: true
    },

    // =====================================
    // ATTENDANCE METHOD
    // =====================================

    attendanceMethod: {
      type: String,
      enum: ["QR", "Manual", "Face"],
      default: "QR",
      required: true
    },

    // =====================================
    // MARKED DATE
    // =====================================

    markedAt: {
      type: Date,
      default: Date.now,
      required: true
    }
  },
  {
    timestamps: true
  }
);

// =====================================
// 1. DUPLICATE ATTENDANCE PREVENTION
// =====================================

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

// =====================================
// 2. STUDENT ATTENDANCE HISTORY
// =====================================

attendanceSchema.index(
  {
    student: 1,
    markedAt: -1
  },
  {
    name: "student_attendance_history"
  }
);

// =====================================
// 3. COURSE ATTENDANCE ANALYTICS
// =====================================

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

// =====================================
// 4. TEACHER ATTENDANCE REPORT
// =====================================

attendanceSchema.index(
  {
    teacher: 1,
    markedAt: -1
  },
  {
    name: "teacher_attendance_history"
  }
);

// =====================================
// 5. CLASS SESSION ATTENDANCE
// =====================================

attendanceSchema.index(
  {
    classSession: 1,
    markedAt: -1
  },
  {
    name: "class_session_attendance"
  }
);

// =====================================
// MODEL
// =====================================

const Attendance =
  mongoose.models.Attendance ||
  mongoose.model("Attendance", attendanceSchema);

export default Attendance;