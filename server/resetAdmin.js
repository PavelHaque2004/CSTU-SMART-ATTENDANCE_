import "dotenv/config";

import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import User from "./models/User.js";

const resetAdmin = async () => {
  try {
    const { MONGODB_URI, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;

    if (!MONGODB_URI || !ADMIN_EMAIL || !ADMIN_PASSWORD) {
      throw new Error("Required environment variables are missing.");
    }

    await mongoose.connect(MONGODB_URI);

    console.log("MongoDB connected.");

    const email = ADMIN_EMAIL.toLowerCase().trim();

    let admin = await User.findOne({ email }).select("+password");

    if (admin && admin.role !== "admin") {
      throw new Error("This email belongs to a non-admin account.");
    }

    const hashedPassword = await bcrypt.hash(ADMIN_PASSWORD, 12);

    if (admin) {
      admin.password = hashedPassword;
      admin.verificationStatus = "approved";
      admin.isActive = true;

      await admin.save();

      console.log("Admin password reset successfully.");
    } else {
      admin = await User.create({
        name: "CSTU Admin",
        email,
        password: hashedPassword,
        role: "admin",
        verificationStatus: "approved",
        isActive: true
      });

      console.log("New Admin account created successfully.");
    }

    console.log("Admin Email:", email);

  } catch (error) {
    console.error("Admin Reset Error:", error.message);
  } finally {
    await mongoose.disconnect();
  }
};

resetAdmin();