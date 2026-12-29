import mongoose from "mongoose";
import bcrypt from "bcryptjs";

import Student from "../models/Student.js";
import User from "../models/User.js";
import Enrollment from "../models/Enrollment.js";
import Department from "../models/Department.js";
import AcademicBatch from "../models/AcademicBatch.js";
import StudentAcademicHistory from "../models/StudentAcademicHistory.js";

import autoEnrollStudent from "../services/automaticEnrollmentService.js";

// ========================================
// CONSTANTS
// ========================================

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

const VALID_ACADEMIC_SEMESTERS = [
  "first",
  "second"
];

const VALID_ACADEMIC_STATUSES = [
  "Active",
  "Repeating",
  "Rejoining",
  "DroppedOut",
  "Inactive"
];

const ENROLLABLE_STATUSES = [
  "Active",
  "Repeating",
  "Rejoining"
];

// ========================================
// HELPER FUNCTIONS
// ========================================

const normalizeText = (value) => {
  return typeof value === "string"
    ? value.trim()
    : "";
};

const escapeRegex = (value) => {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

const isValidObjectId = (id) => {
  return mongoose.isValidObjectId(id);
};

// ========================================
// SEMESTER HELPERS
// ========================================

const getSemesterNumber = (semester) => {
  const match = String(semester || "").match(
    /^([1-8])(?:st|nd|rd|th)\s+semester$/i
  );

  if (!match) {
    return null;
  }

  return Number(match[1]);
};

const getAcademicYear = (semester) => {
  const semesterNumber = getSemesterNumber(semester);

  if (!semesterNumber) {
    return null;
  }

  return Math.ceil(semesterNumber / 2);
};

const getAcademicSemester = (semester) => {
  const semesterNumber = getSemesterNumber(semester);

  if (!semesterNumber) {
    return null;
  }

  return semesterNumber % 2 === 0
    ? "second"
    : "first";
};

// ========================================
// ACADEMIC INFORMATION SNAPSHOT
// ========================================

const getStudentAcademicInfo = (student) => ({
  department: student.department || null,

  // Original admission session
  admissionSession:
    student.admissionSession ||
    student.session ||
    null,

  // Current academic batch
  currentBatch:
    student.currentBatch ||
    student.batch ||
    null,

  year: student.year ?? null,

  // Actual semester: 1st to 8th
  semester: student.semester || null,

  // Academic semester: first / second
  academicSemester:
    student.academicSemester ||
    getAcademicSemester(student.semester) ||
    null,

  academicStatus: student.academicStatus || "Active",

  isActive: student.isActive === true
});

// ========================================
// ERROR HELPERS
// ========================================

const handleDuplicateError = (error, res) => {
  if (error.code === 11000) {
    const field = Object.keys(
      error.keyPattern || {}
    )[0];

    return res.status(409).json({
      success: false,
      message: `${field || "Field"} already exists`
    });
  }

  return null;
};

const handleValidationError = (error, res) => {
  if (error.name === "ValidationError") {
    return res.status(400).json({
      success: false,
      message: error.message
    });
  }

  return null;
};

// ========================================
// DEPARTMENT VALIDATION
// ========================================

const findActiveDepartment = async (departmentCode) => {
  return Department.findOne({
    departmentCode: normalizeText(
      departmentCode
    ).toUpperCase(),

    isActive: true
  });
};

// ========================================
// ACADEMIC BATCH VALIDATION
// ========================================

const findActiveAcademicBatch = async (
  batchCode,
  departmentId
) => {
  return AcademicBatch.findOne({
    batchCode: normalizeText(batchCode),

    department: departmentId,

    isActive: true
  });
};

// ========================================
// HISTORY HELPER
// ========================================

const createAcademicHistory = async ({
  student,
  action,
  previousAcademicInfo,
  newAcademicInfo,
  reason,
  changedBy
}) => {
  return StudentAcademicHistory.create({
    student,
    action,
    previousAcademicInfo,
    newAcademicInfo,

    reason: normalizeText(reason),

    changedBy: changedBy || null
  });
};

// ========================================
// ENROLLMENT HELPERS
// ========================================

// Deactivate current enrollments without
// deleting historical enrollment records.

const deactivateStudentEnrollments = async (studentId) => {
  return Enrollment.updateMany(
    {
      student: studentId,
      isActive: true
    },
    {
      $set: {
        isActive: false
      }
    }
  );
};

// ========================================
// USER ACCOUNT STATUS HELPER
// ========================================

const updateLinkedUserStatus = async (
  userId,
  {
    name,
    isActive
  }
) => {
  const update = {};

  if (name !== undefined) {
    update.name = name;
  }

  if (isActive !== undefined) {
    update.isActive = isActive;
  }

  if (Object.keys(update).length === 0) {
    return null;
  }

  return User.findByIdAndUpdate(
    userId,
    {
      $set: update
    },
    {
      new: true,
      runValidators: true
    }
  );
};

// ========================================
// 1. CREATE STUDENT (ADMIN)
// ========================================

export const createStudent = async (req, res) => {
  let createdUserId = null;

  try {
    const {
      studentId,
      fullName,
      email,
      phone,
      department,
      semester,
      password
    } = req.body;

    // Support both new and legacy field names.

    const admissionSession = normalizeText(
      req.body.admissionSession || req.body.session
    );

    const currentBatch = normalizeText(
      req.body.currentBatch || req.body.batch
    );

    const normalizedStudentId =
      normalizeText(studentId).toUpperCase();

    const normalizedName =
      normalizeText(fullName);

    const normalizedPhone =
      normalizeText(phone);

    const normalizedDepartment =
      normalizeText(department).toUpperCase();

    const normalizedSemester =
      normalizeText(semester);

    const normalizedEmail =
      normalizeText(email).toLowerCase();

    // =====================================
    // REQUIRED FIELD VALIDATION
    // =====================================

    const requiredFields = {
      studentId: normalizedStudentId,
      fullName: normalizedName,
      email: normalizedEmail,
      phone: normalizedPhone,
      department: normalizedDepartment,
      admissionSession,
      currentBatch,
      semester: normalizedSemester,
      password
    };

    const missingFields = Object.entries(
      requiredFields
    )
      .filter(([, value]) => {
        return (
          typeof value !== "string" ||
          !value.trim()
        );
      })
      .map(([field]) => field);

    if (missingFields.length > 0) {
      return res.status(400).json({
        success: false,
        message: "All required fields must be provided",
        missingFields
      });
    }

    // =====================================
    // PASSWORD VALIDATION
    // =====================================

    if (
      typeof password !== "string" ||
      password.length < 8 ||
      password.length > 72 ||
      Buffer.byteLength(password, "utf8") > 72
    ) {
      return res.status(400).json({
        success: false,
        message: "Password must contain 8 to 72 characters"
      });
    }

    // =====================================
    // EMAIL VALIDATION
    // =====================================

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Invalid email address"
      });
    }

    // =====================================
    // ADMISSION SESSION VALIDATION
    // =====================================

    if (!/^\d{4}-\d{4}$/.test(admissionSession)) {
      return res.status(400).json({
        success: false,
        message: "Invalid admission session format"
      });
    }

    const [admissionStart, admissionEnd] =
      admissionSession.split("-").map(Number);

    if (admissionEnd !== admissionStart + 1) {
      return res.status(400).json({
        success: false,
        message: "Admission session must contain consecutive years"
      });
    }

    // =====================================
    // SEMESTER VALIDATION
    // =====================================

    if (!VALID_SEMESTERS.includes(normalizedSemester)) {
      return res.status(400).json({
        success: false,
        message: "Invalid semester"
      });
    }

    const academicYear =
      getAcademicYear(normalizedSemester);

    const academicSemester =
      getAcademicSemester(normalizedSemester);

    if (
      !academicYear ||
      !VALID_ACADEMIC_SEMESTERS.includes(academicSemester)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid academic information"
      });
    }

    // =====================================
    // DEPARTMENT VALIDATION
    // =====================================

    const departmentDocument =
      await findActiveDepartment(normalizedDepartment);

    if (!departmentDocument) {
      return res.status(400).json({
        success: false,
        message: "Department does not exist or is inactive"
      });
    }

    // =====================================
    // CURRENT BATCH VALIDATION
    // =====================================

    const batchDocument =
      await findActiveAcademicBatch(
        currentBatch,
        departmentDocument._id
      );

    if (!batchDocument) {
      return res.status(400).json({
        success: false,
        message: "Current academic batch does not exist for this department"
      });
    }

    // =====================================
    // DUPLICATE VALIDATION
    // =====================================

    const [existingStudent, existingUser] =
      await Promise.all([
        Student.findOne({
          studentId: normalizedStudentId
        })
          .select("_id")
          .lean(),

        User.findOne({
          email: normalizedEmail
        })
          .select("_id")
          .lean()
      ]);

    if (existingStudent) {
      return res.status(409).json({
        success: false,
        message: "Student ID already exists"
      });
    }

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "This email already has an account"
      });
    }

    // =====================================
    // CREATE USER
    // =====================================

    const hashedPassword = await bcrypt.hash(
      password,
      12
    );

    const user = await User.create({
      name: normalizedName,
      email: normalizedEmail,
      password: hashedPassword,

      role: "student",

      verificationStatus: "approved",

      isActive: true
    });

    createdUserId = user._id;

    // =====================================
    // CREATE STUDENT PROFILE
    // =====================================

    const student = await Student.create({
      user: user._id,

      studentId: normalizedStudentId,
      fullName: normalizedName,
      email: normalizedEmail,
      phone: normalizedPhone,

      department: normalizedDepartment,

      admissionSession,
      currentBatch,

      academicSemester,
      academicStatus: "Active",

      // Legacy compatibility
      session: admissionSession,
      batch: currentBatch,

      year: academicYear,
      semester: normalizedSemester,

      isActive: true
    });

    // =====================================
    // INITIAL ACADEMIC HISTORY
    // =====================================

    let historyWarning = null;

    try {
      await createAcademicHistory({
        student: student._id,

        action: "ADMISSION",

        previousAcademicInfo: {},

        newAcademicInfo:
          getStudentAcademicInfo(student),

        reason: "Student created by administrator",

        changedBy: req.user?._id
      });
    } catch (historyError) {
      console.error(
        "Initial Academic History Error:",
        historyError
      );

      historyWarning =
        "Student created, but initial academic history could not be saved.";
    }

    // =====================================
    // AUTOMATIC COURSE ENROLLMENT
    // =====================================

    let enrollmentResult = null;
    let enrollmentWarning = null;

    try {
      enrollmentResult =
        await autoEnrollStudent(student._id);
    } catch (enrollmentError) {
      console.error(
        "Automatic Enrollment Error:",
        enrollmentError
      );

      enrollmentWarning =
        "Student created successfully, but automatic enrollment needs administrator attention.";
    }

    // =====================================
    // SUCCESS RESPONSE
    // =====================================

    return res.status(201).json({
      success: true,

      message:
        enrollmentWarning ||
        historyWarning ||
        "Student created successfully",

      student,

      enrollment: enrollmentResult
        ? {
            academicYear:
              enrollmentResult.academicYear,

            semester:
              enrollmentResult.courseSemester,

            matchedCourses:
              enrollmentResult.matchedCourses,

            enrolledCount:
              enrollmentResult.enrolledCount
          }
        : null,

      enrollmentWarning,
      historyWarning
    });

  } catch (error) {
    console.error("Create Student Error:", error);

    // Cleanup only if the Student profile
    // was never successfully created.

    if (createdUserId) {
      try {
        const studentExists = await Student.exists({
          user: createdUserId
        });

        if (!studentExists) {
          await User.findByIdAndDelete(createdUserId);
        }
      } catch (cleanupError) {
        console.error(
          "User Cleanup Error:",
          cleanupError
        );
      }
    }

    const duplicateResponse =
      handleDuplicateError(error, res);

    if (duplicateResponse) {
      return duplicateResponse;
    }

    const validationResponse =
      handleValidationError(error, res);

    if (validationResponse) {
      return validationResponse;
    }

    return res.status(500).json({
      success: false,
      message: "Failed to create student"
    });
  }
};

// ========================================
// 2. GET ALL STUDENTS
// ========================================

export const getStudents = async (req, res) => {
  try {
    const page = Math.max(
      1,
      parseInt(req.query.page, 10) || 1
    );

    const limit = Math.min(
      100,
      Math.max(
        1,
        parseInt(req.query.limit, 10) || 20
      )
    );

    const skip = (page - 1) * limit;

    const {
      search,
      department,
      batch,
      currentBatch,
      admissionSession,
      session,
      semester,
      academicSemester,
      year,
      academicStatus,
      isActive
    } = req.query;

    const filter = {};
    const andConditions = [];

    // =====================================
    // SEARCH
    // =====================================

    if (
      typeof search === "string" &&
      search.trim()
    ) {
      const safeSearch = escapeRegex(
        search.trim()
      );

      andConditions.push({
        $or: [
          {
            fullName: {
              $regex: safeSearch,
              $options: "i"
            }
          },
          {
            studentId: {
              $regex: safeSearch,
              $options: "i"
            }
          },
          {
            email: {
              $regex: safeSearch,
              $options: "i"
            }
          }
        ]
      });
    }

    // =====================================
    // DEPARTMENT
    // =====================================

    if (department) {
      filter.department =
        normalizeText(department).toUpperCase();
    }

    // =====================================
    // CURRENT BATCH
    // =====================================

    const selectedBatch =
      currentBatch || batch;

    if (selectedBatch) {
      const normalizedBatch =
        normalizeText(selectedBatch);

      andConditions.push({
        $or: [
          {
            currentBatch: normalizedBatch
          },
          {
            currentBatch: {
              $exists: false
            },
            batch: normalizedBatch
          }
        ]
      });
    }

    // =====================================
    // ORIGINAL ADMISSION SESSION
    // =====================================

    const selectedAdmissionSession =
      admissionSession || session;

    if (selectedAdmissionSession) {
      const normalizedSession =
        normalizeText(selectedAdmissionSession);

      andConditions.push({
        $or: [
          {
            admissionSession: normalizedSession
          },
          {
            admissionSession: {
              $exists: false
            },
            session: normalizedSession
          }
        ]
      });
    }

    // =====================================
    // LEGACY SEMESTER
    // =====================================

    if (semester) {
      const normalizedSemester =
        normalizeText(semester);

      if (!VALID_SEMESTERS.includes(normalizedSemester)) {
        return res.status(400).json({
          success: false,
          message: "Invalid semester"
        });
      }

      filter.semester = normalizedSemester;
    }

    // =====================================
    // ACADEMIC SEMESTER
    // =====================================

    if (academicSemester) {
      const normalizedAcademicSemester =
        normalizeText(academicSemester).toLowerCase();

      if (
        !VALID_ACADEMIC_SEMESTERS.includes(
          normalizedAcademicSemester
        )
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid academic semester. Use first or second."
        });
      }

      filter.academicSemester =
        normalizedAcademicSemester;
    }

    // =====================================
    // YEAR
    // =====================================

    if (year !== undefined) {
      const parsedYear = Number(year);

      if (
        !Number.isInteger(parsedYear) ||
        parsedYear < 1 ||
        parsedYear > 4
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid academic year"
        });
      }

      filter.year = parsedYear;
    }

    // =====================================
    // ACADEMIC STATUS
    // =====================================

    if (academicStatus) {
      if (
        !VALID_ACADEMIC_STATUSES.includes(
          academicStatus
        )
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid academic status"
        });
      }

      filter.academicStatus = academicStatus;
    }

    // =====================================
    // PROFILE STATUS
    // =====================================

    if (isActive === "true") {
      filter.isActive = true;
    } else if (isActive === "false") {
      filter.isActive = false;
    }

    // =====================================
    // COMBINE FILTERS
    // =====================================

    if (andConditions.length > 0) {
      filter.$and = andConditions;
    }

    // =====================================
    // FETCH STUDENTS
    // =====================================

    const [students, total] =
      await Promise.all([
        Student.find(filter)
          .select(
            [
              "user",
              "studentId",
              "fullName",
              "email",
              "phone",
              "department",
              "batch",
              "currentBatch",
              "session",
              "admissionSession",
              "year",
              "semester",
              "academicSemester",
              "academicStatus",
              "isActive",
              "createdAt"
            ].join(" ")
          )
          .populate({
            path: "user",
            select: "name email role verificationStatus isActive"
          })
          .sort({
            createdAt: -1,
            _id: -1
          })
          .skip(skip)
          .limit(limit)
          .lean(),

        Student.countDocuments(filter)
      ]);

    return res.status(200).json({
      success: true,

      total,
      page,
      limit,

      totalPages: Math.ceil(total / limit),

      hasNextPage: page * limit < total,

      hasPrevPage: page > 1,

      students
    });

  } catch (error) {
    console.error("Get Students Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve students"
    });
  }
};

// ========================================
// 3. GET SINGLE STUDENT
// ========================================

export const getStudentById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid student ID"
      });
    }

    const student = await Student.findById(id)
      .select(
        [
          "user",
          "studentId",
          "fullName",
          "email",
          "phone",
          "department",
          "batch",
          "currentBatch",
          "session",
          "admissionSession",
          "year",
          "semester",
          "academicSemester",
          "academicStatus",
          "isActive",
          "createdAt",
          "updatedAt"
        ].join(" ")
      )
      .populate({
        path: "user",
        select: "name email role verificationStatus isActive"
      })
      .lean();

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student not found"
      });
    }

    return res.status(200).json({
      success: true,
      student
    });

  } catch (error) {
    console.error("Get Student Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve student"
    });
  }
};

// ========================================
// 4. UPDATE STUDENT
// ========================================

export const updateStudent = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid student ID"
      });
    }

    const student = await Student.findById(id);

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student not found"
      });
    }

    const previousAcademicInfo =
      getStudentAcademicInfo(student);

    const {
      fullName,
      phone,
      department,
      semester,
      academicStatus,
      reason
    } = req.body;

    // =====================================
    // ORIGINAL ADMISSION SESSION PROTECTION
    // =====================================

    const requestedAdmissionSession =
      req.body.admissionSession !== undefined
        ? normalizeText(req.body.admissionSession)
        : req.body.session !== undefined
          ? normalizeText(req.body.session)
          : null;

    const originalAdmissionSession =
      student.admissionSession ||
      student.session;

    if (
      requestedAdmissionSession !== null &&
      requestedAdmissionSession !== originalAdmissionSession
    ) {
      return res.status(400).json({
        success: false,
        message: "Original admission session cannot be changed."
      });
    }

    // =====================================
    // NORMALIZE NEW ACADEMIC INFORMATION
    // =====================================

    const newDepartment =
      department !== undefined
        ? normalizeText(department).toUpperCase()
        : student.department;

    const newCurrentBatch = normalizeText(
      req.body.currentBatch !== undefined
        ? req.body.currentBatch
        : req.body.batch !== undefined
          ? req.body.batch
          : student.currentBatch || student.batch
    );

    const newSemester =
      semester !== undefined
        ? normalizeText(semester)
        : student.semester;

    const newAcademicStatus =
      academicStatus !== undefined
        ? normalizeText(academicStatus)
        : student.academicStatus;

    // =====================================
    // BASIC FIELD VALIDATION
    // =====================================

    if (
      fullName !== undefined &&
      !normalizeText(fullName)
    ) {
      return res.status(400).json({
        success: false,
        message: "Full name cannot be empty"
      });
    }

    if (
      phone !== undefined &&
      !normalizeText(phone)
    ) {
      return res.status(400).json({
        success: false,
        message: "Phone cannot be empty"
      });
    }

    if (
      phone !== undefined &&
      normalizeText(phone).length > 20
    ) {
      return res.status(400).json({
        success: false,
        message: "Phone number cannot exceed 20 characters"
      });
    }

    if (!VALID_SEMESTERS.includes(newSemester)) {
      return res.status(400).json({
        success: false,
        message: "Invalid semester"
      });
    }

    if (
      !VALID_ACADEMIC_STATUSES.includes(
        newAcademicStatus
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid academic status"
      });
    }

    // =====================================
    // DEPARTMENT VALIDATION
    // =====================================

    const departmentDocument =
      await findActiveDepartment(newDepartment);

    if (!departmentDocument) {
      return res.status(400).json({
        success: false,
        message: "Department does not exist or is inactive"
      });
    }

    // =====================================
    // CURRENT BATCH VALIDATION
    // =====================================

    const batchDocument =
      await findActiveAcademicBatch(
        newCurrentBatch,
        departmentDocument._id
      );

    if (!batchDocument) {
      return res.status(400).json({
        success: false,
        message: "Current batch does not exist for this department"
      });
    }

    // =====================================
    // CALCULATE ACADEMIC INFORMATION
    // =====================================

    const academicYear =
      getAcademicYear(newSemester);

    const academicSemester =
      getAcademicSemester(newSemester);

    if (
      !academicYear ||
      !academicSemester
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid academic information"
      });
    }

    // =====================================
    // APPLY BASIC UPDATES
    // =====================================

    if (fullName !== undefined) {
      student.fullName =
        normalizeText(fullName);
    }

    if (phone !== undefined) {
      student.phone =
        normalizeText(phone);
    }

    // =====================================
    // APPLY ACADEMIC UPDATES
    // =====================================

    student.department = newDepartment;

    student.currentBatch = newCurrentBatch;

    // Legacy current batch synchronization
    student.batch = newCurrentBatch;

    // Original admission session is intentionally
    // NOT modified here.

    student.semester = newSemester;

    student.year = academicYear;

    student.academicSemester = academicSemester;

    student.academicStatus = newAcademicStatus;

    // =====================================
    // DETERMINE PROFILE ACTIVATION
    // =====================================

    const shouldBeActive =
      ENROLLABLE_STATUSES.includes(newAcademicStatus);

    const wasActive =
      student.isActive === true;

    student.isActive = shouldBeActive;

    // =====================================
    // SAVE STUDENT
    // =====================================

    await student.save();

    // =====================================
    // UPDATE LINKED USER
    // =====================================

    await updateLinkedUserStatus(
      student.user,
      {
        name:
          fullName !== undefined
            ? student.fullName
            : undefined,

        isActive: shouldBeActive
      }
    );

    // =====================================
    // NEW ACADEMIC SNAPSHOT
    // =====================================

    const newAcademicInfo =
      getStudentAcademicInfo(student);

    // =====================================
    // DETECT ACADEMIC CHANGES
    // =====================================

    const departmentChanged =
      previousAcademicInfo.department !==
      newAcademicInfo.department;

    const batchChanged =
      previousAcademicInfo.currentBatch !==
      newAcademicInfo.currentBatch;

    const yearChanged =
      previousAcademicInfo.year !==
      newAcademicInfo.year;

    const semesterChanged =
      previousAcademicInfo.semester !==
      newAcademicInfo.semester;

    const statusChanged =
      previousAcademicInfo.academicStatus !==
      newAcademicInfo.academicStatus;

    const academicInfoChanged =
      departmentChanged ||
      batchChanged ||
      yearChanged ||
      semesterChanged ||
      statusChanged;

    // =====================================
    // ENROLLMENT MANAGEMENT
    // =====================================

    let enrollmentResult = null;
    let enrollmentWarning = null;

    const academicPositionChanged =
      departmentChanged ||
      batchChanged ||
      yearChanged ||
      semesterChanged;

    // If academic position changed, deactivate
    // previous active enrollments first.
    //
    // autoEnrollStudent will reactivate matching
    // student-course records and create missing ones.
    //
    // Historical enrollment documents are preserved.

    if (
      academicPositionChanged ||
      (!shouldBeActive && wasActive)
    ) {
      await deactivateStudentEnrollments(student._id);
    }

    // =====================================
    // AUTOMATIC ENROLLMENT
    // =====================================

    if (
      shouldBeActive &&
      (
        academicPositionChanged ||
        (!wasActive && shouldBeActive)
      )
    ) {
      try {
        enrollmentResult =
          await autoEnrollStudent(student._id);
      } catch (enrollmentError) {
        console.error(
          "Updated Student Enrollment Error:",
          enrollmentError
        );

        enrollmentWarning =
          "Student academic information was updated, but automatic enrollment needs administrator attention.";
      }
    }

    // =====================================
    // DETERMINE HISTORY ACTION
    // =====================================

    let historyAction = "ACADEMIC_UPDATE";

    if (
      previousAcademicInfo.academicStatus !== "Repeating" &&
      newAcademicInfo.academicStatus === "Repeating"
    ) {
      historyAction = "REPEAT";
    } else if (
      previousAcademicInfo.academicStatus !== "Rejoining" &&
      newAcademicInfo.academicStatus === "Rejoining"
    ) {
      historyAction = "REJOIN";
    } else if (
      newAcademicInfo.academicStatus === "DroppedOut" &&
      previousAcademicInfo.academicStatus !== "DroppedOut"
    ) {
      historyAction = "DROPOUT";
    } else if (
      !ENROLLABLE_STATUSES.includes(
        previousAcademicInfo.academicStatus
      ) &&
      ENROLLABLE_STATUSES.includes(
        newAcademicInfo.academicStatus
      )
    ) {
      historyAction = "RESTORE";
    } else if (departmentChanged) {
      historyAction = "DEPARTMENT_CHANGE";
    } else if (batchChanged) {
      historyAction = "BATCH_CHANGE";
    }

    // =====================================
    // SAVE ACADEMIC HISTORY
    // =====================================

    let historyWarning = null;

    if (academicInfoChanged) {
      try {
        await createAcademicHistory({
          student: student._id,

          action: historyAction,

          previousAcademicInfo,

          newAcademicInfo,

          reason:
            normalizeText(reason) ||
            "Academic information updated by administrator",

          changedBy: req.user?._id
        });
      } catch (historyError) {
        console.error(
          "Student Academic History Error:",
          historyError
        );

        historyWarning =
          "Student updated, but academic history could not be saved.";
      }
    }

    // =====================================
    // SUCCESS RESPONSE
    // =====================================

    return res.status(200).json({
      success: true,

      message:
        enrollmentWarning ||
        historyWarning ||
        "Student updated successfully",

      student,

      enrollment: enrollmentResult
        ? {
            academicYear:
              enrollmentResult.academicYear,

            semester:
              enrollmentResult.courseSemester,

            matchedCourses:
              enrollmentResult.matchedCourses,

            enrolledCount:
              enrollmentResult.enrolledCount
          }
        : null,

      enrollmentWarning,
      historyWarning
    });

  } catch (error) {
    console.error("Update Student Error:", error);

    const duplicateResponse =
      handleDuplicateError(error, res);

    if (duplicateResponse) {
      return duplicateResponse;
    }

    const validationResponse =
      handleValidationError(error, res);

    if (validationResponse) {
      return validationResponse;
    }

    return res.status(500).json({
      success: false,
      message: "Failed to update student"
    });
  }
};

// ========================================
// 5. DELETE / DEACTIVATE STUDENT
// ========================================

export const deleteStudent = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid student ID"
      });
    }

    const student = await Student.findById(id);

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student not found"
      });
    }

    const previousAcademicInfo =
      getStudentAcademicInfo(student);

    // This endpoint represents permanent academic
    // dropout, not ordinary temporary inactivity.

    student.isActive = false;

    student.academicStatus = "DroppedOut";

    await student.save();

    // Deactivate linked user account.

    await updateLinkedUserStatus(
      student.user,
      {
        isActive: false
      }
    );

    // Deactivate current enrollments.
    // Do not delete historical records.

    await deactivateStudentEnrollments(student._id);

    const newAcademicInfo =
      getStudentAcademicInfo(student);

    let historyWarning = null;

    try {
      await createAcademicHistory({
        student: student._id,

        action: "DROPOUT",

        previousAcademicInfo,

        newAcademicInfo,

        reason:
          normalizeText(req.body?.reason) ||
          "Student marked as permanently dropped out by administrator",

        changedBy: req.user?._id
      });
    } catch (historyError) {
      console.error(
        "Dropout History Error:",
        historyError
      );

      historyWarning =
        "Student was deactivated, but dropout history could not be saved.";
    }

    return res.status(200).json({
      success: true,

      message:
        historyWarning ||
        "Student marked as dropped out. Historical records preserved.",

      historyWarning
    });

  } catch (error) {
    console.error("Delete Student Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to deactivate student"
    });
  }
};

// ========================================
// 6. GET LOGGED-IN STUDENT PROFILE
// ========================================

export const getMyStudentProfile = async (req, res) => {
  try {
    const student = await Student.findOne({
      user: req.user._id,
      isActive: true
    })
      .select(
        [
          "user",
          "studentId",
          "fullName",
          "email",
          "phone",
          "department",
          "batch",
          "currentBatch",
          "session",
          "admissionSession",
          "year",
          "semester",
          "academicSemester",
          "academicStatus",
          "isActive",
          "createdAt"
        ].join(" ")
      )
      .populate({
        path: "user",
        select: "name email role verificationStatus"
      })
      .lean();

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student profile not found"
      });
    }

    return res.status(200).json({
      success: true,
      student
    });

  } catch (error) {
    console.error(
      "Get My Student Profile Error:",
      error
    );

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve student profile"
    });
  }
};