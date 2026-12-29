import mongoose from "mongoose";

import AcademicBatch from "../models/AcademicBatch.js";
import Department from "../models/Department.js";
import Student from "../models/Student.js";
import Course from "../models/Course.js";
import Curriculum from "../models/Curriculum.js";

// ========================================
// HELPERS
// ========================================

// Validate MongoDB ObjectId
const isValidObjectId = (id) => {
  return (
    typeof id === "string" &&
    /^[a-fA-F0-9]{24}$/.test(id) &&
    mongoose.Types.ObjectId.isValid(id)
  );
};

// ========================================
// ERROR HANDLER
// ========================================

const handleServerError = (res, error, message) => {
  console.error(message, error);

  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message:
        "This batch already exists in this department."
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
      message: "Invalid data provided."
    });
  }

  return res.status(500).json({
    success: false,
    message
  });
};

// ========================================
// BATCH VALIDATION
// ========================================

const validateBatch = (data) => {
  const {
    batchCode,
    startYear,
    endYear
  } = data;

  if (
    typeof batchCode !== "string" ||
    !/^\d{4}-\d{4}$/.test(batchCode.trim())
  ) {
    return "Batch code must be in YYYY-YYYY format.";
  }

  const normalizedCode = batchCode.trim();

  const start = Number(startYear);
  const end = Number(endYear);

  if (
    !Number.isInteger(start) ||
    !Number.isInteger(end) ||
    start < 2000 ||
    start > 2100 ||
    end < 2001 ||
    end > 2101 ||
    end !== start + 1
  ) {
    return "Invalid batch years.";
  }

  if (normalizedCode !== `${start}-${end}`) {
    return "Batch code does not match the provided years.";
  }

  return null;
};

// ========================================
// FIND ACTIVE DEPARTMENT
// ========================================

const findActiveDepartment = async (departmentId) => {
  if (!mongoose.isValidObjectId(departmentId)) {
    return null;
  }

  return Department.findOne({
    _id: departmentId,
    isActive: true
  }).select(
    "_id departmentCode departmentName isActive"
  );
};

// ========================================
// CHECK ALL BATCH REFERENCES
// Never delete historical records
// ========================================

const hasBatchReferences = async (batch) => {
  const department = await Department.findById(
    batch.department
  ).select("departmentCode");

  if (!department) {
    return true;
  }

  const departmentCode = department.departmentCode;

  // ========================================
  // 1. STUDENT REFERENCES
  // ========================================

  const studentExists = await Student.exists({
    department: departmentCode,
    $or: [
      {
        currentBatch: batch.batchCode
      },
      {
        batch: batch.batchCode
      }
    ]
  });

  if (studentExists) {
    return true;
  }

  // ========================================
  // 2. COURSE REFERENCES
  // ========================================

  const courseExists = await Course.exists({
    batch: batch.batchCode,
    $or: [
      {
        department: departmentCode
      },
      {
        targetDepartments: departmentCode
      }
    ]
  });

  if (courseExists) {
    return true;
  }

  // ========================================
  // 3. CURRICULUM REFERENCES
  // ========================================

  const curriculumExists = await Curriculum.exists({
    effectiveFromBatch: batch._id
  });

  return Boolean(curriculumExists);
};

// ========================================
// CHECK ACTIVE BATCH USAGE
// ========================================

const hasActiveBatchUsage = async (batch) => {
  const department = await Department.findById(
    batch.department
  ).select("departmentCode");

  if (!department) {
    return false;
  }

  const departmentCode = department.departmentCode;

  // ========================================
  // 1. ACTIVE STUDENTS
  // ========================================

  const activeStudentExists = await Student.exists({
    department: departmentCode,
    currentBatch: batch.batchCode,
    isActive: true,
    academicStatus: {
      $in: [
        "Active",
        "Repeating",
        "Rejoining"
      ]
    }
  });

  if (activeStudentExists) {
    return true;
  }

  // ========================================
  // 2. ACTIVE COURSES
  // ========================================

  const activeCourseExists = await Course.exists({
    batch: batch.batchCode,
    isActive: true,
    $or: [
      {
        department: departmentCode
      },
      {
        targetDepartments: departmentCode
      }
    ]
  });

  if (activeCourseExists) {
    return true;
  }

  // ========================================
  // 3. ACTIVE CURRICULUM
  // ========================================

  const activeCurriculumExists = await Curriculum.exists({
    effectiveFromBatch: batch._id,
    isActive: true
  });

  return Boolean(activeCurriculumExists);
};

// ========================================
// POPULATE BATCH DEPARTMENT
// ========================================

const populateBatchDepartment = async (batch) => {
  await batch.populate(
    "department",
    "departmentName departmentCode isActive"
  );

  return batch;
};

// ========================================
// 1. CREATE ACADEMIC BATCH
// ========================================

export const createAcademicBatch = async (req, res) => {
  try {
    const {
      departmentId,
      batchCode,
      startYear,
      endYear
    } = req.body;

    // Validate department ID
    if (!isValidObjectId(departmentId)) {
      return res.status(400).json({
        success: false,
        message: "Valid department ID is required."
      });
    }

    // Validate batch information
    const validationError = validateBatch({
      batchCode,
      startYear,
      endYear
    });

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError
      });
    }

    // Check active department
    const department = await findActiveDepartment(
      departmentId
    );

    if (!department) {
      return res.status(404).json({
        success: false,
        message: "Active department not found."
      });
    }

    const normalizedBatchCode = batchCode.trim();

    // Check duplicate batch
    const existingBatch = await AcademicBatch.findOne({
      department: department._id,
      batchCode: normalizedBatchCode
    });

    if (existingBatch) {
      return res.status(409).json({
        success: false,
        message:
          "This batch already exists in this department."
      });
    }

    // Create batch
    const batch = await AcademicBatch.create({
      department: department._id,
      batchCode: normalizedBatchCode,
      startYear: Number(startYear),
      endYear: Number(endYear),
      isActive: true
    });

    await populateBatchDepartment(batch);

    return res.status(201).json({
      success: true,
      message: "Academic batch created successfully.",
      batch
    });

  } catch (error) {
    return handleServerError(
      res,
      error,
      "Failed to create academic batch."
    );
  }
};

// ========================================
// 2. GET ACADEMIC BATCHES
// ========================================

export const getAcademicBatches = async (req, res) => {
  try {
    const filter = {};

    const {
      departmentId,
      isActive
    } = req.query;

    // ========================================
    // CHECK PUBLIC REGISTRATION REQUEST
    // ========================================

    const isPublicRequest =
      req.path === "/public/active";

    // ========================================
    // DEPARTMENT FILTER
    // ========================================

    if (departmentId !== undefined) {
      if (!isValidObjectId(departmentId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid department ID."
        });
      }

      filter.department = new mongoose.Types.ObjectId(
        departmentId
      );
    }

    // ========================================
    // ACTIVE STATUS FILTER
    // ========================================

    if (isActive !== undefined) {
      if (!["true", "false"].includes(isActive)) {
        return res.status(400).json({
          success: false,
          message: "Invalid isActive filter."
        });
      }

      filter.isActive = isActive === "true";
    }

    // ========================================
    // PUBLIC REQUEST
    // ONLY ACTIVE DEPARTMENT BATCHES
    // ========================================

    if (isPublicRequest) {
      filter.isActive = true;

      const activeDepartments = await Department.distinct(
        "_id",
        {
          isActive: true
        }
      );

      filter.department = {
        ...(departmentId
          ? {
              $eq: new mongoose.Types.ObjectId(
                departmentId
              )
            }
          : {}),
        $in: activeDepartments
      };
    }

    // ========================================
    // FETCH BATCHES
    // ========================================

    const batches = await AcademicBatch.find(filter)
      .populate(
        "department",
        "departmentName departmentCode isActive"
      )
      .sort({
        startYear: -1,
        batchCode: 1
      })
      .lean();

    return res.status(200).json({
      success: true,
      count: batches.length,
      batches
    });

  } catch (error) {
    return handleServerError(
      res,
      error,
      "Failed to load academic batches."
    );
  }
};

// ========================================
// 3. GET SINGLE ACADEMIC BATCH
// ========================================

export const getAcademicBatchById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid batch ID."
      });
    }

    const batch = await AcademicBatch.findById(id)
      .populate(
        "department",
        "departmentName departmentCode isActive"
      )
      .lean();

    if (!batch) {
      return res.status(404).json({
        success: false,
        message: "Academic batch not found."
      });
    }

    return res.status(200).json({
      success: true,
      batch
    });

  } catch (error) {
    return handleServerError(
      res,
      error,
      "Failed to load academic batch."
    );
  }
};

// ========================================
// 4. UPDATE ACADEMIC BATCH
// ========================================

export const updateAcademicBatch = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid batch ID."
      });
    }

    const allowedFields = [
      "batchCode",
      "startYear",
      "endYear"
    ];

    const invalidFields = Object.keys(req.body).filter(
      (field) => !allowedFields.includes(field)
    );

    if (invalidFields.length > 0) {
      return res.status(400).json({
        success: false,
        message:
          `These fields cannot be updated: ${invalidFields.join(", ")}`
      });
    }

    const batch = await AcademicBatch.findById(id);

    if (!batch) {
      return res.status(404).json({
        success: false,
        message: "Academic batch not found."
      });
    }

    // ========================================
    // CALCULATE UPDATED VALUES
    // ========================================

    const nextStartYear =
      req.body.startYear !== undefined
        ? Number(req.body.startYear)
        : batch.startYear;

    const nextEndYear =
      req.body.endYear !== undefined
        ? Number(req.body.endYear)
        : batch.endYear;

    const nextBatchCode =
      req.body.batchCode !== undefined
        ? req.body.batchCode
        : `${nextStartYear}-${nextEndYear}`;

    // ========================================
    // VALIDATE UPDATED INFORMATION
    // ========================================

    const validationError = validateBatch({
      batchCode: nextBatchCode,
      startYear: nextStartYear,
      endYear: nextEndYear
    });

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError
      });
    }

    const normalizedBatchCode = nextBatchCode.trim();

    const identityChanged =
      normalizedBatchCode !== batch.batchCode ||
      nextStartYear !== batch.startYear ||
      nextEndYear !== batch.endYear;

    // ========================================
    // PRESERVE HISTORICAL REFERENCES
    // ========================================

    if (identityChanged) {
      const referencesExist = await hasBatchReferences(
        batch
      );

      if (referencesExist) {
        return res.status(409).json({
          success: false,
          message:
            "This batch is already connected to students, courses, or curriculum. Its batch code and years cannot be changed. Create a new batch instead."
        });
      }
    }

    // ========================================
    // CHECK DUPLICATE BATCH
    // ========================================

    const duplicateBatch = await AcademicBatch.findOne({
      _id: {
        $ne: batch._id
      },
      department: batch.department,
      batchCode: normalizedBatchCode
    });

    if (duplicateBatch) {
      return res.status(409).json({
        success: false,
        message:
          "This batch already exists in this department."
      });
    }

    // ========================================
    // UPDATE BATCH
    // ========================================

    batch.batchCode = normalizedBatchCode;
    batch.startYear = nextStartYear;
    batch.endYear = nextEndYear;

    await batch.save();

    await populateBatchDepartment(batch);

    return res.status(200).json({
      success: true,
      message: "Academic batch updated successfully.",
      batch
    });

  } catch (error) {
    return handleServerError(
      res,
      error,
      "Failed to update academic batch."
    );
  }
};

// ========================================
// 5. DEACTIVATE ACADEMIC BATCH
// ========================================

export const deactivateAcademicBatch = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid batch ID."
      });
    }

    const batch = await AcademicBatch.findById(id);

    if (!batch) {
      return res.status(404).json({
        success: false,
        message: "Academic batch not found."
      });
    }

    if (!batch.isActive) {
      await populateBatchDepartment(batch);

      return res.status(200).json({
        success: true,
        message: "Batch is already inactive.",
        batch
      });
    }

    // ========================================
    // CHECK ACTIVE USAGE
    // ========================================

    const activeUsageExists = await hasActiveBatchUsage(
      batch
    );

    if (activeUsageExists) {
      return res.status(409).json({
        success: false,
        message:
          "This batch is currently used by active students, courses, or curriculum. Reassign or deactivate those records before deactivating this batch."
      });
    }

    // ========================================
    // SOFT DEACTIVATION
    // ========================================

    batch.isActive = false;

    await batch.save();

    await populateBatchDepartment(batch);

    return res.status(200).json({
      success: true,
      message:
        "Academic batch deactivated successfully. Historical records have been preserved.",
      batch
    });

  } catch (error) {
    return handleServerError(
      res,
      error,
      "Failed to deactivate academic batch."
    );
  }
};

// ========================================
// 6. ACTIVATE ACADEMIC BATCH
// ========================================

export const activateAcademicBatch = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid batch ID."
      });
    }

    const batch = await AcademicBatch.findById(id);

    if (!batch) {
      return res.status(404).json({
        success: false,
        message: "Academic batch not found."
      });
    }

    // ========================================
    // CHECK DEPARTMENT STATUS
    // ========================================

    const department = await findActiveDepartment(
      String(batch.department)
    );

    if (!department) {
      return res.status(409).json({
        success: false,
        message:
          "This batch cannot be activated because its department is inactive."
      });
    }

    if (batch.isActive) {
      await populateBatchDepartment(batch);

      return res.status(200).json({
        success: true,
        message: "Batch is already active.",
        batch
      });
    }

    // ========================================
    // ACTIVATE BATCH
    // ========================================

    batch.isActive = true;

    await batch.save();

    await populateBatchDepartment(batch);

    return res.status(200).json({
      success: true,
      message: "Academic batch activated successfully.",
      batch
    });

  } catch (error) {
    return handleServerError(
      res,
      error,
      "Failed to activate academic batch."
    );
  }
};