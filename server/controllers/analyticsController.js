import mongoose from "mongoose";

import Attendance from "../models/Attendance.js";
import Student from "../models/Student.js";
import Teacher from "../models/Teacher.js";
import Course from "../models/Course.js";
import Department from "../models/Department.js";
import ClassSession from "../models/ClassSession.js";
import Enrollment from "../models/Enrollment.js";

// ========================================
// CONSTANTS
// ========================================

const DHAKA_TIMEZONE = "Asia/Dhaka";

const ATTENDANCE_STATUSES = [
  "Present",
  "Absent",
  "Late"
];

// ========================================
// HELPER: ERROR RESPONSE
// ========================================

const sendError = (
  res,
  error,
  message = "Analytics failed"
) => {
  console.error(message, error);

  return res.status(500).json({
    success: false,
    message,
    error: error.message
  });
};

// ========================================
// HELPER: PERCENTAGE
// ========================================

const calculatePercentage = (present, total) => {
  if (!total || total <= 0) {
    return 0;
  }

  return Number(
    ((present / total) * 100).toFixed(2)
  );
};

// ========================================
// HELPER: GET DHAKA DATE
// ========================================

const getDhakaDateKey = (date = new Date()) => {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: DHAKA_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(date);
};

// ========================================
// HELPER: GET DHAKA MONTH
// ========================================

const getDhakaMonthKey = (date = new Date()) => {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: DHAKA_TIMEZONE,
    year: "numeric",
    month: "2-digit"
  }).format(date);
};

// ========================================
// HELPER: MONTH LABEL
// ========================================

const getMonthLabel = (monthKey) => {
  const date = new Date(
    `${monthKey}-01T00:00:00+06:00`
  );

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    year: "numeric",
    timeZone: DHAKA_TIMEZONE
  }).format(date);
};

// ========================================
// HELPER: MONTH RANGE
// ========================================

const getMonthRange = (months = 6) => {
  const currentMonth = getDhakaMonthKey();

  const [year, month] = currentMonth
    .split("-")
    .map(Number);

  const startDate = new Date(
    Date.UTC(year, month - 1 - (months - 1), 1)
  );

  const endDate = new Date(
    Date.UTC(year, month, 1)
  );

  const formatDate = (date) => {
    const y = date.getUTCFullYear();

    const m = String(
      date.getUTCMonth() + 1
    ).padStart(2, "0");

    return `${y}-${m}-01T00:00:00+06:00`;
  };

  return {
    start: new Date(formatDate(startDate)),
    end: new Date(formatDate(endDate))
  };
};

// ========================================
// HELPER: LAST SIX MONTHS
// ========================================

const getLastSixMonths = () => {
  const currentMonth = getDhakaMonthKey();

  const [year, month] = currentMonth
    .split("-")
    .map(Number);

  const months = [];

  for (let i = 5; i >= 0; i--) {
    const date = new Date(
      Date.UTC(year, month - 1 - i, 1)
    );

    const monthKey = [
      date.getUTCFullYear(),
      String(date.getUTCMonth() + 1).padStart(2, "0")
    ].join("-");

    months.push({
      key: monthKey,
      monthName: getMonthLabel(monthKey)
    });
  }

  return months;
};

// ========================================
// HELPER: TODAY RANGE
// ========================================

const getTodayRange = () => {
  const todayKey = getDhakaDateKey();

  const start = new Date(
    `${todayKey}T00:00:00+06:00`
  );

  const end = new Date(
    start.getTime() + 24 * 60 * 60 * 1000
  );

  return {
    start,
    end
  };
};

// ========================================
// HELPER: DATE RANGE
// ========================================

const getDaysRange = (days = 7) => {
  const todayKey = getDhakaDateKey();

  const [year, month, day] = todayKey
    .split("-")
    .map(Number);

  const startDate = new Date(
    Date.UTC(year, month - 1, day - days + 1)
  );

  const startKey = [
    startDate.getUTCFullYear(),
    String(startDate.getUTCMonth() + 1).padStart(2, "0"),
    String(startDate.getUTCDate()).padStart(2, "0")
  ].join("-");

  const end = new Date(
    `${todayKey}T00:00:00+06:00`
  );

  end.setTime(
    end.getTime() + 24 * 60 * 60 * 1000
  );

  return {
    start: new Date(
      `${startKey}T00:00:00+06:00`
    ),
    end
  };
};

// ========================================
// HELPER: LOGGED-IN STUDENT
// ========================================

const getLoggedInStudent = async (req) => {
  const userId = req.user?._id || req.user?.id;

  if (!userId) {
    return null;
  }

  return Student.findOne({
    user: userId
  });
};

// ========================================
// HELPER: ATTENDANCE COUNTS
// ========================================

const getAttendanceCounts = (records) => {
  const summary = {
    Present: 0,
    Absent: 0,
    Late: 0
  };

  records.forEach((record) => {
    if (ATTENDANCE_STATUSES.includes(record._id)) {
      summary[record._id] = record.count;
    }
  });

  return summary;
};

// ========================================
// 1. ADMIN DASHBOARD ANALYTICS
// ========================================

export const getDashboardAnalytics = async (req, res) => {
  try {
    const { start, end } = getTodayRange();

    const monthRange = getMonthRange(6);

    const [
      totalStudents,
      totalTeachers,
      totalCourses,
      totalDepartments,
      totalSessions,
      totalEnrollments,
      attendanceSummary,
      todaySummary,
      monthlyAttendance,
      recentAttendance
    ] = await Promise.all([

      // ACTIVE STUDENTS
      Student.countDocuments({
        isActive: true
      }),

      // ACTIVE TEACHERS
      Teacher.countDocuments({
        isActive: true
      }),

      // ACTIVE COURSES
      Course.countDocuments({
        isActive: true
      }),

      // ACTIVE DEPARTMENTS
      Department.countDocuments({
        isActive: true
      }),

      // TOTAL CLASS SESSIONS
      ClassSession.countDocuments(),

      // ACTIVE ENROLLMENTS
      Enrollment.countDocuments({
        isActive: true
      }),

      // OVERALL ATTENDANCE
      Attendance.aggregate([
        {
          $group: {
            _id: "$status",
            count: {
              $sum: 1
            }
          }
        }
      ]),

      // TODAY ATTENDANCE
      Attendance.aggregate([
        {
          $match: {
            markedAt: {
              $gte: start,
              $lt: end
            }
          }
        },
        {
          $group: {
            _id: null,

            totalRecords: {
              $sum: 1
            },

            present: {
              $sum: {
                $cond: [
                  { $eq: ["$status", "Present"] },
                  1,
                  0
                ]
              }
            },

            absent: {
              $sum: {
                $cond: [
                  { $eq: ["$status", "Absent"] },
                  1,
                  0
                ]
              }
            },

            late: {
              $sum: {
                $cond: [
                  { $eq: ["$status", "Late"] },
                  1,
                  0
                ]
              }
            }
          }
        }
      ]),

      // MONTHLY ATTENDANCE
      Attendance.aggregate([
        {
          $match: {
            markedAt: {
              $gte: monthRange.start,
              $lt: monthRange.end
            }
          }
        },
        {
          $group: {
            _id: {
              $dateToString: {
                format: "%Y-%m",
                date: "$markedAt",
                timezone: DHAKA_TIMEZONE
              }
            },

            total: {
              $sum: 1
            },

            present: {
              $sum: {
                $cond: [
                  { $eq: ["$status", "Present"] },
                  1,
                  0
                ]
              }
            },

            absent: {
              $sum: {
                $cond: [
                  { $eq: ["$status", "Absent"] },
                  1,
                  0
                ]
              }
            },

            late: {
              $sum: {
                $cond: [
                  { $eq: ["$status", "Late"] },
                  1,
                  0
                ]
              }
            }
          }
        },
        {
          $sort: {
            _id: 1
          }
        }
      ]),

      // RECENT ATTENDANCE
      Attendance.find()
        .populate(
          "student",
          "fullName studentId email"
        )
        .populate(
          "course",
          "courseCode courseName"
        )
        .populate(
          "teacher",
          "fullName"
        )
        .populate(
          "classSession",
          "sessionTitle topic date status"
        )
        .sort({
          markedAt: -1
        })
        .limit(10)
        .lean()

    ]);

    // ====================================
    // OVERALL SUMMARY
    // ====================================

    const summary = getAttendanceCounts(
      attendanceSummary
    );

    const totalAttendance =
      summary.Present +
      summary.Absent +
      summary.Late;

    const attended =
      summary.Present +
      summary.Late;

    // ====================================
    // TODAY SUMMARY
    // ====================================

    const today = todaySummary[0] || {
      totalRecords: 0,
      present: 0,
      absent: 0,
      late: 0
    };

    // ====================================
    // MONTHLY DATA
    // ====================================

    const monthlyMap = {};

    monthlyAttendance.forEach((item) => {
      monthlyMap[item._id] = item;
    });

    const monthlyData = getLastSixMonths().map(
      (month) => {
        const item = monthlyMap[month.key];

        return {
          month: month.key,

          monthName: month.monthName,

          total: item?.total || 0,

          present: item?.present || 0,

          absent: item?.absent || 0,

          late: item?.late || 0
        };
      }
    );

    // ====================================
    // RESPONSE
    // ====================================

    return res.status(200).json({
      success: true,

      statistics: {
        totalStudents,
        totalTeachers,
        totalCourses,
        totalDepartments,

        totalSessions,
        totalEnrollments,

        totalAttendance,

        present: summary.Present,
        absent: summary.Absent,
        late: summary.Late,

        attendancePercentage: calculatePercentage(
          attended,
          totalAttendance
        )
      },

      today: {
        totalRecords: today.totalRecords,
        present: today.present,
        absent: today.absent,
        late: today.late
      },

      monthlyAttendance: monthlyData,

      recentAttendance
    });

  } catch (error) {
    return sendError(
      res,
      error,
      "Failed to load admin dashboard analytics"
    );
  }
};

// ========================================
// 2. DAILY ATTENDANCE ANALYTICS
// ========================================

export const getDailyAnalytics = async (req, res) => {
  try {
    const days = Math.min(
      Math.max(
        Number(req.query.days) || 7,
        1
      ),
      365
    );

    const { start, end } = getDaysRange(days);

    const result = await Attendance.aggregate([
      {
        $match: {
          markedAt: {
            $gte: start,
            $lt: end
          }
        }
      },
      {
        $group: {
          _id: {
            $dateToString: {
              format: "%Y-%m-%d",
              date: "$markedAt",
              timezone: DHAKA_TIMEZONE
            }
          },

          total: {
            $sum: 1
          },

          present: {
            $sum: {
              $cond: [
                { $eq: ["$status", "Present"] },
                1,
                0
              ]
            }
          },

          absent: {
            $sum: {
              $cond: [
                { $eq: ["$status", "Absent"] },
                1,
                0
              ]
            }
          },

          late: {
            $sum: {
              $cond: [
                { $eq: ["$status", "Late"] },
                1,
                0
              ]
            }
          }
        }
      },
      {
        $sort: {
          _id: 1
        }
      }
    ]);

    return res.status(200).json({
      success: true,
      days,
      analytics: result
    });

  } catch (error) {
    return sendError(res, error);
  }
};

// ========================================
// 3. COURSE-WISE ADMIN ANALYTICS
// ========================================

export const getCourseAnalytics = async (req, res) => {
  try {
    const result = await Attendance.aggregate([
      {
        $group: {
          _id: "$course",

          total: {
            $sum: 1
          },

          present: {
            $sum: {
              $cond: [
                { $eq: ["$status", "Present"] },
                1,
                0
              ]
            }
          },

          absent: {
            $sum: {
              $cond: [
                { $eq: ["$status", "Absent"] },
                1,
                0
              ]
            }
          },

          late: {
            $sum: {
              $cond: [
                { $eq: ["$status", "Late"] },
                1,
                0
              ]
            }
          }
        }
      },
      {
        $lookup: {
          from: "courses",
          localField: "_id",
          foreignField: "_id",
          as: "course"
        }
      },
      {
        $unwind: {
          path: "$course",
          preserveNullAndEmptyArrays: true
        }
      },
      {
        $project: {
          _id: 0,

          courseId: "$_id",

          courseCode: "$course.courseCode",

          courseName: "$course.courseName",

          total: 1,
          present: 1,
          absent: 1,
          late: 1,

          attendancePercentage: {
            $cond: [
              { $gt: ["$total", 0] },
              {
                $round: [
                  {
                    $multiply: [
                      {
                        $divide: [
                          {
                            $add: [
                              "$present",
                              "$late"
                            ]
                          },
                          "$total"
                        ]
                      },
                      100
                    ]
                  },
                  2
                ]
              },
              0
            ]
          }
        }
      },
      {
        $sort: {
          attendancePercentage: 1
        }
      }
    ]);

    return res.status(200).json({
      success: true,
      courses: result
    });

  } catch (error) {
    return sendError(res, error);
  }
};

// ========================================
// 4. LOW ATTENDANCE STUDENTS
// ========================================

export const getLowAttendanceStudents = async (req, res) => {
  try {
    const threshold = Math.min(
      Math.max(
        Number(req.query.threshold) || 75,
        0
      ),
      100
    );

    // ====================================
    // ACTIVE ENROLLMENTS
    // ====================================

    const enrollments = await Enrollment.find({
      isActive: true
    })
      .populate({
        path: "student",
        match: {
          isActive: true
        },
        select: "fullName studentId email department batch"
      })
      .populate({
        path: "course",
        match: {
          isActive: true
        },
        select: "courseCode courseName"
      })
      .lean();

    const validEnrollments = enrollments.filter(
      (item) => item.student && item.course
    );

    if (!validEnrollments.length) {
      return res.status(200).json({
        success: true,
        threshold,
        total: 0,
        students: []
      });
    }

    // ====================================
    // COLLECT IDS
    // ====================================

    const studentIds = [
      ...new Map(
        validEnrollments.map((item) => [
          item.student._id.toString(),
          item.student._id
        ])
      ).values()
    ];

    const courseIds = [
      ...new Map(
        validEnrollments.map((item) => [
          item.course._id.toString(),
          item.course._id
        ])
      ).values()
    ];

    // ====================================
    // FETCH COMPLETED SESSIONS
    // ====================================

    const sessions = await ClassSession.find({
      course: {
        $in: courseIds
      },
      status: "Completed"
    })
      .select("_id course")
      .lean();

    // ====================================
    // FETCH ATTENDANCE IN ONE QUERY
    // ====================================

    const sessionIds = sessions.map(
      (item) => item._id
    );

    const records = sessionIds.length
      ? await Attendance.find({
          student: {
            $in: studentIds
          },
          classSession: {
            $in: sessionIds
          }
        })
          .select("student course classSession status")
          .lean()
      : [];

    // ====================================
    // SESSION COUNT BY COURSE
    // ====================================

    const sessionCountMap = new Map();

    sessions.forEach((session) => {
      const courseKey = session.course.toString();

      sessionCountMap.set(
        courseKey,
        (sessionCountMap.get(courseKey) || 0) + 1
      );
    });

    // ====================================
    // ATTENDANCE MAP
    // ====================================

    const attendanceMap = new Map();

    records.forEach((record) => {
      const key = [
        record.student.toString(),
        record.course.toString()
      ].join("_");

      if (!attendanceMap.has(key)) {
        attendanceMap.set(key, {
          Present: 0,
          Absent: 0,
          Late: 0
        });
      }

      const item = attendanceMap.get(key);

      if (ATTENDANCE_STATUSES.includes(record.status)) {
        item[record.status]++;
      }
    });

    // ====================================
    // STUDENT SUMMARY
    // ====================================

    const studentMap = new Map();

    validEnrollments.forEach((enrollment) => {
      const student = enrollment.student;
      const course = enrollment.course;

      const studentKey = student._id.toString();

      const courseKey = course._id.toString();

      const attendanceKey = [
        studentKey,
        courseKey
      ].join("_");

      const totalClasses =
        sessionCountMap.get(courseKey) || 0;

      const attendance = attendanceMap.get(
        attendanceKey
      ) || {
        Present: 0,
        Absent: 0,
        Late: 0
      };

      const attended =
        attendance.Present + attendance.Late;

      const courseSummary = {
        courseCode: course.courseCode,

        courseName: course.courseName,

        totalClasses,

        present: attendance.Present,

        absent: Math.max(
          totalClasses - attended,
          0
        ),

        late: attendance.Late,

        attendancePercentage: calculatePercentage(
          attended,
          totalClasses
        )
      };

      if (!studentMap.has(studentKey)) {
        studentMap.set(studentKey, {
          student,

          totalClasses: 0,
          present: 0,
          absent: 0,
          late: 0,

          courses: []
        });
      }

      const studentData = studentMap.get(studentKey);

      studentData.totalClasses += totalClasses;

      studentData.present += attendance.Present;

      studentData.late += attendance.Late;

      studentData.absent += courseSummary.absent;

      studentData.courses.push(courseSummary);
    });

    // ====================================
    // FILTER LOW ATTENDANCE
    // ====================================

    const result = [];

    for (const item of studentMap.values()) {
      const attended = item.present + item.late;

      const percentage = calculatePercentage(
        attended,
        item.totalClasses
      );

      if (
        item.totalClasses > 0 &&
        percentage < threshold
      ) {
        result.push({
          student: item.student,

          totalClasses: item.totalClasses,

          present: item.present,

          absent: item.absent,

          late: item.late,

          attendancePercentage: percentage,

          courses: item.courses
        });
      }
    }

    result.sort(
      (a, b) =>
        a.attendancePercentage -
        b.attendancePercentage
    );

    return res.status(200).json({
      success: true,

      threshold,

      total: result.length,

      students: result
    });

  } catch (error) {
    return sendError(
      res,
      error,
      "Failed to load low attendance students"
    );
  }
};

// ========================================
// 5. STUDENT DASHBOARD
// ========================================

export const getStudentDashboard = async (req, res) => {
  try {
    const student = await getLoggedInStudent(req);

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student profile not found"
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
        select: "courseCode courseName"
      })
      .lean();

    const courseIds = enrollments
      .filter((item) => item.course)
      .map((item) => item.course._id);

    // ====================================
    // COMPLETED SESSIONS
    // ====================================

    const completedSessions = await ClassSession.find({
      course: {
        $in: courseIds
      },
      status: "Completed"
    })
      .select("_id course date")
      .lean();

    const sessionIds = completedSessions.map(
      (item) => item._id
    );

    // ====================================
    // FETCH DATA
    // ====================================

    const [
      attendanceSummary,
      totalActiveSessions,
      upcomingSessions
    ] = await Promise.all([

      Attendance.aggregate([
        {
          $match: {
            student: student._id,

            classSession: {
              $in: sessionIds
            }
          }
        },
        {
          $group: {
            _id: "$status",

            count: {
              $sum: 1
            }
          }
        }
      ]),

      ClassSession.countDocuments({
        course: {
          $in: courseIds
        },
        status: "Active"
      }),

      ClassSession.find({
        course: {
          $in: courseIds
        },
        status: "Scheduled"
      })
        .populate(
          "course",
          "courseCode courseName"
        )
        .sort({
          date: 1
        })
        .limit(5)
        .lean()

    ]);

    // ====================================
    // SUMMARY
    // ====================================

    const summary = getAttendanceCounts(
      attendanceSummary
    );

    const totalClasses = completedSessions.length;

    const attended =
      summary.Present + summary.Late;

    // Unmarked completed classes are absent.
    const absent = Math.max(
      totalClasses - attended,
      0
    );

    const attendancePercentage = calculatePercentage(
      attended,
      totalClasses
    );

    return res.status(200).json({
      success: true,

      student,

      summary: {
        totalClasses,

        present: summary.Present,

        absent,

        late: summary.Late,

        attended,

        activeSessions: totalActiveSessions,

        attendancePercentage
      },

      upcomingSessions
    });

  } catch (error) {
    return sendError(
      res,
      error,
      "Failed to load student dashboard"
    );
  }
};

// ========================================
// 6. STUDENT COURSE-WISE ANALYTICS
// ========================================

export const getStudentCourseAnalytics = async (req, res) => {
  try {
    const student = await getLoggedInStudent(req);

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student profile not found"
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
        select: "courseCode courseName"
      })
      .lean();

    const validEnrollments = enrollments.filter(
      (item) => item.course
    );

    const courseIds = validEnrollments.map(
      (item) => item.course._id
    );

    // ====================================
    // FETCH COMPLETED SESSIONS
    // ====================================

    const sessions = await ClassSession.find({
      course: {
        $in: courseIds
      },
      status: "Completed"
    })
      .select("_id course")
      .lean();

    const sessionIds = sessions.map(
      (item) => item._id
    );

    // ====================================
    // FETCH ATTENDANCE
    // ====================================

    const records = sessionIds.length
      ? await Attendance.find({
          student: student._id,
          classSession: {
            $in: sessionIds
          }
        })
          .select("course status")
          .lean()
      : [];

    // ====================================
    // SESSION COUNT MAP
    // ====================================

    const sessionCountMap = new Map();

    sessions.forEach((session) => {
      const key = session.course.toString();

      sessionCountMap.set(
        key,
        (sessionCountMap.get(key) || 0) + 1
      );
    });

    // ====================================
    // ATTENDANCE MAP
    // ====================================

    const attendanceMap = new Map();

    records.forEach((record) => {
      const key = record.course.toString();

      if (!attendanceMap.has(key)) {
        attendanceMap.set(key, {
          Present: 0,
          Absent: 0,
          Late: 0
        });
      }

      const item = attendanceMap.get(key);

      if (ATTENDANCE_STATUSES.includes(record.status)) {
        item[record.status]++;
      }
    });

    // ====================================
    // FINAL COURSE DATA
    // ====================================

    const result = validEnrollments.map(
      (enrollment) => {
        const course = enrollment.course;

        const key = course._id.toString();

        const attendance = attendanceMap.get(key) || {
          Present: 0,
          Absent: 0,
          Late: 0
        };

        const totalClasses =
          sessionCountMap.get(key) || 0;

        const attended =
          attendance.Present + attendance.Late;

        return {
          courseId: course._id,

          courseCode: course.courseCode,

          courseName: course.courseName,

          totalClasses,

          present: attendance.Present,

          late: attendance.Late,

          absent: Math.max(
            totalClasses - attended,
            0
          ),

          attendancePercentage: calculatePercentage(
            attended,
            totalClasses
          )
        };
      }
    );

    return res.status(200).json({
      success: true,

      totalCourses: result.length,

      courses: result
    });

  } catch (error) {
    return sendError(
      res,
      error,
      "Failed to load student course analytics"
    );
  }
};

// ========================================
// 7. STUDENT MONTHLY ATTENDANCE
// ========================================

export const getStudentMonthlyAnalytics = async (req, res) => {
  try {
    const student = await getLoggedInStudent(req);

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student profile not found"
      });
    }

    const { start, end } = getMonthRange(6);

    const result = await Attendance.aggregate([
      {
        $match: {
          student: student._id,

          markedAt: {
            $gte: start,
            $lt: end
          }
        }
      },
      {
        $group: {
          _id: {
            $dateToString: {
              format: "%Y-%m",
              date: "$markedAt",
              timezone: DHAKA_TIMEZONE
            }
          },

          total: {
            $sum: 1
          },

          present: {
            $sum: {
              $cond: [
                { $eq: ["$status", "Present"] },
                1,
                0
              ]
            }
          },

          absent: {
            $sum: {
              $cond: [
                { $eq: ["$status", "Absent"] },
                1,
                0
              ]
            }
          },

          late: {
            $sum: {
              $cond: [
                { $eq: ["$status", "Late"] },
                1,
                0
              ]
            }
          }
        }
      },
      {
        $sort: {
          _id: 1
        }
      }
    ]);

    // ====================================
    // MONTHLY MAP
    // ====================================

    const monthlyMap = {};

    result.forEach((item) => {
      monthlyMap[item._id] = item;
    });

    // ====================================
    // LAST SIX MONTHS
    // ====================================

    const monthlyData = getLastSixMonths().map(
      (month) => {
        const item = monthlyMap[month.key];

        return {
          month: month.key,

          monthName: month.monthName,

          total: item?.total || 0,

          present: item?.present || 0,

          absent: item?.absent || 0,

          late: item?.late || 0
        };
      }
    );

    return res.status(200).json({
      success: true,

      monthlyAttendance: monthlyData
    });

  } catch (error) {
    return sendError(
      res,
      error,
      "Failed to load student monthly analytics"
    );
  }
};

// ========================================
// 8. STUDENT ATTENDANCE HISTORY
// ========================================

export const getStudentAttendanceHistory = async (req, res) => {
  try {
    const student = await getLoggedInStudent(req);

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student profile not found"
      });
    }

    // ====================================
    // PAGINATION
    // ====================================

    const page = Math.max(
      Number(req.query.page) || 1,
      1
    );

    const limit = Math.min(
      Math.max(
        Number(req.query.limit) || 20,
        1
      ),
      100
    );

    const skip = (page - 1) * limit;

    // ====================================
    // FILTER
    // ====================================

    const filter = {
      student: student._id
    };

    if (req.query.status) {
      if (
        !ATTENDANCE_STATUSES.includes(req.query.status)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid attendance status"
        });
      }

      filter.status = req.query.status;
    }

    if (req.query.courseId) {
      if (
        !mongoose.Types.ObjectId.isValid(
          req.query.courseId
        )
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid course ID"
        });
      }

      filter.course = new mongoose.Types.ObjectId(
        req.query.courseId
      );
    }

    // ====================================
    // FETCH RECORDS
    // ====================================

    const [records, total] = await Promise.all([

      Attendance.find(filter)
        .populate(
          "course",
          "courseCode courseName"
        )
        .populate(
          "teacher",
          "fullName"
        )
        .populate(
          "classSession",
          "sessionTitle topic date startTime endTime status room"
        )
        .sort({
          markedAt: -1
        })
        .skip(skip)
        .limit(limit)
        .lean(),

      Attendance.countDocuments(filter)

    ]);

    return res.status(200).json({
      success: true,

      attendance: records,

      pagination: {
        total,

        page,

        limit,

        totalPages: Math.ceil(total / limit)
      }
    });

  } catch (error) {
    return sendError(
      res,
      error,
      "Failed to load student attendance history"
    );
  }
};