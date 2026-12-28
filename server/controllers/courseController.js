import mongoose from "mongoose";

import Course from "../models/Course.js";
import Teacher from "../models/Teacher.js";

import courseCatalog from "../data/cstuCourseCatalog.js";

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

const normalizeSemester = (semester) => {
  if (semester === undefined || semester === null) {
    return "";
  }

  const value = String(semester).trim();

  const match = value.match(/(\d+)/);

  if (!match) return value;

  const number = Number(match[1]);

  const suffix = {
    1: "st",
    2: "nd",
    3: "rd"
  }[number] || "th";

  return `${number}${suffix} Semester`;
};

const handleDuplicateError = (error, res) => {
  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "This course already exists for this batch and semester."
    });
  }

  return null;
};

const catalogIsValid = () => {
  return Array.isArray(courseCatalog);
};

// ========================================
// FIND COURSE IN OFFICIAL CATALOG
// ========================================

const findCatalogCourse = ({
  courseCode,
  year,
  semester
}) => {
  if (!catalogIsValid()) return null;

  const normalizedCode = String(courseCode || "")
    .trim()
    .toUpperCase();

  return courseCatalog.find((course) => {
    const codeMatches =
      String(course.courseCode || "").trim().toUpperCase() ===
      normalizedCode;

    const yearMatches =
      Number(course.year) === Number(year);

    const semesterMatches =
      normalizeSemester(course.semester) ===
      normalizeSemester(semester);

    return (
      codeMatches &&
      yearMatches &&
      semesterMatches
    );
  });
};

// ========================================
// VALIDATE TEACHER
// ========================================

const validateTeacher = async (teacher) => {
  if (!teacher) return null;

  if (!isValidObjectId(teacher)) {
    return "Invalid teacher ID";
  }

  const exists = await Teacher.findOne({
    _id: teacher,
    isActive: true
  })
    .select("_id")
    .lean();

  if (!exists) {
    return "Active teacher not found";
  }

  return null;
};

// ========================================
// VALIDATE COURSE FIELDS
// ========================================

const validateCourseFields = (data) => {
  const requiredFields = [
    "courseCode",
    "courseName",
    "department",
    "year",
    "semester",
    "batch",
    "session"
  ];

  for (const field of requiredFields) {
    if (
      data[field] === undefined ||
      data[field] === null ||
      String(data[field]).trim() === ""
    ) {
      return `${field} is required`;
    }
  }

  if (
    !Number.isInteger(Number(data.year)) ||
    Number(data.year) < 1 ||
    Number(data.year) > 4
  ) {
    return "Invalid academic year";
  }

  if (
    !Number.isFinite(Number(data.credit)) ||
    Number(data.credit) <= 0
  ) {
    return "Invalid course credit";
  }

  return null;
};

// ========================================
// CHECK CATALOG
// ========================================

const checkCatalogAvailability = (res) => {
  if (!catalogIsValid()) {
    res.status(500).json({
      success: false,
      message: "Course catalog data is not configured correctly."
    });

    return false;
  }

  return true;
};

// ========================================
// 1. GET OFFICIAL COURSE CATALOG
// GET /api/courses/catalog
// ========================================

export const getCourseCatalog = async (req, res) => {
  try {
    if (!checkCatalogAvailability(res)) return;

    const {
      department,
      year,
      semester,
      search
    } = req.query;

    let courses = [...courseCatalog];

    if (department) {
      courses = courses.filter(
        (course) =>
          String(course.department || "").toLowerCase() ===
          department.trim().toLowerCase()
      );
    }

    if (year) {
      courses = courses.filter(
        (course) => Number(course.year) === Number(year)
      );
    }

    if (semester) {
      courses = courses.filter(
        (course) =>
          normalizeSemester(course.semester) ===
          normalizeSemester(semester)
      );
    }

    if (search) {
      const searchText = search.trim().toLowerCase();

      courses = courses.filter((course) =>
        [
          course.courseCode,
          course.courseName,
          course.department
        ].some((value) =>
          String(value || "").toLowerCase().includes(searchText)
        )
      );
    }

    return res.status(200).json({
      success: true,
      total: courses.length,
      courses
    });

  } catch (error) {
    console.error("Course Catalog Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve course catalog"
    });
  }
};

// ========================================
// 2. CREATE COURSE
// POST /api/courses
// ========================================

export const createCourse = async (req, res) => {
  try {
    if (!checkCatalogAvailability(res)) return;

    const {
      courseCode,
      courseName,
      department,
      year,
      semester,
      batch,
      session,
      credit,
      contactHours,
      courseType,
      teacher
    } = req.body;

    const validationError = validateCourseFields(req.body);

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError
      });
    }

    const syllabusCourse = findCatalogCourse({
      courseCode,
      year,
      semester
    });

    if (!syllabusCourse) {
      return res.status(400).json({
        success: false,
        message: "Course not found in official CSTU syllabus."
      });
    }

    const normalizedCode =
      syllabusCourse.courseCode.trim().toUpperCase();

    const normalizedSem =
      normalizeSemester(syllabusCourse.semester);

    const existingCourse = await Course.findOne({
      courseCode: normalizedCode,
      year: Number(syllabusCourse.year),
      semester: normalizedSem,
      batch: batch.trim(),
      session: session.trim()
    }).select("_id").lean();

    if (existingCourse) {
      return res.status(409).json({
        success: false,
        message: "This course already exists for this batch and semester."
      });
    }

    const teacherError = await validateTeacher(teacher);

    if (teacherError) {
      return res.status(400).json({
        success: false,
        message: teacherError
      });
    }

    const course = await Course.create({
      courseCode: syllabusCourse.courseCode,
      courseName: syllabusCourse.courseName,
      department: syllabusCourse.department,
      year: Number(syllabusCourse.year),
      semester: normalizedSem,
      credit: Number(syllabusCourse.credit),
      contactHours: Number(syllabusCourse.contactHours),
      courseType: syllabusCourse.courseType,
      batch: batch.trim(),
      session: session.trim(),
      teacher: teacher || null,
      isActive: true
    });

    const populatedCourse = await Course.findById(course._id)
      .populate("teacher", "teacherId fullName email")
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
      message: error.message || "Failed to create course"
    });
  }
};

// ========================================
// 3. GET ALL COURSES
// GET /api/courses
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
      isActive,
      year
    } = req.query;

    const filter = {};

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
      filter.semester = normalizeSemester(semester);
    }

    if (year) {
      filter.year = Number(year);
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
    }

    if (isActive === "false") {
      filter.isActive = false;
    }

    const [courses, total] = await Promise.all([
      Course.find(filter)
        .populate("teacher", "teacherId fullName email")
        .sort({
          year: 1,
          semester: 1,
          courseCode: 1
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
// 4. GET SINGLE COURSE
// GET /api/courses/:id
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
      .populate("teacher", "teacherId fullName email")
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
// 5. UPDATE COURSE
// PUT /api/courses/:id
// ========================================

export const updateCourse = async (req, res) => {
  try {
    if (!checkCatalogAvailability(res)) return;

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

    const newCode = req.body.courseCode || course.courseCode;
    const newYear = req.body.year ?? course.year;
    const newSemester = req.body.semester || course.semester;

    const syllabusCourse = findCatalogCourse({
      courseCode: newCode,
      year: newYear,
      semester: newSemester
    });

    if (!syllabusCourse) {
      return res.status(400).json({
        success: false,
        message: "Course not found in official CSTU syllabus."
      });
    }

    const newBatch = req.body.batch ?? course.batch;
    const newSession = req.body.session ?? course.session;

    if (
      typeof newBatch !== "string" ||
      !newBatch.trim() ||
      typeof newSession !== "string" ||
      !newSession.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Batch and session are required."
      });
    }

    const duplicate = await Course.findOne({
      _id: { $ne: id },
      courseCode: syllabusCourse.courseCode,
      year: Number(syllabusCourse.year),
      semester: normalizeSemester(syllabusCourse.semester),
      batch: newBatch.trim(),
      session: newSession.trim()
    }).select("_id").lean();

    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: "This course already exists for this batch and semester."
      });
    }

    const teacherId =
      req.body.teacher !== undefined
        ? req.body.teacher
        : course.teacher;

    const teacherError = await validateTeacher(teacherId);

    if (teacherError) {
      return res.status(400).json({
        success: false,
        message: teacherError
      });
    }

    // Official syllabus information
    course.courseCode = syllabusCourse.courseCode;
    course.courseName = syllabusCourse.courseName;
    course.department = syllabusCourse.department;
    course.year = Number(syllabusCourse.year);
    course.semester = normalizeSemester(syllabusCourse.semester);
    course.credit = Number(syllabusCourse.credit);
    course.contactHours = Number(syllabusCourse.contactHours);
    course.courseType = syllabusCourse.courseType;

    // Admin-managed information
    course.batch = newBatch.trim();
    course.session = newSession.trim();
    course.teacher = teacherId || null;

    await course.save();

    const updatedCourse = await Course.findById(course._id)
      .populate("teacher", "teacherId fullName email")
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
      message: error.message || "Failed to update course"
    });
  }
};

// ========================================
// 6. DEACTIVATE COURSE
// PATCH /api/courses/:id/deactivate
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
      { $set: { isActive: false } },
      { new: true, runValidators: true }
    );

    if (!course) {
      return res.status(404).json({
        success: false,
        message: "Course not found"
      });
    }

    return res.status(200).json({
      success: true,
      message: "Course deactivated successfully",
      course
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
// 7. ACTIVATE COURSE
// PATCH /api/courses/:id/activate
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
      { $set: { isActive: true } },
      { new: true, runValidators: true }
    );

    if (!course) {
      return res.status(404).json({
        success: false,
        message: "Course not found"
      });
    }

    return res.status(200).json({
      success: true,
      message: "Course activated successfully",
      course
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
// 8. DELETE COURSE (SOFT DELETE)
// ========================================

export const deleteCourse = async (req, res) => {
  return deactivateCourse(req, res);
};

// ========================================
// 9. COURSE STATISTICS
// GET /api/courses/stats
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