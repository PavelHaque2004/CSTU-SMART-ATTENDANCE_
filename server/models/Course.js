import mongoose from "mongoose";

// ========================================
// COURSE SCHEMA
// ========================================

const courseSchema = new mongoose.Schema(
  {
    // COURSE CODE
    courseCode: {
      type: String,
      required: true,
      uppercase: true,
      trim: true
    },

    // COURSE NAME
    courseName: {
      type: String,
      required: true,
      trim: true
    },

    // DEPARTMENT
    department: {
      type: String,
      required: true,
      trim: true
    },

    // ACADEMIC YEAR: 1 TO 4
    year: {
      type: Number,
      required: true,
      min: 1,
      max: 4
    },

    // COURSE SEMESTER
    semester: {
      type: String,
      required: true,
      enum: ["1st Semester", "2nd Semester"]
    },

    // CREDIT
    credit: {
      type: Number,
      required: true,
      min: 0.5,
      max: 10
    },

    // CONTACT HOURS
    contactHours: {
      type: Number,
      default: 0
    },

    // COURSE TYPE
    courseType: {
      type: String,
      enum: [
        "Theory",
        "Sessional",
        "Project",
        "Training",
        "Optional"
      ],
      default: "Theory"
    },

    // BATCH
    batch: {
      type: String,
      required: true,
      trim: true
    },

    // SESSION
    session: {
      type: String,
      required: true,
      trim: true
    },

    // ASSIGNED TEACHER
    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Teacher",
      default: null
    },

    // DESCRIPTION
    description: {
      type: String,
      default: ""
    },

    // COURSE STATUS
    isActive: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true
  }
);

// ========================================
// 1. DUPLICATE COURSE PREVENTION
// ========================================

courseSchema.index(
  {
    courseCode: 1,
    year: 1,
    semester: 1,
    batch: 1,
    session: 1
  },
  {
    unique: true,
    name: "unique_course_batch_session"
  }
);

// ========================================
// 2. DEPARTMENT COURSE SEARCH
// ========================================

courseSchema.index({
  department: 1,
  semester: 1,
  isActive: 1
});

// ========================================
// 3. TEACHER COURSE SEARCH
// ========================================

courseSchema.index({
  teacher: 1,
  isActive: 1
});

// ========================================
// 4. RECENTLY CREATED COURSES
// ========================================

courseSchema.index({
  createdAt: -1
});

// ========================================
// 5. AUTOMATIC ENROLLMENT SEARCH INDEX
// ========================================

courseSchema.index({
  department: 1,
  batch: 1,
  session: 1,
  year: 1,
  semester: 1,
  isActive: 1
});

// ========================================
// EXPORT MODEL
// ========================================

const Course =
  mongoose.models.Course ||
  mongoose.model("Course", courseSchema);

export default Course;