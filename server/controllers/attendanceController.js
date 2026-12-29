
import jwt from "jsonwebtoken";
import QRCode from "qrcode";
import mongoose from "mongoose";

import ClassSession from "../models/ClassSession.js";
import Course from "../models/Course.js";
import Teacher from "../models/Teacher.js";
import Student from "../models/Student.js";
import Enrollment from "../models/Enrollment.js";
import Attendance from "../models/Attendance.js";

// ========================================
// COMMON HELPERS
// ========================================

const getJWTSecret = () => {
  const secret = process.env.JWT_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error(
      "JWT_SECRET must be configured with at least 32 characters."
    );
  }

  return secret;
};

const isValidId = (id) => {
  return (
    typeof id === "string" &&
    mongoose.Types.ObjectId.isValid(id) &&
    new mongoose.Types.ObjectId(id).toString() === id
  );
};

const getPagination = (query, defaultLimit = 100) => {
  const parsedPage = Number.parseInt(query.page, 10);
  const parsedLimit = Number.parseInt(query.limit, 10);

  const page = Number.isFinite(parsedPage)
    ? Math.max(1, parsedPage)
    : 1;

  const limit = Number.isFinite(parsedLimit)
    ? Math.min(1000, Math.max(1, parsedLimit))
    : defaultLimit;

  return {
    page,
    limit,
    skip: (page - 1) * limit
  };
};

const getTeacherProfile = async (userId) => {
  return Teacher.findOne({
    user: userId,
    isActive: true
  })
    .select("_id user teacherId fullName")
    .lean();
};

const getStudentProfile = async (userId) => {
  return Student.findOne({
    user: userId,
    isActive: true
  })
    .select(
      "_id user studentId fullName department currentBatch batch year semester academicSemester academicStatus isActive"
    )
    .lean();
};

const getSemesterNumber = (semester) => {
  const match = String(semester || "").match(
    /^([1-8])(?:st|nd|rd|th) Semester$/
  );

  return match ? Number(match[1]) : null;
};

const handleServerError = (res, error, message) => {
  console.error(message, error);

  return res.status(500).json({
    success: false,
    message
  });
};

// ========================================
// STUDENT COURSE ELIGIBILITY
// ========================================

const validateStudentCourseEligibility = (
  student,
  course
) => {
  const allowedStatuses = [
    "Active",
    "Repeating",
    "Rejoining"
  ];

  if (!student || !course) {
    return {
      valid: false,
      message: "Student or course information is missing."
    };
  }

  if (!student.isActive) {
    return {
      valid: false,
      message: "Your student profile is inactive."
    };
  }

  if (!allowedStatuses.includes(student.academicStatus || "Active")) {
    return {
      valid: false,
      message: "Your academic status does not allow attendance."
    };
  }

  const department = String(
    student.department || ""
  ).trim().toUpperCase();

  const currentBatch = String(
    student.currentBatch || student.batch || ""
  ).trim();

  const semesterNumber = getSemesterNumber(
    student.semester
  );

  if (!department || !currentBatch || !semesterNumber) {
    return {
      valid: false,
      message: "Your current academic information is incomplete."
    };
  }

  const academicYear = Math.ceil(
    semesterNumber / 2
  );

  const courseSemester =
    semesterNumber % 2 === 0
      ? "2nd Semester"
      : "1st Semester";

  if (Number(student.year) !== academicYear) {
    return {
      valid: false,
      message: "Your academic year does not match your semester."
    };
  }

  if (
    String(course.batch || "").trim() !== currentBatch ||
    Number(course.year) !== academicYear ||
    course.semester !== courseSemester
  ) {
    return {
      valid: false,
      message:
        "This course does not belong to your current academic batch or semester."
    };
  }

  const targetDepartments = Array.isArray(
    course.targetDepartments
  )
    ? course.targetDepartments.map((item) =>
        String(item).trim().toUpperCase()
      )
    : [
        String(course.department || "")
          .trim()
          .toUpperCase()
      ];

  if (!targetDepartments.includes(department)) {
    return {
      valid: false,
      message: "This course is not assigned to your department."
    };
  }

  return {
    valid: true,
    message: "Student is eligible for this course."
  };
};

// ========================================
// 1. START CLASS SESSION
// ========================================

export const startClass = async (req, res) => {
  try {
    const { courseId, topic, room } = req.body;

    if (!courseId || !isValidId(courseId)) {
      return res.status(400).json({
        success: false,
        message: "Valid course ID is required."
      });
    }

    if (
      topic !== undefined &&
      (typeof topic !== "string" || topic.length > 200)
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Topic must be a string with a maximum of 200 characters."
      });
    }

    if (
      room !== undefined &&
      (typeof room !== "string" || room.length > 100)
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Room must be a string with a maximum of 100 characters."
      });
    }

    const teacher = await getTeacherProfile(req.user._id);

    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: "Teacher profile not found."
      });
    }

    const course = await Course.findOne({
      _id: courseId,
      teacher: teacher._id,
      isActive: true
    })
      .select("_id courseName courseCode")
      .lean();

    if (!course) {
      return res.status(403).json({
        success: false,
        message: "You are not assigned to this course."
      });
    }

    const existingSession = await ClassSession.findOne({
      teacher: teacher._id,
      status: "Active"
    })
      .select("_id course sessionTitle topic startTime status")
      .lean();

    if (existingSession) {
      return res.status(409).json({
        success: false,
        message: "You already have an active class session.",
        session: existingSession
      });
    }

    const now = new Date();

    const sessionTopic =
      topic?.trim() || course.courseName;

    const session = await ClassSession.create({
      course: course._id,
      teacher: teacher._id,
      topic: sessionTopic,
      sessionTitle: sessionTopic,
      room: room?.trim() || "",
      date: now,
      startTime: now,
      status: "Active",
      qrVersion: 0,
      qrToken: null,
      qrExpiresAt: null
    });

    return res.status(201).json({
      success: true,
      message: "Class started successfully.",
      session
    });

  } catch (error) {
    return handleServerError(
      res,
      error,
      "Failed to start class."
    );
  }
};

// ========================================
// 2. GENERATE DYNAMIC QR
// ========================================

export const generateQR = async (req, res) => {
  try {
    const { sessionId } = req.params;

    if (!isValidId(sessionId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid session ID."
      });
    }

    const secret = getJWTSecret();

    const teacher = await getTeacherProfile(req.user._id);

    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: "Teacher profile not found."
      });
    }

    // Increment QR version atomically.
    // Previous QR tokens become invalid immediately.
    const session = await ClassSession.findOneAndUpdate(
      {
        _id: sessionId,
        teacher: teacher._id,
        status: "Active"
      },
      {
        $inc: {
          qrVersion: 1
        },
        $set: {
          qrToken: null,
          qrExpiresAt: null
        }
      },
      {
        new: true,
        runValidators: true
      }
    )
      .select("_id course teacher qrVersion status")
      .lean();

    if (!session) {
      return res.status(404).json({
        success: false,
        message: "Active session not found."
      });
    }

    const expiresAt = new Date(
      Date.now() + 15000
    );

    const token = jwt.sign(
      {
        sessionId: session._id.toString(),
        courseId: session.course.toString(),
        version: session.qrVersion,
        type: "attendance_qr"
      },
      secret,
      {
        expiresIn: "15s",
        algorithm: "HS256"
      }
    );

    const qrImage = await QRCode.toDataURL(
      JSON.stringify({ token }),
      {
        errorCorrectionLevel: "M",
        margin: 2,
        width: 300
      }
    );

    // Save the latest QR token and expiry.
    // Update only if this QR version is still current.
    const updateResult = await ClassSession.updateOne(
      {
        _id: session._id,
        teacher: teacher._id,
        status: "Active",
        qrVersion: session.qrVersion
      },
      {
        $set: {
          qrToken: token,
          qrExpiresAt: expiresAt
        }
      }
    );

    if (updateResult.modifiedCount !== 1) {
      return res.status(409).json({
        success: false,
        message:
          "QR was replaced or the class ended. Please generate a new QR."
      });
    }

    return res.status(200).json({
      success: true,
      message: "QR generated successfully.",
      qrCode: qrImage,
      expiresIn: 15,
      expiresAt,
      version: session.qrVersion
    });

  } catch (error) {
    return handleServerError(
      res,
      error,
      "Failed to generate QR code."
    );
  }
};

// ========================================
// 3. STUDENT SCAN QR
// ========================================

export const scanQR = async (req, res) => {
  try {
    const { token } = req.body;

    if (
      typeof token !== "string" ||
      !token ||
      token.length > 4096
    ) {
      return res.status(400).json({
        success: false,
        message: "A valid QR token is required."
      });
    }

    const secret = getJWTSecret();

    let decoded;

    try {
      decoded = jwt.verify(token, secret, {
        algorithms: ["HS256"]
      });
    } catch {
      return res.status(401).json({
        success: false,
        message: "QR expired or invalid. Scan the latest QR."
      });
    }

    if (
      decoded.type !== "attendance_qr" ||
      !decoded.sessionId ||
      !decoded.courseId ||
      !Number.isInteger(decoded.version) ||
      decoded.version < 1
    ) {
      return res.status(401).json({
        success: false,
        message: "Invalid attendance QR."
      });
    }

    if (
      !isValidId(decoded.sessionId) ||
      !isValidId(decoded.courseId)
    ) {
      return res.status(401).json({
        success: false,
        message: "Invalid QR information."
      });
    }

    const student = await getStudentProfile(req.user._id);

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Active student profile not found."
      });
    }

    // =====================================
    // FIND ACTIVE SESSION AND VALID QR
    // =====================================

    const session = await ClassSession.findOne({
      _id: decoded.sessionId,
      course: decoded.courseId,
      status: "Active",
      qrVersion: decoded.version,
      qrToken: token,
      qrExpiresAt: {
        $gt: new Date()
      }
    })
      .select("_id course teacher qrVersion status")
      .lean();

    if (!session) {
      return res.status(401).json({
        success: false,
        message:
          "This QR is expired, invalid, or has been replaced."
      });
    }

    // =====================================
    // FIND ACTIVE COURSE
    // =====================================

    const course = await Course.findOne({
      _id: session.course,
      isActive: true
    })
      .select(
        "_id department targetDepartments batch year semester isActive"
      )
      .lean();

    if (!course) {
      return res.status(403).json({
        success: false,
        message: "This course is no longer active."
      });
    }

    // =====================================
    // VALIDATE CURRENT ACADEMIC ELIGIBILITY
    // =====================================

    const eligibility =
      validateStudentCourseEligibility(
        student,
        course
      );

    if (!eligibility.valid) {
      return res.status(403).json({
        success: false,
        message: eligibility.message
      });
    }

    // =====================================
    // CHECK ACTIVE ENROLLMENT
    // =====================================

    const enrollment = await Enrollment.findOne({
      student: student._id,
      course: session.course,
      isActive: true,
      enrollmentDate: {
        $lte: new Date()
      }
    })
      .select("_id")
      .lean();

    if (!enrollment) {
      return res.status(403).json({
        success: false,
        message:
          "You are not actively enrolled in this course."
      });
    }

    // =====================================
    // CHECK EXISTING ATTENDANCE
    // =====================================

    const existingAttendance = await Attendance.findOne({
      student: student._id,
      classSession: session._id
    })
      .select("_id")
      .lean();

    if (existingAttendance) {
      return res.status(409).json({
        success: false,
        message: "Attendance already submitted."
      });
    }

    // =====================================
    // RECHECK SESSION, TOKEN AND EXPIRY
    // =====================================

    const currentSession = await ClassSession.findOne({
      _id: session._id,
      course: session.course,
      teacher: session.teacher,
      status: "Active",
      qrVersion: decoded.version,
      qrToken: token,
      qrExpiresAt: {
        $gt: new Date()
      }
    })
      .select("_id")
      .lean();

    if (!currentSession) {
      return res.status(401).json({
        success: false,
        message:
          "QR is no longer active. Scan the latest QR."
      });
    }

    // =====================================
    // CREATE ATTENDANCE
    // =====================================

    const attendance = await Attendance.create({
      student: student._id,
      classSession: session._id,
      course: session.course,
      teacher: session.teacher,
      status: "Present",
      attendanceMethod: "QR",
      markedAt: new Date()
    });

    return res.status(201).json({
      success: true,
      message: "Attendance marked successfully.",
      attendance
    });

  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Attendance already submitted."
      });
    }

    return handleServerError(
      res,
      error,
      "Failed to mark attendance."
    );
  }
};

// ========================================
// 4. END CLASS
// ========================================

export const endClass = async (req, res) => {
  try {
    const { sessionId } = req.params;

    if (!isValidId(sessionId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid session ID."
      });
    }

    const teacher = await getTeacherProfile(req.user._id);

    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: "Teacher profile not found."
      });
    }

    const session = await ClassSession.findOneAndUpdate(
      {
        _id: sessionId,
        teacher: teacher._id,
        status: "Active"
      },
      {
        $set: {
          status: "Completed",
          endTime: new Date(),
          qrToken: null,
          qrExpiresAt: null
        },
        $inc: {
          qrVersion: 1
        }
      },
      {
        new: true,
        runValidators: true
      }
    );

    if (!session) {
      return res.status(404).json({
        success: false,
        message: "Active session not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Class ended successfully.",
      session
    });

  } catch (error) {
    return handleServerError(
      res,
      error,
      "Failed to end class."
    );
  }
};

// ========================================
// 5. LIVE SESSION ATTENDANCE
// ========================================

export const getSessionAttendance = async (req, res) => {
  try {
    const { sessionId } = req.params;

    if (!isValidId(sessionId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid session ID."
      });
    }

    const { page, limit, skip } = getPagination(
      req.query,
      1000
    );

    const teacher = await getTeacherProfile(req.user._id);

    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: "Teacher profile not found."
      });
    }

    const session = await ClassSession.findOne({
      _id: sessionId,
      teacher: teacher._id
    })
      .populate({
        path: "course",
        select: "courseCode courseName"
      })
      .lean();

    if (!session) {
      return res.status(404).json({
        success: false,
        message: "Session not found."
      });
    }

    const filter = {
      classSession: session._id
    };

    const [attendance, total] = await Promise.all([
      Attendance.find(filter)
        .select(
          "student status attendanceMethod markedAt"
        )
        .populate({
          path: "student",
          select:
            "studentId fullName email department currentBatch batch semester"
        })
        .sort({
          markedAt: -1,
          _id: -1
        })
        .skip(skip)
        .limit(limit)
        .lean(),

      Attendance.countDocuments(filter)
    ]);

    return res.status(200).json({
      success: true,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      hasNextPage: page * limit < total,
      hasPrevPage: page > 1,
      session,
      attendance
    });

  } catch (error) {
    return handleServerError(
      res,
      error,
      "Failed to load session attendance."
    );
  }
};

// ========================================
// 6. STUDENT ATTENDANCE HISTORY
// ========================================

export const getMyAttendance = async (req, res) => {
  try {
    const student = await getStudentProfile(req.user._id);

    if (!student) {
      return res.status(404).json({
        success: false,
        message:
          "Student profile not found. Contact administrator."
      });
    }

    const { page, limit, skip } = getPagination(
      req.query,
      1000
    );

    const filter = {
      student: student._id
    };

    const [attendance, total] = await Promise.all([
      Attendance.find(filter)
        .select(
          "student course teacher classSession status attendanceMethod markedAt createdAt"
        )
        .populate({
          path: "course",
          select:
            "courseCode courseName credit semester department batch"
        })
        .populate({
          path: "teacher",
          select: "fullName teacherId"
        })
        .populate({
          path: "classSession",
          select:
            "topic sessionTitle startTime endTime date room status"
        })
        .sort({
          markedAt: -1,
          _id: -1
        })
        .skip(skip)
        .limit(limit)
        .lean(),

      Attendance.countDocuments(filter)
    ]);

    return res.status(200).json({
      success: true,
      message: "Student attendance fetched successfully.",
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      hasNextPage: page * limit < total,
      hasPrevPage: page > 1,
      attendance
    });

  } catch (error) {
    return handleServerError(
      res,
      error,
      "Failed to load attendance records."
    );
  }
};

// ========================================
// 7. TEACHER MY COURSES
// ========================================

export const getMyCourses = async (req, res) => {
  try {
    const teacher = await getTeacherProfile(req.user._id);

    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: "Teacher profile not found."
      });
    }

    const courses = await Course.find({
      teacher: teacher._id,
      isActive: true
    })
      .select(
        "courseCode courseName department semester batch session credit teacher"
      )
      .sort({
        courseCode: 1
      })
      .lean();

    return res.status(200).json({
      success: true,
      total: courses.length,
      courses
    });

  } catch (error) {
    return handleServerError(
      res,
      error,
      "Failed to load teacher courses."
    );
  }
};
