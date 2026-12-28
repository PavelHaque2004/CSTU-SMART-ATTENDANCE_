import mongoose from "mongoose";

// ========================================
// STUDENT SCHEMA
// ========================================

const studentSchema = new mongoose.Schema(
  {
    // USER REFERENCE
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true
    },

    // STUDENT INFORMATION
    studentId: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },

    fullName: {
      type: String,
      required: true,
      trim: true
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },

    phone: {
      type: String,
      required: true,
      trim: true
    },

    // ACADEMIC INFORMATION
    department: {
      type: String,
      required: true,
      trim: true
    },

    batch: {
      type: String,
      required: true,
      trim: true
    },

    year: {
      type: Number,
      required: true,
      min: 1,
      max: 4
    },

    semester: {
      type: String,
      required: true,
      enum: [
        "1st Semester",
        "2nd Semester",
        "3rd Semester",
        "4th Semester",
        "5th Semester",
        "6th Semester",
        "7th Semester",
        "8th Semester"
      ],
      trim: true
    },

    session: {
      type: String,
      required: true,
      trim: true
    },

    // ACCOUNT STATUS
    isActive: {
      type: Boolean,
      default: false
    }
  },
  {
    timestamps: true
  }
);

// ========================================
// VALIDATE YEAR WITH SEMESTER
// ========================================

studentSchema.pre("validate", function (next) {
  const semesterNumber = Number(
    String(this.semester).match(/^\d+/)?.[0]
  );

  if (
    !Number.isInteger(semesterNumber) ||
    semesterNumber < 1 ||
    semesterNumber > 8
  ) {
    return next(new Error("Invalid student semester"));
  }

  const expectedYear = Math.ceil(semesterNumber / 2);

  if (Number(this.year) !== expectedYear) {
    return next(
      new Error(
        `Invalid academic year. ${this.semester} belongs to Year ${expectedYear}`
      )
    );
  }

  next();
});

// ========================================
// INDEXES
// ========================================

studentSchema.index({
  department: 1,
  batch: 1,
  isActive: 1
});

studentSchema.index({
  department: 1,
  batch: 1,
  year: 1,
  semester: 1,
  isActive: 1
});

studentSchema.index({
  session: 1,
  year: 1,
  semester: 1
});

// ========================================
// EXPORT MODEL
// ========================================

const Student = mongoose.model("Student", studentSchema);

export default Student;