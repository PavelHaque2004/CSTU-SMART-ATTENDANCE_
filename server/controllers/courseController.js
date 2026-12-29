import mongoose from "mongoose";

import Course from "../models/Course.js";
import Teacher from "../models/Teacher.js";
import Curriculum from "../models/Curriculum.js";
import AcademicBatch from "../models/AcademicBatch.js";
import Department from "../models/Department.js";
import Enrollment from "../models/Enrollment.js";
import ClassSession from "../models/ClassSession.js";

import courseCatalog from "../data/cstuCourseCatalog.js";

// ========================================
// HELPER FUNCTIONS
// ========================================

const isValidObjectId = (id) =>
  typeof id === "string" &&
  /^[a-fA-F0-9]{24}$/.test(id) &&
  mongoose.Types.ObjectId.isValid(id);

const escapeRegex = (value) =>
  String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const normalizeDepartment = (value) =>
  String(value || "").trim().toUpperCase();

const normalizeDepartments = (departments) => {
  if (!Array.isArray(departments)) {
    return [];
  }

  return [
    ...new Set(
      departments
        .filter(Boolean)
        .map(normalizeDepartment)
        .filter(Boolean)
    )
  ];
};

const normalizeSemester = (semester) => {
  if (semester === undefined || semester === null) {
    return "";
  }

  const value = String(semester).trim();
  const match = value.match(/^(\d+)/);

  if (!match) return value;

  const number = Number(match[1]);

  if (number === 1) return "1st Semester";
  if (number === 2) return "2nd Semester";

  return value;
};

const getPagination = (query) => {
  const requestedPage = Number.parseInt(query.page, 10);
  const requestedLimit = Number.parseInt(query.limit, 10);

  const page =
    Number.isInteger(requestedPage) && requestedPage > 0
      ? requestedPage
      : 1;

  const limit =
    Number.isInteger(requestedLimit) && requestedLimit > 0
      ? Math.min(100, requestedLimit)
      : 20;

  return {
    page,
    limit,
    skip: (page - 1) * limit
  };
};

const catalogIsValid = () =>
  Array.isArray(courseCatalog);

const handleServerError = (error, res, fallbackMessage) => {
  console.error(fallbackMessage, error);

  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message:
        "This course already exists for this batch and semester."
    });
  }

  if (error.name === "ValidationError") {
    return res.status(400).json({
      success: false,
      message: error.message
    });
  }

  if (error.name === "CastError") {
    return res.status(400).json({
      success: false,
      message: "Invalid data format."
    });
  }

  return res.status(500).json({
    success: false,
    message: fallbackMessage
  });
};

// ========================================
// FIND COURSE IN OFFICIAL ICT CATALOG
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
    return (
      String(course.courseCode || "").trim().toUpperCase() ===
        normalizedCode &&
      Number(course.year) === Number(year) &&
      normalizeSemester(course.semester) ===
        normalizeSemester(semester)
    );
  });
};

// ========================================
// VALIDATE BASIC COURSE FIELDS
// ========================================

const validateCourseFields = (data) => {
  const requiredFields = [
    "courseCode",
    "courseName",
    "department",
    "year",
    "semester",
    "batch",
    "session",
    "credit"
  ];

  for (const field of requiredFields) {
    if (
      data[field] === undefined ||
      data[field] === null ||
      String(data[field]).trim() === ""
    ) {
      return `${field} is required.`;
    }
  }

  if (
    !Number.isInteger(Number(data.year)) ||
    Number(data.year) < 1 ||
    Number(data.year) > 4
  ) {
    return "Academic year must be between 1 and 4.";
  }

  const normalizedSemester = normalizeSemester(data.semester);

  if (
    !["1st Semester", "2nd Semester"].includes(
      normalizedSemester
    )
  ) {
    return "Invalid course semester.";
  }

  if (
    !Number.isFinite(Number(data.credit)) ||
    Number(data.credit) < 0.5 ||
    Number(data.credit) > 10
  ) {
    return "Course credit must be between 0.5 and 10.";
  }

  if (
    data.contactHours !== undefined &&
    (
      !Number.isFinite(Number(data.contactHours)) ||
      Number(data.contactHours) < 0
    )
  ) {
    return "Invalid contact hours.";
  }

  if (!/^\d{4}-\d{4}$/.test(String(data.batch).trim())) {
    return "Batch must follow YYYY-YYYY format.";
  }

  const [startYear, endYear] = String(data.batch)
    .trim()
    .split("-")
    .map(Number);

  if (
    startYear < 2000 ||
    startYear > 2100 ||
    endYear !== startYear + 1
  ) {
    return "Invalid academic batch.";
  }

  if (
    data.targetDepartments !== undefined &&
    !Array.isArray(data.targetDepartments)
  ) {
    return "Target departments must be an array.";
  }

  return null;
};

// ========================================
// VALIDATE ACTIVE DEPARTMENT
// ========================================

const findActiveDepartment = async (departmentCode) => {
  return Department.findOne({
    departmentCode: normalizeDepartment(departmentCode),
    isActive: true
  }).select("_id departmentCode departmentName isActive");
};

// ========================================
// VALIDATE ALL TARGET DEPARTMENTS
// ========================================

const validateTargetDepartments = async ({
  department,
  targetDepartments,
  batch
}) => {
  const primaryDepartment =
    normalizeDepartment(department);

  const targets = normalizeDepartments(targetDepartments);

  if (!primaryDepartment) {
    return {
      valid: false,
      message: "Course department is required."
    };
  }

  if (!targets.length) {
    return {
      valid: false,
      message: "At least one target department is required."
    };
  }

  if (!targets.includes(primaryDepartment)) {
    return {
      valid: false,
      message:
        "Course department must be included in target departments."
    };
  }

  // Find all active target departments
  const departments = await Department.find({
    departmentCode: {
      $in: targets
    },
    isActive: true
  })
    .select("_id departmentCode departmentName")
    .lean();

  const activeCodes = new Set(
    departments.map((item) => item.departmentCode)
  );

  const inactiveDepartments = targets.filter(
    (code) => !activeCodes.has(code)
  );

  if (inactiveDepartments.length) {
    return {
      valid: false,
      message:
        `These departments are missing or inactive: ${inactiveDepartments.join(", ")}`
    };
  }

  // Every target department must have this active batch
  const batchChecks = await Promise.all(
    departments.map((departmentItem) =>
      AcademicBatch.exists({
        department: departmentItem._id,
        batchCode: String(batch).trim(),
        isActive: true
      })
    )
  );

  if (batchChecks.some((exists) => !exists)) {
    return {
      valid: false,
      message:
        "The selected batch must be active for every target department."
    };
  }

  return {
    valid: true,
    departments
  };
};

// ========================================
// VALIDATE CURRICULUM
// ========================================

const validateCurriculum = async ({
  curriculumId,
  batch,
  year
}) => {
  // No curriculum selected
  if (!curriculumId) {
    return {
      valid: true,
      curriculum: null
    };
  }

  // Validate curriculum ID
  if (!isValidObjectId(String(curriculumId))) {
    return {
      valid: false,
      message: "Invalid curriculum ID."
    };
  }

  // Find active curriculum and populate references
  const curriculum = await Curriculum.findOne({
    _id: curriculumId,
    isActive: true
  })
    .populate(
      "department",
      "departmentCode departmentName isActive"
    )
    .populate(
      "effectiveFromBatch",
      "batchCode startYear endYear department isActive"
    );

  if (!curriculum) {
    return {
      valid: false,
      message: "Active curriculum not found."
    };
  }

  // Validate curriculum department
  if (
    !curriculum.department ||
    !curriculum.department.isActive
  ) {
    return {
      valid: false,
      message: "Curriculum department is inactive."
    };
  }

  // Validate effective batch reference
  const effectiveBatch = curriculum.effectiveFromBatch;

  if (
    !effectiveBatch ||
    !effectiveBatch.isActive
  ) {
    return {
      valid: false,
      message:
        "Curriculum effective batch is missing or inactive."
    };
  }

  // Effective batch must belong to curriculum department
  if (
    String(effectiveBatch.department) !==
    String(curriculum.department._id)
  ) {
    return {
      valid: false,
      message:
        "Curriculum effective batch does not belong to its department."
    };
  }

  // Validate selected batch
  const selectedBatch = await AcademicBatch.findOne({
    batchCode: String(batch).trim(),
    department: curriculum.department._id,
    isActive: true
  });

  if (!selectedBatch) {
    return {
      valid: false,
      message:
        "Selected batch does not belong to the curriculum department or is inactive."
    };
  }

  // Selected batch cannot be older than effective batch
  if (
    selectedBatch.startYear < effectiveBatch.startYear
  ) {
    return {
      valid: false,
      message:
        "This curriculum is not applicable to the selected batch."
    };
  }

  return {
    valid: true,
    curriculum,
    departmentCode: curriculum.department.departmentCode,
    effectiveBatch,
    selectedBatch
  };
};
// ========================================
// VALIDATE TEACHER
// ========================================

const validateTeacher = async ({
  teacherId,
  targetDepartments
}) => {
  if (!teacherId) {
    return {
      valid: true,
      teacher: null
    };
  }

  if (!isValidObjectId(String(teacherId))) {
    return {
      valid: false,
      message: "Invalid teacher ID."
    };
  }

  const teacher = await Teacher.findOne({
    _id: teacherId,
    isActive: true
  }).select("_id teacherId fullName email department");

  if (!teacher) {
    return {
      valid: false,
      message: "Active teacher not found."
    };
  }

  const targets = normalizeDepartments(targetDepartments);

  if (
    !teacher.department ||
    !targets.includes(normalizeDepartment(teacher.department))
  ) {
    return {
      valid: false,
      message:
        "Teacher must belong to one of the course target departments."
    };
  }

  return {
    valid: true,
    teacher
  };
};

// ========================================
// VALIDATE COMPLETE COURSE REFERENCES
// Used when activating a course
// ========================================

const validateCourseReferences = async (course) => {
  const targets = normalizeDepartments(
    course.targetDepartments?.length
      ? course.targetDepartments
      : [course.department]
  );

  const departmentResult = await validateTargetDepartments({
    department: course.department,
    targetDepartments: targets,
    batch: course.batch
  });

  if (!departmentResult.valid) {
    return departmentResult;
  }

  if (course.curriculum) {
    const curriculumResult = await validateCurriculum({
      curriculumId: String(course.curriculum),
      batch: course.batch,
      year: course.year
    });

    if (!curriculumResult.valid) {
      return curriculumResult;
    }

    if (
      curriculumResult.departmentCode !==
      normalizeDepartment(course.department)
    ) {
      return {
        valid: false,
        message:
          "Course department does not match its curriculum department."
      };
    }
  }

  if (course.teacher) {
    const teacherResult = await validateTeacher({
      teacherId: String(course.teacher),
      targetDepartments: targets
    });

    if (!teacherResult.valid) {
      return teacherResult;
    }
  }

  return {
    valid: true
  };
};

// ========================================
// CHECK COURSE HISTORY
// ========================================

const hasCourseHistory = async (courseId) => {
  const [hasEnrollment, hasClassSession] = await Promise.all([
    Enrollment.exists({
      course: courseId
    }),

    ClassSession.exists({
      course: courseId
    })
  ]);

  return Boolean(hasEnrollment || hasClassSession);
};

// ========================================
// POPULATE COURSE
// ========================================

const populateCourse = (query) => {
  return query
    .populate("teacher", "teacherId fullName email department")
    .populate(
      "curriculum",
      "curriculumCode curriculumName version effectiveFromBatch"
    );
};

// ========================================
// CHECK CATALOG
// ========================================

const checkCatalogAvailability = (res) => {
  if (!catalogIsValid()) {
    res.status(500).json({
      success: false,
      message:
        "Course catalog data is not configured correctly."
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
          normalizeDepartment(course.department) ===
          normalizeDepartment(department)
      );
    }

    if (year) {
      if (
        !Number.isInteger(Number(year)) ||
        Number(year) < 1 ||
        Number(year) > 4
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid academic year."
        });
      }

      courses = courses.filter(
        (course) =>
          Number(course.year) === Number(year)
      );
    }

    if (semester) {
      courses = courses.filter(
        (course) =>
          normalizeSemester(course.semester) ===
          normalizeSemester(semester)
      );
    }

    if (search && search.trim()) {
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
    return handleServerError(
      error,
      res,
      "Failed to retrieve course catalog."
    );
  }
};

// ========================================
// 2. CREATE COURSE
// POST /api/courses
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
      teacher,
      curriculum,
      targetDepartments,
      description
    } = req.body;

    const validationError =
      validateCourseFields(req.body);

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError
      });
    }

    const normalizedCode =
      String(courseCode).trim().toUpperCase();

    const normalizedSemester =
      normalizeSemester(semester);

    let courseData = {};

    // ====================================
    // DYNAMIC CURRICULUM COURSE
    // ====================================

    if (curriculum) {
      const result = await validateCurriculum({
        curriculumId: curriculum,
        batch,
        year
      });

      if (!result.valid) {
        return res.status(400).json({
          success: false,
          message: result.message
        });
      }

      const curriculumDepartment =
        result.departmentCode;

      const selectedDepartment = department
        ? normalizeDepartment(department)
        : curriculumDepartment;

      // Curriculum department cannot be overridden
      if (selectedDepartment !== curriculumDepartment) {
        return res.status(400).json({
          success: false,
          message:
            "Course department must match the curriculum department."
        });
      }

      const selectedTargets =
        targetDepartments !== undefined
          ? normalizeDepartments(targetDepartments)
          : [curriculumDepartment];

      const targetResult = await validateTargetDepartments({
        department: curriculumDepartment,
        targetDepartments: selectedTargets,
        batch
      });

      if (!targetResult.valid) {
        return res.status(400).json({
          success: false,
          message: targetResult.message
        });
      }

      courseData = {
        curriculum: result.curriculum._id,
        courseCode: normalizedCode,
        courseName: String(courseName).trim(),
        department: curriculumDepartment,
        targetDepartments: selectedTargets,
        year: Number(year),
        semester: normalizedSemester,
        credit: Number(credit),
        contactHours: Number(contactHours ?? 0),
        courseType: courseType || "Theory",
        batch: String(batch).trim(),
        session: String(session).trim(),
        teacher: teacher || null,
        description: description || "",
        isActive: true
      };

    } else {
      // ==================================
      // STATIC OFFICIAL ICT CATALOG COURSE
      // ==================================

      if (!checkCatalogAvailability(res)) return;

      const syllabusCourse = findCatalogCourse({
        courseCode: normalizedCode,
        year,
        semester: normalizedSemester
      });

      if (!syllabusCourse) {
        return res.status(400).json({
          success: false,
          message:
            "Course not found in official CSTU syllabus. Select a curriculum for dynamic courses."
        });
      }

      const syllabusDepartment =
        normalizeDepartment(syllabusCourse.department);

      if (
        department &&
        normalizeDepartment(department) !== syllabusDepartment
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Static catalog courses cannot be assigned to another department."
        });
      }

      const selectedTargets =
        normalizeDepartments(
          syllabusCourse.targetDepartments?.length
            ? syllabusCourse.targetDepartments
            : [syllabusDepartment]
        );

      const targetResult = await validateTargetDepartments({
        department: syllabusDepartment,
        targetDepartments: selectedTargets,
        batch
      });

      if (!targetResult.valid) {
        return res.status(400).json({
          success: false,
          message: targetResult.message
        });
      }

      courseData = {
        curriculum: null,
        courseCode: syllabusCourse.courseCode,
        courseName: syllabusCourse.courseName,
        department: syllabusDepartment,
        targetDepartments: selectedTargets,
        year: Number(syllabusCourse.year),
        semester: normalizeSemester(syllabusCourse.semester),
        credit: Number(syllabusCourse.credit),
        contactHours: Number(syllabusCourse.contactHours || 0),
        courseType: syllabusCourse.courseType || "Theory",
        batch: String(batch).trim(),
        session: String(session).trim(),
        teacher: teacher || null,
        description: description || "",
        isActive: true
      };
    }

    // ====================================
    // TEACHER VALIDATION
    // ====================================

    const teacherResult = await validateTeacher({
      teacherId: teacher,
      targetDepartments: courseData.targetDepartments
    });

    if (!teacherResult.valid) {
      return res.status(400).json({
        success: false,
        message: teacherResult.message
      });
    }

    // ====================================
    // DUPLICATE CHECK
    // ====================================

    const duplicate = await Course.exists({
      courseCode: courseData.courseCode,
      year: courseData.year,
      semester: courseData.semester,
      batch: courseData.batch,
      session: courseData.session
    });

    if (duplicate) {
      return res.status(409).json({
        success: false,
        message:
          "This course already exists for this batch and semester."
      });
    }

    const course = await Course.create(courseData);

    const populatedCourse = await populateCourse(
      Course.findById(course._id)
    ).lean();

    return res.status(201).json({
      success: true,
      message: "Course created successfully.",
      course: populatedCourse
    });

  } catch (error) {
    return handleServerError(
      error,
      res,
      "Failed to create course."
    );
  }
};

// ========================================
// 3. GET ALL COURSES
// GET /api/courses
// ========================================

export const getCourses = async (req, res) => {
  try {
    const { page, limit, skip } =
      getPagination(req.query);

    const {
      search,
      department,
      targetDepartment,
      semester,
      batch,
      session,
      teacher,
      isActive,
      year,
      curriculum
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
      filter.department = normalizeDepartment(department);
    }

    if (targetDepartment) {
      filter.targetDepartments =
        normalizeDepartment(targetDepartment);
    }

    if (semester) {
      const normalized = normalizeSemester(semester);

      if (
        !["1st Semester", "2nd Semester"].includes(normalized)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid semester."
        });
      }

      filter.semester = normalized;
    }

    if (year) {
      if (
        !Number.isInteger(Number(year)) ||
        Number(year) < 1 ||
        Number(year) > 4
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid academic year."
        });
      }

      filter.year = Number(year);
    }

    if (batch) {
      filter.batch = batch.trim();
    }

    if (session) {
      filter.session = session.trim();
    }

    if (curriculum) {
      if (!isValidObjectId(curriculum)) {
        return res.status(400).json({
          success: false,
          message: "Invalid curriculum ID."
        });
      }

      filter.curriculum = curriculum;
    }

    if (teacher) {
      if (!isValidObjectId(teacher)) {
        return res.status(400).json({
          success: false,
          message: "Invalid teacher ID."
        });
      }

      filter.teacher = teacher;
    }

    if (isActive === "true") {
      filter.isActive = true;
    } else if (isActive === "false") {
      filter.isActive = false;
    } else if (
      isActive !== undefined &&
      isActive !== ""
    ) {
      return res.status(400).json({
        success: false,
        message: "isActive must be true or false."
      });
    }

    const [courses, total] = await Promise.all([
      populateCourse(
        Course.find(filter)
          .sort({
            year: 1,
            semester: 1,
            courseCode: 1
          })
          .skip(skip)
          .limit(limit)
      ).lean(),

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
    return handleServerError(
      error,
      res,
      "Failed to retrieve courses."
    );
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
        message: "Invalid course ID."
      });
    }

    const course = await populateCourse(
      Course.findById(id)
    ).lean();

    if (!course) {
      return res.status(404).json({
        success: false,
        message: "Course not found."
      });
    }

    return res.status(200).json({
      success: true,
      course
    });

  } catch (error) {
    return handleServerError(
      error,
      res,
      "Failed to retrieve course."
    );
  }
};

// ========================================
// 5. UPDATE COURSE
// PUT /api/courses/:id
// ========================================

export const updateCourse = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid course ID."
      });
    }

    const course = await Course.findById(id);

    if (!course) {
      return res.status(404).json({
        success: false,
        message: "Course not found."
      });
    }

    const body = req.body;

    const selectedCurriculum =
      body.curriculum !== undefined
        ? body.curriculum
        : course.curriculum
          ? String(course.curriculum)
          : null;

    const newBatch =
      String(body.batch ?? course.batch).trim();

    const newSession =
      String(body.session ?? course.session).trim();

    const newYear =
      Number(body.year ?? course.year);

    const newSemester =
      normalizeSemester(body.semester ?? course.semester);

    const newCode =
      String(body.courseCode ?? course.courseCode)
        .trim()
        .toUpperCase();

    let updatedData = {};

    // ====================================
    // DYNAMIC CURRICULUM COURSE
    // ====================================

    if (selectedCurriculum) {
      const result = await validateCurriculum({
        curriculumId: String(selectedCurriculum),
        batch: newBatch,
        year: newYear
      });

      if (!result.valid) {
        return res.status(400).json({
          success: false,
          message: result.message
        });
      }

      const selectedDepartment =
        body.department !== undefined
          ? normalizeDepartment(body.department)
          : normalizeDepartment(course.department);

      if (
        selectedDepartment !== result.departmentCode
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Course department must match the curriculum department."
        });
      }

      const selectedTargets =
        body.targetDepartments !== undefined
          ? normalizeDepartments(body.targetDepartments)
          : normalizeDepartments(
              course.targetDepartments?.length
                ? course.targetDepartments
                : [course.department]
            );

      const targetResult = await validateTargetDepartments({
        department: result.departmentCode,
        targetDepartments: selectedTargets,
        batch: newBatch
      });

      if (!targetResult.valid) {
        return res.status(400).json({
          success: false,
          message: targetResult.message
        });
      }

      updatedData = {
        curriculum: result.curriculum._id,
        courseCode: newCode,
        courseName:
          body.courseName ?? course.courseName,
        department: result.departmentCode,
        targetDepartments: selectedTargets,
        year: newYear,
        semester: newSemester,
        credit: Number(body.credit ?? course.credit),
        contactHours: Number(
          body.contactHours ?? course.contactHours
        ),
        courseType:
          body.courseType ?? course.courseType,
        batch: newBatch,
        session: newSession,
        description:
          body.description ?? course.description
      };

    } else {
      // ==================================
      // STATIC ICT CATALOG COURSE
      // ==================================

      if (!checkCatalogAvailability(res)) return;

      const syllabusCourse = findCatalogCourse({
        courseCode: newCode,
        year: newYear,
        semester: newSemester
      });

      if (!syllabusCourse) {
        return res.status(400).json({
          success: false,
          message:
            "Course not found in official CSTU syllabus."
        });
      }

      const syllabusDepartment =
        normalizeDepartment(syllabusCourse.department);

      if (
        body.department !== undefined &&
        normalizeDepartment(body.department) !== syllabusDepartment
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Static catalog course department cannot be changed."
        });
      }

      const selectedTargets =
        normalizeDepartments(
          syllabusCourse.targetDepartments?.length
            ? syllabusCourse.targetDepartments
            : [syllabusDepartment]
        );

      const targetResult = await validateTargetDepartments({
        department: syllabusDepartment,
        targetDepartments: selectedTargets,
        batch: newBatch
      });

      if (!targetResult.valid) {
        return res.status(400).json({
          success: false,
          message: targetResult.message
        });
      }

      updatedData = {
        curriculum: null,
        courseCode: syllabusCourse.courseCode,
        courseName: syllabusCourse.courseName,
        department: syllabusDepartment,
        targetDepartments: selectedTargets,
        year: Number(syllabusCourse.year),
        semester: normalizeSemester(syllabusCourse.semester),
        credit: Number(syllabusCourse.credit),
        contactHours: Number(syllabusCourse.contactHours || 0),
        courseType: syllabusCourse.courseType || "Theory",
        batch: newBatch,
        session: newSession,
        description:
          body.description ?? course.description
      };
    }

    // ====================================
    // VALIDATE TEACHER
    // ====================================

    const teacherId =
      body.teacher !== undefined
        ? body.teacher
          ? String(body.teacher)
          : null
        : course.teacher
          ? String(course.teacher)
          : null;

    const teacherResult = await validateTeacher({
      teacherId,
      targetDepartments: updatedData.targetDepartments
    });

    if (!teacherResult.valid) {
      return res.status(400).json({
        success: false,
        message: teacherResult.message
      });
    }

    updatedData.teacher = teacherId;

    // ====================================
    // VALIDATE FINAL DATA
    // ====================================

    const finalValidation =
      validateCourseFields(updatedData);

    if (finalValidation) {
      return res.status(400).json({
        success: false,
        message: finalValidation
      });
    }

    // ====================================
    // PROTECT HISTORICAL COURSE IDENTITY
    // ====================================

    const identityFields = [
      "courseCode",
      "department",
      "year",
      "semester",
      "batch",
      "session",
      "curriculum"
    ];

    const identityChanged = identityFields.some((field) => {
      const oldValue =
        field === "curriculum"
          ? String(course.curriculum || "")
          : String(course[field] ?? "");

      const newValue =
        field === "curriculum"
          ? String(updatedData.curriculum || "")
          : String(updatedData[field] ?? "");

      return oldValue !== newValue;
    });

    const oldTargets = normalizeDepartments(
      course.targetDepartments?.length
        ? course.targetDepartments
        : [course.department]
    ).sort();

    const newTargets = normalizeDepartments(
      updatedData.targetDepartments
    ).sort();

    const targetsChanged =
      JSON.stringify(oldTargets) !== JSON.stringify(newTargets);

    if (identityChanged || targetsChanged) {
      const hasHistory = await hasCourseHistory(course._id);

      if (hasHistory) {
        return res.status(409).json({
          success: false,
          message:
            "This course has enrollment or class-session history. Its academic identity cannot be changed. Create a new course and keep the old course for historical records."
        });
      }
    }

    // ====================================
    // DUPLICATE CHECK
    // ====================================

    const duplicate = await Course.exists({
      _id: {
        $ne: course._id
      },
      courseCode: updatedData.courseCode,
      year: updatedData.year,
      semester: updatedData.semester,
      batch: updatedData.batch,
      session: updatedData.session
    });

    if (duplicate) {
      return res.status(409).json({
        success: false,
        message:
          "This course already exists for this batch and semester."
      });
    }

    Object.assign(course, updatedData);

    await course.save();

    const updatedCourse = await populateCourse(
      Course.findById(course._id)
    ).lean();

    return res.status(200).json({
      success: true,
      message: "Course updated successfully.",
      course: updatedCourse
    });

  } catch (error) {
    return handleServerError(
      error,
      res,
      "Failed to update course."
    );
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
        message: "Invalid course ID."
      });
    }

    const course = await Course.findById(id);

    if (!course) {
      return res.status(404).json({
        success: false,
        message: "Course not found."
      });
    }

    course.isActive = false;

    await course.save();

    return res.status(200).json({
      success: true,
      message:
        "Course deactivated successfully. Historical enrollments and attendance have been preserved.",
      course
    });

  } catch (error) {
    return handleServerError(
      error,
      res,
      "Failed to deactivate course."
    );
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
        message: "Invalid course ID."
      });
    }

    const course = await Course.findById(id);

    if (!course) {
      return res.status(404).json({
        success: false,
        message: "Course not found."
      });
    }

    const validation =
      await validateCourseReferences(course);

    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        message:
          `Course cannot be activated: ${validation.message}`
      });
    }

    course.isActive = true;

    await course.save();

    return res.status(200).json({
      success: true,
      message: "Course activated successfully.",
      course
    });

  } catch (error) {
    return handleServerError(
      error,
      res,
      "Failed to activate course."
    );
  }
};

// ========================================
// 8. DELETE COURSE
// SOFT DELETE ONLY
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
      departmentStats,
      curriculumStats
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
      ]),

      Course.aggregate([
        {
          $match: {
            isActive: true,
            curriculum: {
              $ne: null
            }
          }
        },
        {
          $group: {
            _id: "$curriculum",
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

      departmentStats,
      curriculumStats
    });

  } catch (error) {
    return handleServerError(
      error,
      res,
      "Failed to retrieve course statistics."
    );
  }
};