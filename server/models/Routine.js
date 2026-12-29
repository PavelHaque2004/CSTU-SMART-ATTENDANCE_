
import mongoose from "mongoose";

// ========================================
// ROUTINE SCHEMA
// ========================================

const routineSchema = new mongoose.Schema(
  {
    // =====================================
    // COURSE
    // =====================================

    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Course",
      required: [true, "Course is required"]
    },

    // =====================================
    // TEACHER
    // =====================================

    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Teacher",
      required: [true, "Teacher is required"]
    },

    // =====================================
    // DEPARTMENT
    // =====================================

    department: {
      type: String,
      required: [true, "Department is required"],
      trim: true,
      uppercase: true,
      minlength: 2,
      maxlength: 20,
      match: [
        /^[A-Z0-9_-]+$/,
        "Invalid department code"
      ]
    },

    // =====================================
    // BATCH
    // Example: 2023-2024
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
    // SEMESTER
    // =====================================

    semester: {
      type: String,
      required: [true, "Semester is required"],
      enum: {
        values: [
          "1st Semester",
          "2nd Semester"
        ],
        message: "Invalid semester"
      }
    },

    // =====================================
    // DAY OF WEEK
    // =====================================

    dayOfWeek: {
      type: String,
      required: [true, "Day of week is required"],
      enum: [
        "Saturday",
        "Sunday",
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday"
      ]
    },

    // =====================================
    // START TIME
    // =====================================

    startTime: {
      type: String,
      required: [true, "Start time is required"],
      trim: true,
      match: [
        /^([01]\d|2[0-3]):[0-5]\d$/,
        "Start time must follow HH:mm format"
      ]
    },

    // =====================================
    // END TIME
    // =====================================

    endTime: {
      type: String,
      required: [true, "End time is required"],
      trim: true,
      match: [
        /^([01]\d|2[0-3]):[0-5]\d$/,
        "End time must follow HH:mm format"
      ]
    },

    // =====================================
    // CLASSROOM
    // =====================================

    room: {
      type: String,
      required: [true, "Classroom is required"],
      trim: true,
      minlength: 1,
      maxlength: 50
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

routineSchema.pre("validate", function () {

  // Normalize department
  if (this.department) {
    this.department = this.department
      .trim()
      .toUpperCase();
  }

  // Normalize batch
  if (this.batch) {
    this.batch = this.batch.trim();

    const match = this.batch.match(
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
          "batch",
          "Invalid academic batch"
        );
      }
    }
  }

  // Normalize classroom
  if (this.room) {
    this.room = this.room.trim();
  }

  // Validate class time
  if (
    this.startTime &&
    this.endTime &&
    /^([01]\d|2[0-3]):[0-5]\d$/.test(this.startTime) &&
    /^([01]\d|2[0-3]):[0-5]\d$/.test(this.endTime)
  ) {
    if (this.endTime <= this.startTime) {
      this.invalidate(
        "endTime",
        "End time must be later than start time"
      );
    }
  }
});

// ========================================
// INDEX 1: STUDENT ROUTINE LOOKUP
// ========================================

routineSchema.index(
  {
    department: 1,
    batch: 1,
    semester: 1,
    dayOfWeek: 1,
    isActive: 1,
    startTime: 1
  },
  {
    name: "student_routine_lookup"
  }
);

// ========================================
// INDEX 2: TEACHER ROUTINE LOOKUP
// ========================================

routineSchema.index(
  {
    teacher: 1,
    dayOfWeek: 1,
    isActive: 1,
    startTime: 1
  },
  {
    name: "teacher_routine_lookup"
  }
);

// ========================================
// INDEX 3: ROOM CONFLICT LOOKUP
// ========================================

routineSchema.index(
  {
    room: 1,
    dayOfWeek: 1,
    isActive: 1,
    startTime: 1
  },
  {
    name: "room_routine_conflict"
  }
);

// ========================================
// INDEX 4: COURSE ROUTINE LOOKUP
// ========================================

routineSchema.index(
  {
    course: 1,
    isActive: 1
  },
  {
    name: "course_routine_lookup"
  }
);

// ========================================
// MODEL REGISTRATION
// ========================================

const Routine =
  mongoose.models.Routine ||
  mongoose.model("Routine", routineSchema);

export default Routine;
