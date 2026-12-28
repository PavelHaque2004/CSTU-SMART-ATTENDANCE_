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

    const studentDepartment = String(
      student.department
    ).trim().toUpperCase();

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
    // 8. FIND MATCHING COURSES
    // ========================================

    const courseFilter = {
      targetDepartments: studentDepartment,
      batch: student.batch,
      session: student.session,
      year: academicYear,
      semester: courseSemester,
      isActive: true
    };

    const courses = await Course.find(courseFilter)
      .select(
        "_id courseCode courseName department targetDepartments batch session year semester credit contactHours courseType"
      )
      .lean();

    // ========================================
    // 9. CHECK COURSE AVAILABILITY
    // ========================================

    if (!courses.length) {
      throw new Error(
        `No active courses found for ${student.semester}. Check targetDepartments, batch, session and course catalog in MongoDB.`
      );
    }

    const courseIds = courses.map(
      (course) => course._id
    );

    // ========================================
    // 10. FIND EXISTING ENROLLMENTS
    // ========================================

    const existingEnrollments = await Enrollment.find({
      student: student._id,
      course: { $in: courseIds }
    }).select("course isActive");

    const existingEnrollmentMap = new Map();

    existingEnrollments.forEach((enrollment) => {
      existingEnrollmentMap.set(
        enrollment.course.toString(),
        enrollment.isActive
      );
    });

    // ========================================
    // 11. CALCULATE NEW / REACTIVATED COURSES
    // ========================================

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

    // ========================================
    // 12. CREATE OR REACTIVATE ENROLLMENTS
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

    await Enrollment.bulkWrite(
      operations,
      {
        ordered: true
      }
    );

    // ========================================
    // 13. FIND OLD CURRICULUM COURSES
    // ========================================

    // Only manage courses belonging to this student's
    // department, batch and session.

    const curriculumCourses = await Course.find({
      targetDepartments: studentDepartment,
      batch: student.batch,
      session: student.session
    }).distinct("_id");

    // ========================================
    // 14. DEACTIVATE OLD SEMESTER ENROLLMENTS
    // ========================================

    // Preserve old Enrollment documents and Attendance history.
    // Do not deactivate courses outside this curriculum.

    const deactivationResult = await Enrollment.updateMany(
      {
        student: student._id,
        isActive: true,

        course: {
          $in: curriculumCourses,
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
    // 15. RETURN RESULT
    // ========================================

    return {
      success: true,

      studentId: student._id,

      department: studentDepartment,

      studentSemester: student.semester,

      academicYear,

      courseSemester,

      matchedCourses: courses.length,

      newEnrollmentCount,

      reactivatedCount,

      alreadyActiveCount,

      totalActiveCourses: courses.length,

      deactivatedCount:
        deactivationResult.modifiedCount || 0,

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