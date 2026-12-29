
import mongoose from "mongoose";

// =====================================
// ACADEMIC BATCH SCHEMA
// =====================================

const academicBatchSchema = new mongoose.Schema(
  {
    // =====================================
    // 1. DEPARTMENT REFERENCE
    // =====================================

    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Department",
      required: [true, "Department is required"],
      index: true
    },

    // =====================================
    // 2. BATCH CODE
    // Example: 2023-2024
    // =====================================

    batchCode: {
      type: String,
      required: [true, "Batch code is required"],
      trim: true,
      minlength: [9, "Batch code must be 9 characters"],
      maxlength: [9, "Batch code must be 9 characters"],
      uppercase: false,
      match: [
        /^\d{4}-\d{4}$/,
        "Batch code must follow YYYY-YYYY format."
      ]
    },

    // =====================================
    // 3. START YEAR
    // =====================================

    startYear: {
      type: Number,
      required: [true, "Start year is required"],
      min: [2000, "Start year cannot be earlier than 2000"],
      max: [2100, "Start year cannot be later than 2100"],
      validate: {
        validator: Number.isInteger,
        message: "Start year must be an integer."
      }
    },

    // =====================================
    // 4. END YEAR
    // =====================================

    endYear: {
      type: Number,
      required: [true, "End year is required"],
      min: [2001, "End year cannot be earlier than 2001"],
      max: [2101, "End year cannot be later than 2101"],
      validate: {
        validator: Number.isInteger,
        message: "End year must be an integer."
      }
    },

    // =====================================
    // 5. ACTIVE STATUS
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

academicBatchSchema.pre("validate", function () {

  // =====================================
  // NORMALIZE BATCH CODE
  // =====================================

  if (this.batchCode) {
    this.batchCode = String(this.batchCode).trim();
  }

  // =====================================
  // VALIDATE YEAR SEQUENCE
  // =====================================

  if (
    Number.isInteger(this.startYear) &&
    Number.isInteger(this.endYear)
  ) {
    if (this.endYear !== this.startYear + 1) {
      this.invalidate(
        "endYear",
        "End year must be exactly one year after start year."
      );
    }
  }

  // =====================================
  // VALIDATE BATCH CODE AGAINST YEARS
  // =====================================

  if (
    Number.isInteger(this.startYear) &&
    Number.isInteger(this.endYear) &&
    this.batchCode
  ) {
    const expectedBatchCode =
      `${this.startYear}-${this.endYear}`;

    if (this.batchCode !== expectedBatchCode) {
      this.invalidate(
        "batchCode",
        "Batch code must match startYear and endYear."
      );
    }
  }

  // =====================================
  // VALIDATE DEPARTMENT OBJECT ID
  // =====================================

  if (
    this.department &&
    !mongoose.isValidObjectId(this.department)
  ) {
    this.invalidate(
      "department",
      "Invalid department reference."
    );
  }
});

// =====================================
// INDEX 1: UNIQUE DEPARTMENT BATCH
// =====================================

academicBatchSchema.index(
  {
    department: 1,
    batchCode: 1
  },
  {
    unique: true,
    name: "unique_department_batch"
  }
);

// =====================================
// INDEX 2: DEPARTMENT BATCH LOOKUP
// =====================================

academicBatchSchema.index(
  {
    department: 1,
    isActive: 1,
    startYear: 1
  },
  {
    name: "department_batch_lookup"
  }
);

// =====================================
// INDEX 3: BATCH STATUS LOOKUP
// =====================================

academicBatchSchema.index(
  {
    isActive: 1,
    batchCode: 1
  },
  {
    name: "batch_status_lookup"
  }
);

// =====================================
// MODEL
// =====================================

const AcademicBatch =
  mongoose.models.AcademicBatch ||
  mongoose.model(
    "AcademicBatch",
    academicBatchSchema
  );

export default AcademicBatch;
