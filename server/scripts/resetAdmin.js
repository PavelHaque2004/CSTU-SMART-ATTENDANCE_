import dotenv from "dotenv";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import User from "../models/User.js";

dotenv.config();

const resetAdmin = async () => {
  try {
    // Connect MongoDB
    await mongoose.connect(process.env.MONGODB_URI);

    console.log("MongoDB Connected!");

    const email = process.env.ADMIN_EMAIL?.toLowerCase();
    const password = process.env.ADMIN_PASSWORD;

    // Validate credentials
    if (!email || !password) {
      throw new Error("ADMIN_EMAIL or ADMIN_PASSWORD missing in .env");
    }

    if (password.length < 12) {
      throw new Error("Password must be at least 12 characters.");
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);

    // Find existing admin
    let admin = await User.findOne({ email }).select("+password");

    if (!admin) {
      // Create new admin
      admin = await User.create({
        name: "CSTU Administrator",
        email: email,
        password: hashedPassword,
        role: "admin",
        isActive: true
      });

      console.log("New Admin Account Created!");

    } else {
      // Reset existing admin
      admin.name = "CSTU Administrator";
      admin.password = hashedPassword;
      admin.role = "admin";
      admin.isActive = true;

      await admin.save();

      console.log("Existing Admin Account Updated!");
    }

    console.log("--------------------------------");
    console.log("Admin account ready!");
    console.log("Email:", admin.email);
    console.log("Role:", admin.role);
    console.log("--------------------------------");

  } catch (error) {
    console.error("Admin Setup Error:", error.message);
    process.exitCode = 1;

  } finally {
    await mongoose.disconnect();
    console.log("MongoDB Disconnected.");
  }
};

resetAdmin();