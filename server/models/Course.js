
import mongoose from "mongoose";

// ========================================
// COURSE SCHEMA
// ========================================

const courseSchema = new mongoose.Schema(
  {

    // =====================================
    // 1. COURSE CODE
    // =====================================

    courseCode: {
      type: String,
      required: [true, "Course code is required"],
      uppercase: true,
      trim: true,
      minlength: [2, "Course code must be at least 2 characters"],
      maxlength: [30, "Course code cannot exceed 30 characters"],
      match: [
        /^[A-Z0-9_-]+$/,
        "Invalid course code"
      ]
    },

    // =====================================
    // 2. CURRICULUM REFERENCE
    // =====================================

    curriculum: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Curriculum",
      default: null
    },

    // =====================================
    // 3. COURSE NAME
    // =====================================

    courseName: {
      type: String,
      required: [true, "Course name is required"],
      trim: true,
      minlength: [2, "Course name must be at least 2 characters"],
      maxlength: [200, "Course name cannot exceed 200 characters"]
    },

    // =====================================
    // 4. ORIGINAL DEPARTMENT
    // =====================================

    department: {
      type: String,
      required: [true, "Course department is required"],
      uppercase: true,
      trim: true,
      minlength: [2, "Department code must be at least 2 characters"],
      maxlength: [20, "Department code cannot exceed 20 characters"],
      match: [
        /^[A-Z0-9_-]+$/,
        "Invalid department code"
      ]
    },

    // =====================================
    // 5. TARGET DEPARTMENTS
    // =====================================
    // Departments that must study this course.

    targetDepartments: {
      type: [
        {
          type: String,
          uppercase: true,
          trim: true,
          minlength: 2,
          maxlength: 20,
          match: /^[A-Z0-9_-]+$/
        }
      ],

      default: [],

      set: (departments = []) => {

        if (!Array.isArray(departments)) {
          return [];
        }

        return [
          ...new Set(
            departments
              .filter(Boolean)
              .map((item) =>
                String(item).trim().toUpperCase()
              )
              .filter(Boolean)
          )
        ];
      }
    },

    // =====================================
    // 6. ACADEMIC YEAR
    // =====================================

    year: {
      type: Number,
      required: [true, "Academic year is required"],
      min: [1, "Academic year cannot be less than 1"],
      max: [4, "Academic year cannot exceed 4"],

      validate: {
        validator: Number.isInteger,
        message: "Academic year must be an integer"
      }
    },

    // =====================================
    // 7. COURSE SEMESTER
    // =====================================

    semester: {
      type: String,
      required: [true, "Course semester is required"],

      enum: {
        values: [
          "1st Semester",
          "2nd Semester"
        ],
        message:
          "Semester must be 1st Semester or 2nd Semester"
      }
    },

    // =====================================
    // 8. COURSE CREDIT
    // =====================================

    credit: {
      type: Number,
      required: [true, "Course credit is required"],
      min: [0.5, "Course credit must be at least 0.5"],
      max: [10, "Course credit cannot exceed 10"]
    },

    // =====================================
    // 9. CONTACT HOURS
    // =====================================

    contactHours: {
      type: Number,
      default: 0,
      min: [0, "Contact hours cannot be negative"]
    },

    // =====================================
    // 10. COURSE TYPE
    // =====================================

    courseType: {
      type: String,

      enum: {
        values: [
          "Theory",
          "Sessional",
          "Project",
          "Training",
          "Optional"
        ],
        message: "Invalid course type"
      },

      default: "Theory",
      trim: true
    },

    // =====================================
    // 11. CURRENT ACADEMIC BATCH
    // =====================================

    batch: {
      type: String,
      required: [true, "Batch is required"],
      trim: true,
      match: [
        /^\d{4}-\d{4}$/,
        "Batch must follow YYYY-YYYY format"
      ]
    },

    // =====================================
    // 12. LEGACY SESSION
    // KEEP FOR BACKWARD COMPATIBILITY
    // =====================================

    session: {
      type: String,
      required: [true, "Session is required"],
      trim: true
    },

    // =====================================
    // 13. ASSIGNED TEACHER
    // =====================================

    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Teacher",
      default: null
    },

    // =====================================
    // 14. COURSE DESCRIPTION
    // =====================================

    description: {
      type: String,
      default: "",
      trim: true,
      maxlength: [
        2000,
        "Description cannot exceed 2000 characters"
      ]
    },

    // =====================================
    // 15. COURSE STATUS
    // =====================================

    isActive: {
      type: Boolean,
      default: true,
      required: true
    }
  },
  {
    timestamps: true,
    versionKey: false
  }
);

// ========================================
// PRE-VALIDATION
// ========================================

courseSchema.pre("validate", function () {

  // =====================================
  // NORMALIZE COURSE CODE
  // =====================================

  if (this.courseCode) {
    this.courseCode =
      this.courseCode.trim().toUpperCase();
  }

  // =====================================
  // NORMALIZE COURSE NAME
  // =====================================

  if (this.courseName) {
    this.courseName = this.courseName.trim();
  }

  // =====================================
  // NORMALIZE DEPARTMENT
  // =====================================

  if (this.department) {
    this.department =
      this.department.trim().toUpperCase();
  }

  // =====================================
  // NORMALIZE TARGET DEPARTMENTS
  // =====================================

  if (Array.isArray(this.targetDepartments)) {

    this.targetDepartments = [
      ...new Set(
        this.targetDepartments
          .filter(Boolean)
          .map((item) =>
            String(item).trim().toUpperCase()
          )
          .filter(Boolean)
      )
    ];
  }

  // =====================================
  // DEFAULT TARGET DEPARTMENT
  // =====================================

  if (
    this.department &&
    (!this.targetDepartments ||
      this.targetDepartments.length === 0)
  ) {
    this.targetDepartments = [this.department];
  }

  // =====================================
  // NORMALIZE BATCH
  // =====================================

  if (this.batch) {
    this.batch = this.batch.trim();
  }

  // =====================================
  // VALIDATE BATCH YEAR SEQUENCE
  // =====================================

  if (
    this.batch &&
    /^\d{4}-\d{4}$/.test(this.batch)
  ) {

    const [startYear, endYear] =
      this.batch.split("-").map(Number);

    if (
      startYear < 2000 ||
      startYear > 2100 ||
      endYear !== startYear + 1
    ) {
      this.invalidate(
        "batch",
        "Invalid academic batch year sequence."
      );
    }
  }

  // =====================================
  // NORMALIZE LEGACY SESSION
  // =====================================

  if (this.session) {
    this.session = this.session.trim();
  }

  // =====================================
  // NORMALIZE SEMESTER
  // =====================================

  if (this.semester) {
    this.semester = this.semester.trim();
  }

  // =====================================
  // NORMALIZE COURSE TYPE
  // =====================================

  if (this.courseType) {
    this.courseType = this.courseType.trim();
  }

  // =====================================
  // NORMALIZE DESCRIPTION
  // =====================================

  if (this.description) {
    this.description = this.description.trim();
  }

  // =====================================
  // VALIDATE CONTACT HOURS
  // =====================================

  if (
    this.contactHours !== undefined &&
    !Number.isFinite(this.contactHours)
  ) {
    this.invalidate(
      "contactHours",
      "Contact hours must be a valid number."
    );
  }

  // =====================================
  // VALIDATE TARGET DEPARTMENTS
  // =====================================

  if (
    this.targetDepartments &&
    this.department &&
    !this.targetDepartments.includes(this.department)
  ) {
    this.invalidate(
      "targetDepartments",
      "Original department must be included in target departments."
    );
  }
});

// ========================================
// INDEX 1: DUPLICATE COURSE PREVENTION
// KEEP EXISTING UNIQUE INDEX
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
// INDEX 2: DEPARTMENT COURSE SEARCH
// ========================================

courseSchema.index(
  {
    department: 1,
    semester: 1,
    isActive: 1
  },
  {
    name: "department_course_lookup"
  }
);

// ========================================
// INDEX 3: AUTOMATIC ENROLLMENT SEARCH
// ========================================
// Matches:
// targetDepartments + batch + year +
// semester + isActive

courseSchema.index(
  {
    targetDepartments: 1,
    batch: 1,
    year: 1,
    semester: 1,
    isActive: 1
  },
  {
    name: "automatic_enrollment_course_lookup"
  }
);

// ========================================
// INDEX 4: LEGACY COURSE SEARCH
// ========================================

courseSchema.index(
  {
    targetDepartments: 1,
    batch: 1,
    session: 1,
    year: 1,
    semester: 1,
    isActive: 1
  },
  {
    name: "legacy_target_department_lookup"
  }
);

// ========================================
// INDEX 5: TEACHER COURSE SEARCH
// ========================================

courseSchema.index(
  {
    teacher: 1,
    isActive: 1
  },
  {
    name: "teacher_course_lookup"
  }
);

// ========================================
// INDEX 6: CURRICULUM COURSE SEARCH
// ========================================

courseSchema.index(
  {
    curriculum: 1,
    year: 1,
    semester: 1,
    isActive: 1
  },
  {
    name: "curriculum_course_lookup"
  }
);

// ========================================
// INDEX 7: RECENTLY CREATED COURSES
// ========================================

courseSchema.index(
  {
    createdAt: -1
  },
  {
    name: "recent_course_lookup"
  }
);

// ========================================
// MODEL EXPORT
// ========================================

const Course =
  mongoose.models.Course ||
  mongoose.model(
    "Course",
    courseSchema
  );

export default Course;
