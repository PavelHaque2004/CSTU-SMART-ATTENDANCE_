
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

    if (!mongoose.isValidObjectId(String(studentId))) {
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
    // 3. GET ACADEMIC INFORMATION
    // =====================================

    const studentDepartment = String(
      student.department || ""
    ).trim().toUpperCase();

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
      throw new Error(
        "Original admission session is missing"
      );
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
        "Dropped out or inactive students cannot be enrolled"
      );
    }

    // =====================================
    // 5. VALIDATE SEMESTER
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
    // 7. DETERMINE ACADEMIC SEMESTER
    // =====================================

    const academicSemester =
      semesterNumber % 2 === 0
        ? "second"
        : "first";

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
      student.academicSemester !== academicSemester
    ) {
      throw new Error(
        "Student academic semester does not match the selected semester"
      );
    }

    // =====================================
    // 10. FIND MATCHING COURSES
    // =====================================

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
    // 11. NO MATCHING COURSES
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

        academicSemester,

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

      academicSemester,

      courseSemester,

      matchedCourses: courses.length,

      newEnrollmentCount,

      enrolledCount: newEnrollmentCount,

      reactivatedCount,

      alreadyActiveCount,

      totalActiveCourses: courses.length,

      // Old historical enrollments are not deactivated here.
      // Student academic update workflow handles that separately.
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
