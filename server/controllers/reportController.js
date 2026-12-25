import mongoose from "mongoose";
import Attendance from "../models/Attendance.js";
import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";

// ========================================
// COMMON HELPERS
// ========================================

const isValidObjectId = (id) => {
  return mongoose.Types.ObjectId.isValid(id);
};

const getAttendanceFilter = (query = {}) => {
  const {
    courseId,
    studentId,
    startDate,
    endDate,
    status
  } = query;

  const filter = {};

  if (courseId) {
    if (!isValidObjectId(courseId)) {
      return {
        error: "Invalid course ID."
      };
    }

    filter.course = courseId;
  }

  if (studentId) {
    if (!isValidObjectId(studentId)) {
      return {
        error: "Invalid student ID."
      };
    }

    filter.student = studentId;
  }

  if (status) {
    const allowedStatuses = ["Present", "Absent", "Late"];

    if (!allowedStatuses.includes(status)) {
      return {
        error: "Invalid attendance status."
      };
    }

    filter.status = status;
  }

  if (startDate || endDate) {
    const dateFilter = {};

    if (startDate) {
      const start = new Date(startDate);

      if (Number.isNaN(start.getTime())) {
        return {
          error: "Invalid start date."
        };
      }

      start.setHours(0, 0, 0, 0);
      dateFilter.$gte = start;
    }

    if (endDate) {
      const end = new Date(endDate);

      if (Number.isNaN(end.getTime())) {
        return {
          error: "Invalid end date."
        };
      }

      end.setHours(23, 59, 59, 999);
      dateFilter.$lte = end;
    }

    if (
      dateFilter.$gte &&
      dateFilter.$lte &&
      dateFilter.$gte > dateFilter.$lte
    ) {
      return {
        error: "Start date cannot be after end date."
      };
    }

    filter.createdAt = dateFilter;
  }

  return {
    filter
  };
};

const getPagination = (query = {}) => {
  const page = Math.max(
    Number.parseInt(query.page, 10) || 1,
    1
  );

  const limit = Math.min(
    Math.max(
      Number.parseInt(query.limit, 10) || 20,
      1
    ),
    100
  );

  return {
    page,
    limit,
    skip: (page - 1) * limit
  };
};

const handleReportError = (res, error, message) => {
  console.error(message, error);

  if (res.headersSent) {
    return;
  }

  return res.status(500).json({
    success: false,
    message
  });
};

const populateAttendance = (query) => {
  return query
    .populate("student", "studentId fullName email")
    .populate("course", "courseCode courseName")
    .populate("teacher", "fullName teacherId");
};

// ========================================
// GET ATTENDANCE REPORT
// ========================================

export const getAttendanceReport = async (req, res) => {
  try {
    const result = getAttendanceFilter(req.query);

    if (result.error) {
      return res.status(400).json({
        success: false,
        message: result.error
      });
    }

    const { filter } = result;

    const { page, limit, skip } = getPagination(req.query);

    const [records, total] = await Promise.all([
      populateAttendance(
        Attendance.find(filter)
          .select(
            "student course teacher classSession status attendanceMethod markedAt createdAt"
          )
          .sort({
            createdAt: -1,
            _id: -1
          })
          .skip(skip)
          .limit(limit)
          .lean()
      ),

      Attendance.countDocuments(filter)
    ]);

    return res.status(200).json({
      success: true,

      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit)
      },

      records
    });

  } catch (error) {
    return handleReportError(
      res,
      error,
      "Failed to generate attendance report."
    );
  }
};

// ========================================
// EXPORT ATTENDANCE TO EXCEL
// ========================================

export const exportAttendanceExcel = async (req, res) => {
  try {
    const result = getAttendanceFilter(req.query);

    if (result.error) {
      return res.status(400).json({
        success: false,
        message: result.error
      });
    }

    const records = await populateAttendance(
      Attendance.find(result.filter)
        .select(
          "student course teacher status attendanceMethod markedAt createdAt"
        )
        .sort({
          createdAt: -1,
          _id: -1
        })
        .limit(10000)
        .lean()
    );

    const workbook = new ExcelJS.Workbook();

    workbook.creator = "CSTU Smart Attendance";
    workbook.created = new Date();

    const worksheet = workbook.addWorksheet(
      "Attendance Report"
    );

    worksheet.columns = [
      {
        header: "Student ID",
        key: "studentId",
        width: 18
      },
      {
        header: "Student Name",
        key: "studentName",
        width: 25
      },
      {
        header: "Email",
        key: "email",
        width: 30
      },
      {
        header: "Course Code",
        key: "courseCode",
        width: 18
      },
      {
        header: "Course Name",
        key: "courseName",
        width: 30
      },
      {
        header: "Teacher",
        key: "teacher",
        width: 25
      },
      {
        header: "Status",
        key: "status",
        width: 15
      },
      {
        header: "Method",
        key: "method",
        width: 15
      },
      {
        header: "Date",
        key: "date",
        width: 22
      }
    ];

    records.forEach((record) => {
      worksheet.addRow({
        studentId: record.student?.studentId || "",
        studentName: record.student?.fullName || "",
        email: record.student?.email || "",

        courseCode: record.course?.courseCode || "",
        courseName: record.course?.courseName || "",

        teacher: record.teacher?.fullName || "",

        status: record.status || "",
        method: record.attendanceMethod || "",

        date: record.markedAt || record.createdAt
          ? new Date(
              record.markedAt || record.createdAt
            )
          : ""
      });
    });

    worksheet.getRow(1).font = {
      bold: true
    };

    worksheet.getRow(1).alignment = {
      vertical: "middle",
      horizontal: "center"
    };

    worksheet.views = [
      {
        state: "frozen",
        ySplit: 1
      }
    ];

    worksheet.autoFilter = {
      from: "A1",
      to: "I1"
    };

    worksheet.getColumn("date").numFmt =
      "dd-mmm-yyyy hh:mm AM/PM";

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );

    res.setHeader(
      "Content-Disposition",
      'attachment; filename="CSTU_Attendance_Report.xlsx"'
    );

    res.setHeader(
      "Cache-Control",
      "no-store"
    );

    await workbook.xlsx.write(res);

    return res.end();

  } catch (error) {
    return handleReportError(
      res,
      error,
      "Failed to export attendance Excel report."
    );
  }
};

// ========================================
// EXPORT ATTENDANCE TO PDF
// ========================================

export const exportAttendancePDF = async (req, res) => {
  try {
    const result = getAttendanceFilter(req.query);

    if (result.error) {
      return res.status(400).json({
        success: false,
        message: result.error
      });
    }

    const records = await populateAttendance(
      Attendance.find(result.filter)
        .select(
          "student course teacher status attendanceMethod markedAt createdAt"
        )
        .sort({
          createdAt: -1,
          _id: -1
        })
        .limit(5000)
        .lean()
    );

    res.setHeader(
      "Content-Type",
      "application/pdf"
    );

    res.setHeader(
      "Content-Disposition",
      'attachment; filename="CSTU_Attendance_Report.pdf"'
    );

    res.setHeader(
      "Cache-Control",
      "no-store"
    );

    const doc = new PDFDocument({
      size: "A4",
      margin: 35,
      bufferPages: true
    });

    doc.pipe(res);

    const formatDate = (date) => {
      if (!date) return "N/A";

      return new Date(date).toLocaleString("en-GB", {
        dateStyle: "medium",
        timeStyle: "short"
      });
    };

    const drawHeader = () => {
      doc
        .fontSize(18)
        .font("Helvetica-Bold")
        .text("CSTU Attendance Report", {
          align: "center"
        });

      doc.moveDown(0.4);

      doc
        .fontSize(9)
        .font("Helvetica")
        .text(
          `Generated: ${formatDate(new Date())}`,
          {
            align: "center"
          }
        );

      doc.moveDown();

      doc
        .fontSize(10)
        .font("Helvetica-Bold")
        .text(
          "Student ID | Student Name | Course | Status | Date",
          {
            underline: true
          }
        );

      doc.moveDown(0.5);
    };

    drawHeader();

    doc.fontSize(8).font("Helvetica");

    if (!records.length) {
      doc.text("No attendance records found.");
    }

    records.forEach((record) => {
      const row = [
        record.student?.studentId || "N/A",
        record.student?.fullName || "N/A",
        record.course?.courseCode || "N/A",
        record.status || "N/A",
        formatDate(record.markedAt || record.createdAt)
      ].join(" | ");

      const rowHeight = doc.heightOfString(row, {
        width: 520
      });

      if (doc.y + rowHeight > 760) {
        doc.addPage();
        doc.fontSize(8).font("Helvetica");
      }

      doc.text(row, {
        width: 520,
        lineGap: 2
      });

      doc.moveDown(0.4);
    });

    doc.end();

  } catch (error) {
    return handleReportError(
      res,
      error,
      "Failed to export attendance PDF report."
    );
  }
};