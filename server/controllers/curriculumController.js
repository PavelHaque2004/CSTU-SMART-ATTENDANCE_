
import mongoose from "mongoose";

import Curriculum from "../models/Curriculum.js";
import Department from "../models/Department.js";
import AcademicBatch from "../models/AcademicBatch.js";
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

  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "This curriculum version already exists."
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
// VALIDATE ACTIVE DEPARTMENT
// ========================================

const validateDepartment = async (departmentId) => {
  if (!isValidObjectId(departmentId)) {
    return null;
  }

  return Department.findOne({
    _id: departmentId,
    isActive: true
  });
};

// ========================================
// VALIDATE ACTIVE BATCH
// ========================================

const validateBatch = async (departmentId, batchId) => {
  if (!isValidObjectId(batchId)) {
    return null;
  }

  return AcademicBatch.findOne({
    _id: batchId,
    department: departmentId,
    isActive: true
  });
};

// ========================================
// POPULATE CURRICULUM REFERENCES
// ========================================

const populateCurriculum = (query) => {
  return query
    .populate(
      "department",
      "departmentCode departmentName isActive"
    )
    .populate(
      "effectiveFromBatch",
      "batchCode startYear endYear isActive department"
    );
};

// ========================================
// 1. CREATE CURRICULUM
// POST /api/curricula
// ADMIN ONLY
// ========================================

export const createCurriculum = async (req, res) => {
  try {
    const {
      department,
      curriculumCode,
      curriculumName,
      version,
      effectiveFromBatch,
      description
    } = req.body;

    // Required fields
    if (
      !department ||
      !curriculumCode ||
      !curriculumName ||
      !version ||
      !effectiveFromBatch
    ) {
      return res.status(400).json({
        success: false,
        message: "All required curriculum fields must be provided."
      });
    }

    // Validate field types
    if (
      typeof department !== "string" ||
      typeof curriculumCode !== "string" ||
      typeof curriculumName !== "string" ||
      typeof version !== "string" ||
      typeof effectiveFromBatch !== "string" ||
      (
        description !== undefined &&
        typeof description !== "string"
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid curriculum field types."
      });
    }

    // Validate Department ID
    const departmentData = await validateDepartment(
      department
    );

    if (!departmentData) {
      return res.status(404).json({
        success: false,
        message: "Active department not found."
      });
    }

    // Validate Batch ObjectId
    const batch = await validateBatch(
      department,
      effectiveFromBatch
    );

    if (!batch) {
      return res.status(400).json({
        success: false,
        message:
          "The selected batch does not belong to this active department."
      });
    }

    // Normalize values
    const normalizedCode = curriculumCode
      .trim()
      .toUpperCase();

    const normalizedName = curriculumName.trim();

    const normalizedVersion = version.trim();

    // Basic validation
    if (
      !normalizedCode ||
      !normalizedName ||
      !normalizedVersion
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Curriculum code, name and version cannot be empty."
      });
    }

    // Check duplicate curriculum
    const existing = await Curriculum.findOne({
      department,
      curriculumCode: normalizedCode,
      version: normalizedVersion
    });

    if (existing) {
      return res.status(409).json({
        success: false,
        message: "This curriculum version already exists."
      });
    }

    // Create Curriculum
    const curriculum = await Curriculum.create({
      department,
      curriculumCode: normalizedCode,
      curriculumName: normalizedName,
      version: normalizedVersion,
      effectiveFromBatch: batch._id,
      description: description?.trim() || "",
      isActive: true
    });

    await populateCurriculum(
      Curriculum.findById(curriculum._id)
    );

    const populatedCurriculum = await populateCurriculum(
      Curriculum.findById(curriculum._id)
    ).lean();

    return res.status(201).json({
      success: true,
      message: "Curriculum created successfully.",
      curriculum: populatedCurriculum
    });

  } catch (error) {
    return handleServerError(
      res,
      error,
      "Failed to create curriculum."
    );
  }
};

// ========================================
// 2. GET ALL CURRICULA
// GET /api/curricula
// ADMIN ONLY
// ========================================

export const getCurricula = async (req, res) => {
  try {
    const {
      department,
      isActive
    } = req.query;

    const filter = {};

    // Department filter
    if (department !== undefined) {
      if (!isValidObjectId(department)) {
        return res.status(400).json({
          success: false,
          message: "Invalid department ID."
        });
      }

      filter.department = department;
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

    const curricula = await populateCurriculum(
      Curriculum.find(filter).sort({
        createdAt: -1
      })
    ).lean();

    return res.status(200).json({
      success: true,
      total: curricula.length,
      curricula
    });

  } catch (error) {
    return handleServerError(
      res,
      error,
      "Failed to retrieve curricula."
    );
  }
};

// ========================================
// 3. GET CURRICULUM BY ID
// GET /api/curricula/:id
// ADMIN ONLY
// ========================================

export const getCurriculumById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid curriculum ID."
      });
    }

    const curriculum = await populateCurriculum(
      Curriculum.findById(id)
    ).lean();

    if (!curriculum) {
      return res.status(404).json({
        success: false,
        message: "Curriculum not found."
      });
    }

    return res.status(200).json({
      success: true,
      curriculum
    });

  } catch (error) {
    return handleServerError(
      res,
      error,
      "Failed to retrieve curriculum."
    );
  }
};

// ========================================
// 4. UPDATE CURRICULUM
// PUT /api/curricula/:id
// ADMIN ONLY
// ========================================

export const updateCurriculum = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid curriculum ID."
      });
    }

    const allowedFields = [
      "curriculumCode",
      "curriculumName",
      "version",
      "effectiveFromBatch",
      "description"
    ];

    // Reject unsupported fields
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

    const curriculum = await Curriculum.findById(id);

    if (!curriculum) {
      return res.status(404).json({
        success: false,
        message: "Curriculum not found."
      });
    }

    if (!curriculum.isActive) {
      return res.status(409).json({
        success: false,
        message: "Inactive curriculum cannot be updated."
      });
    }

    const {
      curriculumCode,
      curriculumName,
      version,
      effectiveFromBatch,
      description
    } = req.body;

    // Validate provided field types
    const fields = [
      curriculumCode,
      curriculumName,
      version,
      effectiveFromBatch,
      description
    ];

    if (
      fields.some(
        (value) =>
          value !== undefined &&
          typeof value !== "string"
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Curriculum fields must be strings."
      });
    }

    const nextCode =
      curriculumCode !== undefined
        ? curriculumCode.trim().toUpperCase()
        : curriculum.curriculumCode;

    const nextName =
      curriculumName !== undefined
        ? curriculumName.trim()
        : curriculum.curriculumName;

    const nextVersion =
      version !== undefined
        ? version.trim()
        : curriculum.version;

    const currentBatchId =
      curriculum.effectiveFromBatch.toString();

    const nextBatchId =
      effectiveFromBatch !== undefined
        ? effectiveFromBatch.trim()
        : currentBatchId;

    if (!nextCode || !nextName || !nextVersion) {
      return res.status(400).json({
        success: false,
        message:
          "Curriculum code, name and version cannot be empty."
      });
    }

    if (!isValidObjectId(nextBatchId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid effective batch ID."
      });
    }

    // Check identity changes
    const identityChanged =
      nextCode !== curriculum.curriculumCode ||
      nextVersion !== curriculum.version ||
      nextBatchId !== currentBatchId;

    // Protect existing Course references
    if (identityChanged) {
      const courseExists = await Course.exists({
        curriculum: curriculum._id
      });

      if (courseExists) {
        return res.status(409).json({
          success: false,
          message:
            "This curriculum is already connected to courses. Curriculum code, version and effective batch cannot be changed. Create a new curriculum version instead."
        });
      }
    }

    // Validate new Batch if changed
    if (nextBatchId !== currentBatchId) {
      const batch = await validateBatch(
        curriculum.department.toString(),
        nextBatchId
      );

      if (!batch) {
        return res.status(400).json({
          success: false,
          message:
            "The selected batch does not belong to this active department."
        });
      }

      curriculum.effectiveFromBatch = batch._id;
    }

    // Update fields
    curriculum.curriculumCode = nextCode;
    curriculum.curriculumName = nextName;
    curriculum.version = nextVersion;

    if (description !== undefined) {
      curriculum.description = description.trim();
    }

    await curriculum.save();

    const updatedCurriculum = await populateCurriculum(
      Curriculum.findById(curriculum._id)
    ).lean();

    return res.status(200).json({
      success: true,
      message: "Curriculum updated successfully.",
      curriculum: updatedCurriculum
    });

  } catch (error) {
    return handleServerError(
      res,
      error,
      "Failed to update curriculum."
    );
  }
};

// ========================================
// 5. DEACTIVATE CURRICULUM
// PATCH /api/curricula/:id/deactivate
// ADMIN ONLY
// ========================================

export const deactivateCurriculum = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid curriculum ID."
      });
    }

    const curriculum = await Curriculum.findById(id);

    if (!curriculum) {
      return res.status(404).json({
        success: false,
        message: "Curriculum not found."
      });
    }

    if (!curriculum.isActive) {
      return res.status(200).json({
        success: true,
        message: "Curriculum is already inactive.",
        curriculum
      });
    }

    // Soft deactivation only
    curriculum.isActive = false;

    await curriculum.save();

    const updatedCurriculum = await populateCurriculum(
      Curriculum.findById(curriculum._id)
    ).lean();

    return res.status(200).json({
      success: true,
      message: "Curriculum deactivated successfully.",
      curriculum: updatedCurriculum
    });

  } catch (error) {
    return handleServerError(
      res,
      error,
      "Failed to deactivate curriculum."
    );
  }
};

// ========================================
// 6. ACTIVATE CURRICULUM
// PATCH /api/curricula/:id/activate
// ADMIN ONLY
// ========================================

export const activateCurriculum = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid curriculum ID."
      });
    }

    const curriculum = await Curriculum.findById(id);

    if (!curriculum) {
      return res.status(404).json({
        success: false,
        message: "Curriculum not found."
      });
    }

    // Department must be active
    const department = await validateDepartment(
      curriculum.department.toString()
    );

    if (!department) {
      return res.status(409).json({
        success: false,
        message:
          "Cannot activate curriculum because its department is inactive."
      });
    }

    // Effective Batch must be active
    const batch = await validateBatch(
      curriculum.department.toString(),
      curriculum.effectiveFromBatch.toString()
    );

    if (!batch) {
      return res.status(409).json({
        success: false,
        message:
          "Cannot activate curriculum because its effective batch is inactive or unavailable."
      });
    }

    if (curriculum.isActive) {
      const populatedCurriculum = await populateCurriculum(
        Curriculum.findById(curriculum._id)
      ).lean();

      return res.status(200).json({
        success: true,
        message: "Curriculum is already active.",
        curriculum: populatedCurriculum
      });
    }

    curriculum.isActive = true;

    await curriculum.save();

    const updatedCurriculum = await populateCurriculum(
      Curriculum.findById(curriculum._id)
    ).lean();

    return res.status(200).json({
      success: true,
      message: "Curriculum activated successfully.",
      curriculum: updatedCurriculum
    });

  } catch (error) {
    return handleServerError(
      res,
      error,
      "Failed to activate curriculum."
    );
  }
};
