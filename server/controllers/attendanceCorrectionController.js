
import mongoose from "mongoose";

import Student from "../models/Student.js";
import Attendance from "../models/Attendance.js";
import AttendanceCorrection from "../models/AttendanceCorrection.js";

// ========================================
// COMMON CONSTANTS
// ========================================

const ALLOWED_STATUSES = [
  "Present",
  "Absent",
  "Late"
];

const CORRECTION_STATUSES = [
  "Pending",
  "Approved",
  "Rejected"
];

// ========================================
// COMMON HELPERS
// ========================================

const isValidObjectId = (id) => {
  return (
    typeof id === "string" &&
    /^[a-f\d]{24}$/i.test(id) &&
    mongoose.Types.ObjectId.isValid(id)
  );
};

const getPagination = (query) => {
  const parsedPage = Number.parseInt(query.page, 10);
  const parsedLimit = Number.parseInt(query.limit, 10);

  const page = Number.isFinite(parsedPage)
    ? Math.max(1, parsedPage)
    : 1;

  const limit = Number.isFinite(parsedLimit)
    ? Math.min(100, Math.max(1, parsedLimit))
    : 20;

  return {
    page,
    limit,
    skip: (page - 1) * limit
  };
};

const handleServerError = (res, error, message) => {
  console.error(message, error);

  return res.status(500).json({
    success: false,
    message
  });
};

const getActiveStudent = async (userId) => {
  return Student.findOne({
    user: userId,
    isActive: true,
    academicStatus: {
      $in: ["Active", "Repeating", "Rejoining"]
    }
  })
    .select("_id user studentId fullName")
    .lean();
};

const populateCorrection = (query) => {
  return query
    .populate({
      path: "student",
      select: "studentId fullName department currentBatch batch"
    })
    .populate({
      path: "attendance",
      select: "status markedAt course teacher classSession",
      populate: [
        {
          path: "course",
          select: "courseCode courseName"
        },
        {
          path: "teacher",
          select: "teacherId fullName"
        },
        {
          path: "classSession",
          select: "sessionTitle topic date startTime room"
        }
      ]
    })
    .populate({
      path: "reviewedBy",
      select: "name fullName email"
    });
};

// ========================================
// 1. STUDENT: CREATE CORRECTION REQUEST
// ========================================

export const createCorrectionRequest = async (req, res) => {
  try {
    const {
      attendanceId,
      reason,
      requestedStatus
    } = req.body;

    // Validate attendance ID
    if (!isValidObjectId(attendanceId)) {
      return res.status(400).json({
        success: false,
        message: "Valid attendance ID is required."
      });
    }

    // Validate reason
    if (
      typeof reason !== "string" ||
      reason.trim().length < 5 ||
      reason.trim().length > 1000
    ) {
      return res.status(400).json({
        success: false,
        message: "Reason must contain 5 to 1000 characters."
      });
    }

    // Validate requested status
    if (!ALLOWED_STATUSES.includes(requestedStatus)) {
      return res.status(400).json({
        success: false,
        message: "Invalid requested attendance status."
      });
    }

    // Find active student
    const student = await getActiveStudent(req.user._id);

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Active student profile not found."
      });
    }

    // Find attendance belonging to this student
    const attendance = await Attendance.findOne({
      _id: attendanceId,
      student: student._id
    })
      .select("_id student status")
      .lean();

    if (!attendance) {
      return res.status(404).json({
        success: false,
        message: "Attendance record not found."
      });
    }

    // Prevent requesting the same status
    if (attendance.status === requestedStatus) {
      return res.status(400).json({
        success: false,
        message: "Attendance already has this status."
      });
    }

    // Prevent duplicate pending requests
    const existingRequest = await AttendanceCorrection.findOne({
      attendance: attendance._id,
      student: student._id,
      status: "Pending"
    })
      .select("_id")
      .lean();

    if (existingRequest) {
      return res.status(409).json({
        success: false,
        message: "A pending correction request already exists."
      });
    }

    // Create correction request
    const correction = await AttendanceCorrection.create({
      student: student._id,
      attendance: attendance._id,
      reason: reason.trim(),
      requestedStatus,
      status: "Pending"
    });

    return res.status(201).json({
      success: true,
      message:
        "Attendance correction request submitted successfully.",
      correction
    });

  } catch (error) {
    // Handle duplicate key errors
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A correction request already exists."
      });
    }

    if (error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }

    return handleServerError(
      res,
      error,
      "Failed to create correction request."
    );
  }
};

// ========================================
// 2. STUDENT: GET MY CORRECTION REQUESTS
// ========================================

export const getMyCorrectionRequests = async (req, res) => {
  try {
    const student = await getActiveStudent(req.user._id);

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Active student profile not found."
      });
    }

    const { page, limit, skip } = getPagination(
      req.query
    );

    const filter = {
      student: student._id
    };

    const [requests, total] = await Promise.all([
      populateCorrection(
        AttendanceCorrection.find(filter)
      )
        .sort({
          createdAt: -1,
          _id: -1
        })
        .skip(skip)
        .limit(limit)
        .lean(),

      AttendanceCorrection.countDocuments(filter)
    ]);

    return res.status(200).json({
      success: true,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      hasNextPage: page * limit < total,
      hasPrevPage: page > 1,
      requests
    });

  } catch (error) {
    return handleServerError(
      res,
      error,
      "Failed to load your correction requests."
    );
  }
};

// ========================================
// 3. ADMIN: GET ALL CORRECTION REQUESTS
// ========================================

export const getAllCorrectionRequests = async (req, res) => {
  try {
    const { page, limit, skip } = getPagination(
      req.query
    );

    const filter = {};

    // Optional status filter
    if (req.query.status !== undefined) {
      if (
        !CORRECTION_STATUSES.includes(req.query.status)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid correction request status."
        });
      }

      filter.status = req.query.status;
    }

    const [requests, total, pendingCount] = await Promise.all([
      populateCorrection(
        AttendanceCorrection.find(filter)
      )
        .sort({
          createdAt: -1,
          _id: -1
        })
        .skip(skip)
        .limit(limit)
        .lean(),

      AttendanceCorrection.countDocuments(filter),

      AttendanceCorrection.countDocuments({
        status: "Pending"
      })
    ]);

    return res.status(200).json({
      success: true,
      total,
      pendingCount,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      hasNextPage: page * limit < total,
      hasPrevPage: page > 1,
      requests
    });

  } catch (error) {
    return handleServerError(
      res,
      error,
      "Failed to load correction requests."
    );
  }
};

// ========================================
// 4. ADMIN: REVIEW CORRECTION REQUEST
// TRANSACTION-SAFE
// ========================================

export const reviewCorrectionRequest = async (req, res) => {
  const { id } = req.params;
  const { decision } = req.body;

  // Validate request ID
  if (!isValidObjectId(id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid correction request ID."
    });
  }

  // Validate decision
  if (!["Approved", "Rejected"].includes(decision)) {
    return res.status(400).json({
      success: false,
      message: "Decision must be Approved or Rejected."
    });
  }

  const dbSession = await mongoose.startSession();

  try {
    let reviewedCorrectionId = null;

    await dbSession.withTransaction(async () => {
      // Find pending correction request
      const correction = await AttendanceCorrection.findOne({
        _id: id,
        status: "Pending"
      }).session(dbSession);

      if (!correction) {
        const error = new Error(
          "Correction request not found or already reviewed."
        );

        error.statusCode = 404;
        throw error;
      }

      // =====================================
      // APPROVE REQUEST
      // =====================================

      if (decision === "Approved") {
        // Find original attendance
        const attendance = await Attendance.findOne({
          _id: correction.attendance,
          student: correction.student
        }).session(dbSession);

        if (!attendance) {
          const error = new Error(
            "Attendance record not found."
          );

          error.statusCode = 404;
          throw error;
        }

        // Prevent unnecessary update
        if (attendance.status === correction.requestedStatus) {
          const error = new Error(
            "Attendance already has the requested status."
          );

          error.statusCode = 409;
          throw error;
        }

        // Update original attendance
        attendance.status = correction.requestedStatus;

        await attendance.save({
          session: dbSession
        });
      }

      // =====================================
      // UPDATE CORRECTION REQUEST
      // =====================================

      correction.status = decision;
      correction.reviewedBy = req.user._id;

      await correction.save({
        session: dbSession
      });

      reviewedCorrectionId = correction._id;
    });

    // =====================================
    // FETCH UPDATED CORRECTION
    // =====================================

    const populatedCorrection = await populateCorrection(
      AttendanceCorrection.findById(
        reviewedCorrectionId
      )
    ).lean();

    if (!populatedCorrection) {
      return res.status(404).json({
        success: false,
        message: "Reviewed correction request not found."
      });
    }

    return res.status(200).json({
      success: true,
      message:
        `Correction request ${decision.toLowerCase()} successfully.`,
      correction: populatedCorrection
    });

  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message
      });
    }

    // MongoDB duplicate key error
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Correction request has already been processed."
      });
    }

    return handleServerError(
      res,
      error,
      "Failed to review correction request."
    );

  } finally {
    await dbSession.endSession();
  }
};
