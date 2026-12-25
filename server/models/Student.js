import mongoose from "mongoose";

const studentSchema = new mongoose.Schema(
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
    // STUDENT ID
    // =====================================

    studentId: {
      type: String,
      required: [true, "Student ID is required"],
      unique: true,
      trim: true,
      maxlength: 50
    },

    // =====================================
    // FULL NAME
    // =====================================

    fullName: {
      type: String,
      required: [true, "Student name is required"],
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
    // PHONE
    // =====================================

    phone: {
      type: String,
      required: [true, "Phone number is required"],
      trim: true,
      maxlength: 20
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
    // BATCH
    // =====================================

    batch: {
      type: String,
      required: [true, "Batch is required"],
      trim: true
    },

    // =====================================
    // SEMESTER
    // =====================================

    semester: {
      type: String,
      required: [true, "Semester is required"],
      trim: true
    },

    // =====================================
    // ACADEMIC SESSION
    // =====================================

    session: {
      type: String,
      required: [true, "Academic session is required"],
      trim: true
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
// DEPARTMENT & BATCH FILTERING
// =====================================

studentSchema.index(
  {
    department: 1,
    batch: 1,
    isActive: 1
  },
  {
    name: "student_department_batch_status"
  }
);

// =====================================
// SEMESTER-WISE STUDENT LOOKUP
// =====================================

studentSchema.index(
  {
    department: 1,
    batch: 1,
    semester: 1,
    isActive: 1
  },
  {
    name: "student_semester_lookup"
  }
);

// =====================================
// MODEL
// =====================================

const Student =
  mongoose.models.Student ||
  mongoose.model("Student", studentSchema);

export default Student;