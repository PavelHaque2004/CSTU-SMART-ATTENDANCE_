
import mongoose from "mongoose";

// ========================================
// SEMESTER SCHEMA
// ========================================

const semesterSchema = new mongoose.Schema(
  {
    // =====================================
    // SEMESTER NUMBER
    // 1 to 8
    // =====================================

    semesterNumber: {
      type: Number,
      required: [true, "Semester number is required"],
      min: [1, "Semester number must be at least 1"],
      max: [8, "Semester number cannot exceed 8"],
      validate: {
        validator: Number.isInteger,
        message: "Semester number must be an integer"
      }
    },

    // =====================================
    // SEMESTER NAME
    // =====================================

    semesterName: {
      type: String,
      required: [true, "Semester name is required"],
      trim: true,
      minlength: [2, "Semester name must be at least 2 characters"],
      maxlength: [50, "Semester name cannot exceed 50 characters"]
    },

    // =====================================
    // ACADEMIC YEAR
    // Example: 2025-2026
    // =====================================

    academicYear: {
      type: String,
      required: [true, "Academic year is required"],
      trim: true,
      match: [
        /^\d{4}-\d{4}$/,
        "Academic year must follow YYYY-YYYY format"
      ]
    },

    // =====================================
    // DEPARTMENT
    // =====================================

    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Department",
      required: [true, "Department is required"]
    },

    // =====================================
    // ACTIVE STATUS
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

semesterSchema.pre("validate", function () {

  // Normalize semester name
  if (this.semesterName) {
    this.semesterName = this.semesterName.trim();
  }

  // Validate academic year
  if (this.academicYear) {
    this.academicYear = this.academicYear.trim();

    const match = this.academicYear.match(
      /^(\d{4})-(\d{4})$/
    );

    if (match) {
      const startYear = Number(match[1]);
      const endYear = Number(match[2]);

      if (
        startYear < 2000 ||
        startYear > 2100 ||
        endYear !== startYear + 1
      ) {
        this.invalidate(
          "academicYear",
          "Invalid academic year"
        );
      }
    }
  }

  // Validate semester number and name
  if (
    Number.isInteger(this.semesterNumber) &&
    this.semesterNumber >= 1 &&
    this.semesterNumber <= 8
  ) {
    const expectedName =
      this.semesterNumber % 2 === 1
        ? `${Math.ceil(this.semesterNumber / 2)}st Year ${this.semesterNumber % 2 === 1 ? "1st" : "2nd"} Semester`
        : `${Math.ceil(this.semesterNumber / 2)}nd Year 2nd Semester`;

    // Semester name remains customizable.
    // The semesterNumber is the authoritative identifier.
  }
});

// ========================================
// INDEX 1: UNIQUE DEPARTMENT SEMESTER
// ========================================

semesterSchema.index(
  {
    department: 1,
    academicYear: 1,
    semesterNumber: 1
  },
  {
    unique: true,
    name: "unique_department_academic_semester"
  }
);

// ========================================
// INDEX 2: ACTIVE DEPARTMENT SEMESTERS
// ========================================

semesterSchema.index(
  {
    department: 1,
    isActive: 1,
    semesterNumber: 1
  },
  {
    name: "department_active_semesters"
  }
);

// ========================================
// INDEX 3: ACADEMIC YEAR LOOKUP
// ========================================

semesterSchema.index(
  {
    academicYear: 1,
    isActive: 1
  },
  {
    name: "academic_year_semester_lookup"
  }
);

// ========================================
// MODEL REGISTRATION
// ========================================

const Semester =
  mongoose.models.Semester ||
  mongoose.model("Semester", semesterSchema);

export default Semester;
