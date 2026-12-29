import mongoose from "mongoose";

// ========================================
// CONSTANTS
// ========================================

const VALID_SEMESTERS = [
  "1st Semester",
  "2nd Semester",
  "3rd Semester",
  "4th Semester",
  "5th Semester",
  "6th Semester",
  "7th Semester",
  "8th Semester"
];

const VALID_ACADEMIC_SEMESTERS = ["first", "second"];

const VALID_ACADEMIC_STATUSES = [
  "Active",
  "Repeating",
  "Rejoining",
  "DroppedOut",
  "Inactive"
];

// ========================================
// STUDENT SCHEMA
// ========================================

const studentSchema = new mongoose.Schema(
  {
    // =====================================
    // USER ACCOUNT
    // =====================================

    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true
    },

    // =====================================
    // BASIC INFORMATION
    // =====================================

    studentId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      maxlength: 30
    },

    fullName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100
    },

    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 150
    },

    phone: {
      type: String,
      trim: true,
      maxlength: 20,
      default: ""
    },

    // =====================================
    // DEPARTMENT
    // =====================================

    department: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 30
    },

    // =====================================
    // ORIGINAL ADMISSION SESSION
    // IMMUTABLE
    // =====================================

    admissionSession: {
      type: String,
      required: true,
      trim: true,
      immutable: true
    },

    // =====================================
    // CURRENT ACADEMIC BATCH
    // =====================================

    currentBatch: {
      type: String,
      required: true,
      trim: true
    },

    // =====================================
    // LEGACY COMPATIBILITY FIELDS
    // =====================================

    batch: {
      type: String,
      trim: true,
      default: ""
    },

    session: {
      type: String,
      trim: true,
      default: ""
    },

    // =====================================
    // CURRENT ACADEMIC YEAR
    // =====================================

    year: {
      type: Number,
      required: true,
      min: 1,
      max: 4
    },

    // =====================================
    // CURRENT ACADEMIC SEMESTER
    // =====================================

    academicSemester: {
      type: String,
      required: true,
      enum: VALID_ACADEMIC_SEMESTERS
    },

    // =====================================
    // LEGACY SEMESTER FORMAT
    // =====================================

    semester: {
      type: String,
      required: true,
      enum: VALID_SEMESTERS
    },

    // =====================================
    // ACADEMIC STATUS
    // =====================================

    academicStatus: {
      type: String,
      enum: VALID_ACADEMIC_STATUSES,
      default: "Active",
      required: true
    },

    // =====================================
    // PROFILE ACTIVATION
    // =====================================

    isActive: {
      type: Boolean,
      default: false,
      index: true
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

studentSchema.pre("validate", function (next) {
  try {
    // Normalize basic information
    if (this.studentId) {
      this.studentId = this.studentId.trim().toUpperCase();
    }

    if (this.fullName) {
      this.fullName = this.fullName.trim();
    }

    if (this.email) {
      this.email = this.email.trim().toLowerCase();
    }

    if (this.department) {
      this.department = this.department.trim().toUpperCase();
    }

    // =====================================
    // ORIGINAL ADMISSION SESSION
    // =====================================

    if (this.isNew) {
      if (!this.admissionSession && this.session) {
        this.admissionSession = this.session.trim();
      }
    }

    if (this.admissionSession) {
      this.admissionSession = this.admissionSession.trim();
    }

    // Legacy session always represents original admission session
    if (this.admissionSession) {
      this.session = this.admissionSession;
    }

    // =====================================
    // CURRENT BATCH
    // =====================================

    if (!this.currentBatch && this.batch) {
      this.currentBatch = this.batch.trim();
    }

    if (this.currentBatch) {
      this.currentBatch = this.currentBatch.trim();
      this.batch = this.currentBatch;
    }

    // =====================================
    // SEMESTER NORMALIZATION
    // =====================================

    if (this.semester) {
      this.semester = this.semester.trim();

      const semesterMatch = this.semester.match(
        /^([1-8])(st|nd|rd|th)\s+Semester$/i
      );

      if (semesterMatch) {
        const semesterNumber = Number(semesterMatch[1]);

        this.year = Math.ceil(semesterNumber / 2);

        this.academicSemester =
          semesterNumber % 2 === 1 ? "first" : "second";
      }
    }

    // =====================================
    // ACADEMIC YEAR VALIDATION
    // =====================================

    if (
      this.year !== undefined &&
      (!Number.isInteger(this.year) ||
        this.year < 1 ||
        this.year > 4)
    ) {
      this.invalidate(
        "year",
        "Academic year must be between 1 and 4."
      );
    }

    // =====================================
    // ACADEMIC SEMESTER VALIDATION
    // =====================================

    if (
      this.academicSemester &&
      !VALID_ACADEMIC_SEMESTERS.includes(this.academicSemester)
    ) {
      this.invalidate(
        "academicSemester",
        "Academic semester must be first or second."
      );
    }

    // =====================================
    // ACADEMIC STATUS VALIDATION
    // =====================================

    if (
      this.academicStatus &&
      !VALID_ACADEMIC_STATUSES.includes(this.academicStatus)
    ) {
      this.invalidate(
        "academicStatus",
        "Invalid academic status."
      );
    }

    next();
  } catch (error) {
    next(error);
  }
});

// ========================================
// INDEXES
// ========================================

// Department and current batch
studentSchema.index({
  department: 1,
  currentBatch: 1,
  isActive: 1
});

// Current academic position
studentSchema.index({
  department: 1,
  currentBatch: 1,
  year: 1,
  academicSemester: 1,
  isActive: 1
});

// Original admission session
studentSchema.index({
  department: 1,
  admissionSession: 1
});

// Academic status and profile status
studentSchema.index({
  academicStatus: 1,
  isActive: 1
});

// Legacy compatibility
studentSchema.index({
  session: 1,
  year: 1,
  semester: 1
});

// ========================================
// MODEL EXPORT
// ========================================

const Student =
  mongoose.models.Student ||
  mongoose.model("Student", studentSchema);

export default Student;