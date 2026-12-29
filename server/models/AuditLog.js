
import mongoose from "mongoose";

// ========================================
// AUDIT LOG SCHEMA
// ========================================

const auditLogSchema = new mongoose.Schema(
  {
    // =====================================
    // USER
    // =====================================

    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "User is required"]
    },

    // =====================================
    // ACTION
    // =====================================

    action: {
      type: String,
      required: [true, "Action is required"],
      trim: true,
      uppercase: true,
      minlength: 2,
      maxlength: 100
    },

    // =====================================
    // MODULE
    // =====================================

    module: {
      type: String,
      required: [true, "Module is required"],
      trim: true,
      uppercase: true,
      minlength: 2,
      maxlength: 100
    },

    // =====================================
    // DESCRIPTION
    // =====================================

    description: {
      type: String,
      trim: true,
      default: "",
      maxlength: 2000
    },

    // =====================================
    // IP ADDRESS
    // =====================================

    ipAddress: {
      type: String,
      trim: true,
      default: "",
      maxlength: 45,
      validate: {
        validator: function (value) {
          if (!value) return true;

          return (
            /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)$/.test(value) ||
            /^[0-9a-fA-F:]+$/.test(value)
          );
        },
        message: "Invalid IP address"
      }
    }
  },
  {
    timestamps: true,
    versionKey: false
  }
);

// ========================================
// INDEX 1: USER ACTIVITY HISTORY
// ========================================

auditLogSchema.index(
  {
    user: 1,
    createdAt: -1
  },
  {
    name: "audit_user_history"
  }
);

// ========================================
// INDEX 2: MODULE ACTIVITY
// ========================================

auditLogSchema.index(
  {
    module: 1,
    createdAt: -1
  },
  {
    name: "audit_module_history"
  }
);

// ========================================
// INDEX 3: ACTION HISTORY
// ========================================

auditLogSchema.index(
  {
    action: 1,
    createdAt: -1
  },
  {
    name: "audit_action_history"
  }
);

// ========================================
// INDEX 4: GLOBAL AUDIT HISTORY
// ========================================

auditLogSchema.index(
  {
    createdAt: -1
  },
  {
    name: "audit_global_history"
  }
);

// ========================================
// MODEL REGISTRATION
// ========================================

const AuditLog =
  mongoose.models.AuditLog ||
  mongoose.model("AuditLog", auditLogSchema);

export default AuditLog;
