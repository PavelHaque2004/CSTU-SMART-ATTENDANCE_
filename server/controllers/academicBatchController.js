import mongoose from "mongoose";

import AcademicBatch from "../models/AcademicBatch.js";
import Department from "../models/Department.js";
import Student from "../models/Student.js";
import Course from "../models/Course.js";

// ========================================
// HELPERS
// ========================================

// Validate MongoDB ObjectId
const isValidObjectId = (id) => {
  return (
    typeof id === "string" &&
    /^[a-f\d]{24}$/i.test(id) &&
    mongoose.isValidObjectId(id)
  );
};

// ========================================
// ERROR HANDLER
// ========================================

const handleServerError = (res, error, message) => {
  console.error(message, error);

  // Duplicate key error
  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "This batch already exists in this department."
    });
  }

  // Validation error
  if (error.name === "ValidationError") {
    return res.status(400).json({
      success: false,
      message: error.message
    });
  }

  // Cast error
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

  if (batchCode.trim() !== `${start}-${end}`) {
    return "Batch code does not match the provided years.";
  }

  return null;
};

// ========================================
// FIND ACTIVE DEPARTMENT
// ========================================

const findActiveDepartment = async (departmentId) => {
  return Department.findOne({
    _id: departmentId,
    isActive: true
  });
};

// ========================================
// CHECK EXISTING BATCH REFERENCES
// ========================================

const hasBatchReferences = async (batch) => {
  const department = await Department.findById(
    batch.department
  ).select("departmentCode");

  if (!department) {
    return true;
  }

  const departmentCode = department.departmentCode;

  // Check students using this batch
  const studentExists = await Student.exists({
    department: departmentCode,
    $or: [
      { currentBatch: batch.batchCode },
      { batch: batch.batchCode }
    ]
  });

  if (studentExists) {
    return true;
  }

  // Check courses using this batch
  const courseExists = await Course.exists({
    batch: batch.batchCode,
    $or: [
      { department: departmentCode },
      { targetDepartments: departmentCode }
    ]
  });

  return Boolean(courseExists);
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
      department: departmentId,
      batchCode: normalizedBatchCode
    });

    if (existingBatch) {
      return res.status(409).json({
        success: false,
        message: "This batch already exists in this department."
      });
    }

    // Create batch
    const batch = await AcademicBatch.create({
      department: departmentId,
      batchCode: normalizedBatchCode,
      startYear: Number(startYear),
      endYear: Number(endYear),
      isActive: true
    });

    // Populate department information
    await batch.populate(
      "department",
      "departmentName departmentCode isActive"
    );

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
// 2. GET ALL ACADEMIC BATCHES
// ========================================

export const getAcademicBatches = async (req, res) => {
  try {
    const filter = {};

    const {
      departmentId,
      isActive
    } = req.query;

    // Department filter
    if (departmentId !== undefined) {
      if (!isValidObjectId(departmentId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid department ID."
        });
      }

      filter.department = departmentId;
    }

    // Active status filter
    if (isActive !== undefined) {
      if (!["true", "false"].includes(isActive)) {
        return res.status(400).json({
          success: false,
          message: "Invalid isActive filter."
        });
      }

      filter.isActive = isActive === "true";
    }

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

    // Only these fields can be updated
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
        message: `These fields cannot be updated: ${invalidFields.join(", ")}`
      });
    }

    const batch = await AcademicBatch.findById(id);

    if (!batch) {
      return res.status(404).json({
        success: false,
        message: "Academic batch not found."
      });
    }

    // Calculate updated values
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

    // Validate updated information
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

    // Check whether batch identity changed
    const identityChanged =
      normalizedBatchCode !== batch.batchCode ||
      nextStartYear !== batch.startYear ||
      nextEndYear !== batch.endYear;

    // Do not change batch identity if references exist
    if (identityChanged) {
      const referencesExist = await hasBatchReferences(batch);

      if (referencesExist) {
        return res.status(409).json({
          success: false,
          message:
            "This batch is already connected to students or courses. Its batch code and years cannot be changed. Create a new batch instead."
        });
      }
    }

    // Check duplicate batch in same department
    const duplicateBatch = await AcademicBatch.findOne({
      _id: { $ne: batch._id },
      department: batch.department,
      batchCode: normalizedBatchCode
    });

    if (duplicateBatch) {
      return res.status(409).json({
        success: false,
        message: "This batch already exists in this department."
      });
    }

    // Update batch
    batch.batchCode = normalizedBatchCode;
    batch.startYear = nextStartYear;
    batch.endYear = nextEndYear;

    await batch.save();

    await batch.populate(
      "department",
      "departmentName departmentCode isActive"
    );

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
      await batch.populate(
        "department",
        "departmentName departmentCode isActive"
      );

      return res.status(200).json({
        success: true,
        message: "Batch is already inactive.",
        batch
      });
    }

    batch.isActive = false;

    await batch.save();

    await batch.populate(
      "department",
      "departmentName departmentCode isActive"
    );

    return res.status(200).json({
      success: true,
      message: "Academic batch deactivated successfully.",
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

    // Department must also be active
    const department = await findActiveDepartment(
      batch.department
    );

    if (!department) {
      return res.status(409).json({
        success: false,
        message:
          "This batch cannot be activated because its department is inactive."
      });
    }

    if (batch.isActive) {
      await batch.populate(
        "department",
        "departmentName departmentCode isActive"
      );

      return res.status(200).json({
        success: true,
        message: "Batch is already active.",
        batch
      });
    }

    batch.isActive = true;

    await batch.save();

    await batch.populate(
      "department",
      "departmentName departmentCode isActive"
    );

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