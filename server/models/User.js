
import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      minlength: [2, "Name must be at least 2 characters"],
      maxlength: [100, "Name cannot exceed 100 characters"]
    },

    email: {
      type: String,
      required: [true, "Email is required"],
      lowercase: true,
      trim: true,
      maxlength: [254, "Email cannot exceed 254 characters"],
      match: [
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
        "Please provide a valid email address"
      ]
    },

    password: {
      type: String,
      required: [true, "Password is required"],
      minlength: [8, "Password must be at least 8 characters"],
      maxlength: [72, "Password cannot exceed 72 characters"],
      select: false
    },

    role: {
      type: String,
      enum: ["admin", "teacher", "student"],
      required: [true, "User role is required"],
      lowercase: true,
      trim: true
    },

    verificationStatus: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
      lowercase: true,
      trim: true
    },

    isActive: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true,
    versionKey: false
  }
);

// Unique email index
userSchema.index(
  { email: 1 },
  {
    unique: true,
    name: "unique_user_email"
  }
);

// Role + account status
userSchema.index(
  { role: 1, isActive: 1 },
  {
    name: "user_role_active_lookup"
  }
);

// Registration approval
userSchema.index(
  { verificationStatus: 1, createdAt: -1 },
  {
    name: "user_registration_approval"
  }
);

// Registration history
userSchema.index(
  { role: 1, verificationStatus: 1, createdAt: -1 },
  {
    name: "user_role_verification_history"
  }
);

const User =
  mongoose.models.User ||
  mongoose.model("User", userSchema);

export default User;