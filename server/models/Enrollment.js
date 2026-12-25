import mongoose from "mongoose";

const enrollmentSchema = new mongoose.Schema(
  {
    // =====================================
    // STUDENT REFERENCE
    // =====================================

    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      required: [true, "Student reference is required"]
    },

    // =====================================
    // COURSE REFERENCE
    // =====================================

    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Course",
      required: [true, "Course reference is required"]
    },

    // =====================================
    // ENROLLMENT DATE
    // =====================================

    enrollmentDate: {
      type: Date,
      default: Date.now,
      required: true
    },

    // =====================================
    // ENROLLMENT STATUS
    // =====================================

    isActive: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true
  }
);

// =====================================
// 1. DUPLICATE ENROLLMENT PREVENTION
// =====================================

enrollmentSchema.index(
  {
    student: 1,
    course: 1
  },
  {
    unique: true
  }
);

// =====================================
// 2. COURSE ENROLLMENT SEARCH
// =====================================

enrollmentSchema.index({
  course: 1,
  isActive: 1
});

// =====================================
// 3. STUDENT ENROLLMENT SEARCH
// =====================================

enrollmentSchema.index({
  student: 1,
  isActive: 1
});

// =====================================
// MODEL
// =====================================

const Enrollment =
  mongoose.models.Enrollment ||
  mongoose.model("Enrollment", enrollmentSchema);

export default Enrollment;