
import mongoose from "mongoose";

// ========================================
// BATCH SCHEMA
// ========================================

const batchSchema = new mongoose.Schema(
  {
    // =====================================
    // BATCH NAME
    // =====================================

    batchName: {
      type: String,
      required: [true, "Batch name is required"],
      trim: true,
      minlength: [2, "Batch name must be at least 2 characters"],
      maxlength: [100, "Batch name cannot exceed 100 characters"]
    },

    // =====================================
    // DEPARTMENT
    // =====================================

    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Department",
      required: [true, "Department is required"]
    },

    // =====================================
    // ACADEMIC SESSION
    // Example: 2023-2024
    // =====================================

    session: {
      type: String,
      required: [true, "Academic session is required"],
      trim: true,
      match: [
        /^\d{4}-\d{4}$/,
        "Session must follow YYYY-YYYY format"
      ]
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

batchSchema.pre("validate", function () {
  // Normalize batch name
  if (this.batchName) {
    this.batchName = this.batchName.trim();
  }

  // Normalize session
  if (this.session) {
    this.session = this.session.trim();

    const match = this.session.match(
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
          "session",
          "Session must contain consecutive academic years between 2000 and 2101."
        );
      }
    }
  }
});

// ========================================
// INDEX 1: UNIQUE DEPARTMENT SESSION
// ========================================

batchSchema.index(
  {
    department: 1,
    session: 1
  },
  {
    unique: true,
    name: "unique_department_batch_session"
  }
);

// ========================================
// INDEX 2: DEPARTMENT BATCH LOOKUP
// ========================================

batchSchema.index(
  {
    department: 1,
    isActive: 1,
    session: 1
  },
  {
    name: "department_active_batch_lookup"
  }
);

// ========================================
// INDEX 3: ACTIVE BATCH LOOKUP
// ========================================

batchSchema.index(
  {
    isActive: 1,
    createdAt: -1
  },
  {
    name: "active_batch_history"
  }
);

// ========================================
// MODEL REGISTRATION
// ========================================

const Batch =
  mongoose.models.Batch ||
  mongoose.model("Batch", batchSchema);

export default Batch;
