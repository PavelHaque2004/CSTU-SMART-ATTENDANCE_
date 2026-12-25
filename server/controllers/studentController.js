import mongoose from "mongoose";
import Student from "../models/Student.js";
import User from "../models/User.js";
import bcrypt from "bcryptjs";

// ========================================
// HELPER FUNCTIONS
// ========================================

const escapeRegex = (value) => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

const isValidObjectId = (id) => {
  return mongoose.Types.ObjectId.isValid(id);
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
    if (password.length < 8 || password.length > 128) {
      return res.status(400).json({
        success: false,
        message: "Password must contain 8 to 128 characters"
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

    try {
      // Create Student Profile
      const student = await Student.create({
        user: user._id,
        studentId: normalizedStudentId,
        fullName: fullName.trim(),
        email: normalizedEmail,
        phone: phone.trim(),
        department: department.trim(),
        batch: batch.trim(),
        semester: semester.trim(),
        session: session.trim(),
        isActive: true
      });

      return res.status(201).json({
        success: true,
        message: "Student created successfully",
        student
      });

    } catch (profileError) {
      // Rollback User if profile creation fails
      await User.findByIdAndDelete(user._id);

      createdUserId = null;

      throw profileError;
    }

  } catch (error) {
    console.error("Create Student Error:", error);

    const duplicateResponse = handleDuplicateError(error, res);

    if (duplicateResponse) return duplicateResponse;

    return res.status(500).json({
      success: false,
      message: "Failed to create student"
    });
  }
};


// ========================================
// 2. GET ALL STUDENTS (PAGINATION + SEARCH)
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
      isActive
    } = req.query;

    const filter = {};

    // Search by name, student ID or email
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

    // Department filter
    if (department) {
      filter.department = department.trim();
    }

    // Batch filter
    if (batch) {
      filter.batch = batch.trim();
    }

    // Semester filter
    if (semester) {
      filter.semester = semester.trim();
    }

    // Active status filter
    if (isActive === "true") {
      filter.isActive = true;
    } else if (isActive === "false") {
      filter.isActive = false;
    }

    // Parallel database queries
    const [students, total] = await Promise.all([
      Student.find(filter)
        .select(
          "user studentId fullName email phone department batch semester session isActive createdAt"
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
        "user studentId fullName email phone department batch semester session isActive createdAt updatedAt"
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

    let updated = false;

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

        student[field] = req.body[field].trim();

        updated = true;
      }
    }

    if (!updated) {
      return res.status(400).json({
        success: false,
        message: "No valid fields provided for update"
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

    return res.status(200).json({
      success: true,
      message: "Student updated successfully",
      student
    });

  } catch (error) {
    console.error("Update Student Error:", error);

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

    // Preserve attendance and enrollment history
    student.isActive = false;

    await student.save();

    // Deactivate linked User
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
        "user studentId fullName email phone department batch semester session isActive createdAt"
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