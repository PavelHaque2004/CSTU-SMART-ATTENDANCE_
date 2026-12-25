import mongoose from "mongoose";

const routineSchema = new mongoose.Schema(
  {
    // =====================================
    // COURSE
    // =====================================

    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Course",
      required: true
    },

    // =====================================
    // TEACHER
    // =====================================

    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Teacher",
      required: true
    },

    // =====================================
    // DEPARTMENT
    // =====================================

    department: {
      type: String,
      required: true,
      trim: true
    },

    // =====================================
    // BATCH
    // =====================================

    batch: {
      type: String,
      required: true,
      trim: true
    },

    // =====================================
    // SEMESTER
    // =====================================

    semester: {
      type: String,
      required: true,
      trim: true
    },

    // =====================================
    // DAY OF WEEK
    // =====================================

    dayOfWeek: {
      type: String,
      enum: [
        "Saturday",
        "Sunday",
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday"
      ],
      required: true
    },

    // =====================================
    // CLASS TIME
    // =====================================

    startTime: {
      type: String,
      required: true,
      trim: true
    },

    endTime: {
      type: String,
      required: true,
      trim: true
    },

    // =====================================
    // CLASSROOM
    // =====================================

    room: {
      type: String,
      required: true,
      trim: true
    },

    // =====================================
    // ACTIVE STATUS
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
// 1. STUDENT ROUTINE LOOKUP
// =====================================

routineSchema.index(
  {
    department: 1,
    batch: 1,
    semester: 1,
    dayOfWeek: 1,
    isActive: 1
  },
  {
    name: "student_routine_lookup"
  }
);

// =====================================
// 2. TEACHER ROUTINE LOOKUP
// =====================================

routineSchema.index(
  {
    teacher: 1,
    dayOfWeek: 1,
    isActive: 1
  },
  {
    name: "teacher_routine_lookup"
  }
);

// =====================================
// 3. ROOM CONFLICT LOOKUP
// =====================================

routineSchema.index(
  {
    room: 1,
    dayOfWeek: 1,
    isActive: 1
  },
  {
    name: "room_routine_conflict"
  }
);

// =====================================
// 4. COURSE ROUTINE LOOKUP
// =====================================

routineSchema.index(
  {
    course: 1,
    isActive: 1
  },
  {
    name: "course_routine_lookup"
  }
);

// =====================================
// MODEL
// =====================================

const Routine =
  mongoose.models.Routine ||
  mongoose.model("Routine", routineSchema);

export default Routine;