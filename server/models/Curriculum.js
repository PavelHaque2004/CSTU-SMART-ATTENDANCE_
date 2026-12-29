
import mongoose from "mongoose";

// ========================================
// CURRICULUM SCHEMA
// ========================================

const curriculumSchema = new mongoose.Schema(
  {
    // =====================================
    // 1. DEPARTMENT REFERENCE
    // =====================================

    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Department",
      required: [true, "Department is required"]
    },

    // =====================================
    // 2. CURRICULUM CODE
    // Example: ICT-2023
    // =====================================

    curriculumCode: {
      type: String,
      required: [true, "Curriculum code is required"],
      uppercase: true,
      trim: true,
      minlength: [2, "Curriculum code must be at least 2 characters"],
      maxlength: [30, "Curriculum code cannot exceed 30 characters"],
      match: [
        /^[A-Z0-9_-]+$/,
        "Curriculum code can contain only letters, numbers, hyphens and underscores."
      ]
    },

    // =====================================
    // 3. CURRICULUM NAME
    // =====================================

    curriculumName: {
      type: String,
      required: [true, "Curriculum name is required"],
      trim: true,
      minlength: [2, "Curriculum name must be at least 2 characters"],
      maxlength: [150, "Curriculum name cannot exceed 150 characters"]
    },

    // =====================================
    // 4. CURRICULUM VERSION
    // Example: 1.0, 2.0
    // =====================================

    version: {
      type: String,
      required: [true, "Curriculum version is required"],
      trim: true,
      minlength: [1, "Curriculum version is required"],
      maxlength: [20, "Curriculum version cannot exceed 20 characters"]
    },

    // =====================================
    // 5. EFFECTIVE FROM BATCH
    // Reference: AcademicBatch
    // =====================================

    effectiveFromBatch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "AcademicBatch",
      required: [true, "Effective academic batch is required"]
    },

    // =====================================
    // 6. DESCRIPTION
    // =====================================

    description: {
      type: String,
      default: "",
      trim: true,
      maxlength: [
        1000,
        "Description cannot exceed 1000 characters"
      ]
    },

    // =====================================
    // 7. CURRICULUM STATUS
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

curriculumSchema.pre("validate", function () {

  // =====================================
  // NORMALIZE CURRICULUM CODE
  // =====================================

  if (this.curriculumCode) {
    this.curriculumCode =
      this.curriculumCode.trim().toUpperCase();
  }

  // =====================================
  // NORMALIZE CURRICULUM NAME
  // =====================================

  if (this.curriculumName) {
    this.curriculumName =
      this.curriculumName.trim();
  }

  // =====================================
  // NORMALIZE VERSION
  // =====================================

  if (this.version) {
    this.version = this.version.trim();
  }

  // =====================================
  // NORMALIZE DESCRIPTION
  // =====================================

  if (this.description) {
    this.description = this.description.trim();
  }
});

// ========================================
// INDEX 1: UNIQUE CURRICULUM VERSION
// DO NOT REMOVE THIS INDEX
// ========================================

curriculumSchema.index(
  {
    department: 1,
    curriculumCode: 1,
    version: 1
  },
  {
    unique: true,
    name: "unique_department_curriculum_version"
  }
);

// ========================================
// INDEX 2: DEPARTMENT CURRICULUM LOOKUP
// ========================================

curriculumSchema.index(
  {
    department: 1,
    isActive: 1,
    curriculumName: 1
  },
  {
    name: "department_curriculum_lookup"
  }
);

// ========================================
// INDEX 3: BATCH CURRICULUM LOOKUP
// ========================================

curriculumSchema.index(
  {
    effectiveFromBatch: 1,
    isActive: 1
  },
  {
    name: "batch_curriculum_lookup"
  }
);

// ========================================
// MODEL EXPORT
// ========================================

const Curriculum =
  mongoose.models.Curriculum ||
  mongoose.model(
    "Curriculum",
    curriculumSchema
  );

export default Curriculum;
