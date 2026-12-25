import mongoose from "mongoose";

import Enrollment from "../models/Enrollment.js";
import Student from "../models/Student.js";
import Course from "../models/Course.js";

// ========================================
// HELPER FUNCTIONS
// ========================================

const isValidObjectId = (id) =>
  mongoose.Types.ObjectId.isValid(id);

const getPagination = (query) => {
  const page = Math.max(1, parseInt(query.page, 10) || 1);

  const limit = Math.min(
    100,
    Math.max(1, parseInt(query.limit, 10) || 20)
  );

  return {
    page,
    limit,
    skip: (page - 1) * limit
  };
};

const handleDuplicateError = (error, res) => {
  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "This student is already enrolled in this course."
    });
  }

  return null;
};


// ========================================
// 1. ENROLL ONE STUDENT
// ========================================

export const enrollStudent = async (req, res) => {
  try {
    const { studentId, courseId } = req.body;

    // Validate required fields
    if (!studentId || !courseId) {
      return res.status(400).json({
        success: false,
        message: "Student ID and Course ID are required."
      });
    }

    if (
      !isValidObjectId(studentId) ||
      !isValidObjectId(courseId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid student ID or course ID."
      });
    }

    // Find active student and course in parallel
    const [student, course] = await Promise.all([
      Student.findOne({
        _id: studentId,
        isActive: true
      })
        .select("_id studentId fullName")
        .lean(),

      Course.findOne({
        _id: courseId,
        isActive: true
      })
        .select("_id courseCode courseName")
        .lean()
    ]);

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Active student not found."
      });
    }

    if (!course) {
      return res.status(404).json({
        success: false,
        message: "Active course not found."
      });
    }

    // Check existing enrollment
    const existing = await Enrollment.findOne({
      student: studentId,
      course: courseId
    });

    if (existing) {
      if (existing.isActive) {
        return res.status(409).json({
          success: false,
          message: "Student already enrolled."
        });
      }

      // Reactivate previous enrollment
      existing.isActive = true;
      existing.enrollmentDate = new Date();

      await existing.save();

      return res.status(200).json({
        success: true,
        message: "Previous enrollment reactivated successfully.",
        enrollment: existing
      });
    }

    const enrollment = await Enrollment.create({
      student: studentId,
      course: courseId,
      isActive: true,
      enrollmentDate: new Date()
    });

    return res.status(201).json({
      success: true,
      message: "Student enrolled successfully.",
      enrollment
    });

  } catch (error) {
    console.error("Enroll Student Error:", error);

    const duplicateResponse = handleDuplicateError(error, res);

    if (duplicateResponse) return duplicateResponse;

    return res.status(500).json({
      success: false,
      message: "Failed to enroll student."
    });
  }
};


// ========================================
// 2. BULK ENROLL STUDENTS
// ========================================

export const bulkEnrollStudents = async (req, res) => {
  try {
    const { studentIds, courseId } = req.body;

    // Validate course ID
    if (!courseId || !isValidObjectId(courseId)) {
      return res.status(400).json({
        success: false,
        message: "A valid course ID is required."
      });
    }

    // Validate student IDs
    if (!Array.isArray(studentIds) || studentIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Student IDs are required."
      });
    }

    // Prevent oversized bulk requests
    if (studentIds.length > 1000) {
      return res.status(400).json({
        success: false,
        message: "Maximum 1000 students can be enrolled per request."
      });
    }

    // Validate all IDs
    const invalidIds = studentIds.filter(
      id => !isValidObjectId(id)
    );

    if (invalidIds.length > 0) {
      return res.status(400).json({
        success: false,
        message: "One or more student IDs are invalid.",
        invalidCount: invalidIds.length
      });
    }

    // Remove duplicate IDs
    const uniqueStudentIds = [
      ...new Set(studentIds.map(id => id.toString()))
    ];

    // Check active course
    const course = await Course.findOne({
      _id: courseId,
      isActive: true
    })
      .select("_id")
      .lean();

    if (!course) {
      return res.status(404).json({
        success: false,
        message: "Active course not found."
      });
    }

    // Find active students
    const validStudents = await Student.find({
      _id: {
        $in: uniqueStudentIds
      },
      isActive: true
    })
      .select("_id")
      .lean();

    const validIds = validStudents.map(
      student => student._id
    );

    const now = new Date();

    // Bulk upsert operations
    const operations = validIds.map(student => ({
      updateOne: {
        filter: {
          student: student._id,
          course: courseId
        },

        update: {
          $set: {
            isActive: true,
            enrollmentDate: now
          }
        },

        upsert: true
      }
    }));

    let bulkResult = null;

    if (operations.length > 0) {
      bulkResult = await Enrollment.bulkWrite(
        operations,
        {
          ordered: false
        }
      );
    }

    const invalidStudents =
      uniqueStudentIds.length - validIds.length;

    return res.status(200).json({
      success: true,
      message: "Bulk enrollment completed successfully.",

      requested: studentIds.length,

      uniqueRequested: uniqueStudentIds.length,

      enrolledOrActivated: validIds.length,

      invalidStudents,

      inserted: bulkResult?.upsertedCount || 0,

      modified: bulkResult?.modifiedCount || 0
    });

  } catch (error) {
    console.error("Bulk Enrollment Error:", error);

    const duplicateResponse = handleDuplicateError(error, res);

    if (duplicateResponse) return duplicateResponse;

    return res.status(500).json({
      success: false,
      message: "Bulk enrollment failed."
    });
  }
};


// ========================================
// 3. GET STUDENTS OF A COURSE
// PAGINATION
// ========================================

export const getCourseStudents = async (req, res) => {
  try {
    const { courseId } = req.params;

    if (!isValidObjectId(courseId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid course ID."
      });
    }

    const { page, limit, skip } = getPagination(req.query);

    const course = await Course.findOne({
      _id: courseId,
      isActive: true
    })
      .select("_id")
      .lean();

    if (!course) {
      return res.status(404).json({
        success: false,
        message: "Active course not found."
      });
    }

    const enrollmentFilter = {
      course: courseId,
      isActive: true
    };

    const [enrollments, total] = await Promise.all([
      Enrollment.find(enrollmentFilter)
        .select("student course enrollmentDate createdAt")
        .populate({
          path: "student",
          select: "studentId fullName email department batch semester session isActive",
          match: {
            isActive: true
          }
        })
        .sort({
          createdAt: -1,
          _id: -1
        })
        .skip(skip)
        .limit(limit)
        .lean(),

      Enrollment.countDocuments(enrollmentFilter)
    ]);

    // Remove inactive or missing student profiles
    const students = enrollments
      .filter(item => item.student)
      .map(item => item.student);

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
    console.error("Get Course Students Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve course students."
    });
  }
};


// ========================================
// 4. GET ALL ENROLLMENTS
// PAGINATION
// ========================================

export const getEnrollments = async (req, res) => {
  try {
    const { page, limit, skip } = getPagination(req.query);

    const filter = {
      isActive: true
    };

    const [enrollments, total] = await Promise.all([
      Enrollment.find(filter)
        .select("student course enrollmentDate createdAt")
        .populate({
          path: "student",
          select: "studentId fullName email department batch semester",
          match: {
            isActive: true
          }
        })
        .populate({
          path: "course",
          select: "courseCode courseName department semester isActive",
          match: {
            isActive: true
          }
        })
        .sort({
          createdAt: -1,
          _id: -1
        })
        .skip(skip)
        .limit(limit)
        .lean(),

      Enrollment.countDocuments(filter)
    ]);

    const validEnrollments = enrollments.filter(
      item => item.student && item.course
    );

    return res.status(200).json({
      success: true,

      total,

      page,
      limit,

      totalPages: Math.ceil(total / limit),

      hasNextPage: page * limit < total,

      hasPrevPage: page > 1,

      enrollments: validEnrollments
    });

  } catch (error) {
    console.error("Get Enrollments Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve enrollments."
    });
  }
};


// ========================================
// 5. REMOVE STUDENT FROM COURSE
// SOFT DELETE
// ========================================

export const removeEnrollment = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid enrollment ID."
      });
    }

    const enrollment = await Enrollment.findByIdAndUpdate(
      id,
      {
        $set: {
          isActive: false
        }
      },
      {
        new: true,
        runValidators: true
      }
    );

    if (!enrollment) {
      return res.status(404).json({
        success: false,
        message: "Enrollment not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Enrollment deactivated successfully."
    });

  } catch (error) {
    console.error("Remove Enrollment Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to remove enrollment."
    });
  }
};


// ========================================
// 6. STUDENT'S OWN COURSES
// ========================================

export const getMyEnrolledCourses = async (req, res) => {
  try {
    const student = await Student.findOne({
      user: req.user._id,
      isActive: true
    })
      .select("_id studentId fullName")
      .lean();

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Active student profile not found."
      });
    }

    const enrollments = await Enrollment.find({
      student: student._id,
      isActive: true
    })
      .select("course enrollmentDate")
      .populate({
        path: "course",
        match: {
          isActive: true
        },
        select: "courseCode courseName department semester batch session credit teacher",
        populate: {
          path: "teacher",
          select: "teacherId fullName designation"
        }
      })
      .sort({
        createdAt: -1
      })
      .lean();

    const courses = enrollments
      .filter(item => item.course)
      .map(item => item.course);

    return res.status(200).json({
      success: true,
      total: courses.length,
      courses
    });

  } catch (error) {
    console.error("Get My Enrolled Courses Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve enrolled courses."
    });
  }
};