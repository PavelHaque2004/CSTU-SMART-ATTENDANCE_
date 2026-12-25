import mongoose from "mongoose";
import Department from "../models/Department.js";

// ========================================
// COMMON HELPERS
// ========================================

const isValidObjectId = (id) => {
  return (
    typeof id === "string" &&
    /^[a-f\d]{24}$/i.test(id)
  );
};

const handleDuplicateError = (res, error) => {
  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "Department name or code already exists."
    });
  }

  return null;
};

const handleServerError = (res, error, message) => {
  console.error(message, error);

  return res.status(500).json({
    success: false,
    message
  });
};

const validateDepartmentData = (data, isUpdate = false) => {
  const { departmentName, departmentCode } = data;

  if (!isUpdate || departmentName !== undefined) {
    if (
      typeof departmentName !== "string" ||
      !departmentName.trim() ||
      departmentName.trim().length > 100
    ) {
      return "Department name must contain 1 to 100 characters.";
    }
  }

  if (!isUpdate || departmentCode !== undefined) {
    if (
      typeof departmentCode !== "string" ||
      !departmentCode.trim() ||
      departmentCode.trim().length > 20
    ) {
      return "Department code must contain 1 to 20 characters.";
    }
  }

  return null;
};


// ========================================
// 1. CREATE DEPARTMENT
// ========================================

export const createDepartment = async (req, res) => {
  try {
    const {
      departmentName,
      departmentCode
    } = req.body;

    const validationError = validateDepartmentData(
      req.body
    );

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError
      });
    }

    const normalizedName = departmentName.trim();
    const normalizedCode = departmentCode.trim().toUpperCase();

    // Check duplicate name or code
    const existingDepartment = await Department.findOne({
      $or: [
        {
          departmentName: normalizedName
        },
        {
          departmentCode: normalizedCode
        }
      ]
    })
      .select("_id departmentName departmentCode")
      .lean();

    if (existingDepartment) {
      return res.status(409).json({
        success: false,
        message: "Department name or code already exists."
      });
    }

    const department = await Department.create({
      departmentName: normalizedName,
      departmentCode: normalizedCode,
      isActive: true
    });

    return res.status(201).json({
      success: true,
      message: "Department created successfully.",
      department
    });

  } catch (error) {
    const duplicateResponse = handleDuplicateError(
      res,
      error
    );

    if (duplicateResponse) return duplicateResponse;

    return handleServerError(
      res,
      error,
      "Failed to create department."
    );
  }
};


// ========================================
// 2. GET ALL DEPARTMENTS
// ========================================

export const getDepartments = async (req, res) => {
  try {
    const filter = {};

    // Optional active filter
    if (req.query.isActive !== undefined) {
      if (!["true", "false"].includes(req.query.isActive)) {
        return res.status(400).json({
          success: false,
          message: "Invalid isActive filter."
        });
      }

      filter.isActive = req.query.isActive === "true";
    }

    const departments = await Department.find(filter)
      .select(
        "_id departmentName departmentCode isActive createdAt updatedAt"
      )
      .sort({
        departmentName: 1,
        _id: 1
      })
      .lean();

    return res.status(200).json({
      success: true,
      count: departments.length,
      departments
    });

  } catch (error) {
    return handleServerError(
      res,
      error,
      "Failed to load departments."
    );
  }
};


// ========================================
// 3. GET SINGLE DEPARTMENT
// ========================================

export const getDepartmentById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid department ID."
      });
    }

    const department = await Department.findById(id)
      .select(
        "_id departmentName departmentCode isActive createdAt updatedAt"
      )
      .lean();

    if (!department) {
      return res.status(404).json({
        success: false,
        message: "Department not found."
      });
    }

    return res.status(200).json({
      success: true,
      department
    });

  } catch (error) {
    return handleServerError(
      res,
      error,
      "Failed to load department."
    );
  }
};


// ========================================
// 4. UPDATE DEPARTMENT
// ========================================

export const updateDepartment = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid department ID."
      });
    }

    const {
      departmentName,
      departmentCode
    } = req.body;

    // Only allow approved fields
    const updateData = {};

    if (departmentName !== undefined) {
      updateData.departmentName = departmentName.trim();
    }

    if (departmentCode !== undefined) {
      updateData.departmentCode = departmentCode
        .trim()
        .toUpperCase();
    }

    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields provided for update."
      });
    }

    const validationError = validateDepartmentData(
      updateData,
      true
    );

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError
      });
    }

    const department = await Department.findByIdAndUpdate(
      id,
      {
        $set: updateData
      },
      {
        new: true,
        runValidators: true
      }
    );

    if (!department) {
      return res.status(404).json({
        success: false,
        message: "Department not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Department updated successfully.",
      department
    });

  } catch (error) {
    const duplicateResponse = handleDuplicateError(
      res,
      error
    );

    if (duplicateResponse) return duplicateResponse;

    return handleServerError(
      res,
      error,
      "Failed to update department."
    );
  }
};


// ========================================
// 5. SOFT DELETE DEPARTMENT
// ========================================

export const deleteDepartment = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid department ID."
      });
    }

    const department = await Department.findByIdAndUpdate(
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

    if (!department) {
      return res.status(404).json({
        success: false,
        message: "Department not found."
      });
    }

    if (!department.isActive) {
      return res.status(200).json({
        success: true,
        message: "Department is already inactive.",
        department
      });
    }

    return res.status(200).json({
      success: true,
      message: "Department deactivated successfully.",
      department
    });

  } catch (error) {
    return handleServerError(
      res,
      error,
      "Failed to deactivate department."
    );
  }
};