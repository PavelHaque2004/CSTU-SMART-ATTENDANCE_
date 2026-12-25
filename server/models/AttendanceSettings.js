import mongoose from "mongoose";

const attendanceSettingsSchema = new mongoose.Schema(
  {
    qrExpirySeconds: {
      type: Number,
      default: 15
    },

    minimumAttendancePercentage: {
      type: Number,
      default: 75,
      min: 0,
      max: 100
    },

    lateThresholdMinutes: {
      type: Number,
      default: 10
    },

    faceVerificationEnabled: {
      type: Boolean,
      default: false
    },

    manualAttendanceEnabled: {
      type: Boolean,
      default: true
    },

    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User"
    }
  },
  { timestamps: true }
);

const AttendanceSettings = mongoose.model(
  "AttendanceSettings",
  attendanceSettingsSchema
);

export default AttendanceSettings;