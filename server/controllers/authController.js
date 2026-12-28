import mongoose from "mongoose";
import bcrypt from "bcryptjs";

import User from "../models/User.js";
import Student from "../models/Student.js";
import Teacher from "../models/Teacher.js";

import generateToken from "../utils/generateToken.js";
import autoEnrollStudent from "../services/automaticEnrollmentService.js";

// =====================================================
// CONSTANTS
// =====================================================

const SALT_ROUNDS = 12;

const VALID_ROLES = ["admin", "teacher", "student"];

const VALID_STATUSES = ["pending", "approved", "rejected"];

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

const normalizeEmail = (email) =>
  String(email || "").trim().toLowerCase();

const isValidEmail = (email) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const isValidObjectId = (id) =>
  mongoose.Types.ObjectId.isValid(id);

const isValidPassword = (password) =>
  typeof password === "string" &&
  password.length >= 6 &&
  password.length <= 72 &&
  Buffer.byteLength(password, "utf8") <= 72;

const isValidText = (value, maxLength = 100) =>
  typeof value === "string" &&
  value.trim().length > 0 &&
  value.trim().length <= maxLength;

const hashPassword = async (password) =>
  bcrypt.hash(password, SALT_ROUNDS);

// =====================================================
// ACADEMIC YEAR CALCULATION
// =====================================================

const getAcademicYear = (semester) => {
  const semesterNumber = Number(
    String(semester).match(/^\d+/)?.[0]
  );

  if (
    !Number.isInteger(semesterNumber) ||
    semesterNumber < 1 ||
    semesterNumber > 8
  ) {
    return null;
  }

  return Math.ceil(semesterNumber / 2);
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

    if (
      !isValidText(department, 100) ||
      !isValidText(batch, 50)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid academic information"
      });
    }

    if (!VALID_SEMESTERS.includes(semester.trim())) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid semester."
      });
    }

    if (!VALID_SESSIONS.includes(session.trim())) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid academic session."
      });
    }

    // Backend calculates Year. Client-supplied Year is not trusted.
    const academicYear = getAcademicYear(semester);

    if (!academicYear) {
      return res.status(400).json({
        success: false,
        message: "Unable to calculate academic year"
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
      return res.status(400).json({
        success: false,
        message: "Password must contain 6-72 characters"
      });
    }

    const normalizedStudentId = studentId.trim();

    const existingUser = await User.findOne({
      email: normalizedEmail
    }).select("_id");

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email already registered"
      });
    }

    const existingStudent = await Student.findOne({
      studentId: normalizedStudentId
    }).select("_id");

    if (existingStudent) {
      return res.status(409).json({
        success: false,
        message: "Student ID already registered"
      });
    }

    const hashedPassword = await hashPassword(password);

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role: "student",
      verificationStatus: "pending",
      isActive: true
    });

    createdUserId = user._id;

    await Student.create({
      user: user._id,
      studentId: normalizedStudentId,
      fullName: name.trim(),
      email: normalizedEmail,
      phone: phone.trim(),
      department: department.trim(),
      batch: batch.trim(),
      year: academicYear,
      semester: semester.trim(),
      session: session.trim(),
      isActive: false
    });

    return res.status(201).json({
      success: true,
      message: "Student registration successful. Wait for Admin approval.",
      academicYear
    });

  } catch (error) {
    console.error("Student Registration Error:", error);

    if (createdUserId) {
      try {
        await Student.deleteOne({ user: createdUserId });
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

    const normalizedEmail = normalizeEmail(email);

    if (!isValidEmail(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Invalid email address"
      });
    }

    if (!isValidPassword(password)) {
      return res.status(400).json({
        success: false,
        message: "Password must contain 6-72 characters"
      });
    }

    const existingUser = await User.findOne({
      email: normalizedEmail
    }).select("_id");

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email already registered"
      });
    }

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

    const hashedPassword = await hashPassword(password);

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role: "teacher",
      verificationStatus: "pending",
      isActive: true
    });

    createdUserId = user._id;

    await Teacher.create({
      user: user._id,
      teacherId: normalizedTeacherId,
      fullName: name.trim(),
      email: normalizedEmail,
      department: department.trim(),
      designation: designation.trim(),
      isActive: false
    });

    return res.status(201).json({
      success: true,
      message: "Teacher registration successful. Wait for Admin approval."
    });

  } catch (error) {
    console.error("Teacher Registration Error:", error);

    if (createdUserId) {
      try {
        await Teacher.deleteOne({ user: createdUserId });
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
// USER LOGIN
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

    const isBcryptHash =
      typeof user.password === "string" &&
      /^\$2[aby]\$\d{2}\$/.test(user.password);

    if (!isBcryptHash) {
      console.error("Account password is not a bcrypt hash.");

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
// GET PENDING REGISTRATIONS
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
// APPROVE REGISTRATION + AUTOMATIC ENROLLMENT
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

    let enrollmentResult = null;

    // -----------------------------------------
    // STUDENT APPROVAL
    // -----------------------------------------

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

      const calculatedYear = getAcademicYear(profile.semester);

      if (!calculatedYear) {
        return res.status(400).json({
          success: false,
          message: "Student semester is invalid"
        });
      }

      // Keep stored Year consistent with Semester.
      if (
        profile.year &&
        Number(profile.year) !== calculatedYear
      ) {
        return res.status(400).json({
          success: false,
          message: "Student Year does not match Semester"
        });
      }

      profile.year = calculatedYear;

      // Create/reactivate course enrollments before approval.
      enrollmentResult = await autoEnrollStudent(profile._id);

      profile.isActive = true;
      await profile.save();
    }

    // -----------------------------------------
    // TEACHER APPROVAL
    // -----------------------------------------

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

    // -----------------------------------------
    // APPROVE USER
    // -----------------------------------------

    user.verificationStatus = "approved";
    user.isActive = true;

    await user.save();

    return res.status(200).json({
      success: true,

      message:
        user.role === "student"
          ? "Student approved and automatic enrollment completed"
          : "Teacher registration approved successfully",

      enrollment: enrollmentResult
        ? {
            academicYear: enrollmentResult.academicYear,
            semester: enrollmentResult.courseSemester,
            matchedCourses: enrollmentResult.matchedCourses,
            enrolledCount: enrollmentResult.enrolledCount,
            message: enrollmentResult.message
          }
        : null
    });

  } catch (error) {
    console.error("Approve Registration Error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Unable to approve registration"
    });
  }
};

// =====================================================
// REJECT REGISTRATION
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
// GET REGISTRATION HISTORY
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