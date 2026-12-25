import mongoose from "mongoose";

const courseSchema = new mongoose.Schema(
  {
    // =====================================
    // COURSE CODE
    // =====================================

    courseCode: {
      type: String,
      required: [true, "Course code is required"],
      unique: true,
      uppercase: true,
      trim: true
    },

    // =====================================
    // COURSE NAME
    // =====================================

    courseName: {
      type: String,
      required: [true, "Course name is required"],
      trim: true
    },

    // =====================================
    // COURSE CREDIT
    // =====================================

    credit: {
      type: Number,
      required: [true, "Course credit is required"],
      min: [0.5, "Credit must be at least 0.5"],
      max: [10, "Credit cannot exceed 10"]
    },

    // =====================================
    // DEPARTMENT
    // =====================================

    department: {
      type: String,
      required: [true, "Department is required"],
      trim: true
    },

    // =====================================
    // SEMESTER
    // =====================================

    semester: {
      type: String,
      required: [true, "Semester is required"],
      trim: true
    },

    // =====================================
    // ASSIGNED TEACHER
    // =====================================

    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Teacher",
      required: [true, "Teacher is required"]
    },

    // =====================================
    // DESCRIPTION
    // =====================================

    description: {
      type: String,
      default: "",
      trim: true
    },

    // =====================================
    // COURSE STATUS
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
// 1. DEPARTMENT & SEMESTER SEARCH
// =====================================

courseSchema.index(
  {
    department: 1,
    semester: 1,
    isActive: 1
  },
  {
    name: "course_department_semester_status"
  }
);

// =====================================
// 2. TEACHER COURSE SEARCH
// =====================================

courseSchema.index(
  {
    teacher: 1,
    isActive: 1
  },
  {
    name: "course_teacher_status"
  }
);

// =====================================
// 3. COURSE DATE SORTING
// =====================================

courseSchema.index(
  {
    createdAt: -1
  },
  {
    name: "course_created_date"
  }
);

// =====================================
// MODEL
// =====================================

const Course =
  mongoose.models.Course ||
  mongoose.model("Course", courseSchema);

export default Course;