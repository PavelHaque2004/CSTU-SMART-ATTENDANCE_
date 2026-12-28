
import mongoose from "mongoose";

const courseSchema = new mongoose.Schema(
  {
    courseCode: {
      type: String,
      required: true,
      uppercase: true,
      trim: true
    },

    courseName: {
      type: String,
      required: true,
      trim: true
    },

    department: {
      type: String,
      required: true,
      trim: true
    },

    year: {
      type: Number,
      required: true,
      min: 1,
      max: 4
    },

    semester: {
      type: String,
      required: true,
      enum: ["1st Semester", "2nd Semester"]
    },

    credit: {
      type: Number,
      required: true,
      min: 0.5,
      max: 10
    },

    contactHours: {
      type: Number,
      default: 0
    },

    courseType: {
      type: String,
      enum: ["Theory", "Sessional", "Project", "Training", "Optional"],
      default: "Theory"
    },

    batch: {
      type: String,
      required: true,
      trim: true
    },

    session: {
      type: String,
      required: true,
      trim: true
    },

    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Teacher",
      default: null
    },

    description: {
      type: String,
      default: ""
    },

    isActive: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true
  }
);

// Same course cannot be added twice
// for the same batch and session.

courseSchema.index(
  {
    courseCode: 1,
    year: 1,
    semester: 1,
    batch: 1,
    session: 1
  },
  {
    unique: true,
    name: "unique_course_batch_session"
  }
);

courseSchema.index({
  department: 1,
  semester: 1,
  isActive: 1
});

courseSchema.index({
  teacher: 1,
  isActive: 1
});

courseSchema.index({
  createdAt: -1
});

const Course =
  mongoose.models.Course ||
  mongoose.model("Course", courseSchema);

export default Course;
