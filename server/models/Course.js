
import mongoose from "mongoose";

// ========================================
// COURSE SCHEMA
// ========================================

const courseSchema = new mongoose.Schema(
  {
    // COURSE CODE
    courseCode: {
      type: String,
      required: [true, "Course code is required"],
      uppercase: true,
      trim: true
    },

    // COURSE NAME
    courseName: {
      type: String,
      required: [true, "Course name is required"],
      trim: true
    },

    // COURSE'S ORIGINAL DEPARTMENT
    department: {
      type: String,
      required: [true, "Course department is required"],
      uppercase: true,
      trim: true
    },

    // DEPARTMENTS THAT MUST STUDY THIS COURSE
    targetDepartments: {
      type: [
        {
          type: String,
          uppercase: true,
          trim: true
        }
      ],
      default: ["ICT"],
      set: (departments = []) =>
        departments.map((item) =>
          String(item).trim().toUpperCase()
        )
    },

    // ACADEMIC YEAR
    year: {
      type: Number,
      required: [true, "Academic year is required"],
      min: 1,
      max: 4
    },

    // COURSE SEMESTER
    semester: {
      type: String,
      required: [true, "Course semester is required"],
      enum: {
        values: ["1st Semester", "2nd Semester"],
        message: "Semester must be 1st Semester or 2nd Semester"
      }
    },

    // CREDIT
    credit: {
      type: Number,
      required: [true, "Course credit is required"],
      min: 0.5,
      max: 10
    },

    // CONTACT HOURS
    contactHours: {
      type: Number,
      default: 0,
      min: 0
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
      default: "Theory",
      trim: true
    },

    // BATCH
    batch: {
      type: String,
      required: [true, "Batch is required"],
      trim: true
    },

    // SESSION
    session: {
      type: String,
      required: [true, "Session is required"],
      trim: true
    },

    // ASSIGNED TEACHER
    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Teacher",
      default: null
    },

    // COURSE DESCRIPTION
    description: {
      type: String,
      default: "",
      trim: true
    },

    // COURSE STATUS
    isActive: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true,
    versionKey: false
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
// 3. TARGET DEPARTMENT SEARCH
// ========================================

courseSchema.index({
  targetDepartments: 1,
  batch: 1,
  session: 1,
  year: 1,
  semester: 1,
  isActive: 1
});

// ========================================
// 4. TEACHER COURSE SEARCH
// ========================================

courseSchema.index({
  teacher: 1,
  isActive: 1
});

// ========================================
// 5. RECENTLY CREATED COURSES
// ========================================

courseSchema.index({
  createdAt: -1
});

// ========================================
// EXPORT MODEL
// ========================================

const Course =
  mongoose.models.Course ||
  mongoose.model("Course", courseSchema);

export default Course;
