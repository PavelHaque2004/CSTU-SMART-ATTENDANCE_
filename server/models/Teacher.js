
import mongoose from "mongoose";

const teacherSchema = new mongoose.Schema(
  {
    // User reference
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "User reference is required"],
      unique: true
    },

    // Teacher ID
    teacherId: {
      type: String,
      required: [true, "Teacher ID is required"],
      unique: true,
      trim: true,
      minlength: 2,
      maxlength: 50
    },

    // Full name
    fullName: {
      type: String,
      required: [true, "Teacher name is required"],
      trim: true,
      minlength: 2,
      maxlength: 100
    },

    // Email
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
      match: [
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
        "Please provide a valid email address"
      ]
    },

    // Dynamic Department Code
    department: {
      type: String,
      required: [true, "Department is required"],
      trim: true,
      uppercase: true,
      minlength: 2,
      maxlength: 30,
      match: [
        /^[A-Z0-9_-]+$/,
        "Invalid department code"
      ]
    },

    // Designation
    designation: {
      type: String,
      required: [true, "Designation is required"],
      trim: true,
      minlength: 2,
      maxlength: 100
    },

    // Profile status
    isActive: {
      type: Boolean,
      default: false
    }
  },
  {
    timestamps: true
  }
);

// Normalize fields
teacherSchema.pre("validate", function () {
  if (this.email) {
    this.email = this.email.trim().toLowerCase();
  }

  if (this.department) {
    this.department = this.department.trim().toUpperCase();
  }

  if (this.teacherId) {
    this.teacherId = this.teacherId.trim();
  }

  if (this.fullName) {
    this.fullName = this.fullName.trim();
  }

  if (this.designation) {
    this.designation = this.designation.trim();
  }
});

// Department + status index
teacherSchema.index(
  { department: 1, isActive: 1 },
  {
    name: "teacher_department_status"
  }
);

// Active teacher lookup
teacherSchema.index(
  { isActive: 1, fullName: 1 },
  {
    name: "teacher_active_name_lookup"
  }
);

// user, teacherId and email already have unique indexes.

const Teacher =
  mongoose.models.Teacher ||
  mongoose.model("Teacher", teacherSchema);

export default Teacher;
