import mongoose from "mongoose";

import Course from "../models/Course.js";
import Teacher from "../models/Teacher.js";

import { courseCatalog } from "../data/cstuCourseCatalog.js";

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
  if (semester === 1 || semester === "1") {
    return "1st Semester";
  }

  if (semester === 2 || semester === "2") {
    return "2nd Semester";
  }

  return semester;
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

// ========================================
// FIND COURSE IN OFFICIAL CATALOG
// ========================================

const findCatalogCourse = ({
  courseCode,
  year,
  semester
}) => {

  const normalizedCode = courseCode?.trim().toUpperCase();

  return courseCatalog.find((course) => {

    const codeMatches =
      course.courseCode.toUpperCase() === normalizedCode;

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
// VALIDATE COURSE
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
    !Number.isFinite(Number(data.year)) ||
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
// 0. GET OFFICIAL COURSE CATALOG
// GET /api/courses/catalog
// ========================================

export const getCourseCatalog = async (req, res) => {

  try {

    const {
      department,
      year,
      semester
    } = req.query;

    let courses = [...courseCatalog];

    if (department) {

      courses = courses.filter(
        course =>
          course.department.toLowerCase() ===
          department.toLowerCase()
      );

    }

    if (year) {

      courses = courses.filter(
        course => Number(course.year) === Number(year)
      );

    }

    if (semester) {

      courses = courses.filter(
        course =>
          normalizeSemester(course.semester) ===
          normalizeSemester(semester)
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
// 1. CREATE COURSE
// ========================================

export const createCourse = async (req, res) => {

  try {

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

    // Verify official syllabus information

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

    // Prevent duplicate academic offering

    const existingCourse = await Course.findOne({

      courseCode: courseCode.trim().toUpperCase(),

      year: Number(year),

      semester: normalizeSemester(semester),

      batch: batch.trim(),

      session: session.trim()

    }).select("_id").lean();

    if (existingCourse) {

      return res.status(409).json({

        success: false,

        message: "This course already exists for this batch and semester."

      });

    }

    // Teacher validation

    const teacherError = await validateTeacher(teacher);

    if (teacherError) {

      return res.status(400).json({

        success: false,

        message: teacherError

      });

    }

    // Create course using trusted syllabus data

    const course = await Course.create({

      courseCode: syllabusCourse.courseCode,

      courseName: syllabusCourse.courseName,

      department: syllabusCourse.department,

      year: Number(syllabusCourse.year),

      semester: normalizeSemester(syllabusCourse.semester),

      credit: syllabusCourse.credit,

      contactHours: syllabusCourse.contactHours,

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

      message: "Failed to create course"

    });

  }

};

// ========================================
// 2. GET ALL COURSES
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

    const allowedFields = [

      "batch",

      "session"

    ];

    for (const field of allowedFields) {

      if (req.body[field] !== undefined) {

        if (
          typeof req.body[field] !== "string" ||
          !req.body[field].trim()
        ) {

          return res.status(400).json({

            success: false,

            message: `${field} is required`

          });

        }

        course[field] = req.body[field].trim();

      }

    }

    // Update official syllabus fields

    course.courseCode = syllabusCourse.courseCode;

    course.courseName = syllabusCourse.courseName;

    course.department = syllabusCourse.department;

    course.year = Number(syllabusCourse.year);

    course.semester = normalizeSemester(syllabusCourse.semester);

    course.credit = syllabusCourse.credit;

    course.contactHours = syllabusCourse.contactHours;

    course.courseType = syllabusCourse.courseType;

    // Teacher

    if (req.body.teacher !== undefined) {

      const teacherError = await validateTeacher(req.body.teacher);

      if (teacherError) {

        return res.status(400).json({

          success: false,

          message: teacherError

        });

      }

      course.teacher = req.body.teacher || null;

    }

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

  return deactivateCourse(req, res);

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