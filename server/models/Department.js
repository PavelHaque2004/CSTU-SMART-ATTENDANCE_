
import mongoose from "mongoose";

// =====================================
// DEPARTMENT SCHEMA
// =====================================

const departmentSchema = new mongoose.Schema(
  {

    // =====================================
    // 1. DEPARTMENT CODE
    // =====================================

    departmentCode: {
      type: String,
      required: [true, "Department code is required"],
      uppercase: true,
      trim: true,
      minlength: [2, "Department code must be at least 2 characters"],
      maxlength: [20, "Department code cannot exceed 20 characters"],
      match: [
        /^[A-Z0-9_-]+$/,
        "Department code can contain only letters, numbers, underscore and hyphen"
      ]
    },

    // =====================================
    // 2. DEPARTMENT NAME
    // =====================================

    departmentName: {
      type: String,
      required: [true, "Department name is required"],
      trim: true,
      minlength: [2, "Department name must be at least 2 characters"],
      maxlength: [100, "Department name cannot exceed 100 characters"]
    },

    // =====================================
    // 3. ACTIVE STATUS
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

// =====================================
// PRE-VALIDATION
// =====================================

departmentSchema.pre("validate", function () {

  // Normalize Department Code
  if (this.departmentCode) {
    this.departmentCode = this.departmentCode
      .trim()
      .toUpperCase();
  }

  // Normalize Department Name
  if (this.departmentName) {
    this.departmentName = this.departmentName
      .trim();
  }
});

// =====================================
// INDEX 1: UNIQUE DEPARTMENT CODE
// =====================================

departmentSchema.index(
  {
    departmentCode: 1
  },
  {
    unique: true,
    name: "unique_department_code"
  }
);

// =====================================
// INDEX 2: UNIQUE DEPARTMENT NAME
// =====================================

departmentSchema.index(
  {
    departmentName: 1
  },
  {
    unique: true,
    name: "unique_department_name"
  }
);

// =====================================
// INDEX 3: ACTIVE DEPARTMENT LOOKUP
// =====================================

departmentSchema.index(
  {
    isActive: 1,
    departmentName: 1
  },
  {
    name: "active_department_lookup"
  }
);

// =====================================
// MODEL
// =====================================

const Department =
  mongoose.models.Department ||
  mongoose.model(
    "Department",
    departmentSchema
  );

export default Department;
