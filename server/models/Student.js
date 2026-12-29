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

const VALID_ACADEMIC_SEMESTERS = [
  "first",
  "second"
];

const VALID_ACADEMIC_STATUSES = [
  "Active",
  "Repeating",
  "Rejoining",
  "DroppedOut",
  "Inactive"
];

const SEMESTER_SUFFIXES = [
  "st",
  "nd",
  "rd",
  "th",
  "th",
  "th",
  "th",
  "th"
];

// ========================================
// STUDENT SCHEMA
// ========================================

const studentSchema = new mongoose.Schema(
  {
    // =====================================
    // 1. USER ACCOUNT
    // =====================================

    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true
    },

    // =====================================
    // 2. BASIC INFORMATION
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
    // 3. DEPARTMENT
    // =====================================

    department: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 30
    },

    // =====================================
    // 4. ORIGINAL ADMISSION SESSION
    // IMMUTABLE
    // =====================================

    admissionSession: {
      type: String,
      required: true,
      trim: true,
      immutable: true
    },

    // =====================================
    // 5. CURRENT ACADEMIC BATCH
    // =====================================

    currentBatch: {
      type: String,
      required: true,
      trim: true
    },

    // =====================================
    // 6. LEGACY COMPATIBILITY FIELDS
    // =====================================

    // Always mirrors currentBatch
    batch: {
      type: String,
      trim: true,
      default: ""
    },

    // Always mirrors admissionSession
    session: {
      type: String,
      trim: true,
      default: ""
    },

    // =====================================
    // 7. CURRENT ACADEMIC YEAR
    // =====================================

    year: {
      type: Number,
      required: true,
      min: 1,
      max: 4
    },

    // =====================================
    // 8. CURRENT ACADEMIC SEMESTER
    // =====================================

    academicSemester: {
      type: String,
      required: true,
      enum: VALID_ACADEMIC_SEMESTERS
    },

    // =====================================
    // 9. LEGACY SEMESTER FORMAT
    // =====================================

    semester: {
      type: String,
      required: true,
      enum: VALID_SEMESTERS
    },

    // =====================================
    // 10. ACADEMIC STATUS
    // =====================================

    academicStatus: {
      type: String,
      enum: VALID_ACADEMIC_STATUSES,
      default: "Active",
      required: true
    },

    // =====================================
    // 11. PROFILE ACTIVATION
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

studentSchema.pre("validate", function () {

  // =====================================
  // 1. NORMALIZE BASIC INFORMATION
  // =====================================

  if (typeof this.studentId === "string") {
    this.studentId = this.studentId.trim().toUpperCase();
  }

  if (typeof this.fullName === "string") {
    this.fullName = this.fullName.trim();
  }

  if (typeof this.email === "string") {
    this.email = this.email.trim().toLowerCase();
  }

  if (typeof this.phone === "string") {
    this.phone = this.phone.trim();
  }

  if (typeof this.department === "string") {
    this.department = this.department.trim().toUpperCase();
  }

  // =====================================
  // 2. ORIGINAL ADMISSION SESSION
  // =====================================

  // Backward compatibility for new documents
  if (
    this.isNew &&
    !this.admissionSession &&
    typeof this.session === "string"
  ) {
    this.admissionSession = this.session.trim();
  }

  if (typeof this.admissionSession === "string") {
    this.admissionSession = this.admissionSession.trim();

    // Legacy session always represents
    // original admission session.

    this.session = this.admissionSession;
  }

  // =====================================
  // 3. CURRENT ACADEMIC BATCH
  // =====================================

  // Backward compatibility
  if (
    !this.currentBatch &&
    typeof this.batch === "string"
  ) {
    this.currentBatch = this.batch.trim();
  }

  if (typeof this.currentBatch === "string") {
    this.currentBatch = this.currentBatch.trim();

    // Keep legacy batch synchronized
    // with current academic batch.

    this.batch = this.currentBatch;
  }

  // =====================================
  // 4. ACADEMIC SEMESTER NORMALIZATION
  // =====================================

  if (typeof this.academicSemester === "string") {
    this.academicSemester =
      this.academicSemester.trim().toLowerCase();
  }

  // =====================================
  // 5. SEMESTER NORMALIZATION
  // =====================================

  if (typeof this.semester === "string") {
    this.semester = this.semester.trim();

    const semesterMatch = this.semester.match(
      /^([1-8])(?:st|nd|rd|th)\s+semester$/i
    );

    if (semesterMatch) {
      const semesterNumber = Number(semesterMatch[1]);

      // Normalize semester format
      this.semester =
        `${semesterNumber}${SEMESTER_SUFFIXES[semesterNumber - 1]} Semester`;

      // Calculate current academic year
      this.year = Math.ceil(semesterNumber / 2);

      // Calculate academic semester
      this.academicSemester =
        semesterNumber % 2 === 1
          ? "first"
          : "second";
    }
  }

  // =====================================
  // 6. ACADEMIC YEAR VALIDATION
  // =====================================

  if (
    this.year !== undefined &&
    this.year !== null &&
    (
      !Number.isInteger(this.year) ||
      this.year < 1 ||
      this.year > 4
    )
  ) {
    this.invalidate(
      "year",
      "Academic year must be between 1 and 4."
    );
  }

  // =====================================
  // 7. ACADEMIC SEMESTER VALIDATION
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
  // 8. ACADEMIC STATUS VALIDATION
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
});

// ========================================
// INDEX 1: DEPARTMENT + CURRENT BATCH
// ========================================

studentSchema.index({
  department: 1,
  currentBatch: 1,
  isActive: 1
});

// ========================================
// INDEX 2: CURRENT ACADEMIC POSITION
// ========================================

studentSchema.index({
  department: 1,
  currentBatch: 1,
  year: 1,
  academicSemester: 1,
  isActive: 1
});

// ========================================
// INDEX 3: ORIGINAL ADMISSION SESSION
// ========================================

studentSchema.index({
  department: 1,
  admissionSession: 1
});

// ========================================
// INDEX 4: ACADEMIC STATUS
// ========================================

studentSchema.index({
  academicStatus: 1,
  isActive: 1
});

// ========================================
// INDEX 5: LEGACY COMPATIBILITY
// ========================================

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