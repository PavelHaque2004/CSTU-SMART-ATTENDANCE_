import mongoose from "mongoose";

const departmentSchema = new mongoose.Schema(
  {
    // =====================================
    // DEPARTMENT CODE
    // =====================================

    departmentCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true
    },

    // =====================================
    // DEPARTMENT NAME
    // =====================================

    departmentName: {
      type: String,
      required: true,
      unique: true,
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
// ACTIVE DEPARTMENT LOOKUP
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
  mongoose.model("Department", departmentSchema);

export default Department;