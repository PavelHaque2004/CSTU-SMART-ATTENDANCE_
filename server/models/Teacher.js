import mongoose from "mongoose";

const teacherSchema = new mongoose.Schema(
  {
    // =====================================
    // USER REFERENCE
    // =====================================

    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "User reference is required"],
      unique: true
    },

    // =====================================
    // TEACHER ID
    // =====================================

    teacherId: {
      type: String,
      required: [true, "Teacher ID is required"],
      unique: true,
      trim: true,
      maxlength: 50
    },

    // =====================================
    // FULL NAME
    // =====================================

    fullName: {
      type: String,
      required: [true, "Teacher name is required"],
      trim: true,
      maxlength: 100
    },

    // =====================================
    // EMAIL
    // =====================================

    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254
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
    // DESIGNATION
    // =====================================

    designation: {
      type: String,
      required: [true, "Designation is required"],
      trim: true,
      maxlength: 100
    },

    // =====================================
    // ACCOUNT STATUS
    // =====================================

    isActive: {
      type: Boolean,
      default: false
    }
  },
  {
    timestamps: true
  }
);

// =====================================
// 1. DEPARTMENT & STATUS LOOKUP
// =====================================

teacherSchema.index(
  {
    department: 1,
    isActive: 1
  },
  {
    name: "teacher_department_status"
  }
);

// =====================================
// 2. ACTIVE TEACHER LIST
// =====================================

teacherSchema.index(
  {
    isActive: 1,
    fullName: 1
  },
  {
    name: "teacher_active_name_lookup"
  }
);

// =====================================
// MODEL
// =====================================

const Teacher =
  mongoose.models.Teacher ||
  mongoose.model("Teacher", teacherSchema);

export default Teacher;