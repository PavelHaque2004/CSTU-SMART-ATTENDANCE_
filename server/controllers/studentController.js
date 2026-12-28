import mongoose from "mongoose";
import Student from "../models/Student.js";
import User from "../models/User.js";
import Enrollment from "../models/Enrollment.js";
import bcrypt from "bcryptjs";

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

const VALID_SESSIONS = [
  "2020-2021",
  "2021-2022",
  "2022-2023",
  "2023-2024",
  "2024-2025",
  "2025-2026",
  "2026-2027"
];

// ========================================
// HELPER FUNCTIONS
// ========================================

const escapeRegex = (value) => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

const isValidObjectId = (id) => {
  return mongoose.Types.ObjectId.isValid(id);
};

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

const handleDuplicateError = (error, res) => {
  if (error.code === 11000) {
    const field = Object.keys(error.keyPattern || {})[0];

    return res.status(409).json({
      success: false,
      message: `${field || "Field"} already exists`
    });
  }

  return null;
};

// ========================================
// 1. CREATE STUDENT (ADMIN)
// ========================================

export const createStudent = async (req, res) => {
  let createdUserId = null;
  let createdStudentId = null;

  try {
    const {
      studentId,
      fullName,
      email,
      phone,
      department,
      batch,
      semester,
      session,
      password
    } = req.body;

    // Required field validation

    const requiredFields = {
      studentId,
      fullName,
      email,
      phone,
      department,
      batch,
      semester,
      session,
      password
    };

    const missingFields = Object.entries(requiredFields)
      .filter(
        ([, value]) =>
          typeof value !== "string" || !value.trim()
      )
      .map(([field]) => field);

    if (missingFields.length > 0) {
      return res.status(400).json({
        success: false,
        message: "All required fields must be provided",
        missingFields
      });
    }

    // Password validation

    if (
      password.length < 8 ||
      password.length > 72 ||
      Buffer.byteLength(password, "utf8") > 72
    ) {
      return res.status(400).json({
        success: false,
        message: "Password must contain 8 to 72 characters"
      });
    }

    // Email validation

    const normalizedEmail = email.trim().toLowerCase();

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Invalid email address"
      });
    }

    // Semester validation

    const normalizedSemester = semester.trim();

    if (!VALID_SEMESTERS.includes(normalizedSemester)) {
      return res.status(400).json({
        success: false,
        message: "Invalid semester"
      });
    }

    // Session validation

    const normalizedSession = session.trim();

    if (!VALID_SESSIONS.includes(normalizedSession)) {
      return res.status(400).json({
        success: false,
        message: "Invalid academic session"
      });
    }

    // Calculate academic year

    const academicYear = getAcademicYear(normalizedSemester);

    if (!academicYear) {
      return res.status(400).json({
        success: false,
        message: "Unable to calculate academic year"
      });
    }

    const normalizedStudentId = studentId.trim();

    // Check duplicate Student ID and Email

    const [existingStudent, existingUser] = await Promise.all([
      Student.findOne({
        studentId: normalizedStudentId
      }).select("_id").lean(),

      User.findOne({
        email: normalizedEmail
      }).select("_id").lean()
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

    // Hash password

    const hashedPassword = await bcrypt.hash(password, 12);

    // Create User

    const user = await User.create({
      name: fullName.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role: "student",
      verificationStatus: "approved",
      isActive: true
    });

    createdUserId = user._id;

    // Create Student Profile

    const student = await Student.create({
      user: user._id,
      studentId: normalizedStudentId,
      fullName: fullName.trim(),
      email: normalizedEmail,
      phone: phone.trim(),
      department: department.trim(),
      batch: batch.trim(),
      year: academicYear,
      semester: normalizedSemester,
      session: normalizedSession,
      isActive: true
    });

    createdStudentId = student._id;

    // Automatic Course Enrollment

    let enrollmentResult;

    try {
      enrollmentResult = await autoEnrollStudent(student._id);
    } catch (enrollmentError) {
      console.error(
        "Automatic Enrollment Error:",
        enrollmentError
      );

      // Remove newly created records if enrollment fails.
      await Enrollment.deleteMany({
        student: student._id
      });

      await Student.findByIdAndDelete(student._id);
      await User.findByIdAndDelete(user._id);

      createdUserId = null;
      createdStudentId = null;

      return res.status(500).json({
        success: false,
        message: "Student created but automatic enrollment failed. Please try again."
      });
    }

    return res.status(201).json({
      success: true,
      message: "Student created and course enrollment completed successfully",
      student,
      enrollment: {
        academicYear: enrollmentResult.academicYear,
        semester: enrollmentResult.courseSemester,
        matchedCourses: enrollmentResult.matchedCourses,
        enrolledCount: enrollmentResult.enrolledCount
      }
    });

  } catch (error) {
    console.error("Create Student Error:", error);

    if (createdStudentId) {
      try {
        await Enrollment.deleteMany({
          student: createdStudentId
        });

        await Student.findByIdAndDelete(createdStudentId);
      } catch (rollbackError) {
        console.error("Student Rollback Error:", rollbackError);
      }
    }

    if (createdUserId) {
      try {
        await User.findByIdAndDelete(createdUserId);
      } catch (rollbackError) {
        console.error("User Rollback Error:", rollbackError);
      }
    }

    const duplicateResponse = handleDuplicateError(error, res);

    if (duplicateResponse) return duplicateResponse;

    if (error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: error.message
      });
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
      Math.max(1, parseInt(req.query.limit, 10) || 20)
    );

    const skip = (page - 1) * limit;

    const {
      search,
      department,
      batch,
      semester,
      year,
      isActive
    } = req.query;

    const filter = {};

    // Search

    if (search && search.trim()) {
      const safeSearch = escapeRegex(search.trim());

      filter.$or = [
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
      ];
    }

    if (department) {
      filter.department = department.trim();
    }

    if (batch) {
      filter.batch = batch.trim();
    }

    if (semester) {
      filter.semester = semester.trim();
    }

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

    if (isActive === "true") {
      filter.isActive = true;
    } else if (isActive === "false") {
      filter.isActive = false;
    }

    const [students, total] = await Promise.all([
      Student.find(filter)
        .select(
          "user studentId fullName email phone department batch year semester session isActive createdAt"
        )
        .populate({
          path: "user",
          select: "name email role verificationStatus isActive"
        })
        .sort({ createdAt: -1, _id: -1 })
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
        "user studentId fullName email phone department batch year semester session isActive createdAt updatedAt"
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

    const allowedFields = [
      "fullName",
      "phone",
      "department",
      "batch",
      "semester",
      "session"
    ];

    const previousAcademicInfo = {
      department: student.department,
      batch: student.batch,
      year: student.year,
      semester: student.semester,
      session: student.session
    };

    let updated = false;
    let academicInfoChanged = false;

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        if (
          typeof req.body[field] !== "string" ||
          !req.body[field].trim()
        ) {
          return res.status(400).json({
            success: false,
            message: `${field} must be a valid non-empty string`
          });
        }

        const newValue = req.body[field].trim();

        if (
          ["department", "batch", "semester", "session"].includes(field) &&
          student[field] !== newValue
        ) {
          academicInfoChanged = true;
        }

        student[field] = newValue;

        updated = true;
      }
    }

    if (!updated) {
      return res.status(400).json({
        success: false,
        message: "No valid fields provided for update"
      });
    }

    // Validate updated Semester

    if (!VALID_SEMESTERS.includes(student.semester)) {
      return res.status(400).json({
        success: false,
        message: "Invalid semester"
      });
    }

    // Validate updated Session

    if (!VALID_SESSIONS.includes(student.session)) {
      return res.status(400).json({
        success: false,
        message: "Invalid academic session"
      });
    }

    // Recalculate Year

    student.year = getAcademicYear(student.semester);

    if (!student.year) {
      return res.status(400).json({
        success: false,
        message: "Unable to calculate academic year"
      });
    }

    await student.save();

    // Synchronize linked User name

    if (req.body.fullName !== undefined) {
      await User.findByIdAndUpdate(
        student.user,
        {
          $set: {
            name: student.fullName
          }
        },
        {
          runValidators: true
        }
      );
    }

    // Automatic enrollment after academic changes

    let enrollmentResult = null;

    if (
      academicInfoChanged &&
      student.isActive === true
    ) {
      try {
        enrollmentResult = await autoEnrollStudent(student._id);
      } catch (enrollmentError) {
        console.error(
          "Updated Student Enrollment Error:",
          enrollmentError
        );

        // Restore previous academic information.
        student.department = previousAcademicInfo.department;
        student.batch = previousAcademicInfo.batch;
        student.year = previousAcademicInfo.year;
        student.semester = previousAcademicInfo.semester;
        student.session = previousAcademicInfo.session;

        await student.save();

        return res.status(500).json({
          success: false,
          message: "Academic information was not updated because course enrollment failed"
        });
      }
    }

    return res.status(200).json({
      success: true,
      message: "Student updated successfully",
      student,
      enrollment: enrollmentResult
        ? {
            academicYear: enrollmentResult.academicYear,
            semester: enrollmentResult.courseSemester,
            matchedCourses: enrollmentResult.matchedCourses,
            enrolledCount: enrollmentResult.enrolledCount
          }
        : null
    });

  } catch (error) {
    console.error("Update Student Error:", error);

    const duplicateResponse = handleDuplicateError(error, res);

    if (duplicateResponse) return duplicateResponse;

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

    // Preserve attendance and enrollment history.

    student.isActive = false;

    await student.save();

    // Deactivate linked User.

    await User.findByIdAndUpdate(
      student.user,
      {
        $set: {
          isActive: false
        }
      }
    );

    return res.status(200).json({
      success: true,
      message: "Student account deactivated successfully"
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
        "user studentId fullName email phone department batch year semester session isActive createdAt"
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
    console.error("Get My Student Profile Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve student profile"
    });
  }
};