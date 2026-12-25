import mongoose from "mongoose";

import Student from "../models/Student.js";
import Attendance from "../models/Attendance.js";
import AttendanceCorrection from "../models/AttendanceCorrection.js";

// ========================================
// COMMON HELPERS
// ========================================

const ALLOWED_STATUSES = ["Present", "Absent", "Late"];

const isValidObjectId = (id) => {
  return (
    typeof id === "string" &&
    /^[a-f\d]{24}$/i.test(id)
  );
};

const getPagination = (query) => {
  const page = Math.max(
    1,
    parseInt(query.page, 10) || 1
  );

  const limit = Math.min(
    100,
    Math.max(
      1,
      parseInt(query.limit, 10) || 20
    )
  );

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
    isActive: true
  })
    .select("_id user studentId fullName")
    .lean();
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
      !reason.trim() ||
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

    // Find active student profile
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

    // Check whether requested status is already applied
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
      message: "Attendance correction request submitted successfully.",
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

    return handleServerError(
      res,
      error,
      "Failed to create correction request."
    );
  }
};


// ========================================
// 2. STUDENT: GET MY CORRECTION REQUESTS
// PAGINATION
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
      AttendanceCorrection.find(filter)
        .select(
          "student attendance reason requestedStatus status reviewedBy createdAt updatedAt"
        )
        .populate({
          path: "attendance",
          select: "status markedAt course classSession",
          populate: {
            path: "course",
            select: "courseCode courseName"
          }
        })
        .populate({
          path: "reviewedBy",
          select: "name email"
        })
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
// PAGINATION
// ========================================

export const getAllCorrectionRequests = async (req, res) => {
  try {
    const { page, limit, skip } = getPagination(
      req.query
    );

    const filter = {};

    // Optional status filter
    if (req.query.status) {
      if (
        !["Pending", "Approved", "Rejected"].includes(
          req.query.status
        )
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid correction request status."
        });
      }

      filter.status = req.query.status;
    }

    const [requests, total, pendingCount] = await Promise.all([
      AttendanceCorrection.find(filter)
        .select(
          "student attendance reason requestedStatus status reviewedBy createdAt updatedAt"
        )
        .populate({
          path: "student",
          select: "studentId fullName department batch"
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
            }
          ]
        })
        .populate({
          path: "reviewedBy",
          select: "name email"
        })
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
// TRANSACTION-SAFE UPDATE
// ========================================

export const reviewCorrectionRequest = async (req, res) => {
  const { id } = req.params;
  const { decision } = req.body;

  if (!isValidObjectId(id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid correction request ID."
    });
  }

  if (!["Approved", "Rejected"].includes(decision)) {
    return res.status(400).json({
      success: false,
      message: "Decision must be Approved or Rejected."
    });
  }

  const dbSession = await mongoose.startSession();

  try {
    let reviewedCorrection = null;

    await dbSession.withTransaction(async () => {

      // Find only pending correction request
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

      // If approved, update original attendance
      if (decision === "Approved") {

        const attendance = await Attendance.findOneAndUpdate(
          {
            _id: correction.attendance,
            student: correction.student
          },
          {
            $set: {
              status: correction.requestedStatus
            }
          },
          {
            new: true,
            runValidators: true,
            session: dbSession
          }
        );

        if (!attendance) {
          const error = new Error(
            "Attendance record not found."
          );

          error.statusCode = 404;
          throw error;
        }
      }

      // Update correction request
      correction.status = decision;
      correction.reviewedBy = req.user._id;

      await correction.save({
        session: dbSession
      });

      reviewedCorrection = correction;
    });

    // Return populated document after transaction
    const populatedCorrection = await AttendanceCorrection.findById(
      reviewedCorrection._id
    )
      .populate({
        path: "student",
        select: "studentId fullName department batch"
      })
      .populate({
        path: "attendance",
        populate: [
          {
            path: "course",
            select: "courseCode courseName"
          },
          {
            path: "teacher",
            select: "teacherId fullName"
          }
        ]
      })
      .populate({
        path: "reviewedBy",
        select: "name email"
      })
      .lean();

    return res.status(200).json({
      success: true,
      message: `Correction request ${decision.toLowerCase()} successfully.`,
      correction: populatedCorrection
    });

  } catch (error) {

    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message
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