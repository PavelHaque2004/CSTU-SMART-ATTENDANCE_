import dotenv from "dotenv";

dotenv.config();

import mongoose from "mongoose";

import connectDB from "../config/db.js";

import Department from "../models/Department.js";
import AcademicBatch from "../models/AcademicBatch.js";

// ========================================
// INITIAL DEPARTMENTS
// ========================================

const departments = [
  {
    departmentCode: "ICT",
    departmentName: "Information and Communication Technology"
  },
  {
    departmentCode: "CSE",
    departmentName: "Computer Science and Engineering"
  },
  {
    departmentCode: "BBA",
    departmentName: "Business Administration"
  },
  {
    departmentCode: "EEE",
    departmentName: "Electrical and Electronic Engineering"
  },
  {
    departmentCode: "PHYSICS",
    departmentName: "Physics"
  },
  {
    departmentCode: "ENGLISH",
    departmentName: "English"
  }
];

// ========================================
// INITIAL BATCH YEARS
// ========================================

const batchStartYears = [
  2021,
  2022,
  2023,
  2024,
  2025,
  2026,
  2027,
  2028,
  2029,
  2030
];

// ========================================
// SEED
// ========================================

const seedAcademicStructure = async () => {
  try {
    await connectDB();

    console.log("Starting academic structure seed...");

    // =====================================
    // 1. DEPARTMENT SEED
    // =====================================

    for (const item of departments) {
      let department = await Department.findOne({
        departmentCode: item.departmentCode
      });

      if (!department) {
        department = await Department.findOne({
          departmentName: item.departmentName
        });
      }

      if (!department) {
        department = await Department.create({
          departmentCode: item.departmentCode,
          departmentName: item.departmentName,
          isActive: true
        });

        console.log(
          `Created Department: ${item.departmentCode}`
        );
      } else {
        console.log(
          `Existing Department preserved: ${item.departmentCode}`
        );
      }
    }

    // =====================================
    // 2. LOAD SEEDED DEPARTMENTS
    // =====================================

    const savedDepartments = await Department.find({
      $or: departments.map((item) => ({
        departmentCode: item.departmentCode
      }))
    });

    // =====================================
    // 3. BATCH SEED
    // =====================================

    for (const department of savedDepartments) {
      for (const startYear of batchStartYears) {
        const endYear = startYear + 1;

        const batchCode = `${startYear}-${endYear}`;

        const existingBatch = await AcademicBatch.findOne({
          department: department._id,
          batchCode
        });

        if (!existingBatch) {
          await AcademicBatch.create({
            department: department._id,
            batchCode,
            startYear,
            endYear,
            isActive: true
          });
        }
      }

      console.log(
        `Batch verification completed: ${department.departmentCode}`
      );
    }

    // =====================================
    // 4. SUMMARY
    // =====================================

    const departmentCount = await Department.countDocuments({
      _id: {
        $in: savedDepartments.map((item) => item._id)
      }
    });

    const batchCount = await AcademicBatch.countDocuments({
      department: {
        $in: savedDepartments.map((item) => item._id)
      }
    });

    console.log("\n==================================");
    console.log("ACADEMIC STRUCTURE SEED COMPLETED");
    console.log("==================================");

    console.log("Departments:", departmentCount);
    console.log("Academic Batches:", batchCount);

    console.log("==================================");

  } catch (error) {
    console.error("Seed failed:", error);

    process.exitCode = 1;

  } finally {
    await mongoose.connection.close();
  }
};

seedAcademicStructure();