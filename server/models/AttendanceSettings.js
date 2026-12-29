
import mongoose from "mongoose";

// ========================================
// ATTENDANCE SETTINGS SCHEMA
// ========================================

const attendanceSettingsSchema = new mongoose.Schema(
  {
    // =====================================
    // SETTINGS IDENTIFIER
    // =====================================

    settingsKey: {
      type: String,
      required: true,
      default: "global",
      immutable: true,
      trim: true,
      enum: ["global"]
    },

    // =====================================
    // QR EXPIRY SETTINGS
    // =====================================

    qrExpirySeconds: {
      type: Number,
      required: true,
      default: 15,
      min: 5,
      max: 300,
      validate: {
        validator: Number.isInteger,
        message: "QR expiry must be a whole number."
      }
    },

    // =====================================
    // MINIMUM ATTENDANCE PERCENTAGE
    // =====================================

    minimumAttendancePercentage: {
      type: Number,
      required: true,
      default: 75,
      min: 0,
      max: 100
    },

    // =====================================
    // LATE ATTENDANCE THRESHOLD
    // =====================================

    lateThresholdMinutes: {
      type: Number,
      required: true,
      default: 10,
      min: 0,
      max: 180,
      validate: {
        validator: Number.isInteger,
        message: "Late threshold must be a whole number."
      }
    },

    // =====================================
    // FACE VERIFICATION
    // =====================================

    faceVerificationEnabled: {
      type: Boolean,
      required: true,
      default: false
    },

    // =====================================
    // MANUAL ATTENDANCE
    // =====================================

    manualAttendanceEnabled: {
      type: Boolean,
      required: true,
      default: true
    },

    // =====================================
    // LAST UPDATED BY
    // =====================================

    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    }
  },
  {
    timestamps: true,
    versionKey: false
  }
);

// ========================================
// GLOBAL SETTINGS UNIQUE INDEX
// ========================================

attendanceSettingsSchema.index(
  {
    settingsKey: 1
  },
  {
    unique: true,
    name: "unique_global_attendance_settings"
  }
);

// ========================================
// MODEL REGISTRATION
// ========================================

const AttendanceSettings =
  mongoose.models.AttendanceSettings ||
  mongoose.model(
    "AttendanceSettings",
    attendanceSettingsSchema
  );

export default AttendanceSettings;
