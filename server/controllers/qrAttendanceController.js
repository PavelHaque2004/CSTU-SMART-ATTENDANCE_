import crypto from "crypto";
import mongoose from "mongoose";
import QRCode from "qrcode";

import QRSession from "../models/QRSession.js";
import QRAttendance from "../models/QRAttendance.js";
import Course from "../models/Course.js";
import Student from "../models/Student.js";
import Enrollment from "../models/Enrollment.js";
import Teacher from "../models/Teacher.js";

const QR_VALIDITY = 15 * 1000;

// ========================================
// COMMON HELPERS
// ========================================

const isValidObjectId = (id) => {
  return (
    typeof id === "string" &&
    mongoose.Types.ObjectId.isValid(id)
  );
};

const getPagination = (query = {}, defaultLimit = 20) => {
  const page = Math.max(
    1,
    Number.parseInt(query.page, 10) || 1
  );

  const limit = Math.min(
    100,
    Math.max(
      1,
      Number.parseInt(query.limit, 10) || defaultLimit
    )
  );

  return {
    page,
    limit,
    skip: (page - 1) * limit
  };
};

const getStudentProfile = async (userId) => {
  return Student.findOne({
    user: userId,
    isActive: true
  }).lean();
};

const getTeacherProfile = async (userId) => {
  return Teacher.findOne({
    user: userId,
    isActive: true
  }).lean();
};

const canManageCourse = async (course, user) => {
  if (user.role === "admin") {
    return true;
  }

  if (user.role !== "teacher" || !course.teacher) {
    return false;
  }

  const teacher = await getTeacherProfile(user._id);

  if (!teacher) {
    return false;
  }

  return (
    course.teacher.toString() ===
    teacher._id.toString()
  );
};

const canManageSession = (session, user) => {
  if (user.role === "admin") {
    return true;
  }

  return (
    user.role === "teacher" &&
    session.teacher?.toString() ===
      user._id.toString()
  );
};

const isValidQRToken = (storedToken, receivedToken) => {
  if (
    typeof storedToken !== "string" ||
    typeof receivedToken !== "string"
  ) {
    return false;
  }

  const stored = Buffer.from(storedToken, "utf8");
  const received = Buffer.from(receivedToken, "utf8");

  if (stored.length !== received.length) {
    return false;
  }

  return crypto.timingSafeEqual(stored, received);
};

const emptyAnalytics = (student) => {
  return {
    success: true,

    student: {
      name: student.fullName,
      studentId: student.studentId,
      department: student.department,
      batch: student.batch,
      semester: student.semester
    },

    overview: {
      totalClasses: 0,
      present: 0,
      absent: 0,
      percentage: 0
    },

    courses: [],
    monthly: []
  };
};

const getEnrollmentStartDate = (enrollment) => {
  return enrollment.enrollmentDate ||
    enrollment.createdAt ||
    new Date(0);
};

// ========================================
// 1. CREATE QR SESSION
// ========================================

export const createQRSession = async (req, res) => {
  try {
    const {
      courseId,
      sessionTitle,
      room,
      duration
    } = req.body;

    if (
      !isValidObjectId(courseId) ||
      typeof sessionTitle !== "string" ||
      !sessionTitle.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid course and session title are required."
      });
    }

    if (sessionTitle.trim().length > 150) {
      return res.status(400).json({
        success: false,
        message: "Session title cannot exceed 150 characters."
      });
    }

    if (
      room !== undefined &&
      (typeof room !== "string" || room.length > 100)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid room value."
      });
    }

    const durationMinutes = Number(duration ?? 60);

    if (
      !Number.isFinite(durationMinutes) ||
      durationMinutes < 1 ||
      durationMinutes > 240
    ) {
      return res.status(400).json({
        success: false,
        message: "Duration must be between 1 and 240 minutes."
      });
    }

    const course = await Course.findOne({
      _id: courseId,
      isActive: true
    });

    if (!course) {
      return res.status(404).json({
        success: false,
        message: "Active course not found."
      });
    }

    const authorized = await canManageCourse(
      course,
      req.user
    );

    if (!authorized) {
      return res.status(403).json({
        success: false,
        message: "You cannot create a session for this course."
      });
    }

    const now = new Date();

    const session = await QRSession.create({
      course: course._id,
      teacher: req.user._id,

      sessionTitle: sessionTitle.trim(),

      room: room?.trim() || "Not specified",

      status: "Active",

      sessionExpiresAt: new Date(
        now.getTime() +
        durationMinutes * 60 * 1000
      ),

      totalAttendance: 0
    });

    return res.status(201).json({
      success: true,
      message: "QR attendance session created successfully.",
      session
    });

  } catch (error) {
    console.error("Create QR Session:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create QR session."
    });
  }
};

// ========================================
// 2. GENERATE QR CODE
// ========================================

export const generateQRCode = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid session ID."
      });
    }

    const existingSession = await QRSession.findById(id);

    if (!existingSession) {
      return res.status(404).json({
        success: false,
        message: "Session not found."
      });
    }

    if (!canManageSession(existingSession, req.user)) {
      return res.status(403).json({
        success: false,
        message: "Not authorized."
      });
    }

    const now = new Date();

    if (
      existingSession.status !== "Active" ||
      !existingSession.sessionExpiresAt ||
      existingSession.sessionExpiresAt <= now
    ) {
      return res.status(400).json({
        success: false,
        message: "Session has expired or ended."
      });
    }

    const token = crypto
      .randomBytes(32)
      .toString("hex");

    const qrExpiresAt = new Date(
      Math.min(
        now.getTime() + QR_VALIDITY,
        existingSession.sessionExpiresAt.getTime()
      )
    );

    // Atomically update token and expiry.
    // Concurrent QR generation invalidates the older token.

    const session = await QRSession.findOneAndUpdate(
      {
        _id: id,
        status: "Active",
        sessionExpiresAt: {
          $gt: now
        },
        teacher: existingSession.teacher
      },
      {
        $set: {
          qrToken: token,
          qrExpiresAt
        }
      },
      {
        new: true
      }
    );

    if (!session) {
      return res.status(400).json({
        success: false,
        message: "Session has already ended."
      });
    }

    const qrPayload = JSON.stringify({
      sessionId: session._id.toString(),
      token
    });

    const qrCode = await QRCode.toDataURL(
      qrPayload,
      {
        width: 350,
        margin: 2,
        errorCorrectionLevel: "H"
      }
    );

    return res.status(200).json({
      success: true,
      qrCode,
      expiresAt: qrExpiresAt,
      validitySeconds: Math.max(
        0,
        Math.floor((qrExpiresAt.getTime() - Date.now()) / 1000)
      )
    });

  } catch (error) {
    console.error("Generate QR:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to generate QR code."
    });
  }
};

// ========================================
// 3. STUDENT QR CHECK-IN
// ========================================

export const studentQRCheckIn = async (req, res) => {
  try {
    const {
      sessionId,
      token
    } = req.body;

    if (
      !isValidObjectId(sessionId) ||
      typeof token !== "string" ||
      !/^[a-f0-9]{64}$/i.test(token)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid QR code."
      });
    }

    if (req.user.role !== "student") {
      return res.status(403).json({
        success: false,
        message: "Only students can submit attendance."
      });
    }

    const student = await getStudentProfile(
      req.user._id
    );

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student profile not found."
      });
    }

    const now = new Date();

    const session = await QRSession.findById(sessionId);

    if (!session) {
      return res.status(404).json({
        success: false,
        message: "Attendance session not found."
      });
    }

    if (
      session.status !== "Active" ||
      !session.sessionExpiresAt ||
      session.sessionExpiresAt <= now
    ) {
      return res.status(400).json({
        success: false,
        message: "Attendance session has ended."
      });
    }

    if (
      !session.qrToken ||
      !session.qrExpiresAt ||
      session.qrExpiresAt <= now ||
      !isValidQRToken(session.qrToken, token)
    ) {
      return res.status(400).json({
        success: false,
        message: "QR code expired. Scan the latest QR."
      });
    }

    // ====================================
    // VERIFY ENROLLMENT
    // ====================================

    const enrollment = await Enrollment.findOne({
      student: student._id,
      course: session.course,
      isActive: true,
      enrollmentDate: {
        $lte: now
      }
    }).select("_id");

    if (!enrollment) {
      return res.status(403).json({
        success: false,
        message: "You are not enrolled in this course."
      });
    }

    // ====================================
    // VERIFY TOKEN AGAIN BEFORE INSERT
    // ====================================

    const validSession = await QRSession.findOne({
      _id: session._id,
      status: "Active",
      sessionExpiresAt: {
        $gt: new Date()
      },
      qrToken: token,
      qrExpiresAt: {
        $gt: new Date()
      }
    }).select("_id");

    if (!validSession) {
      return res.status(400).json({
        success: false,
        message: "QR code expired or session has ended."
      });
    }

    // ====================================
    // PREVENT DUPLICATE ATTENDANCE
    // ====================================

    const existing = await QRAttendance.findOne({
      session: session._id,
      student: req.user._id
    }).select("_id");

    if (existing) {
      return res.status(409).json({
        success: false,
        message: "Attendance already submitted."
      });
    }

    const attendance = await QRAttendance.create({
      session: session._id,
      student: req.user._id,
      status: "Present",
      markedAt: new Date(),
      method: "QR"
    });

    // ====================================
    // UPDATE SESSION ATTENDANCE COUNT
    // ====================================

    await QRSession.updateOne(
      {
        _id: session._id
      },
      {
        $inc: {
          totalAttendance: 1
        }
      }
    );

    return res.status(201).json({
      success: true,
      message: "Attendance submitted successfully.",
      attendance
    });

  } catch (error) {
    if (
      error.code === 11000 ||
      error?.keyPattern?.session
    ) {
      return res.status(409).json({
        success: false,
        message: "Attendance already submitted."
      });
    }

    console.error("QR Check-In:", error);

    return res.status(500).json({
      success: false,
      message: "Attendance submission failed."
    });
  }
};

// ========================================
// 4. GET TEACHER QR SESSIONS
// ========================================

export const getMyQRSessions = async (req, res) => {
  try {
    const { page, limit, skip } = getPagination(
      req.query
    );

    const filter = {};

    if (req.user.role === "teacher") {
      filter.teacher = req.user._id;
    }

    const [sessions, total] = await Promise.all([
      QRSession.find(filter)
        .populate(
          "course",
          "courseCode courseName credit"
        )
        .sort({
          createdAt: -1,
          _id: -1
        })
        .skip(skip)
        .limit(limit)
        .lean(),

      QRSession.countDocuments(filter)
    ]);

    return res.status(200).json({
      success: true,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      sessions
    });

  } catch (error) {
    console.error("Get QR Sessions:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load sessions."
    });
  }
};

// ========================================
// 5. GET SESSION ATTENDANCE
// ========================================

export const getSessionAttendance = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid session ID."
      });
    }

    const session = await QRSession.findById(id).select(
      "_id teacher course"
    );

    if (!session) {
      return res.status(404).json({
        success: false,
        message: "Session not found."
      });
    }

    if (!canManageSession(session, req.user)) {
      return res.status(403).json({
        success: false,
        message: "Not authorized."
      });
    }

    const { page, limit, skip } = getPagination(
      req.query
    );

    const filter = {
      session: session._id
    };

    const [records, total] = await Promise.all([
      QRAttendance.find(filter)
        .populate(
          "student",
          "name email"
        )
        .sort({
          markedAt: -1,
          _id: -1
        })
        .skip(skip)
        .limit(limit)
        .lean(),

      QRAttendance.countDocuments(filter)
    ]);

    return res.status(200).json({
      success: true,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      records
    });

  } catch (error) {
    console.error("Session Attendance:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load attendance records."
    });
  }
};

// ========================================
// 6. END QR SESSION
// ========================================

export const endQRSession = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid session ID."
      });
    }

    const session = await QRSession.findById(id);

    if (!session) {
      return res.status(404).json({
        success: false,
        message: "Session not found."
      });
    }

    if (!canManageSession(session, req.user)) {
      return res.status(403).json({
        success: false,
        message: "Not authorized."
      });
    }

    const updatedSession = await QRSession.findOneAndUpdate(
      {
        _id: id,
        status: "Active"
      },
      {
        $set: {
          status: "Completed",
          qrToken: null,
          qrExpiresAt: null
        }
      },
      {
        new: true
      }
    );

    if (!updatedSession) {
      return res.status(400).json({
        success: false,
        message: "Session is already ended."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Attendance session ended successfully."
    });

  } catch (error) {
    console.error("End QR Session:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to end session."
    });
  }
};

// ========================================
// 7. STUDENT ATTENDANCE HISTORY
// ========================================

export const getMyAttendanceHistory = async (req, res) => {
  try {
    const student = await getStudentProfile(
      req.user._id
    );

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student profile not found."
      });
    }

    const { page, limit, skip } = getPagination(
      req.query,
      10
    );

    const enrollments = await Enrollment.find({
      student: student._id,
      isActive: true
    })
      .select("course enrollmentDate createdAt")
      .lean();

    if (!enrollments.length) {
      return res.status(200).json({
        success: true,
        total: 0,
        page,
        limit,
        totalPages: 0,
        records: []
      });
    }

    const sessionConditions = enrollments.map(
      (enrollment) => ({
        course: enrollment.course,
        createdAt: {
          $gte: getEnrollmentStartDate(enrollment)
        }
      })
    );

    const eligibleSessions = await QRSession.find({
      $or: sessionConditions
    }).select("_id");

    const sessionIds = eligibleSessions.map(
      (session) => session._id
    );

    if (!sessionIds.length) {
      return res.status(200).json({
        success: true,
        total: 0,
        page,
        limit,
        totalPages: 0,
        records: []
      });
    }

    const filter = {
      student: req.user._id,
      session: {
        $in: sessionIds
      }
    };

    const [records, total] = await Promise.all([
      QRAttendance.find(filter)
        .populate({
          path: "session",
          populate: {
            path: "course",
            select: "courseCode courseName credit"
          }
        })
        .sort({
          markedAt: -1,
          _id: -1
        })
        .skip(skip)
        .limit(limit)
        .lean(),

      QRAttendance.countDocuments(filter)
    ]);

    return res.status(200).json({
      success: true,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      records
    });

  } catch (error) {
    console.error("Attendance History:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load attendance history."
    });
  }
};

// ========================================
// 8. STUDENT ATTENDANCE ANALYTICS
// ========================================

export const getMyAttendanceAnalytics = async (req, res) => {
  try {
    const student = await getStudentProfile(
      req.user._id
    );

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student profile not found."
      });
    }

    // ====================================
    // ACTIVE ENROLLMENTS
    // ====================================

    const enrollments = await Enrollment.find({
      student: student._id,
      isActive: true
    })
      .populate({
        path: "course",
        match: {
          isActive: true
        },
        select: "courseCode courseName credit"
      })
      .lean();

    const validEnrollments = enrollments.filter(
      (enrollment) => enrollment.course
    );

    if (!validEnrollments.length) {
      return res.status(200).json(
        emptyAnalytics(student)
      );
    }

    const courseIds = validEnrollments.map(
      (enrollment) => enrollment.course._id
    );

    // ====================================
    // GET COMPLETED SESSIONS
    // ====================================

    const allSessions = await QRSession.find({
      course: {
        $in: courseIds
      },
      status: "Completed"
    })
      .select("_id course createdAt")
      .lean();

    // ====================================
    // FILTER SESSIONS AFTER ENROLLMENT
    // ====================================

    const enrollmentMap = new Map();

    validEnrollments.forEach((enrollment) => {
      enrollmentMap.set(
        enrollment.course._id.toString(),
        getEnrollmentStartDate(enrollment)
      );
    });

    const sessions = allSessions.filter((session) => {
      const enrollmentDate = enrollmentMap.get(
        session.course.toString()
      );

      return (
        enrollmentDate &&
        session.createdAt >= enrollmentDate
      );
    });

    const sessionIds = sessions.map(
      (session) => session._id
    );

    // ====================================
    // GET STUDENT ATTENDANCE
    // ====================================

    const attendanceRecords = sessionIds.length
      ? await QRAttendance.find({
          student: req.user._id,
          session: {
            $in: sessionIds
          }
        })
          .select("session")
          .lean()
      : [];

    const presentSessionIds = new Set(
      attendanceRecords.map((record) =>
        record.session.toString()
      )
    );

    // ====================================
    // OVERALL STATISTICS
    // ====================================

    const totalClasses = sessions.length;

    const present = presentSessionIds.size;

    const absent = Math.max(
      0,
      totalClasses - present
    );

    const percentage = totalClasses
      ? Number(
          ((present / totalClasses) * 100).toFixed(2)
        )
      : 0;

    // ====================================
    // COURSE-WISE ANALYTICS
    // ====================================

    const courseSessionMap = new Map();

    sessions.forEach((session) => {
      const courseId = session.course.toString();

      if (!courseSessionMap.has(courseId)) {
        courseSessionMap.set(courseId, []);
      }

      courseSessionMap.get(courseId).push(session);
    });

    const courseAnalytics = validEnrollments.map(
      (enrollment) => {
        const course = enrollment.course;

        const courseSessions =
          courseSessionMap.get(course._id.toString()) || [];

        const courseTotal = courseSessions.length;

        const coursePresent = courseSessions.filter(
          (session) =>
            presentSessionIds.has(
              session._id.toString()
            )
        ).length;

        const courseAbsent =
          courseTotal - coursePresent;

        const coursePercentage = courseTotal
          ? Number(
              (
                (coursePresent / courseTotal) * 100
              ).toFixed(2)
            )
          : 0;

        return {
          courseId: course._id,
          courseCode: course.courseCode,
          courseName: course.courseName,
          credit: course.credit,

          totalClasses: courseTotal,
          present: coursePresent,
          absent: courseAbsent,

          percentage: coursePercentage
        };
      }
    );

    // ====================================
    // MONTHLY ANALYTICS - LAST 6 MONTHS
    // ====================================

    const monthlyAnalytics = [];

    const now = new Date();

    for (let i = 5; i >= 0; i--) {
      const startDate = new Date(
        Date.UTC(
          now.getUTCFullYear(),
          now.getUTCMonth() - i,
          1
        )
      );

      const endDate = new Date(
        Date.UTC(
          startDate.getUTCFullYear(),
          startDate.getUTCMonth() + 1,
          1
        )
      );

      const monthlySessions = sessions.filter(
        (session) =>
          session.createdAt >= startDate &&
          session.createdAt < endDate
      );

      const monthlyTotal = monthlySessions.length;

      const monthlyPresent = monthlySessions.filter(
        (session) =>
          presentSessionIds.has(
            session._id.toString()
          )
      ).length;

      monthlyAnalytics.push({
        month: startDate.toLocaleString(
          "en-US",
          {
            month: "short",
            timeZone: "UTC"
          }
        ),

        year: startDate.getUTCFullYear(),

        totalClasses: monthlyTotal,
        present: monthlyPresent,
        absent: monthlyTotal - monthlyPresent,

        percentage: monthlyTotal
          ? Number(
              (
                (monthlyPresent / monthlyTotal) * 100
              ).toFixed(2)
            )
          : 0
      });
    }

    // ====================================
    // FINAL RESPONSE
    // ====================================

    return res.status(200).json({
      success: true,

      student: {
        name: student.fullName,
        studentId: student.studentId,
        department: student.department,
        batch: student.batch,
        semester: student.semester
      },

      overview: {
        totalClasses,
        present,
        absent,
        percentage
      },

      courses: courseAnalytics,

      monthly: monthlyAnalytics
    });

  } catch (error) {
    console.error("Attendance Analytics:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load attendance analytics."
    });
  }
};