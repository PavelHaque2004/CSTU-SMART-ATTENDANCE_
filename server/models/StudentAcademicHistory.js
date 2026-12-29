import mongoose from "mongoose";

// ========================================
// ACADEMIC INFORMATION SNAPSHOT
// ========================================

const academicInfoSchema = new mongoose.Schema(
  {
    department: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: 30,
      default: null
    },

    // Original admission session — must remain unchanged
    admissionSession: {
      type: String,
      trim: true,
      default: null
    },

    // Current academic batch
    currentBatch: {
      type: String,
      trim: true,
      default: null
    },

    year: {
      type: Number,
      min: 1,
      max: 4,
      default: null
    },

    semester: {
      type: String,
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
      default: null
    },

    academicSemester: {
      type: String,
      enum: ["first", "second"],
      default: null
    },

    academicStatus: {
      type: String,
      enum: [
        "Active",
        "Repeating",
        "Rejoining",
        "DroppedOut",
        "Inactive"
      ],
      default: "Active"
    },

    isActive: {
      type: Boolean,
      default: null
    }
  },
  {
    _id: false
  }
);

// ========================================
// STUDENT ACADEMIC HISTORY
// ========================================

const studentAcademicHistorySchema = new mongoose.Schema(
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
    // ACADEMIC ACTION
    // =====================================

    action: {
      type: String,
      required: [true, "Academic action is required"],
      enum: [
        "ADMISSION",
        "PROMOTION",
        "REPEAT",
        "BATCH_CHANGE",
        "REJOIN",
        "DROPOUT",
        "RESTORE",
        "ACADEMIC_UPDATE",
        "DEPARTMENT_CHANGE"
      ]
    },

    // =====================================
    // PREVIOUS ACADEMIC INFORMATION
    // =====================================

    previousAcademicInfo: {
      type: academicInfoSchema,
      default: null
    },

    // =====================================
    // NEW ACADEMIC INFORMATION
    // =====================================

    newAcademicInfo: {
      type: academicInfoSchema,
      default: null
    },

    // =====================================
    // REASON
    // =====================================

    reason: {
      type: String,
      trim: true,
      maxlength: [
        1000,
        "Reason cannot exceed 1000 characters."
      ],
      default: ""
    },

    // =====================================
    // CHANGED BY
    // =====================================

    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },

    // =====================================
    // CHANGE DATE
    // =====================================

    changedAt: {
      type: Date,
      default: Date.now,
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

studentAcademicHistorySchema.pre(
  "validate",
  function () {

    // =====================================
    // NORMALIZE REASON
    // =====================================

    if (typeof this.reason === "string") {
      this.reason = this.reason.trim();
    }

    const previousInfo = this.previousAcademicInfo;
    const newInfo = this.newAcademicInfo;

    // =====================================
    // ORIGINAL ADMISSION SESSION PROTECTION
    // =====================================

    // Original admission session must never change.
    // Current batch can change independently.

    if (
      this.action !== "ADMISSION" &&
      previousInfo?.admissionSession
    ) {
      const previousSession = String(
        previousInfo.admissionSession
      ).trim();

      const newSession = String(
        newInfo?.admissionSession || ""
      ).trim();

      if (!newSession) {
        this.invalidate(
          "newAcademicInfo.admissionSession",
          "Original admission session cannot be empty."
        );
      } else if (previousSession !== newSession) {
        this.invalidate(
          "newAcademicInfo.admissionSession",
          "Original admission session cannot be changed."
        );
      }
    }

    // =====================================
    // CURRENT BATCH VALIDATION
    // =====================================

    if (
      newInfo &&
      newInfo.currentBatch !== null &&
      newInfo.currentBatch !== undefined
    ) {
      const currentBatch = String(
        newInfo.currentBatch
      ).trim();

      if (!currentBatch) {
        this.invalidate(
          "newAcademicInfo.currentBatch",
          "Current academic batch cannot be empty."
        );
      }
    }

    // =====================================
    // STUDENT REFERENCE VALIDATION
    // =====================================

    if (
      this.student &&
      !mongoose.isValidObjectId(this.student)
    ) {
      this.invalidate(
        "student",
        "Invalid student reference."
      );
    }

    // =====================================
    // CHANGED DATE VALIDATION
    // =====================================

    if (
      !(this.changedAt instanceof Date) ||
      Number.isNaN(this.changedAt.getTime())
    ) {
      this.invalidate(
        "changedAt",
        "Invalid academic history date."
      );
    }
  }
);

// ========================================
// INDEX 1: COMPLETE STUDENT HISTORY
// ========================================

studentAcademicHistorySchema.index(
  {
    student: 1,
    changedAt: -1
  }
);

// ========================================
// INDEX 2: STUDENT + ACTION HISTORY
// ========================================

studentAcademicHistorySchema.index(
  {
    student: 1,
    action: 1,
    changedAt: -1
  }
);

// ========================================
// INDEX 3: ACTION HISTORY LOOKUP
// ========================================

studentAcademicHistorySchema.index(
  {
    action: 1,
    changedAt: -1
  }
);

// ========================================
// MODEL EXPORT
// ========================================

const StudentAcademicHistory =
  mongoose.models.StudentAcademicHistory ||
  mongoose.model(
    "StudentAcademicHistory",
    studentAcademicHistorySchema
  );

export default StudentAcademicHistory;