import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    // =====================================
    // USER NAME
    // =====================================

    name: {
      type: String,
      required: [true, "Name is required"],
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
    // PASSWORD
    // =====================================

    password: {
      type: String,
      required: [true, "Password is required"],
      select: false
    },

    // =====================================
    // USER ROLE
    // =====================================

    role: {
      type: String,
      enum: ["admin", "teacher", "student"],
      required: [true, "User role is required"]
    },

    // =====================================
    // REGISTRATION APPROVAL
    // =====================================

    verificationStatus: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending"
    },

    // =====================================
    // ACCOUNT STATUS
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
// 1. ROLE-BASED USER LOOKUP
// =====================================

userSchema.index(
  {
    role: 1,
    isActive: 1
  },
  {
    name: "user_role_active_lookup"
  }
);

// =====================================
// 2. REGISTRATION APPROVAL LOOKUP
// =====================================

userSchema.index(
  {
    verificationStatus: 1,
    createdAt: -1
  },
  {
    name: "user_registration_approval"
  }
);

// =====================================
// 3. ROLE + APPROVAL FILTERING
// =====================================

userSchema.index(
  {
    role: 1,
    verificationStatus: 1,
    createdAt: -1
  },
  {
    name: "user_role_verification_history"
  }
);

// =====================================
// MODEL
// =====================================

const User =
  mongoose.models.User ||
  mongoose.model("User", userSchema);

export default User;