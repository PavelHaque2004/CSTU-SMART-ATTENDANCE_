
import mongoose from "mongoose";

// ========================================
// ENROLLMENT SCHEMA
// CSTU SMART ATTENDANCE
// ========================================

const enrollmentSchema = new mongoose.Schema(
  {

    // =====================================
    // 1. STUDENT REFERENCE
    // =====================================

    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      required: [true, "Student reference is required"]
    },

    // =====================================
    // 2. COURSE REFERENCE
    // =====================================

    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Course",
      required: [true, "Course reference is required"]
    },

    // =====================================
    // 3. ENROLLMENT DATE
    // =====================================

    enrollmentDate: {
      type: Date,
      default: Date.now,
      required: [true, "Enrollment date is required"],
      validate: {
        validator: function (value) {
          return value instanceof Date &&
            !Number.isNaN(value.getTime());
        },
        message: "Invalid enrollment date"
      }
    },

    // =====================================
    // 4. ENROLLMENT STATUS
    // =====================================
    // true  = Currently enrolled
    // false = Historical / inactive enrollment
    //
    // Never delete historical enrollment records.

    isActive: {
      type: Boolean,
      default: true,
      required: true
    }
  },
  {
    timestamps: true
  }
);

// ========================================
// INDEX 1: PREVENT DUPLICATE ENROLLMENT
// ========================================
//
// One student can have only one enrollment
// document for a particular course.
//
// Existing enrollment can be reactivated.

enrollmentSchema.index(
  {
    student: 1,
    course: 1
  },
  {
    unique: true,
    name: "unique_student_course_enrollment"
  }
);

// ========================================
// INDEX 2: COURSE ENROLLMENT SEARCH
// ========================================

enrollmentSchema.index(
  {
    course: 1,
    isActive: 1
  },
  {
    name: "course_active_enrollment_lookup"
  }
);

// ========================================
// INDEX 3: STUDENT ENROLLMENT SEARCH
// ========================================

enrollmentSchema.index(
  {
    student: 1,
    isActive: 1
  },
  {
    name: "student_active_enrollment_lookup"
  }
);

// ========================================
// INDEX 4: STUDENT ENROLLMENT HISTORY
// ========================================

enrollmentSchema.index(
  {
    student: 1,
    createdAt: -1
  },
  {
    name: "student_enrollment_history_lookup"
  }
);

// ========================================
// MODEL EXPORT
// ========================================

const Enrollment =
  mongoose.models.Enrollment ||
  mongoose.model("Enrollment", enrollmentSchema);

export default Enrollment;
