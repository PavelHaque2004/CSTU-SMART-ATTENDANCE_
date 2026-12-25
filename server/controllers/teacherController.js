import mongoose from "mongoose";
import bcrypt from "bcryptjs";

import Teacher from "../models/Teacher.js";
import User from "../models/User.js";
import Course from "../models/Course.js";
import Enrollment from "../models/Enrollment.js";
import QRSession from "../models/QRSession.js";
import QRAttendance from "../models/QRAttendance.js";

// ========================================
// HELPER FUNCTIONS
// ========================================

const isValidObjectId = (id) =>
  mongoose.Types.ObjectId.isValid(id);

const escapeRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const handleDuplicateError = (error, res) => {
  if (error.code === 11000) {
    const field = Object.keys(error.keyPattern || {})[0];

    return res.status(409).json({
      success: false,
      message: `${field || "Field"} already exists`
    });
  }

  return null;
};

const getPagination = (query) => {
  const page = Math.max(1, parseInt(query.page, 10) || 1);

  const limit = Math.min(
    100,
    Math.max(1, parseInt(query.limit, 10) || 20)
  );

  return {
    page,
    limit,
    skip: (page - 1) * limit
  };
};


// ========================================
// 1. CREATE TEACHER (ADMIN)
// ========================================

export const createTeacher = async (req, res) => {
  try {
    const {
      teacherId,
      fullName,
      email,
      department,
      designation,
      password
    } = req.body;

    const fields = {
      teacherId,
      fullName,
      email,
      department,
      designation,
      password
    };

    const missingFields = Object.entries(fields)
      .filter(
        ([, value]) =>
          typeof value !== "string" || !value.trim()
      )
      .map(([field]) => field);

    if (missingFields.length) {
      return res.status(400).json({
        success: false,
        message: "All required fields must be provided",
        missingFields
      });
    }

    if (password.length < 8 || password.length > 128) {
      return res.status(400).json({
        success: false,
        message: "Password must contain 8 to 128 characters"
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedTeacherId = teacherId.trim();

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Invalid email address"
      });
    }

    const [existingTeacher, existingUser] = await Promise.all([
      Teacher.findOne({
        teacherId: normalizedTeacherId
      }).select("_id").lean(),

      User.findOne({
        email: normalizedEmail
      }).select("_id").lean()
    ]);

    if (existingTeacher) {
      return res.status(409).json({
        success: false,
        message: "Teacher ID already exists"
      });
    }

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "This email already has an account"
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = await User.create({
      name: fullName.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role: "teacher",
      verificationStatus: "approved",
      isActive: true
    });

    try {
      const teacher = await Teacher.create({
        user: user._id,
        teacherId: normalizedTeacherId,
        fullName: fullName.trim(),
        email: normalizedEmail,
        department: department.trim(),
        designation: designation.trim(),
        isActive: true
      });

      return res.status(201).json({
        success: true,
        message: "Teacher created successfully",
        teacher
      });

    } catch (profileError) {
      await User.findByIdAndDelete(user._id);
      throw profileError;
    }

  } catch (error) {
    console.error("Create Teacher Error:", error);

    const duplicateResponse = handleDuplicateError(error, res);

    if (duplicateResponse) return duplicateResponse;

    return res.status(500).json({
      success: false,
      message: "Failed to create teacher"
    });
  }
};


// ========================================
// 2. GET ALL TEACHERS
// PAGINATION + SEARCH + FILTER
// ========================================

export const getTeachers = async (req, res) => {
  try {
    const { page, limit, skip } = getPagination(req.query);

    const {
      search,
      department,
      isActive
    } = req.query;

    const filter = {};

    if (search && search.trim()) {
      const safeSearch = escapeRegex(search.trim());

      filter.$or = [
        {
          fullName: {
            $regex: safeSearch,
            $options: "i"
          }
        },
        {
          teacherId: {
            $regex: safeSearch,
            $options: "i"
          }
        },
        {
          email: {
            $regex: safeSearch,
            $options: "i"
          }
        }
      ];
    }

    if (department) {
      filter.department = department.trim();
    }

    if (isActive === "true") {
      filter.isActive = true;
    } else if (isActive === "false") {
      filter.isActive = false;
    }

    const [teachers, total] = await Promise.all([
      Teacher.find(filter)
        .select(
          "user teacherId fullName email department designation isActive createdAt"
        )
        .populate({
          path: "user",
          select: "name email role verificationStatus isActive"
        })
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),

      Teacher.countDocuments(filter)
    ]);

    return res.status(200).json({
      success: true,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      hasNextPage: page * limit < total,
      hasPrevPage: page > 1,
      teachers
    });

  } catch (error) {
    console.error("Get Teachers Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve teachers"
    });
  }
};


// ========================================
// 3. GET SINGLE TEACHER
// ========================================

export const getTeacherById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid teacher ID"
      });
    }

    const teacher = await Teacher.findById(id)
      .select(
        "user teacherId fullName email department designation isActive createdAt updatedAt"
      )
      .populate({
        path: "user",
        select: "name email role verificationStatus isActive"
      })
      .lean();

    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: "Teacher not found"
      });
    }

    return res.status(200).json({
      success: true,
      teacher
    });

  } catch (error) {
    console.error("Get Teacher Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve teacher"
    });
  }
};


// ========================================
// 4. UPDATE TEACHER
// ========================================

export const updateTeacher = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid teacher ID"
      });
    }

    const teacher = await Teacher.findById(id);

    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: "Teacher not found"
      });
    }

    const allowedFields = [
      "fullName",
      "department",
      "designation"
    ];

    let updated = false;

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        if (
          typeof req.body[field] !== "string" ||
          !req.body[field].trim()
        ) {
          return res.status(400).json({
            success: false,
            message: `${field} must be a valid non-empty string`
          });
        }

        teacher[field] = req.body[field].trim();
        updated = true;
      }
    }

    if (!updated) {
      return res.status(400).json({
        success: false,
        message: "No valid fields provided for update"
      });
    }

    await teacher.save();

    if (req.body.fullName !== undefined) {
      await User.findByIdAndUpdate(
        teacher.user,
        {
          $set: {
            name: teacher.fullName
          }
        },
        {
          runValidators: true
        }
      );
    }

    return res.status(200).json({
      success: true,
      message: "Teacher updated successfully",
      teacher
    });

  } catch (error) {
    console.error("Update Teacher Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update teacher"
    });
  }
};


// ========================================
// 5. DELETE / DEACTIVATE TEACHER
// ========================================

export const deleteTeacher = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid teacher ID"
      });
    }

    const teacher = await Teacher.findById(id);

    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: "Teacher not found"
      });
    }

    teacher.isActive = false;
    await teacher.save();

    await User.findByIdAndUpdate(
      teacher.user,
      {
        $set: {
          isActive: false
        }
      }
    );

    return res.status(200).json({
      success: true,
      message: "Teacher account deactivated successfully"
    });

  } catch (error) {
    console.error("Delete Teacher Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to deactivate teacher"
    });
  }
};


// ========================================
// 6. RESET TEACHER PASSWORD (ADMIN)
// ========================================

export const resetTeacherPassword = async (req, res) => {
  try {
    const { id } = req.params;
    const { password } = req.body;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid teacher ID"
      });
    }

    if (
      typeof password !== "string" ||
      password.length < 8 ||
      password.length > 128
    ) {
      return res.status(400).json({
        success: false,
        message: "Password must contain 8 to 128 characters"
      });
    }

    const teacher = await Teacher.findById(id)
      .select("user isActive")
      .lean();

    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: "Teacher not found"
      });
    }

    if (!teacher.isActive) {
      return res.status(403).json({
        success: false,
        message: "Teacher account is inactive"
      });
    }

    const user = await User.findOne({
      _id: teacher.user,
      role: "teacher",
      isActive: true
    }).select("+password");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Active teacher user account not found"
      });
    }

    user.password = await bcrypt.hash(password, 12);

    await user.save();

    return res.status(200).json({
      success: true,
      message: "Teacher password reset successfully"
    });

  } catch (error) {
    console.error("Reset Teacher Password Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to reset teacher password"
    });
  }
};


// ========================================
// 7. TEACHER DASHBOARD ANALYTICS
// QRSession + QRAttendance SYSTEM
// ========================================

export const getTeacherDashboard = async (req, res) => {
  try {
    const teacher = await Teacher.findOne({
      user: req.user._id,
      isActive: true
    })
      .select(
        "teacherId fullName email department designation"
      )
      .lean();

    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: "Active teacher profile not found"
      });
    }

    const now = new Date();

    const startOfDay = new Date(now);
    startOfDay.setHours(0, 0, 0, 0);

    const endOfDay = new Date(now);
    endOfDay.setHours(23, 59, 59, 999);

    // Assigned active courses
    const courses = await Course.find({
      teacher: teacher._id,
      isActive: true
    })
      .select(
        "courseCode courseName credit semester department"
      )
      .lean();

    const courseIds = courses.map(course => course._id);

    // Run independent queries in parallel
    const [
      enrolledStudentIds,
      totalSessions,
      activeSessions,
      completedSessions,
      todaySessions,
      attendanceResult,
      courseEnrollmentCounts,
      recentSessions
    ] = await Promise.all([

      courseIds.length
        ? Enrollment.distinct("student", {
            course: { $in: courseIds },
            isActive: true,
            enrollmentDate: { $lte: now }
          })
        : Promise.resolve([]),

      QRSession.countDocuments({
        teacher: req.user._id
      }),

      QRSession.countDocuments({
        teacher: req.user._id,
        status: "Active",
        sessionExpiresAt: { $gt: now }
      }),

      QRSession.countDocuments({
        teacher: req.user._id,
        status: "Completed"
      }),

      QRSession.countDocuments({
        teacher: req.user._id,
        createdAt: {
          $gte: startOfDay,
          $lte: endOfDay
        }
      }),

      QRSession.aggregate([
        {
          $match: {
            teacher: req.user._id
          }
        },
        {
          $group: {
            _id: null,
            total: {
              $sum: {
                $ifNull: ["$totalAttendance", 0]
              }
            }
          }
        }
      ]),

      courseIds.length
        ? Enrollment.aggregate([
            {
              $match: {
                course: { $in: courseIds },
                isActive: true,
                enrollmentDate: { $lte: now }
              }
            },
            {
              $group: {
                _id: "$course",
                students: {
                  $addToSet: "$student"
                }
              }
            },
            {
              $project: {
                totalStudents: {
                  $size: "$students"
                }
              }
            }
          ])
        : Promise.resolve([]),

      QRSession.find({
        teacher: req.user._id
      })
        .select(
          "sessionTitle room status totalAttendance sessionExpiresAt createdAt course"
        )
        .populate({
          path: "course",
          select: "courseCode courseName"
        })
        .sort({ createdAt: -1 })
        .limit(5)
        .lean()
    ]);

    const totalAttendanceMarks =
      attendanceResult[0]?.total || 0;

    // Course enrollment lookup
    const enrollmentMap = new Map(
      courseEnrollmentCounts.map(item => [
        item._id.toString(),
        item.totalStudents
      ])
    );

    // Course-wise session statistics
    const courseSessionStats = await QRSession.aggregate([
      {
        $match: {
          teacher: req.user._id,
          course: { $in: courseIds }
        }
      },
      {
        $group: {
          _id: "$course",

          totalSessions: {
            $sum: 1
          },

          completedSessions: {
            $sum: {
              $cond: [
                { $eq: ["$status", "Completed"] },
                1,
                0
              ]
            }
          },

          activeSessions: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $eq: ["$status", "Active"] },
                    { $gt: ["$sessionExpiresAt", now] }
                  ]
                },
                1,
                0
              ]
            }
          },

          totalAttendance: {
            $sum: {
              $ifNull: ["$totalAttendance", 0]
            }
          }
        }
      }
    ]);

    const sessionStatsMap = new Map(
      courseSessionStats.map(item => [
        item._id.toString(),
        item
      ])
    );

    const courseWiseStats = courses.map(course => {
      const stats = sessionStatsMap.get(
        course._id.toString()
      );

      return {
        courseId: course._id,
        courseCode: course.courseCode,
        courseName: course.courseName,
        credit: course.credit,
        semester: course.semester,
        department: course.department,

        totalStudents:
          enrollmentMap.get(course._id.toString()) || 0,

        totalSessions: stats?.totalSessions || 0,

        completedSessions:
          stats?.completedSessions || 0,

        activeSessions:
          stats?.activeSessions || 0,

        totalAttendance:
          stats?.totalAttendance || 0
      };
    });

    return res.status(200).json({
      success: true,
      message: "Teacher dashboard loaded successfully",

      teacher: {
        id: teacher._id,
        teacherId: teacher.teacherId,
        fullName: teacher.fullName,
        email: teacher.email,
        department: teacher.department,
        designation: teacher.designation
      },

      overview: {
        totalCourses: courses.length,
        totalStudents: enrolledStudentIds.length,
        totalSessions,
        activeSessions,
        completedSessions,
        todaySessions,
        totalAttendanceMarks
      },

      courseWiseStats,

      recentSessions
    });

  } catch (error) {
    console.error("Teacher Dashboard Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load teacher dashboard"
    });
  }
};


// ========================================
// 8. TEACHER ATTENDANCE REPORT
// QRSession + QRAttendance SYSTEM
// ========================================

export const getTeacherAttendanceReport = async (req, res) => {
  try {
    const teacherUserId = req.user._id;

    const {
      courseId,
      startDate,
      endDate
    } = req.query;

    const now = new Date();

    // ====================================
    // 1. FIND ACTIVE TEACHER
    // ====================================

    const teacher = await Teacher.findOne({
      user: teacherUserId,
      isActive: true
    })
      .select("teacherId fullName department")
      .lean();

    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: "Active teacher profile not found"
      });
    }

    // ====================================
    // 2. VALIDATE COURSE ID
    // ====================================

    if (courseId && !isValidObjectId(courseId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid course ID"
      });
    }

    // ====================================
    // 3. VALIDATE DATE FILTERS
    // ====================================

    const dateFilter = {};

    if (startDate) {
      const start = new Date(startDate);

      if (Number.isNaN(start.getTime())) {
        return res.status(400).json({
          success: false,
          message: "Invalid start date"
        });
      }

      start.setHours(0, 0, 0, 0);
      dateFilter.$gte = start;
    }

    if (endDate) {
      const end = new Date(endDate);

      if (Number.isNaN(end.getTime())) {
        return res.status(400).json({
          success: false,
          message: "Invalid end date"
        });
      }

      end.setHours(23, 59, 59, 999);
      dateFilter.$lte = end;
    }

    if (
      dateFilter.$gte &&
      dateFilter.$lte &&
      dateFilter.$gte > dateFilter.$lte
    ) {
      return res.status(400).json({
        success: false,
        message: "Start date cannot be after end date"
      });
    }

    // ====================================
    // 4. FIND TEACHER COURSES
    // ====================================

    const courseQuery = {
      teacher: teacherUserId
    };

    // Course.teacher references Teacher profile,
    // not the User document.
    courseQuery.teacher = teacher._id;

    if (courseId) {
      courseQuery._id = courseId;
    }

    const courses = await Course.find(courseQuery)
      .select(
        "courseCode courseName credit semester department"
      )
      .lean();

    if (courseId && courses.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Course not found or not assigned to this teacher"
      });
    }

    if (courses.length === 0) {
      return res.status(200).json({
        success: true,
        message: "No courses found",

        overview: {
          totalCourses: 0,
          totalSessions: 0,
          totalStudents: 0,
          totalPossibleAttendance: 0,
          present: 0,
          absent: 0,
          attendancePercentage: 0
        },

        courseReports: [],
        studentReports: [],
        sessionReports: []
      });
    }

    const courseIds = courses.map(course => course._id);

    // ====================================
    // 5. FIND COMPLETED QR SESSIONS
    // ====================================

    const sessionQuery = {
      teacher: teacherUserId,
      course: { $in: courseIds },
      status: "Completed"
    };

    if (Object.keys(dateFilter).length > 0) {
      sessionQuery.createdAt = dateFilter;
    }

    const sessions = await QRSession.find(sessionQuery)
      .select(
        "course sessionTitle room status createdAt sessionExpiresAt totalAttendance"
      )
      .populate({
        path: "course",
        select: "courseCode courseName"
      })
      .sort({ createdAt: -1 })
      .lean();

    const sessionIds = sessions.map(session => session._id);

    // ====================================
    // 6. FIND ACTIVE ENROLLMENTS
    // ====================================

    const enrollments = await Enrollment.find({
      course: { $in: courseIds },
      isActive: true,
      enrollmentDate: { $lte: now }
    })
      .select("course student enrollmentDate")
      .populate({
        path: "student",
        select: [
          "user",
          "studentId",
          "fullName",
          "email",
          "department",
          "batch",
          "semester",
          "session",
          "isActive"
        ].join(" "),
        match: {
          isActive: true
        },
        populate: {
          path: "user",
          select: "name email role isActive",
          match: {
            role: "student",
            isActive: true
          }
        }
      })
      .lean();

    const validEnrollments = enrollments.filter(
      enrollment =>
        enrollment.student &&
        enrollment.student.user &&
        enrollment.student.user.isActive
    );

    // ====================================
    // 7. FIND QR ATTENDANCE RECORDS
    // ====================================

    const attendanceRecords = sessionIds.length
      ? await QRAttendance.find({
          session: { $in: sessionIds },
          status: "Present"
        })
          .select("session student status markedAt method")
          .lean()
      : [];

    // ====================================
    // 8. BUILD ATTENDANCE LOOKUP
    // ====================================

    const attendanceSet = new Set();

    for (const record of attendanceRecords) {
      attendanceSet.add(
        `${record.session.toString()}_${record.student.toString()}`
      );
    }

    // ====================================
    // 9. BUILD ENROLLMENT LOOKUP
    // ====================================

    const enrollmentMap = new Map();

    for (const enrollment of validEnrollments) {
      const courseKey = enrollment.course.toString();

      if (!enrollmentMap.has(courseKey)) {
        enrollmentMap.set(courseKey, []);
      }

      enrollmentMap.get(courseKey).push(enrollment);
    }

    // ====================================
    // 10. BUILD SESSION LOOKUP
    // ====================================

    const sessionsByCourse = new Map();

    for (const session of sessions) {
      const courseKey = session.course._id.toString();

      if (!sessionsByCourse.has(courseKey)) {
        sessionsByCourse.set(courseKey, []);
      }

      sessionsByCourse.get(courseKey).push(session);
    }

    // ====================================
    // 11. INITIALIZE REPORT DATA
    // ====================================

    const courseReports = [];
    const studentMap = new Map();
    const sessionReports = [];

    let totalPresent = 0;
    let totalAbsent = 0;
    let totalPossibleAttendance = 0;

    // ====================================
    // 12. COURSE-WISE REPORT
    // ====================================

    for (const course of courses) {
      const courseKey = course._id.toString();

      const courseEnrollments =
        enrollmentMap.get(courseKey) || [];

      const courseSessions =
        sessionsByCourse.get(courseKey) || [];

      let coursePresent = 0;
      let courseAbsent = 0;
      let coursePossible = 0;

      // ==================================
      // SESSION-WISE REPORT
      // ==================================

      for (const session of courseSessions) {
        const sessionDate = new Date(session.createdAt);

        const eligibleStudents = courseEnrollments.filter(
          enrollment =>
            new Date(enrollment.enrollmentDate) <= sessionDate
        );

        const presentStudents = [];
        const absentStudents = [];

        for (const enrollment of eligibleStudents) {
          const student = enrollment.student;
          const user = student.user;

          const attendanceKey =
            `${session._id.toString()}_${user._id.toString()}`;

          const isPresent = attendanceSet.has(attendanceKey);

          coursePossible++;
          totalPossibleAttendance++;

          const studentData = {
            studentProfileId: student._id,
            userId: user._id,
            studentId: student.studentId,
            fullName: student.fullName,
            email: student.email,
            department: student.department,
            batch: student.batch,
            semester: student.semester
          };

          const mapKey = user._id.toString();

          if (!studentMap.has(mapKey)) {
            studentMap.set(mapKey, {
              ...studentData,
              totalClasses: 0,
              present: 0,
              absent: 0,
              attendancePercentage: 0,
              courses: []
            });
          }

          const studentReport = studentMap.get(mapKey);

          studentReport.totalClasses++;

          if (isPresent) {
            coursePresent++;
            totalPresent++;
            studentReport.present++;
            presentStudents.push(studentData);
          } else {
            courseAbsent++;
            totalAbsent++;
            studentReport.absent++;
            absentStudents.push(studentData);
          }

          if (!studentReport.courses.includes(course.courseCode)) {
            studentReport.courses.push(course.courseCode);
          }
        }

        const sessionPercentage =
          eligibleStudents.length > 0
            ? Number(
                (
                  (presentStudents.length /
                    eligibleStudents.length) *
                  100
                ).toFixed(2)
              )
            : 0;

        sessionReports.push({
          sessionId: session._id,
          sessionTitle: session.sessionTitle,
          room: session.room,
          date: session.createdAt,

          course: {
            id: course._id,
            courseCode: course.courseCode,
            courseName: course.courseName
          },

          totalStudents: eligibleStudents.length,
          present: presentStudents.length,
          absent: absentStudents.length,
          attendancePercentage: sessionPercentage,

          presentStudents,
          absentStudents
        });
      }

      const coursePercentage =
        coursePossible > 0
          ? Number(
              ((coursePresent / coursePossible) * 100).toFixed(2)
            )
          : 0;

      courseReports.push({
        courseId: course._id,
        courseCode: course.courseCode,
        courseName: course.courseName,
        credit: course.credit,
        semester: course.semester,
        department: course.department,

        totalStudents: courseEnrollments.length,
        totalSessions: courseSessions.length,
        totalPossibleAttendance: coursePossible,

        present: coursePresent,
        absent: courseAbsent,
        attendancePercentage: coursePercentage
      });
    }

    // ====================================
    // 13. STUDENT-WISE REPORT
    // ====================================

    const studentReports = Array.from(
      studentMap.values()
    ).map(student => {
      student.attendancePercentage =
        student.totalClasses > 0
          ? Number(
              (
                (student.present / student.totalClasses) *
                100
              ).toFixed(2)
            )
          : 0;

      return student;
    });

    studentReports.sort(
      (a, b) =>
        a.attendancePercentage - b.attendancePercentage
    );

    // ====================================
    // 14. TOTAL UNIQUE STUDENTS
    // ====================================

    const totalEnrolledStudents = new Set(
      validEnrollments.map(enrollment =>
        enrollment.student.user._id.toString()
      )
    ).size;

    // ====================================
    // 15. OVERALL ATTENDANCE
    // ====================================

    const attendancePercentage =
      totalPossibleAttendance > 0
        ? Number(
            (
              (totalPresent / totalPossibleAttendance) *
              100
            ).toFixed(2)
          )
        : 0;

    // ====================================
    // 16. FINAL RESPONSE
    // ====================================

    return res.status(200).json({
      success: true,

      message: "Teacher attendance report loaded successfully",

      teacher: {
        id: teacher._id,
        teacherId: teacher.teacherId,
        fullName: teacher.fullName,
        department: teacher.department
      },

      filters: {
        courseId: courseId || null,
        startDate: startDate || null,
        endDate: endDate || null
      },

      overview: {
        totalCourses: courses.length,
        totalSessions: sessions.length,
        totalStudents: totalEnrolledStudents,
        totalPossibleAttendance,
        present: totalPresent,
        absent: totalAbsent,
        attendancePercentage
      },

      courseReports,
      studentReports,
      sessionReports
    });

  } catch (error) {
    console.error("Teacher Attendance Report Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load teacher attendance report"
    });
  }
};