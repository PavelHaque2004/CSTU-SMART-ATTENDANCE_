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
  const page = Math.max(
    1,
    parseInt(query.page, 10) || 1
  );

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


// ========================================
// STUDENT ACADEMIC INFORMATION
// ========================================

const getStudentAcademicInfo = (student) => {
  let year;
  let courseSemester;

  // New academic structure
  if (
    student.academicSemester === "1st Semester" ||
    student.academicSemester === "2nd Semester"
  ) {
    year = Number(student.year);

    courseSemester = student.academicSemester;
  }

  // Legacy academic structure
  else {
    const semesterNumber = Number(
      String(student.semester).match(/^\d+/)?.[0]
    );

    if (
      !Number.isInteger(semesterNumber) ||
      semesterNumber < 1 ||
      semesterNumber > 8
    ) {
      return null;
    }

    year = Math.ceil(semesterNumber / 2);

    courseSemester =
      semesterNumber % 2 === 0
        ? "2nd Semester"
        : "1st Semester";
  }

  if (
    !Number.isInteger(year) ||
    year < 1 ||
    year > 4 ||
    Number(student.year) !== year
  ) {
    return null;
  }

  return {
    year,
    courseSemester
  };
};


// ========================================
// CURRENT BATCH HELPER
// ========================================

const getCurrentBatch = (student) => {
  return student.currentBatch || student.batch;
};


// ========================================
// COURSE DEPARTMENT ELIGIBILITY
// ========================================

const isDepartmentEligible = (course, department) => {
  const targetDepartments =
    course.targetDepartments?.length > 0
      ? course.targetDepartments
      : [course.department];

  return targetDepartments.some(
    item =>
      String(item).toUpperCase() ===
      String(department).toUpperCase()
  );
};


// ========================================
// COURSE ELIGIBILITY
// ========================================

const isStudentEligibleForCourse = (student, course) => {
  const academicInfo = getStudentAcademicInfo(student);

  if (!academicInfo) {
    return false;
  }

  const currentBatch = getCurrentBatch(student);

  return (
    student.isActive === true &&
    course.isActive === true &&

    isDepartmentEligible(course, student.department) &&

    String(course.batch) === String(currentBatch) &&

    Number(course.year) === academicInfo.year &&

    course.semester === academicInfo.courseSemester
  );
};


// ========================================
// DUPLICATE ERROR
// ========================================

const handleDuplicateError = (error, res) => {
  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message:
        "This student is already enrolled in this course."
    });
  }

  return null;
};


// ========================================
// 1. ENROLL ONE STUDENT
// ADMIN ONLY
// ========================================

export const enrollStudent = async (req, res) => {
  try {
    const { studentId, courseId } = req.body;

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

    const [student, course] = await Promise.all([
      Student.findOne({
        _id: studentId,
        isActive: true
      }).lean(),

      Course.findOne({
        _id: courseId,
        isActive: true
      }).lean()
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

    if (!isStudentEligibleForCourse(student, course)) {
      return res.status(400).json({
        success: false,
        message:
          "This course does not belong to the student's current academic batch, year, semester or department.",
        studentAcademicInfo: {
          department: student.department,
          admissionSession:
            student.admissionSession || student.session,
          currentBatch: getCurrentBatch(student),
          ...getStudentAcademicInfo(student)
        },
        courseAcademicInfo: {
          department: course.department,
          targetDepartments: course.targetDepartments,
          batch: course.batch,
          year: course.year,
          semester: course.semester
        }
      });
    }

    // ====================================
    // CHECK EXISTING ENROLLMENT
    // ====================================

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

      // Reactivate old enrollment
      existing.isActive = true;

      await existing.save();

      return res.status(200).json({
        success: true,
        message:
          "Previous enrollment reactivated successfully.",
        enrollment: existing
      });
    }

    // ====================================
    // CREATE NEW ENROLLMENT
    // ====================================

    const enrollment = await Enrollment.create({
      student: studentId,
      course: courseId,
      isActive: true
    });

    return res.status(201).json({
      success: true,
      message: "Student enrolled successfully.",
      enrollment
    });

  } catch (error) {
    console.error("Enroll Student Error:", error);

    const duplicateResponse =
      handleDuplicateError(error, res);

    if (duplicateResponse) return duplicateResponse;

    return res.status(500).json({
      success: false,
      message: "Failed to enroll student."
    });
  }
};


// ========================================
// 2. BULK ENROLL STUDENTS
// ADMIN ONLY
// ========================================

export const bulkEnrollStudents = async (req, res) => {
  try {
    const { studentIds, courseId } = req.body;

    if (
      !courseId ||
      !isValidObjectId(courseId)
    ) {
      return res.status(400).json({
        success: false,
        message: "A valid course ID is required."
      });
    }

    if (
      !Array.isArray(studentIds) ||
      studentIds.length === 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Student IDs are required."
      });
    }

    if (studentIds.length > 1000) {
      return res.status(400).json({
        success: false,
        message: "Maximum 1000 students per request."
      });
    }

    const invalidIds = studentIds.filter(
      id => !isValidObjectId(id)
    );

    if (invalidIds.length > 0) {
      return res.status(400).json({
        success: false,
        message: "One or more student IDs are invalid."
      });
    }

    const uniqueStudentIds = [
      ...new Set(
        studentIds.map(id => id.toString())
      )
    ];

    const course = await Course.findOne({
      _id: courseId,
      isActive: true
    }).lean();

    if (!course) {
      return res.status(404).json({
        success: false,
        message: "Active course not found."
      });
    }

    const students = await Student.find({
      _id: {
        $in: uniqueStudentIds
      },
      isActive: true
    }).lean();

    const validStudents = students.filter(
      student =>
        isStudentEligibleForCourse(student, course)
    );

    const validIds = validStudents.map(
      student => student._id
    );

    // ====================================
    // BULK ENROLLMENT OPERATIONS
    // ====================================

    const operations = validIds.map(studentId => ({
      updateOne: {
        filter: {
          student: studentId,
          course: courseId
        },

        update: {
          $set: {
            isActive: true
          },

          $setOnInsert: {
            enrollmentDate: new Date()
          }
        },

        upsert: true
      }
    }));

    let result = null;

    if (operations.length > 0) {
      result = await Enrollment.bulkWrite(
        operations,
        { ordered: false }
      );
    }

    return res.status(200).json({
      success: true,
      message:
        "Bulk enrollment completed successfully.",

      requested: studentIds.length,

      uniqueRequested: uniqueStudentIds.length,

      eligibleStudents: validIds.length,

      skippedStudents:
        uniqueStudentIds.length - validIds.length,

      inserted: result?.upsertedCount || 0,

      modified: result?.modifiedCount || 0
    });

  } catch (error) {
    console.error("Bulk Enrollment Error:", error);

    const duplicateResponse =
      handleDuplicateError(error, res);

    if (duplicateResponse) return duplicateResponse;

    return res.status(500).json({
      success: false,
      message: "Bulk enrollment failed."
    });
  }
};


// ========================================
// 3. GET STUDENTS OF A COURSE
// ADMIN / TEACHER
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

    const { page, limit, skip } =
      getPagination(req.query);

    const course = await Course.findOne({
      _id: courseId,
      isActive: true
    }).lean();

    if (!course) {
      return res.status(404).json({
        success: false,
        message: "Active course not found."
      });
    }

    const filter = {
      course: courseId,
      isActive: true
    };

    const [enrollments, total] = await Promise.all([
      Enrollment.find(filter)
        .select("student course enrollmentDate createdAt")
        .populate({
          path: "student",
          select:
            "studentId fullName email department batch currentBatch year semester academicSemester session admissionSession academicStatus isActive",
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

    // Keep only students currently eligible for this course
    const students = enrollments
      .filter(item => {
        return (
          item.student &&
          isStudentEligibleForCourse(
            item.student,
            course
          )
        );
      })
      .map(item => item.student);

    return res.status(200).json({
      success: true,

      total: students.length,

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
// 4. GET ALL ACTIVE ENROLLMENTS
// ADMIN ONLY
// ========================================

export const getEnrollments = async (req, res) => {
  try {
    const { page, limit, skip } =
      getPagination(req.query);

    const filter = {
      isActive: true
    };

    const [enrollments, total] = await Promise.all([
      Enrollment.find(filter)
        .select("student course enrollmentDate createdAt")
        .populate({
          path: "student",
          select:
            "studentId fullName email department batch currentBatch year semester academicSemester session admissionSession academicStatus",
          match: {
            isActive: true
          }
        })
        .populate({
          path: "course",
          select:
            "courseCode courseName department targetDepartments year semester batch session credit isActive",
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
      item => {
        return (
          item.student &&
          item.course &&
          isStudentEligibleForCourse(
            item.student,
            item.course
          )
        );
      }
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
// 5. REMOVE ENROLLMENT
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
// 6. STUDENT'S OWN CURRENT COURSES
// STUDENT ONLY
// ========================================

export const getMyEnrolledCourses = async (req, res) => {
  try {
    const student = await Student.findOne({
      user: req.user._id,
      isActive: true
    })
      .select(
        "_id studentId fullName department batch currentBatch year semester academicSemester session admissionSession academicStatus"
      )
      .lean();

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Active student profile not found."
      });
    }

    const academicInfo =
      getStudentAcademicInfo(student);

    if (!academicInfo) {
      return res.status(400).json({
        success: false,
        message:
          "Student academic year or semester is invalid."
      });
    }

    const currentBatch = getCurrentBatch(student);

    const enrollments = await Enrollment.find({
      student: student._id,
      isActive: true
    })
      .select("course enrollmentDate")
      .populate({
        path: "course",

        match: {
          batch: currentBatch,

          year: academicInfo.year,

          semester: academicInfo.courseSemester,

          isActive: true
        },

        select:
          "courseCode courseName department targetDepartments year semester batch session credit contactHours courseType teacher",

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
      .filter(item => {
        return (
          item.course &&
          isDepartmentEligible(
            item.course,
            student.department
          )
        );
      })
      .map(item => ({
        ...item.course,
        enrollmentDate: item.enrollmentDate
      }));

    return res.status(200).json({
      success: true,

      student: {
        studentId: student.studentId,

        fullName: student.fullName,

        department: student.department,

        admissionSession:
          student.admissionSession || student.session,

        currentBatch,

        year: academicInfo.year,

        semester: academicInfo.courseSemester,

        academicStatus:
          student.academicStatus || "Active"
      },

      total: courses.length,

      courses
    });

  } catch (error) {
    console.error(
      "Get My Enrolled Courses Error:",
      error
    );

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve enrolled courses."
    });
  }
};