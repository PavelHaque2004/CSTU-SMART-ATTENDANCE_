import dotenv from "dotenv";
import mongoose from "mongoose";

import Student from "../models/Student.js";
import StudentAcademicHistory from "../models/StudentAcademicHistory.js";

dotenv.config();

const migrateStudentAcademicData = async () => {
  let migrated = 0;
  let skipped = 0;
  let failed = 0;

  try {
    // =====================================
    // 1. CHECK MONGODB CONNECTION STRING
    // =====================================

    const mongoUri = process.env.MONGODB_URI;

    if (!mongoUri) {
      throw new Error("MONGODB_URI is missing in .env");
    }

    // =====================================
    // 2. CONNECT TO DATABASE
    // =====================================

    await mongoose.connect(mongoUri);

    console.log("MongoDB connected successfully.");

    // =====================================
    // 3. GET ALL STUDENTS
    // =====================================

    const students = await Student.find({});

    console.log(`Total students found: ${students.length}`);

    // =====================================
    // 4. MIGRATE STUDENT DATA
    // =====================================

    for (const student of students) {
      try {
        // Preserve original admission session.
        const admissionSession =
          student.admissionSession || student.session;

        // Preserve current academic batch.
        const currentBatch =
          student.currentBatch || student.batch;

        // Convert legacy semester into number.
        const semesterNumber = Number(
          String(student.semester).match(/^\d+/)?.[0]
        );

        // Validate academic information.
        if (
          !admissionSession ||
          !currentBatch ||
          !Number.isInteger(semesterNumber) ||
          semesterNumber < 1 ||
          semesterNumber > 8
        ) {
          console.log(
            `SKIPPED: Invalid academic data - ${student.studentId}`
          );

          skipped++;
          continue;
        }

        // =====================================
        // 5. CALCULATE ACADEMIC YEAR
        // =====================================

        const academicYear = Math.ceil(
          semesterNumber / 2
        );

        const academicSemester =
          semesterNumber % 2 === 0
            ? "2nd Semester"
            : "1st Semester";

        // =====================================
        // 6. CHECK WHETHER DATA CHANGED
        // =====================================

        const wasChanged =
          student.admissionSession !== admissionSession ||
          student.currentBatch !== currentBatch ||
          student.academicSemester !== academicSemester ||
          student.year !== academicYear ||
          !student.academicStatus;

        if (!wasChanged) {
          skipped++;

          console.log(
            `ALREADY UPDATED: ${student.studentId}`
          );

          continue;
        }

        // =====================================
        // 7. UPDATE STUDENT ACADEMIC DATA
        // =====================================

        student.admissionSession = admissionSession;
        student.currentBatch = currentBatch;

        // Maintain backward compatibility.
        student.session = admissionSession;
        student.batch = currentBatch;

        student.year = academicYear;
        student.academicSemester = academicSemester;

        if (!student.academicStatus) {
          student.academicStatus = "Active";
        }

        // Preserve existing isActive value.
        await student.save();

        // =====================================
        // 8. CREATE INITIAL HISTORY
        // =====================================

        const existingAdmissionHistory =
          await StudentAcademicHistory.findOne({
            student: student._id,
            action: "ADMISSION"
          }).select("_id");

        if (!existingAdmissionHistory) {
          await StudentAcademicHistory.create({
            student: student._id,
            action: "ADMISSION",

            previousAcademicInfo: {},

            newAcademicInfo: {
              department: student.department,
              admissionSession,
              currentBatch,
              year: academicYear,
              semester: academicSemester,
              academicStatus: student.academicStatus
            },

            reason: "Initial academic data migration"
          });
        }

        migrated++;

        console.log(
          `MIGRATED: ${student.studentId}`
        );

      } catch (studentError) {
        failed++;

        console.error(
          `FAILED: ${student.studentId}`,
          studentError.message
        );
      }
    }

    // =====================================
    // 9. MIGRATION REPORT
    // =====================================

    console.log("\n========== MIGRATION REPORT ==========");

    console.log("Total students:", students.length);
    console.log("Migrated:", migrated);
    console.log("Skipped:", skipped);
    console.log("Failed:", failed);

    console.log("======================================");

  } catch (error) {
    console.error("\nMigration Error:", error.message);

  } finally {
    // =====================================
    // 10. DISCONNECT DATABASE
    // =====================================

    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();

      console.log("MongoDB disconnected.");
    }
  }
};

migrateStudentAcademicData();