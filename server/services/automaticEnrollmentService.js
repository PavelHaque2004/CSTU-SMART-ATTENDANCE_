import mongoose from "mongoose";

import Student from "../models/Student.js";
import Course from "../models/Course.js";
import Enrollment from "../models/Enrollment.js";

// ========================================
// AUTOMATIC STUDENT COURSE ENROLLMENT
// ========================================

const autoEnrollStudent = async (studentId) => {
  try {
    // ========================================
    // 1. VALIDATE STUDENT ID
    // ========================================

    if (!mongoose.Types.ObjectId.isValid(studentId)) {
      throw new Error("Invalid Student ID");
    }

    // ========================================
    // 2. FIND STUDENT
    // ========================================

    const student = await Student.findById(studentId);

    if (!student) {
      throw new Error("Student profile not found");
    }

    // ========================================
    // 3. VALIDATE ACADEMIC INFORMATION
    // ========================================

    if (
      !student.department ||
      !student.batch ||
      !student.session ||
      !student.semester
    ) {
      throw new Error(
        "Student academic information is incomplete"
      );
    }

    // ========================================
    // 4. EXTRACT SEMESTER NUMBER
    // ========================================

    const semesterNumber = Number(
      String(student.semester).match(/^\d+/)?.[0]
    );

    if (
      !Number.isInteger(semesterNumber) ||
      semesterNumber < 1 ||
      semesterNumber > 8
    ) {
      throw new Error("Invalid student semester");
    }

    // ========================================
    // 5. CALCULATE ACADEMIC YEAR
    // ========================================

    const academicYear = Math.ceil(
      semesterNumber / 2
    );

    // ========================================
    // 6. DETERMINE COURSE SEMESTER
    // ========================================

    const courseSemester =
      semesterNumber % 2 === 0
        ? "2nd Semester"
        : "1st Semester";

    // ========================================
    // 7. VALIDATE STORED ACADEMIC YEAR
    // ========================================

    if (
      student.year !== undefined &&
      student.year !== null &&
      Number(student.year) !== academicYear
    ) {
      throw new Error(
        "Student year does not match the selected semester"
      );
    }

    // ========================================
    // 8. FIND MATCHING ACTIVE COURSES
    // ========================================

    const courses = await Course.find({
      department: student.department,
      batch: student.batch,
      session: student.session,
      year: academicYear,
      semester: courseSemester,
      isActive: true
    }).select(
      "_id courseCode courseName department batch session year semester credit contactHours courseType"
    );

    // ========================================
    // 9. CHECK COURSE AVAILABILITY
    // ========================================

    if (!courses.length) {
      throw new Error(
        `No active courses found for ${student.semester}. Please check the course catalog and academic information.`
      );
    }

    const courseIds = courses.map(
      (course) => course._id
    );

    // ========================================
    // 10. CHECK EXISTING ENROLLMENTS
    // ========================================

    const existingEnrollments = await Enrollment.find({
      student: student._id,
      course: {
        $in: courseIds
      }
    }).select("course isActive");

    const existingEnrollmentMap = new Map();

    existingEnrollments.forEach((enrollment) => {
      existingEnrollmentMap.set(
        enrollment.course.toString(),
        enrollment.isActive
      );
    });

    const alreadyActiveCount = existingEnrollments.filter(
      (enrollment) => enrollment.isActive === true
    ).length;

    // ========================================
    // 11. CREATE OR REACTIVATE ENROLLMENTS
    // ========================================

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

    const enrollmentResult = await Enrollment.bulkWrite(
      operations,
      {
        ordered: true
      }
    );

    // ========================================
    // 12. CALCULATE ENROLLMENT COUNTS
    // ========================================

    const enrolledCount =
      courses.length - alreadyActiveCount;

    // ========================================
    // 13. DEACTIVATE OLD ENROLLMENTS
    // ========================================

    // Only after all target enrollments succeed.
    // Keep old enrollment documents and attendance history.

    const deactivationResult = await Enrollment.updateMany(
      {
        student: student._id,

        isActive: true,

        course: {
          $nin: courseIds
        }
      },

      {
        $set: {
          isActive: false
        }
      }
    );

    // ========================================
    // 14. RETURN RESULT
    // ========================================

    return {
      success: true,

      studentId: student._id,

      studentSemester: student.semester,

      academicYear,

      courseSemester,

      matchedCourses: courses.length,

      enrolledCount,

      alreadyActiveCount,

      deactivatedCount:
        deactivationResult.modifiedCount || 0,

      message:
        "Automatic enrollment completed successfully",

      courses
    };

  } catch (error) {
    console.error(
      "Automatic Enrollment Error:",
      error
    );

    throw error;
  }
};

export default autoEnrollStudent;