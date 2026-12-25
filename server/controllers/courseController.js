import mongoose from "mongoose";

import Course from "../models/Course.js";
import Teacher from "../models/Teacher.js";

// ========================================
// HELPER FUNCTIONS
// ========================================

const isValidObjectId = (id) =>
  mongoose.Types.ObjectId.isValid(id);

const escapeRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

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
      message: "Course code already exists"
    });
  }

  return null;
};

const validateCourseFields = (data, creating = false) => {
  const requiredFields = [
    "courseName",
    "department",
    "semester",
    "batch",
    "session"
  ];

  if (creating) {
    requiredFields.unshift("courseCode");
  }

  for (const field of requiredFields) {
    if (
      typeof data[field] !== "string" ||
      !data[field].trim()
    ) {
      return `${field} is required`;
    }
  }

  if (
    creating &&
    (
      typeof data.credit !== "number" ||
      !Number.isFinite(data.credit) ||
      data.credit <= 0
    )
  ) {
    return "Credit must be a valid positive number";
  }

  if (
    !creating &&
    data.credit !== undefined &&
    (
      typeof data.credit !== "number" ||
      !Number.isFinite(data.credit) ||
      data.credit <= 0
    )
  ) {
    return "Credit must be a valid positive number";
  }

  return null;
};


// ========================================
// 1. CREATE COURSE
// ========================================

export const createCourse = async (req, res) => {
  try {
    const {
      courseCode,
      courseName,
      department,
      semester,
      batch,
      session,
      credit,
      teacher
    } = req.body;

    const validationError = validateCourseFields(
      {
        courseCode,
        courseName,
        department,
        semester,
        batch,
        session,
        credit
      },
      true
    );

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError
      });
    }

    const normalizedCourseCode = courseCode
      .trim()
      .toUpperCase();

    const existingCourse = await Course.findOne({
      courseCode: normalizedCourseCode
    })
      .select("_id")
      .lean();

    if (existingCourse) {
      return res.status(409).json({
        success: false,
        message: "Course code already exists"
      });
    }

    // Validate assigned teacher
    if (teacher !== undefined && teacher !== null && teacher !== "") {
      if (!isValidObjectId(teacher)) {
        return res.status(400).json({
          success: false,
          message: "Invalid teacher ID"
        });
      }

      const teacherExists = await Teacher.findOne({
        _id: teacher,
        isActive: true
      })
        .select("_id")
        .lean();

      if (!teacherExists) {
        return res.status(404).json({
          success: false,
          message: "Active teacher not found"
        });
      }
    }

    const course = await Course.create({
      courseCode: normalizedCourseCode,
      courseName: courseName.trim(),
      department: department.trim(),
      semester: semester.trim(),
      batch: batch.trim(),
      session: session.trim(),
      credit,
      teacher: teacher || null,
      isActive: true
    });

    const populatedCourse = await Course.findById(course._id)
      .populate({
        path: "teacher",
        select: "teacherId fullName email"
      })
      .lean();

    return res.status(201).json({
      success: true,
      message: "Course created successfully",
      course: populatedCourse
    });

  } catch (error) {
    console.error("Create Course Error:", error);

    const duplicateResponse = handleDuplicateError(error, res);

    if (duplicateResponse) return duplicateResponse;

    return res.status(500).json({
      success: false,
      message: "Failed to create course"
    });
  }
};


// ========================================
// 2. GET ALL COURSES
// PAGINATION + SEARCH + FILTER
// ========================================

export const getCourses = async (req, res) => {
  try {
    const { page, limit, skip } = getPagination(req.query);

    const {
      search,
      department,
      semester,
      batch,
      session,
      teacher,
      isActive
    } = req.query;

    const filter = {};

    // Search by course code or name
    if (search && search.trim()) {
      const safeSearch = escapeRegex(search.trim());

      filter.$or = [
        {
          courseCode: {
            $regex: safeSearch,
            $options: "i"
          }
        },
        {
          courseName: {
            $regex: safeSearch,
            $options: "i"
          }
        }
      ];
    }

    if (department) {
      filter.department = department.trim();
    }

    if (semester) {
      filter.semester = semester.trim();
    }

    if (batch) {
      filter.batch = batch.trim();
    }

    if (session) {
      filter.session = session.trim();
    }

    if (teacher) {
      if (!isValidObjectId(teacher)) {
        return res.status(400).json({
          success: false,
          message: "Invalid teacher ID"
        });
      }

      filter.teacher = teacher;
    }

    if (isActive === "true") {
      filter.isActive = true;
    } else if (isActive === "false") {
      filter.isActive = false;
    }

    const [courses, total] = await Promise.all([
      Course.find(filter)
        .select(
          "courseCode courseName department semester batch session credit teacher isActive createdAt updatedAt"
        )
        .populate({
          path: "teacher",
          select: "teacherId fullName email"
        })
        .sort({
          createdAt: -1,
          _id: -1
        })
        .skip(skip)
        .limit(limit)
        .lean(),

      Course.countDocuments(filter)
    ]);

    return res.status(200).json({
      success: true,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      hasNextPage: page * limit < total,
      hasPrevPage: page > 1,
      courses
    });

  } catch (error) {
    console.error("Get Courses Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve courses"
    });
  }
};


// ========================================
// 3. GET SINGLE COURSE
// ========================================

export const getCourseById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid course ID"
      });
    }

    const course = await Course.findById(id)
      .populate({
        path: "teacher",
        select: "teacherId fullName email"
      })
      .lean();

    if (!course) {
      return res.status(404).json({
        success: false,
        message: "Course not found"
      });
    }

    return res.status(200).json({
      success: true,
      course
    });

  } catch (error) {
    console.error("Get Course Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve course"
    });
  }
};


// ========================================
// 4. UPDATE COURSE
// ========================================

export const updateCourse = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid course ID"
      });
    }

    const course = await Course.findById(id);

    if (!course) {
      return res.status(404).json({
        success: false,
        message: "Course not found"
      });
    }

    const allowedFields = [
      "courseName",
      "department",
      "semester",
      "batch",
      "session",
      "credit"
    ];

    const updateData = {};

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updateData[field] = req.body[field];
      }
    }

    const validationError = validateCourseFields(
      updateData,
      false
    );

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError
      });
    }

    for (const [field, value] of Object.entries(updateData)) {
      course[field] =
        typeof value === "string"
          ? value.trim()
          : value;
    }

    // Update assigned teacher
    if (req.body.teacher !== undefined) {
      const teacher = req.body.teacher;

      if (teacher) {
        if (!isValidObjectId(teacher)) {
          return res.status(400).json({
            success: false,
            message: "Invalid teacher ID"
          });
        }

        const teacherExists = await Teacher.findOne({
          _id: teacher,
          isActive: true
        })
          .select("_id")
          .lean();

        if (!teacherExists) {
          return res.status(404).json({
            success: false,
            message: "Active teacher not found"
          });
        }
      }

      course.teacher = teacher || null;
    }

    await course.save();

    const updatedCourse = await Course.findById(course._id)
      .populate({
        path: "teacher",
        select: "teacherId fullName email"
      })
      .lean();

    return res.status(200).json({
      success: true,
      message: "Course updated successfully",
      course: updatedCourse
    });

  } catch (error) {
    console.error("Update Course Error:", error);

    const duplicateResponse = handleDuplicateError(error, res);

    if (duplicateResponse) return duplicateResponse;

    return res.status(500).json({
      success: false,
      message: "Failed to update course"
    });
  }
};


// ========================================
// 5. DEACTIVATE COURSE
// ========================================

export const deactivateCourse = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid course ID"
      });
    }

    const course = await Course.findByIdAndUpdate(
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

    if (!course) {
      return res.status(404).json({
        success: false,
        message: "Course not found"
      });
    }

    return res.status(200).json({
      success: true,
      message: "Course deactivated successfully"
    });

  } catch (error) {
    console.error("Deactivate Course Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to deactivate course"
    });
  }
};


// ========================================
// 6. ACTIVATE COURSE
// ========================================

export const activateCourse = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid course ID"
      });
    }

    const course = await Course.findByIdAndUpdate(
      id,
      {
        $set: {
          isActive: true
        }
      },
      {
        new: true,
        runValidators: true
      }
    );

    if (!course) {
      return res.status(404).json({
        success: false,
        message: "Course not found"
      });
    }

    return res.status(200).json({
      success: true,
      message: "Course activated successfully"
    });

  } catch (error) {
    console.error("Activate Course Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to activate course"
    });
  }
};


// ========================================
// 7. DELETE COURSE (SOFT DELETE)
// ========================================

export const deleteCourse = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid course ID"
      });
    }

    const course = await Course.findByIdAndUpdate(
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

    if (!course) {
      return res.status(404).json({
        success: false,
        message: "Course not found"
      });
    }

    return res.status(200).json({
      success: true,
      message: "Course deactivated successfully"
    });

  } catch (error) {
    console.error("Delete Course Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to deactivate course"
    });
  }
};


// ========================================
// 8. COURSE STATISTICS
// ========================================

export const getCourseStats = async (req, res) => {
  try {
    const [
      totalCourses,
      activeCourses,
      inactiveCourses,
      totalTeachers,
      departmentStats
    ] = await Promise.all([

      Course.countDocuments(),

      Course.countDocuments({
        isActive: true
      }),

      Course.countDocuments({
        isActive: false
      }),

      Teacher.countDocuments({
        isActive: true
      }),

      Course.aggregate([
        {
          $match: {
            isActive: true
          }
        },
        {
          $group: {
            _id: "$department",
            total: {
              $sum: 1
            }
          }
        },
        {
          $sort: {
            total: -1
          }
        }
      ])
    ]);

    return res.status(200).json({
      success: true,

      statistics: {
        totalCourses,
        activeCourses,
        inactiveCourses,
        totalTeachers
      },

      departmentStats
    });

  } catch (error) {
    console.error("Course Statistics Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve course statistics"
    });
  }
};