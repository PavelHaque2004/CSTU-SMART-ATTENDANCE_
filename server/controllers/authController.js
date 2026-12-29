
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

import User from "../models/User.js";
import Student from "../models/Student.js";
import Teacher from "../models/Teacher.js";
import Department from "../models/Department.js";
import AcademicBatch from "../models/AcademicBatch.js";
import StudentAcademicHistory from "../models/StudentAcademicHistory.js";

import generateToken from "../utils/generateToken.js";
import autoEnrollStudent from "../services/automaticEnrollmentService.js";

// =====================================================
// CONSTANTS
// =====================================================

const SALT_ROUNDS = 12;

const VALID_ROLES = ["admin", "teacher", "student"];

const VALID_STATUSES = ["pending", "approved", "rejected"];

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

const VALID_ACADEMIC_STATUSES = [
  "Active",
  "Repeating",
  "Rejoining",
  "DroppedOut",
  "Inactive"
];

// =====================================================
// COMMON HELPERS
// =====================================================

const normalizeEmail = (email) =>
  String(email || "").trim().toLowerCase();

const normalizeDepartment = (department) =>
  String(department || "").trim().toUpperCase();

const normalizeBatchValue = (batch) =>
  String(batch || "").trim();

const isValidEmail = (email) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const isValidObjectId = (id) =>
  typeof id === "string" &&
  /^[a-f\d]{24}$/i.test(id) &&
  mongoose.isValidObjectId(id);

const isValidPassword = (password) =>
  typeof password === "string" &&
  password.length >= 8 &&
  Buffer.byteLength(password, "utf8") <= 72;

const isValidText = (value, maxLength = 100) =>
  typeof value === "string" &&
  value.trim().length > 0 &&
  value.trim().length <= maxLength;

const hashPassword = async (password) =>
  bcrypt.hash(password, SALT_ROUNDS);

const isDuplicateError = (error) =>
  error?.code === 11000;

const sendValidationError = (res, message) =>
  res.status(400).json({
    success: false,
    message
  });

// =====================================================
// ACADEMIC HELPERS
// =====================================================

const getAcademicYear = (semester) => {
  const semesterNumber = Number(
    String(semester).match(/^([1-8])/)?.[1]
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

// Student Model format: first / second
const getAcademicSemester = (semester) => {
  const semesterNumber = Number(
    String(semester).match(/^([1-8])/)?.[1]
  );

  if (
    !Number.isInteger(semesterNumber) ||
    semesterNumber < 1 ||
    semesterNumber > 8
  ) {
    return null;
  }

  return semesterNumber % 2 === 0
    ? "second"
    : "first";
};

// =====================================================
// ACADEMIC HISTORY INFORMATION
// =====================================================

const getStudentAcademicInfo = (student) => ({
  department: student.department,

  admissionSession:
    student.admissionSession || student.session || null,

  currentBatch:
    student.currentBatch || student.batch || null,

  year: student.year,

  semester: student.semester,

  academicSemester:
    student.academicSemester ||
    getAcademicSemester(student.semester),

  academicStatus: student.academicStatus || "Active",

  isActive: student.isActive
});

// =====================================================
// ENROLLMENT RESPONSE HELPER
// =====================================================

const buildEnrollmentResponse = (result) => {
  if (!result) {
    return null;
  }

  return {
    academicYear: result.academicYear ?? null,

    semester: result.courseSemester ?? null,

    matchedCourses: result.matchedCourses ?? 0,

    enrolledCount:
      result.enrolledCount ??
      result.newEnrollmentCount ??
      0,

    reactivatedCount: result.reactivatedCount ?? 0,

    alreadyActiveCount: result.alreadyActiveCount ?? 0,

    deactivatedCount: result.deactivatedCount ?? 0
  };
};

// =====================================================
// VALIDATE ACTIVE DEPARTMENT
// =====================================================

const findActiveDepartment = async (departmentCode) => {
  return Department.findOne({
    departmentCode: normalizeDepartment(departmentCode),
    isActive: true
  }).select("_id departmentCode departmentName isActive");
};

// =====================================================
// VALIDATE ACTIVE ACADEMIC BATCH
// Accepts MongoDB ID OR batchCode
// Always returns actual database document
// =====================================================

const findActiveAcademicBatch = async (
  departmentId,
  batchValue
) => {
  const value = normalizeBatchValue(batchValue);

  if (!value || !departmentId) {
    return null;
  }

  const query = {
    department: departmentId,
    isActive: true
  };

  if (isValidObjectId(value)) {
    query.$or = [
      { _id: value },
      { batchCode: value }
    ];
  } else {
    query.batchCode = value;
  }

  return AcademicBatch.findOne(query)
    .select("_id batchCode department isActive");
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
      semester,
      password
    } = req.body;

    const admissionSession = String(
      req.body.admissionSession || req.body.session || ""
    ).trim();

    const submittedBatch = normalizeBatchValue(
      req.body.currentBatch || req.body.batch
    );

    const normalizedName = String(name || "").trim();

    const normalizedStudentId = String(
      studentId || ""
    ).trim();

    const normalizedPhone = String(phone || "").trim();

    const normalizedDepartment =
      normalizeDepartment(department);

    const normalizedSemester = String(
      semester || ""
    ).trim();

    const normalizedEmail = normalizeEmail(email);

    // ================================================
    // REQUIRED FIELDS
    // ================================================

    const requiredFields = {
      name: normalizedName,
      studentId: normalizedStudentId,
      email: normalizedEmail,
      phone: normalizedPhone,
      department: normalizedDepartment,
      admissionSession,
      currentBatch: submittedBatch,
      semester: normalizedSemester,
      password
    };

    const missingFields = Object.entries(requiredFields)
      .filter(([, value]) =>
        typeof value !== "string" || !value.trim()
      )
      .map(([field]) => field);

    if (missingFields.length > 0) {
      return res.status(400).json({
        success: false,
        message: "Required registration information is missing",
        missingFields
      });
    }

    // ================================================
    // VALIDATE INPUT
    // ================================================

    if (
      !isValidText(normalizedName, 100) ||
      !isValidText(normalizedStudentId, 50) ||
      !isValidText(normalizedPhone, 20) ||
      !isValidText(admissionSession, 50) ||
      !isValidText(submittedBatch, 50)
    ) {
      return sendValidationError(
        res,
        "Invalid student information"
      );
    }

    if (!isValidEmail(normalizedEmail)) {
      return sendValidationError(
        res,
        "Invalid email address"
      );
    }

    if (!VALID_SEMESTERS.includes(normalizedSemester)) {
      return sendValidationError(
        res,
        "Please select a valid semester"
      );
    }

    if (!isValidPassword(password)) {
      return sendValidationError(
        res,
        "Password must contain at least 8 characters and cannot exceed 72 UTF-8 bytes"
      );
    }

    // ================================================
    // CALCULATE ACADEMIC INFORMATION
    // ================================================

    const academicYear = getAcademicYear(
      normalizedSemester
    );

    const academicSemester = getAcademicSemester(
      normalizedSemester
    );

    if (!academicYear || !academicSemester) {
      return sendValidationError(
        res,
        "Unable to calculate academic information"
      );
    }

    // ================================================
    // VALIDATE DEPARTMENT
    // ================================================

    const departmentDocument =
      await findActiveDepartment(normalizedDepartment);

    if (!departmentDocument) {
      return sendValidationError(
        res,
        "Selected department does not exist or is inactive"
      );
    }

    // ================================================
    // VALIDATE CURRENT BATCH
    // ================================================

    const batchDocument = await findActiveAcademicBatch(
      departmentDocument._id,
      submittedBatch
    );

    if (!batchDocument) {
      return sendValidationError(
        res,
        "Selected current batch does not exist or is inactive for this department"
      );
    }

    // Always store canonical batchCode
    const currentBatch = batchDocument.batchCode;

    // ================================================
    // CHECK DUPLICATES
    // ================================================

    const [existingUser, existingStudent] =
      await Promise.all([
        User.findOne({
          email: normalizedEmail
        }).select("_id"),

        Student.findOne({
          studentId: normalizedStudentId
        }).select("_id")
      ]);

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email already registered"
      });
    }

    if (existingStudent) {
      return res.status(409).json({
        success: false,
        message: "Student ID already registered"
      });
    }

    // ================================================
    // HASH PASSWORD
    // ================================================

    const hashedPassword = await hashPassword(password);

    // ================================================
    // CREATE USER
    // ================================================

    const user = await User.create({
      name: normalizedName,
      email: normalizedEmail,
      password: hashedPassword,
      role: "student",
      verificationStatus: "pending",
      isActive: true
    });

    createdUserId = user._id;

    // ================================================
    // CREATE STUDENT PROFILE
    // ================================================

    const student = await Student.create({
      user: user._id,

      studentId: normalizedStudentId,
      fullName: normalizedName,
      email: normalizedEmail,
      phone: normalizedPhone,

      department: normalizedDepartment,

      // Original admission session
      admissionSession,
      session: admissionSession,

      // Current academic batch
      currentBatch,
      batch: currentBatch,

      year: academicYear,
      semester: normalizedSemester,
      academicSemester,

      academicStatus: "Active",

      // Wait for Admin approval
      isActive: false
    });

    // ================================================
    // INITIAL ACADEMIC HISTORY
    // ================================================

    try {
      await StudentAcademicHistory.create({
        student: student._id,
        action: "ADMISSION",
        previousAcademicInfo: null,
        newAcademicInfo: getStudentAcademicInfo(student),
        reason: "Initial student registration"
      });
    } catch (historyError) {
      console.error(
        "Initial Academic History Error:",
        historyError
      );
    }

    // ================================================
    // RESPONSE
    // ================================================

    return res.status(201).json({
      success: true,

      message:
        "Student registration successful. Wait for Admin approval.",

      academicInformation: {
        department: normalizedDepartment,
        admissionSession,
        currentBatch,
        year: academicYear,
        semester: normalizedSemester,
        academicSemester
      }
    });

  } catch (error) {
    console.error("Student Registration Error:", error);

    // ================================================
    // SAFE CLEANUP
    // Delete user only if student profile was not created
    // ================================================

    if (createdUserId) {
      try {
        const studentExists = await Student.exists({
          user: createdUserId
        });

        if (!studentExists) {
          await User.findByIdAndDelete(createdUserId);
        }
      } catch (rollbackError) {
        console.error(
          "Student Registration Cleanup Error:",
          rollbackError
        );
      }
    }

    if (isDuplicateError(error)) {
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

    const normalizedName = String(name || "").trim();

    const normalizedTeacherId = String(
      teacherId || ""
    ).trim();

    const normalizedDepartment =
      normalizeDepartment(department);

    const normalizedDesignation = String(
      designation || ""
    ).trim();

    const normalizedEmail = normalizeEmail(email);

    // ================================================
    // REQUIRED FIELDS
    // ================================================

    const requiredFields = {
      name: normalizedName,
      teacherId: normalizedTeacherId,
      email: normalizedEmail,
      department: normalizedDepartment,
      designation: normalizedDesignation,
      password
    };

    const missingFields = Object.entries(requiredFields)
      .filter(([, value]) =>
        typeof value !== "string" || !value.trim()
      )
      .map(([field]) => field);

    if (missingFields.length > 0) {
      return res.status(400).json({
        success: false,
        message: "Required teacher information is missing",
        missingFields
      });
    }

    if (
      !isValidText(normalizedName, 100) ||
      !isValidText(normalizedTeacherId, 50) ||
      !isValidText(normalizedDepartment, 30) ||
      !isValidText(normalizedDesignation, 100)
    ) {
      return sendValidationError(
        res,
        "Invalid teacher information"
      );
    }

    if (!isValidEmail(normalizedEmail)) {
      return sendValidationError(
        res,
        "Invalid email address"
      );
    }

    if (!isValidPassword(password)) {
      return sendValidationError(
        res,
        "Password must contain at least 8 characters and cannot exceed 72 UTF-8 bytes"
      );
    }

    // ================================================
    // VALIDATE DEPARTMENT
    // ================================================

    const departmentDocument =
      await findActiveDepartment(normalizedDepartment);

    if (!departmentDocument) {
      return sendValidationError(
        res,
        "Selected department does not exist or is inactive"
      );
    }

    // ================================================
    // CHECK DUPLICATES
    // ================================================

    const [existingUser, existingTeacher] =
      await Promise.all([
        User.findOne({
          email: normalizedEmail
        }).select("_id"),

        Teacher.findOne({
          teacherId: normalizedTeacherId
        }).select("_id")
      ]);

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email already registered"
      });
    }

    if (existingTeacher) {
      return res.status(409).json({
        success: false,
        message: "Teacher ID already registered"
      });
    }

    // ================================================
    // HASH PASSWORD
    // ================================================

    const hashedPassword = await hashPassword(password);

    // ================================================
    // CREATE USER
    // ================================================

    const user = await User.create({
      name: normalizedName,
      email: normalizedEmail,
      password: hashedPassword,
      role: "teacher",
      verificationStatus: "pending",
      isActive: true
    });

    createdUserId = user._id;

    // ================================================
    // CREATE TEACHER PROFILE
    // ================================================

    await Teacher.create({
      user: user._id,
      teacherId: normalizedTeacherId,
      fullName: normalizedName,
      email: normalizedEmail,
      department: normalizedDepartment,
      designation: normalizedDesignation,
      isActive: false
    });

    return res.status(201).json({
      success: true,
      message:
        "Teacher registration successful. Wait for Admin approval."
    });

  } catch (error) {
    console.error("Teacher Registration Error:", error);

    if (createdUserId) {
      try {
        const teacherExists = await Teacher.exists({
          user: createdUserId
        });

        if (!teacherExists) {
          await User.findByIdAndDelete(createdUserId);
        }
      } catch (rollbackError) {
        console.error(
          "Teacher Registration Cleanup Error:",
          rollbackError
        );
      }
    }

    if (isDuplicateError(error)) {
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
      return sendValidationError(
        res,
        "Invalid email address"
      );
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

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password"
      });
    }

    const isBcryptHash =
      typeof user.password === "string" &&
      /^\$2[aby]\$\d{2}\$/.test(user.password);

    if (!isBcryptHash) {
      return res.status(401).json({
        success: false,
        message:
          "Account password needs to be reset by the administrator."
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

    if (user.isActive !== true) {
      return res.status(403).json({
        success: false,
        message: "This account is inactive"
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
      return sendValidationError(res, "Invalid user ID");
    }

    const user = await User.findById(id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found"
      });
    }

    if (!["student", "teacher"].includes(user.role)) {
      return sendValidationError(
        res,
        "Only student and teacher accounts can be approved"
      );
    }

    if (user.verificationStatus !== "pending") {
      return sendValidationError(
        res,
        "This registration is not pending"
      );
    }

    let enrollmentResult = null;

    // ================================================
    // STUDENT APPROVAL
    // ================================================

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

      // Preserve original admission session
      const admissionSession =
        profile.admissionSession || profile.session;

      const submittedBatch =
        profile.currentBatch || profile.batch;

      if (!admissionSession || !submittedBatch) {
        return sendValidationError(
          res,
          "Student admission session or current batch is missing"
        );
      }

      // ==============================================
      // VALIDATE SEMESTER
      // ==============================================

      if (!VALID_SEMESTERS.includes(profile.semester)) {
        return sendValidationError(
          res,
          "Student semester is invalid"
        );
      }

      const academicYear = getAcademicYear(
        profile.semester
      );

      const academicSemester = getAcademicSemester(
        profile.semester
      );

      if (!academicYear || !academicSemester) {
        return sendValidationError(
          res,
          "Unable to calculate student academic information"
        );
      }

      // ==============================================
      // VALIDATE DEPARTMENT
      // ==============================================

      const normalizedDepartment =
        normalizeDepartment(profile.department);

      const departmentDocument =
        await findActiveDepartment(normalizedDepartment);

      if (!departmentDocument) {
        return sendValidationError(
          res,
          "Student department is missing or inactive"
        );
      }

      // ==============================================
      // VALIDATE CURRENT BATCH
      // ==============================================

      const batchDocument = await findActiveAcademicBatch(
        departmentDocument._id,
        submittedBatch
      );

      if (!batchDocument) {
        return sendValidationError(
          res,
          "Student current batch is missing or inactive for this department"
        );
      }

      const currentBatch = batchDocument.batchCode;

      // ==============================================
      // VALIDATE ACADEMIC STATUS
      // ==============================================

      const academicStatus =
        profile.academicStatus || "Active";

      if (!VALID_ACADEMIC_STATUSES.includes(academicStatus)) {
        return sendValidationError(
          res,
          "Invalid student academic status"
        );
      }

      if (
        ["DroppedOut", "Inactive"].includes(academicStatus)
      ) {
        return sendValidationError(
          res,
          "Dropped out or inactive students cannot be approved"
        );
      }

      // ==============================================
      // SYNCHRONIZE ACADEMIC INFORMATION
      // ==============================================

      profile.department = normalizedDepartment;

      // Original admission session remains unchanged
      profile.admissionSession = admissionSession;
      profile.session = admissionSession;

      // Current academic batch
      profile.currentBatch = currentBatch;
      profile.batch = currentBatch;

      profile.year = academicYear;
      profile.academicSemester = academicSemester;
      profile.academicStatus = academicStatus;

      // Keep profile inactive until enrollment succeeds
      profile.isActive = false;

      await profile.save();

      // ==============================================
      // AUTOMATIC COURSE ENROLLMENT
      // ==============================================

      // If enrollment fails, User remains pending.
      // Admin can retry approval without deleting history.
      enrollmentResult = await autoEnrollStudent(
        profile._id
      );

      // ==============================================
      // ACTIVATE STUDENT PROFILE
      // ==============================================

      profile.isActive = true;

      await profile.save();
    }

    // ================================================
    // TEACHER APPROVAL
    // ================================================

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

      const normalizedDepartment =
        normalizeDepartment(profile.department);

      const departmentDocument =
        await findActiveDepartment(normalizedDepartment);

      if (!departmentDocument) {
        return sendValidationError(
          res,
          "Teacher department is missing or inactive"
        );
      }

      profile.department = normalizedDepartment;
      profile.isActive = true;

      await profile.save();
    }

    // ================================================
    // APPROVE USER ACCOUNT LAST
    // ================================================

    user.verificationStatus = "approved";
    user.isActive = true;

    await user.save();

    return res.status(200).json({
      success: true,

      message:
        user.role === "student"
          ? "Student approved and automatic enrollment completed"
          : "Teacher registration approved successfully",

      enrollment: buildEnrollmentResponse(enrollmentResult)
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
      return sendValidationError(res, "Invalid user ID");
    }

    const user = await User.findById(id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found"
      });
    }

    if (!["student", "teacher"].includes(user.role)) {
      return sendValidationError(
        res,
        "Only student and teacher registrations can be rejected"
      );
    }

    if (user.verificationStatus !== "pending") {
      return sendValidationError(
        res,
        "This registration is not pending"
      );
    }

    user.verificationStatus = "rejected";
    user.isActive = false;

    await user.save();

    if (user.role === "student") {
      await Student.findOneAndUpdate(
        { user: user._id },
        {
          $set: {
            isActive: false
          }
        }
      );
    }

    if (user.role === "teacher") {
      await Teacher.findOneAndUpdate(
        { user: user._id },
        {
          $set: {
            isActive: false
          }
        }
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
      return sendValidationError(
        res,
        "Invalid registration status"
      );
    }

    const query = {
      role: {
        $in: ["student", "teacher"]
      }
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
