
import mongoose from "mongoose";

import Student from "../models/Student.js";
import Course from "../models/Course.js";
import Enrollment from "../models/Enrollment.js";

// ========================================
// AUTOMATIC STUDENT COURSE ENROLLMENT
// ========================================

const autoEnrollStudent = async (studentId) => {
  try {
    // =====================================
    // 1. VALIDATE STUDENT ID
    // =====================================

    if (
      !studentId ||
      !mongoose.isValidObjectId(studentId)
    ) {
      throw new Error("Invalid Student ID");
    }

    // =====================================
    // 2. FIND STUDENT
    // =====================================

    const student = await Student.findById(studentId);

    if (!student) {
      throw new Error("Student profile not found");
    }

    // =====================================
    // 3. GET CURRENT ACADEMIC INFORMATION
    // =====================================

    const studentDepartment = String(
      student.department || ""
    ).trim().toUpperCase();

    // Current Batch determines course eligibility.
    // Original Admission Session is preserved.

    const currentBatch = String(
      student.currentBatch || student.batch || ""
    ).trim();

    const admissionSession = String(
      student.admissionSession || student.session || ""
    ).trim();

    if (!studentDepartment) {
      throw new Error("Student department is missing");
    }

    if (!currentBatch) {
      throw new Error("Student current batch is missing");
    }

    if (!admissionSession) {
      throw new Error("Original admission session is missing");
    }

    // =====================================
    // 4. VALIDATE ACADEMIC STATUS
    // =====================================

    const academicStatus =
      student.academicStatus || "Active";

    const allowedStatuses = [
      "Active",
      "Repeating",
      "Rejoining"
    ];

    if (!allowedStatuses.includes(academicStatus)) {
      throw new Error(
        "Dropped out or inactive students cannot be automatically enrolled"
      );
    }

    // =====================================
    // 5. EXTRACT SEMESTER NUMBER
    // =====================================

    const semesterMatch = String(
      student.semester || ""
    ).match(/^([1-8])(?:st|nd|rd|th) Semester$/);

    if (!semesterMatch) {
      throw new Error("Invalid student semester");
    }

    const semesterNumber = Number(semesterMatch[1]);

    // =====================================
    // 6. CALCULATE ACADEMIC YEAR
    // =====================================

    const academicYear = Math.ceil(
      semesterNumber / 2
    );

    // =====================================
    // 7. DETERMINE COURSE SEMESTER
    // =====================================

    const courseSemester =
      semesterNumber % 2 === 0
        ? "2nd Semester"
        : "1st Semester";

    // =====================================
    // 8. VALIDATE STORED ACADEMIC YEAR
    // =====================================

    if (
      student.year !== undefined &&
      student.year !== null &&
      Number(student.year) !== academicYear
    ) {
      throw new Error(
        "Student year does not match the selected semester"
      );
    }

    // =====================================
    // 9. VALIDATE ACADEMIC SEMESTER
    // =====================================

    if (
      student.academicSemester &&
      student.academicSemester !== courseSemester
    ) {
      throw new Error(
        "Student academic semester does not match the selected semester"
      );
    }

    // =====================================
    // 10. FIND MATCHING COURSES
    // =====================================
    //
    // Course eligibility:
    // Department + Current Batch + Year + Semester
    //
    // Admission Session is NOT used.
    //
    // Historical enrollment records are NOT deleted
    // or automatically deactivated.

    const courseFilter = {
      targetDepartments: studentDepartment,
      batch: currentBatch,
      year: academicYear,
      semester: courseSemester,
      isActive: true
    };

    const courses = await Course.find(courseFilter)
      .select(
        "_id courseCode courseName department targetDepartments batch session year semester credit contactHours courseType"
      )
      .lean();

    // =====================================
    // 11. HANDLE NO MATCHING COURSES
    // =====================================

    if (!courses.length) {
      return {
        success: true,

        studentId: student._id,

        department: studentDepartment,

        admissionSession,

        currentBatch,

        studentSemester: student.semester,

        academicYear,

        courseSemester,

        matchedCourses: 0,

        newEnrollmentCount: 0,

        enrolledCount: 0,

        reactivatedCount: 0,

        alreadyActiveCount: 0,

        totalActiveCourses: 0,

        deactivatedCount: 0,

        courses: [],

        warning:
          "No active courses matched the student's current academic information."
      };
    }

    // =====================================
    // 12. GET COURSE IDS
    // =====================================

    const courseIds = courses.map(
      (course) => course._id
    );

    // =====================================
    // 13. FIND EXISTING ENROLLMENTS
    // =====================================

    const existingEnrollments = await Enrollment.find({
      student: student._id,
      course: { $in: courseIds }
    })
      .select("course isActive")
      .lean();

    const existingEnrollmentMap = new Map();

    existingEnrollments.forEach((enrollment) => {
      existingEnrollmentMap.set(
        enrollment.course.toString(),
        enrollment.isActive
      );
    });

    // =====================================
    // 14. CALCULATE ENROLLMENT COUNTS
    // =====================================

    let newEnrollmentCount = 0;
    let reactivatedCount = 0;
    let alreadyActiveCount = 0;

    courses.forEach((course) => {
      const courseId = course._id.toString();

      if (!existingEnrollmentMap.has(courseId)) {
        newEnrollmentCount++;
      } else if (
        existingEnrollmentMap.get(courseId) === false
      ) {
        reactivatedCount++;
      } else {
        alreadyActiveCount++;
      }
    });

    // =====================================
    // 15. CREATE OR REACTIVATE ENROLLMENTS
    // =====================================
    //
    // Unique index:
    // { student, course }
    //
    // Existing enrollment is reactivated.
    // New enrollment is inserted.
    // Historical enrollment is never deleted.

    const operations = courses.map((course) => ({
      updateOne: {
        filter: {
          student: student._id,
          course: course._id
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

    await Enrollment.bulkWrite(
      operations,
      {
        ordered: true
      }
    );

    // =====================================
    // 16. RETURN RESULT
    // =====================================

    return {
      success: true,

      studentId: student._id,

      department: studentDepartment,

      admissionSession,

      currentBatch,

      studentSemester: student.semester,

      academicYear,

      courseSemester,

      matchedCourses: courses.length,

      newEnrollmentCount,

      // Compatibility with older controllers
      enrolledCount: newEnrollmentCount,

      reactivatedCount,

      alreadyActiveCount,

      totalActiveCourses: courses.length,

      // No old enrollment is deactivated here.
      deactivatedCount: 0,

      message:
        "Automatic course enrollment completed successfully",

      courses
    };

  } catch (error) {
    console.error(
      "Automatic Enrollment Error:",
      error.message
    );

    throw error;
  }
};

export default autoEnrollStudent;
