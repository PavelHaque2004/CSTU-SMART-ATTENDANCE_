import Department from "../models/Department.js";

// =====================================================
// COMMON HELPERS
// =====================================================

// OBJECT ID VALIDATION
const isValidObjectId = (id) => {
  return (
    typeof id === "string" &&
    /^[a-f\d]{24}$/i.test(id)
  );
};

// NORMALIZE DEPARTMENT NAME
const normalizeDepartmentName = (name) =>
  String(name || "").trim();

// NORMALIZE DEPARTMENT CODE
const normalizeDepartmentCode = (code) =>
  String(code || "").trim().toUpperCase();

// ESCAPE REGEX CHARACTERS
const escapeRegex = (value) => {
  return String(value).replace(
    /[.*+?^${}()|[\]\\]/g,
    "\\$&"
  );
};

// =====================================================
// VALIDATION HELPERS
// =====================================================

// DEPARTMENT NAME VALIDATION
const validateDepartmentName = (departmentName) => {
  if (
    typeof departmentName !== "string" ||
    departmentName.trim().length < 2 ||
    departmentName.trim().length > 100
  ) {
    return "Department name must contain 2 to 100 characters.";
  }

  return null;
};

// DEPARTMENT CODE VALIDATION
const validateDepartmentCode = (departmentCode) => {
  if (
    typeof departmentCode !== "string" ||
    !/^[A-Z0-9_-]{2,20}$/i.test(departmentCode.trim())
  ) {
    return "Department code must contain 2 to 20 letters, numbers, underscores or hyphens.";
  }

  return null;
};

// =====================================================
// SERVER ERROR HANDLER
// =====================================================

const handleServerError = (res, error, message) => {
  console.error(message, error);

  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "Department name or code already exists."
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
      message: "Invalid department information."
    });
  }

  return res.status(500).json({
    success: false,
    message
  });
};

// =====================================================
// 1. CREATE DEPARTMENT
// =====================================================

export const createDepartment = async (req, res) => {
  try {
    const {
      departmentName,
      departmentCode
    } = req.body;

    // =====================================
    // VALIDATE DEPARTMENT NAME
    // =====================================

    const nameError =
      validateDepartmentName(departmentName);

    if (nameError) {
      return res.status(400).json({
        success: false,
        message: nameError
      });
    }

    // =====================================
    // VALIDATE DEPARTMENT CODE
    // =====================================

    const codeError =
      validateDepartmentCode(departmentCode);

    if (codeError) {
      return res.status(400).json({
        success: false,
        message: codeError
      });
    }

    // =====================================
    // NORMALIZE INFORMATION
    // =====================================

    const normalizedName =
      normalizeDepartmentName(departmentName);

    const normalizedCode =
      normalizeDepartmentCode(departmentCode);

    // =====================================
    // CHECK DUPLICATES
    // =====================================

    const existingDepartment = await Department.findOne({
      $or: [
        {
          departmentName: {
            $regex: `^${escapeRegex(normalizedName)}$`,
            $options: "i"
          }
        },
        {
          departmentCode: normalizedCode
        }
      ]
    }).select("_id departmentName departmentCode");

    if (existingDepartment) {
      return res.status(409).json({
        success: false,
        message: "Department name or code already exists."
      });
    }

    // =====================================
    // CREATE DEPARTMENT
    // =====================================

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
    return handleServerError(
      res,
      error,
      "Failed to create department."
    );
  }
};

// =====================================================
// 2. GET ALL DEPARTMENTS
// =====================================================

export const getDepartments = async (req, res) => {
  try {
    const filter = {};

    // =====================================
    // ACTIVE / INACTIVE FILTER
    // =====================================

    if (req.query.isActive !== undefined) {
      if (
        !["true", "false"].includes(req.query.isActive)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid isActive filter."
        });
      }

      filter.isActive = req.query.isActive === "true";
    }

    // =====================================
    // SEARCH FILTER
    // =====================================

    if (
      typeof req.query.search === "string" &&
      req.query.search.trim()
    ) {
      const search = req.query.search.trim();

      if (search.length > 100) {
        return res.status(400).json({
          success: false,
          message: "Search text is too long."
        });
      }

      const escapedSearch = escapeRegex(search);

      filter.$or = [
        {
          departmentName: {
            $regex: escapedSearch,
            $options: "i"
          }
        },
        {
          departmentCode: {
            $regex: escapedSearch,
            $options: "i"
          }
        }
      ];
    }

    // =====================================
    // FETCH DEPARTMENTS
    // =====================================

    const departments = await Department.find(filter)
      .select(
        "_id departmentName departmentCode isActive createdAt updatedAt"
      )
      .sort({
        departmentName: 1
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

// =====================================================
// 3. GET SINGLE DEPARTMENT
// =====================================================

export const getDepartmentById = async (req, res) => {
  try {
    const { id } = req.params;

    // =====================================
    // VALIDATE ID
    // =====================================

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid department ID."
      });
    }

    // =====================================
    // FIND DEPARTMENT
    // =====================================

    const department = await Department.findById(id).lean();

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

// =====================================================
// 4. UPDATE DEPARTMENT
// =====================================================

export const updateDepartment = async (req, res) => {
  try {
    const { id } = req.params;

    // =====================================
    // VALIDATE ID
    // =====================================

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid department ID."
      });
    }

    // =====================================
    // VALIDATE REQUEST BODY
    // =====================================

    const allowedFields = ["departmentName"];

    const receivedFields = Object.keys(req.body || {});

    const invalidFields = receivedFields.filter(
      (field) => !allowedFields.includes(field)
    );

    if (invalidFields.length > 0) {
      return res.status(400).json({
        success: false,
        message:
          "Only departmentName can be updated. Department code and status cannot be changed through this endpoint.",
        invalidFields
      });
    }

    const { departmentName } = req.body;

    if (departmentName === undefined) {
      return res.status(400).json({
        success: false,
        message: "Department name is required."
      });
    }

    // =====================================
    // VALIDATE NAME
    // =====================================

    const nameError =
      validateDepartmentName(departmentName);

    if (nameError) {
      return res.status(400).json({
        success: false,
        message: nameError
      });
    }

    const normalizedName =
      normalizeDepartmentName(departmentName);

    // =====================================
    // FIND EXISTING DEPARTMENT
    // =====================================

    const currentDepartment =
      await Department.findById(id);

    if (!currentDepartment) {
      return res.status(404).json({
        success: false,
        message: "Department not found."
      });
    }

    // =====================================
    // CHECK DUPLICATE NAME
    // EXCLUDE CURRENT DEPARTMENT
    // =====================================

    const duplicateDepartment = await Department.findOne({
      _id: {
        $ne: id
      },

      departmentName: {
        $regex: `^${escapeRegex(normalizedName)}$`,
        $options: "i"
      }
    }).select("_id departmentName");

    if (duplicateDepartment) {
      return res.status(409).json({
        success: false,
        message:
          "Another department already uses this name."
      });
    }

    // =====================================
    // UPDATE NAME
    // =====================================

    currentDepartment.departmentName = normalizedName;

    await currentDepartment.save();

    return res.status(200).json({
      success: true,
      message: "Department updated successfully.",
      department: currentDepartment
    });

  } catch (error) {
    return handleServerError(
      res,
      error,
      "Failed to update department."
    );
  }
};

// =====================================================
// 5. DEACTIVATE DEPARTMENT
// =====================================================

export const deactivateDepartment = async (req, res) => {
  try {
    const { id } = req.params;

    // =====================================
    // VALIDATE ID
    // =====================================

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid department ID."
      });
    }

    // =====================================
    // FIND DEPARTMENT
    // =====================================

    const department = await Department.findById(id);

    if (!department) {
      return res.status(404).json({
        success: false,
        message: "Department not found."
      });
    }

    // =====================================
    // CHECK CURRENT STATUS
    // =====================================

    if (!department.isActive) {
      return res.status(200).json({
        success: true,
        message: "Department is already inactive.",
        department
      });
    }

    // =====================================
    // SOFT DEACTIVATION
    // =====================================

    department.isActive = false;

    await department.save();

    return res.status(200).json({
      success: true,
      message:
        "Department deactivated successfully. Historical records have been preserved.",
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

// =====================================================
// 6. ACTIVATE DEPARTMENT
// =====================================================

export const activateDepartment = async (req, res) => {
  try {
    const { id } = req.params;

    // =====================================
    // VALIDATE ID
    // =====================================

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid department ID."
      });
    }

    // =====================================
    // FIND DEPARTMENT
    // =====================================

    const department = await Department.findById(id);

    if (!department) {
      return res.status(404).json({
        success: false,
        message: "Department not found."
      });
    }

    // =====================================
    // CHECK CURRENT STATUS
    // =====================================

    if (department.isActive) {
      return res.status(200).json({
        success: true,
        message: "Department is already active.",
        department
      });
    }

    // =====================================
    // ACTIVATE DEPARTMENT
    // =====================================

    department.isActive = true;

    await department.save();

    return res.status(200).json({
      success: true,
      message: "Department activated successfully.",
      department
    });

  } catch (error) {
    return handleServerError(
      res,
      error,
      "Failed to activate department."
    );
  }
};

// =====================================================
// 7. DELETE ALIAS - BACKWARD COMPATIBILITY
// =====================================================

// IMPORTANT:
// Never permanently delete departments.
// Keep historical academic records safe.

export const deleteDepartment = deactivateDepartment;

// =====================================================
// 8. GET ACTIVE DEPARTMENTS - PUBLIC API
// =====================================================

export const getActiveDepartments = async (req, res) => {
  try {
    const departments = await Department.find({
      isActive: true
    })
      .select(
        "_id departmentName departmentCode isActive"
      )
      .sort({
        departmentName: 1
      })
      .lean();

    return res.status(200).json({
      success: true,
      count: departments.length,
      departments
    });

  } catch (error) {
    console.error(
      "Failed to load active departments:",
      error
    );

    return res.status(500).json({
      success: false,
      message: "Failed to load active departments."
    });
  }
};