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

    // Student's current academic batch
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

    // Legacy semester format: 1st Semester - 8th Semester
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

    // Current academic semester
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

    // Account/profile activation status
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
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      required: true,
      index: true
    },

    action: {
      type: String,
      required: true,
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

    previousAcademicInfo: {
      type: academicInfoSchema,
      default: null
    },

    newAcademicInfo: {
      type: academicInfoSchema,
      default: null
    },

    reason: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: ""
    },

    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },

    changedAt: {
      type: Date,
      default: Date.now,
      required: true,
      validate: {
        validator: (value) =>
          value instanceof Date && !Number.isNaN(value.getTime()),
        message: "Invalid academic history date."
      }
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

studentAcademicHistorySchema.pre("validate", function (next) {
  try {
    if (this.reason) {
      this.reason = this.reason.trim();
    }

    // Original admission session cannot be changed.
    // This applies to department changes as well.
    if (
      this.action !== "ADMISSION" &&
      this.previousAcademicInfo?.admissionSession &&
      this.newAcademicInfo?.admissionSession
    ) {
      const previousSession =
        this.previousAcademicInfo.admissionSession.trim();

      const newSession =
        this.newAcademicInfo.admissionSession.trim();

      if (previousSession !== newSession) {
        this.invalidate(
          "newAcademicInfo.admissionSession",
          "Original admission session cannot be changed."
        );
      }
    }

    // Current batch must be stored separately from admission session.
    if (
      this.newAcademicInfo?.currentBatch &&
      this.newAcademicInfo?.admissionSession &&
      this.newAcademicInfo.currentBatch.trim() === ""
    ) {
      this.invalidate(
        "newAcademicInfo.currentBatch",
        "Current academic batch cannot be empty."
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

// Student's complete academic history
studentAcademicHistorySchema.index({
  student: 1,
  changedAt: -1
});

// Filter history by student and action
studentAcademicHistorySchema.index({
  student: 1,
  action: 1,
  changedAt: -1
});

// Filter all records by action
studentAcademicHistorySchema.index({
  action: 1,
  changedAt: -1
});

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