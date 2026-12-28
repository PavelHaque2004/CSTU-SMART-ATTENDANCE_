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

const getAcademicInfo = (semester) => {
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

  return {
    semesterNumber,
    year: Math.ceil(semesterNumber / 2),
    courseSemester:
      semesterNumber % 2 === 0
        ? "2nd Semester"
        : "1st Semester"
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

    const academicInfo = getAcademicInfo(student.semester);

    if (!academicInfo) {
      return res.status(400).json({
        success: false,
        message: "Invalid student semester."
      });
    }

    if (Number(student.year) !== academicInfo.year) {
      return res.status(400).json({
        success: false,
        message: "Student academic year does not match semester."
      });
    }

    // Verify course belongs to student's current academic semester
    if (
      course.department !== student.department ||
      course.batch !== student.batch ||
      course.session !== student.session ||
      Number(course.year) !== academicInfo.year ||
      course.semester !== academicInfo.courseSemester
    ) {
      return res.status(400).json({
        success: false,
        message: "This course does not belong to the student's current semester."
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

      // Reactivate without changing original enrollment date
      existing.isActive = true;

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
      isActive: true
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
// ADMIN ONLY
// ========================================

export const bulkEnrollStudents = async (req, res) => {
  try {
    const { studentIds, courseId } = req.body;

    if (!courseId || !isValidObjectId(courseId)) {
      return res.status(400).json({
        success: false,
        message: "A valid course ID is required."
      });
    }

    if (!Array.isArray(studentIds) || studentIds.length === 0) {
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
      ...new Set(studentIds.map(id => id.toString()))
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
      isActive: true,
      department: course.department,
      batch: course.batch,
      session: course.session,
      year: course.year,
      semester:
        course.semester === "1st Semester"
          ? { $in: ["1st Semester", "3rd Semester", "5th Semester", "7th Semester"] }
          : { $in: ["2nd Semester", "4th Semester", "6th Semester", "8th Semester"] }
    }).select("_id semester year").lean();

    const validStudents = students.filter((student) => {
      const academicInfo = getAcademicInfo(student.semester);

      return (
        academicInfo &&
        academicInfo.year === Number(course.year) &&
        academicInfo.courseSemester === course.semester &&
        Number(student.year) === academicInfo.year
      );
    });

    const validIds = validStudents.map(
      student => student._id
    );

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
      message: "Bulk enrollment completed successfully.",
      requested: studentIds.length,
      uniqueRequested: uniqueStudentIds.length,
      eligibleStudents: validIds.length,
      skippedStudents: uniqueStudentIds.length - validIds.length,
      inserted: result?.upsertedCount || 0,
      modified: result?.modifiedCount || 0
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

    const { page, limit, skip } = getPagination(req.query);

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
          select: "studentId fullName email department batch year semester session isActive",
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

    const students = enrollments
      .filter(item => item.student)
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
    const { page, limit, skip } = getPagination(req.query);

    const filter = {
      isActive: true
    };

    const [enrollments, total] = await Promise.all([
      Enrollment.find(filter)
        .select("student course enrollmentDate createdAt")
        .populate({
          path: "student",
          select: "studentId fullName email department batch year semester session",
          match: {
            isActive: true
          }
        })
        .populate({
          path: "course",
          select: "courseCode courseName department year semester batch session credit isActive",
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
        "_id studentId fullName department batch year semester session"
      )
      .lean();

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Active student profile not found."
      });
    }

    const academicInfo = getAcademicInfo(student.semester);

    if (!academicInfo) {
      return res.status(400).json({
        success: false,
        message: "Invalid student semester."
      });
    }

    if (Number(student.year) !== academicInfo.year) {
      return res.status(400).json({
        success: false,
        message: "Student year does not match semester."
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
          department: student.department,
          batch: student.batch,
          session: student.session,
          year: academicInfo.year,
          semester: academicInfo.courseSemester,
          isActive: true
        },
        select:
          "courseCode courseName department year semester batch session credit contactHours courseType teacher",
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
        batch: student.batch,
        year: academicInfo.year,
        semester: student.semester,
        session: student.session
      },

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