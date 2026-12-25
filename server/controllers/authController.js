import mongoose from "mongoose";
import bcrypt from "bcryptjs";

import User from "../models/User.js";
import Student from "../models/Student.js";
import Teacher from "../models/Teacher.js";

import generateToken from "../utils/generateToken.js";

// =====================================================
// CONSTANTS
// =====================================================

const SALT_ROUNDS = 12;

const VALID_ROLES = ["admin", "teacher", "student"];

const VALID_STATUSES = ["pending", "approved", "rejected"];

// =====================================================
// ACADEMIC REGISTRATION OPTIONS
// Must match Registration.jsx
// =====================================================

const VALID_SESSIONS = [
  "2020-2021",
  "2021-2022",
  "2022-2023",
  "2023-2024",
  "2024-2025",
  "2025-2026",
  "2026-2027"
];

const VALID_SEMESTERS = [
  "1st Semester",
  "2nd Semester",
  "3rd Semester",
  "4th Semester",
  "5th Semester",
  "6th Semester",
  "7th Semester",
  "8th Semester"
];

// =====================================================
// COMMON HELPERS
// =====================================================

const normalizeEmail = (email) => {
  return String(email || "").trim().toLowerCase();
};

const isValidEmail = (email) => {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
};

const isValidObjectId = (id) => {
  return mongoose.Types.ObjectId.isValid(id);
};

const isValidPassword = (password) => {
  return (
    typeof password === "string" &&
    password.length >= 6 &&
    password.length <= 72 &&
    Buffer.byteLength(password, "utf8") <= 72
  );
};

const isValidText = (value, maxLength = 100) => {
  return (
    typeof value === "string" &&
    value.trim().length > 0 &&
    value.trim().length <= maxLength
  );
};

const hashPassword = async (password) => {
  return bcrypt.hash(password, SALT_ROUNDS);
};

// =====================================================
// STUDENT REGISTRATION
// =====================================================

export const registerStudent = async (req, res) => {
  let createdUserId = null;

  try {
    const {
      name,
      studentId,
      email,
      phone,
      department,
      batch,
      semester,
      session,
      password
    } = req.body;

    // ========================================
    // REQUIRED FIELD VALIDATION
    // ========================================

    const requiredFields = {
      name,
      studentId,
      email,
      phone,
      department,
      batch,
      semester,
      session,
      password
    };

    for (const [field, value] of Object.entries(requiredFields)) {
      if (
        value === undefined ||
        value === null ||
        value === ""
      ) {
        return res.status(400).json({
          success: false,
          message: `${field} is required`
        });
      }
    }

    if (
      !Object.values(requiredFields).every(
        (value) => typeof value === "string"
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid registration data"
      });
    }

    // ========================================
    // BASIC INFORMATION VALIDATION
    // ========================================

    if (!isValidText(name, 100)) {
      return res.status(400).json({
        success: false,
        message: "Invalid student name"
      });
    }

    if (!isValidText(studentId, 50)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Student ID"
      });
    }

    if (!isValidText(phone, 20)) {
      return res.status(400).json({
        success: false,
        message: "Invalid phone number"
      });
    }

    // ========================================
    // ACADEMIC INFORMATION VALIDATION
    // ========================================

    if (
      !isValidText(department, 100) ||
      !isValidText(batch, 50)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid academic information"
      });
    }

    // Semester validation

    if (!VALID_SEMESTERS.includes(semester.trim())) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid semester."
      });
    }

    // Session validation

    if (!VALID_SESSIONS.includes(session.trim())) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid academic session."
      });
    }

    // ========================================
    // EMAIL VALIDATION
    // ========================================

    const normalizedEmail = normalizeEmail(email);

    if (!isValidEmail(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Invalid email address"
      });
    }

    // ========================================
    // PASSWORD VALIDATION
    // ========================================

    if (!isValidPassword(password)) {
      return res.status(400).json({
        success: false,
        message: "Password must contain 6-72 characters"
      });
    }

    // ========================================
    // CHECK EXISTING USER
    // ========================================

    const existingUser = await User.findOne({
      email: normalizedEmail
    }).select("_id");

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email already registered"
      });
    }

    // ========================================
    // CHECK EXISTING STUDENT
    // ========================================

    const normalizedStudentId = studentId.trim();

    const existingStudent = await Student.findOne({
      studentId: normalizedStudentId
    }).select("_id");

    if (existingStudent) {
      return res.status(409).json({
        success: false,
        message: "Student ID already registered"
      });
    }

    // ========================================
    // HASH PASSWORD
    // ========================================

    const hashedPassword = await hashPassword(password);

    // ========================================
    // CREATE USER
    // ========================================

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role: "student",
      verificationStatus: "pending",
      isActive: true
    });

    createdUserId = user._id;

    // ========================================
    // CREATE STUDENT PROFILE
    // ========================================

    await Student.create({
      user: user._id,
      studentId: normalizedStudentId,
      fullName: name.trim(),
      email: normalizedEmail,
      phone: phone.trim(),
      department: department.trim(),
      batch: batch.trim(),
      semester: semester.trim(),
      session: session.trim(),
      isActive: false
    });

    // ========================================
    // SUCCESS RESPONSE
    // ========================================

    return res.status(201).json({
      success: true,
      message: "Student registration successful. Wait for Admin approval."
    });

  } catch (error) {
    console.error("Student Registration Error:", error);

    // ========================================
    // ROLLBACK USER IF PROFILE CREATION FAILS
    // ========================================

    if (createdUserId) {
      try {
        await User.findByIdAndDelete(createdUserId);
      } catch (rollbackError) {
        console.error("Student Rollback Error:", rollbackError);
      }
    }

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Email or Student ID already exists"
      });
    }

    if (error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }

    return res.status(500).json({
      success: false,
      message: "Student registration failed"
    });
  }
};

// =====================================================
// TEACHER REGISTRATION
// =====================================================

export const registerTeacher = async (req, res) => {
  let createdUserId = null;

  try {
    const {
      name,
      teacherId,
      email,
      department,
      designation,
      password
    } = req.body;

    // ========================================
    // REQUIRED FIELD VALIDATION
    // ========================================

    const requiredFields = {
      name,
      teacherId,
      email,
      department,
      designation,
      password
    };

    for (const [field, value] of Object.entries(requiredFields)) {
      if (
        value === undefined ||
        value === null ||
        value === ""
      ) {
        return res.status(400).json({
          success: false,
          message: `${field} is required`
        });
      }
    }

    if (
      !Object.values(requiredFields).every(
        (value) => typeof value === "string"
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid registration data"
      });
    }

    // ========================================
    // TEACHER INFORMATION VALIDATION
    // ========================================

    if (
      !isValidText(name, 100) ||
      !isValidText(teacherId, 50) ||
      !isValidText(department, 100) ||
      !isValidText(designation, 100)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid teacher information"
      });
    }

    // ========================================
    // EMAIL VALIDATION
    // ========================================

    const normalizedEmail = normalizeEmail(email);

    if (!isValidEmail(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Invalid email address"
      });
    }

    // ========================================
    // PASSWORD VALIDATION
    // ========================================

    if (!isValidPassword(password)) {
      return res.status(400).json({
        success: false,
        message: "Password must contain 6-72 characters"
      });
    }

    // ========================================
    // CHECK EXISTING USER
    // ========================================

    const existingUser = await User.findOne({
      email: normalizedEmail
    }).select("_id");

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email already registered"
      });
    }

    // ========================================
    // CHECK EXISTING TEACHER
    // ========================================

    const normalizedTeacherId = teacherId.trim();

    const existingTeacher = await Teacher.findOne({
      teacherId: normalizedTeacherId
    }).select("_id");

    if (existingTeacher) {
      return res.status(409).json({
        success: false,
        message: "Teacher ID already registered"
      });
    }

    // ========================================
    // HASH PASSWORD
    // ========================================

    const hashedPassword = await hashPassword(password);

    // ========================================
    // CREATE USER
    // ========================================

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role: "teacher",
      verificationStatus: "pending",
      isActive: true
    });

    createdUserId = user._id;

    // ========================================
    // CREATE TEACHER PROFILE
    // ========================================

    await Teacher.create({
      user: user._id,
      teacherId: normalizedTeacherId,
      fullName: name.trim(),
      email: normalizedEmail,
      department: department.trim(),
      designation: designation.trim(),
      isActive: false
    });

    // ========================================
    // SUCCESS RESPONSE
    // ========================================

    return res.status(201).json({
      success: true,
      message: "Teacher registration successful. Wait for Admin approval."
    });

  } catch (error) {
    console.error("Teacher Registration Error:", error);

    // ========================================
    // ROLLBACK USER IF PROFILE CREATION FAILS
    // ========================================

    if (createdUserId) {
      try {
        await User.findByIdAndDelete(createdUserId);
      } catch (rollbackError) {
        console.error("Teacher Rollback Error:", rollbackError);
      }
    }

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Email or Teacher ID already exists"
      });
    }

    if (error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }

    return res.status(500).json({
      success: false,
      message: "Teacher registration failed"
    });
  }
};

// =====================================================
// USER LOGIN - ADMIN / TEACHER / STUDENT
// =====================================================

export const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required"
      });
    }

    const normalizedEmail = normalizeEmail(email);

    if (!isValidEmail(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Invalid email address"
      });
    }

    if (!isValidPassword(password)) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password"
      });
    }

    const user = await User.findOne({
      email: normalizedEmail
    }).select("+password");

    if (!user || user.isActive !== true) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password"
      });
    }

    // Password must be stored as a bcrypt hash.

    const isBcryptHash =
      typeof user.password === "string" &&
      /^\$2[aby]\$\d{2}\$/.test(user.password);

    if (!isBcryptHash) {
      console.error(
        "Login blocked: Account password is not stored as a bcrypt hash."
      );

      return res.status(401).json({
        success: false,
        message: "Account password needs to be reset by the administrator."
      });
    }

    const isMatch = await bcrypt.compare(
      password,
      user.password
    );

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password"
      });
    }

    if (!VALID_ROLES.includes(user.role)) {
      return res.status(403).json({
        success: false,
        message: "Invalid user role"
      });
    }

    if (
      user.role !== "admin" &&
      user.verificationStatus !== "approved"
    ) {
      return res.status(403).json({
        success: false,
        message:
          user.verificationStatus === "rejected"
            ? "Your registration has been rejected."
            : "Your registration is waiting for Admin approval."
      });
    }

    const token = generateToken(user);

    return res.status(200).json({
      success: true,
      message: "Login successful",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        verificationStatus: user.verificationStatus
      }
    });

  } catch (error) {
    console.error("Login Error:", error);

    return res.status(500).json({
      success: false,
      message: "Login failed"
    });
  }
};

// =====================================================
// GET LOGGED-IN USER
// =====================================================

export const getMe = async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentication required"
      });
    }

    return res.status(200).json({
      success: true,
      user: {
        id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        role: req.user.role,
        verificationStatus: req.user.verificationStatus
      }
    });

  } catch (error) {
    console.error("Get Me Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to get user information"
    });
  }
};

// =====================================================
// GET PENDING REGISTRATIONS - ADMIN
// =====================================================

export const getPendingRegistrations = async (req, res) => {
  try {
    const users = await User.find({
      role: { $in: ["student", "teacher"] },
      verificationStatus: "pending"
    })
      .select("-password")
      .sort({ createdAt: -1 })
      .lean();

    const studentUserIds = users
      .filter((user) => user.role === "student")
      .map((user) => user._id);

    const teacherUserIds = users
      .filter((user) => user.role === "teacher")
      .map((user) => user._id);

    const [students, teachers] = await Promise.all([
      Student.find({
        user: { $in: studentUserIds }
      }).lean(),

      Teacher.find({
        user: { $in: teacherUserIds }
      }).lean()
    ]);

    const studentMap = new Map(
      students.map((student) => [
        student.user.toString(),
        student
      ])
    );

    const teacherMap = new Map(
      teachers.map((teacher) => [
        teacher.user.toString(),
        teacher
      ])
    );

    const registrations = users.map((user) => ({
      user,
      profile:
        user.role === "student"
          ? studentMap.get(user._id.toString()) || null
          : teacherMap.get(user._id.toString()) || null
    }));

    return res.status(200).json({
      success: true,
      count: registrations.length,
      registrations
    });

  } catch (error) {
    console.error("Pending Registrations Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load pending registrations"
    });
  }
};

// =====================================================
// APPROVE REGISTRATION - ADMIN
// =====================================================

export const approveRegistration = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID"
      });
    }

    const user = await User.findById(id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found"
      });
    }

    if (!["student", "teacher"].includes(user.role)) {
      return res.status(400).json({
        success: false,
        message: "Only student and teacher accounts can be approved"
      });
    }

    if (user.verificationStatus !== "pending") {
      return res.status(400).json({
        success: false,
        message: "This registration is not pending"
      });
    }

    if (user.role === "student") {
      const profile = await Student.findOne({
        user: user._id
      });

      if (!profile) {
        return res.status(404).json({
          success: false,
          message: "Student profile not found"
        });
      }

      profile.isActive = true;
      await profile.save();
    }

    if (user.role === "teacher") {
      const profile = await Teacher.findOne({
        user: user._id
      });

      if (!profile) {
        return res.status(404).json({
          success: false,
          message: "Teacher profile not found"
        });
      }

      profile.isActive = true;
      await profile.save();
    }

    user.verificationStatus = "approved";
    user.isActive = true;

    await user.save();

    return res.status(200).json({
      success: true,
      message: `${user.role} registration approved successfully`
    });

  } catch (error) {
    console.error("Approve Registration Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to approve registration"
    });
  }
};

// =====================================================
// REJECT REGISTRATION - ADMIN
// =====================================================

export const rejectRegistration = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID"
      });
    }

    const user = await User.findById(id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found"
      });
    }

    if (!["student", "teacher"].includes(user.role)) {
      return res.status(400).json({
        success: false,
        message: "Only student and teacher accounts can be rejected"
      });
    }

    if (user.verificationStatus !== "pending") {
      return res.status(400).json({
        success: false,
        message: "This registration is not pending"
      });
    }

    user.verificationStatus = "rejected";
    user.isActive = false;

    await user.save();

    if (user.role === "student") {
      await Student.findOneAndUpdate(
        { user: user._id },
        { $set: { isActive: false } }
      );
    }

    if (user.role === "teacher") {
      await Teacher.findOneAndUpdate(
        { user: user._id },
        { $set: { isActive: false } }
      );
    }

    return res.status(200).json({
      success: true,
      message: `${user.role} registration rejected`
    });

  } catch (error) {
    console.error("Reject Registration Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to reject registration"
    });
  }
};

// =====================================================
// GET REGISTRATION HISTORY - ADMIN
// =====================================================

export const getRegistrationHistory = async (req, res) => {
  try {
    const status = req.query.status || "all";

    if (
      status !== "all" &&
      !VALID_STATUSES.includes(status)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid registration status"
      });
    }

    const query = {
      role: { $in: ["student", "teacher"] }
    };

    if (status !== "all") {
      query.verificationStatus = status;
    }

    const users = await User.find(query)
      .select("-password")
      .sort({ createdAt: -1 })
      .lean();

    const studentUserIds = users
      .filter((user) => user.role === "student")
      .map((user) => user._id);

    const teacherUserIds = users
      .filter((user) => user.role === "teacher")
      .map((user) => user._id);

    const [students, teachers] = await Promise.all([
      Student.find({
        user: { $in: studentUserIds }
      }).lean(),

      Teacher.find({
        user: { $in: teacherUserIds }
      }).lean()
    ]);

    const studentMap = new Map(
      students.map((student) => [
        student.user.toString(),
        student
      ])
    );

    const teacherMap = new Map(
      teachers.map((teacher) => [
        teacher.user.toString(),
        teacher
      ])
    );

    const registrations = users.map((user) => ({
      user,
      profile:
        user.role === "student"
          ? studentMap.get(user._id.toString()) || null
          : teacherMap.get(user._id.toString()) || null
    }));

    return res.status(200).json({
      success: true,
      count: registrations.length,
      registrations
    });

  } catch (error) {
    console.error("Registration History Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load registration history"
    });
  }
};