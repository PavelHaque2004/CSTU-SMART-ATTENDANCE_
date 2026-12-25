import mongoose from "mongoose";

import Routine from "../models/Routine.js";
import Teacher from "../models/Teacher.js";
import Course from "../models/Course.js";

// ========================================
// CONSTANTS
// ========================================

const DAYS = [
  "Saturday",
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday"
];

const ALLOWED_FIELDS = [
  "course",
  "teacher",
  "department",
  "batch",
  "semester",
  "dayOfWeek",
  "startTime",
  "endTime",
  "room"
];

// ========================================
// COMMON HELPERS
// ========================================

const isValidObjectId = (id) => {
  return (
    typeof id === "string" &&
    mongoose.Types.ObjectId.isValid(id)
  );
};

const isValidTime = (time) => {
  if (typeof time !== "string") {
    return false;
  }

  const match = time.match(
    /^([01]\d|2[0-3]):([0-5]\d)$/
  );

  return Boolean(match);
};

const validateRoutineData = (data) => {
  const requiredFields = [
    "course",
    "teacher",
    "department",
    "batch",
    "semester",
    "dayOfWeek",
    "startTime",
    "endTime",
    "room"
  ];

  for (const field of requiredFields) {
    if (
      data[field] === undefined ||
      data[field] === null ||
      String(data[field]).trim() === ""
    ) {
      return `${field} is required.`;
    }
  }

  if (!isValidObjectId(data.course)) {
    return "Invalid course ID.";
  }

  if (!isValidObjectId(data.teacher)) {
    return "Invalid teacher ID.";
  }

  if (!DAYS.includes(data.dayOfWeek)) {
    return "Invalid day of week.";
  }

  if (
    !isValidTime(data.startTime) ||
    !isValidTime(data.endTime)
  ) {
    return "Time must use HH:mm format.";
  }

  // HH:mm uses zero-padded 24-hour format,
  // so string comparison is chronologically correct.
  if (data.startTime >= data.endTime) {
    return "End time must be later than start time.";
  }

  const stringLimits = {
    department: 100,
    batch: 50,
    semester: 50,
    room: 100
  };

  for (const [field, maxLength] of Object.entries(stringLimits)) {
    if (
      typeof data[field] !== "string" ||
      data[field].trim().length > maxLength
    ) {
      return `Invalid ${field}.`;
    }
  }

  return null;
};

const getPagination = (query = {}) => {
  const page = Math.max(
    1,
    Number.parseInt(query.page, 10) || 1
  );

  const limit = Math.min(
    100,
    Math.max(
      1,
      Number.parseInt(query.limit, 10) || 50
    )
  );

  return {
    page,
    limit,
    skip: (page - 1) * limit
  };
};

const populateRoutine = (query) => {
  return query
    .populate(
      "course",
      "courseCode courseName credit department semester batch"
    )
    .populate(
      "teacher",
      "teacherId fullName email designation department"
    );
};

// ========================================
// CHECK ROUTINE CONFLICT
// ========================================

const checkConflict = async (data, excludeId = null) => {
  const filter = {
    dayOfWeek: data.dayOfWeek,
    isActive: true,

    // Overlapping time interval:
    // existing.start < new.end
    // existing.end > new.start

    startTime: {
      $lt: data.endTime
    },

    endTime: {
      $gt: data.startTime
    }
  };

  if (excludeId) {
    filter._id = {
      $ne: excludeId
    };
  }

  const [roomConflict, teacherConflict] = await Promise.all([
    Routine.findOne({
      ...filter,
      room: data.room.trim()
    })
      .select("_id room startTime endTime")
      .lean(),

    Routine.findOne({
      ...filter,
      teacher: data.teacher
    })
      .select("_id teacher startTime endTime")
      .lean()
  ]);

  if (roomConflict) {
    return "This room is already booked at that time.";
  }

  if (teacherConflict) {
    return "Teacher already has a class at that time.";
  }

  return null;
};

// ========================================
// VALIDATE COURSE AND TEACHER
// ========================================

const validateCourseAndTeacher = async (data) => {
  const [course, teacher] = await Promise.all([
    Course.findOne({
      _id: data.course,
      isActive: true
    })
      .select("_id teacher isActive")
      .lean(),

    Teacher.findOne({
      _id: data.teacher,
      isActive: true
    })
      .select("_id isActive")
      .lean()
  ]);

  if (!course) {
    return {
      error: "Active course not found."
    };
  }

  if (!teacher) {
    return {
      error: "Active teacher not found."
    };
  }

  // A routine's teacher should match the assigned
  // teacher of the course when the course has one.

  if (
    course.teacher &&
    course.teacher.toString() !== teacher._id.toString()
  ) {
    return {
      error: "Selected teacher is not assigned to this course."
    };
  }

  return {
    course,
    teacher
  };
};

// ========================================
// 1. CREATE ROUTINE
// ========================================

export const createRoutine = async (req, res) => {
  try {
    const data = {};

    for (const field of ALLOWED_FIELDS) {
      data[field] = req.body[field];
    }

    // Validate input

    const validationError = validateRoutineData(data);

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError
      });
    }

    // Normalize text fields

    data.department = data.department.trim();
    data.batch = data.batch.trim();
    data.semester = data.semester.trim();
    data.room = data.room.trim();

    // Validate course and teacher

    const validation = await validateCourseAndTeacher(data);

    if (validation.error) {
      return res.status(400).json({
        success: false,
        message: validation.error
      });
    }

    // Check room and teacher conflicts

    const conflict = await checkConflict(data);

    if (conflict) {
      return res.status(409).json({
        success: false,
        message: conflict
      });
    }

    const routine = await Routine.create({
      ...data,
      isActive: true
    });

    const populatedRoutine = await populateRoutine(
      Routine.findById(routine._id)
    ).lean();

    return res.status(201).json({
      success: true,
      message: "Routine created successfully.",
      routine: populatedRoutine
    });

  } catch (error) {
    console.error("Create Routine:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create routine."
    });
  }
};

// ========================================
// 2. GET ROUTINES
// ========================================

export const getRoutines = async (req, res) => {
  try {
    const filter = {
      isActive: true
    };

    const {
      department,
      batch,
      semester,
      day,
      teacher
    } = req.query;

    if (department) {
      filter.department = department;
    }

    if (batch) {
      filter.batch = batch;
    }

    if (semester) {
      filter.semester = semester;
    }

    if (day) {
      if (!DAYS.includes(day)) {
        return res.status(400).json({
          success: false,
          message: "Invalid day."
        });
      }

      filter.dayOfWeek = day;
    }

    if (teacher) {
      if (!isValidObjectId(teacher)) {
        return res.status(400).json({
          success: false,
          message: "Invalid teacher ID."
        });
      }

      filter.teacher = teacher;
    }

    const { page, limit, skip } = getPagination(
      req.query
    );

    const [routines, total] = await Promise.all([
      populateRoutine(
        Routine.find(filter)
          .sort({
            dayOfWeek: 1,
            startTime: 1,
            _id: 1
          })
          .skip(skip)
          .limit(limit)
      ).lean(),

      Routine.countDocuments(filter)
    ]);

    // Sort according to university week order.

    routines.sort((a, b) => {
      const dayDifference =
        DAYS.indexOf(a.dayOfWeek) -
        DAYS.indexOf(b.dayOfWeek);

      if (dayDifference !== 0) {
        return dayDifference;
      }

      return a.startTime.localeCompare(b.startTime);
    });

    return res.status(200).json({
      success: true,

      count: routines.length,
      total,

      pagination: {
        page,
        limit,
        totalPages: Math.ceil(total / limit)
      },

      routines
    });

  } catch (error) {
    console.error("Get Routines:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load routines."
    });
  }
};

// ========================================
// 3. UPDATE ROUTINE
// ========================================

export const updateRoutine = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid routine ID."
      });
    }

    const existing = await Routine.findById(id);

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Routine not found."
      });
    }

    const data = {};

    // Keep existing values for fields not supplied.

    for (const field of ALLOWED_FIELDS) {
      data[field] =
        req.body[field] !== undefined
          ? req.body[field]
          : existing[field];
    }

    const validationError = validateRoutineData(data);

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError
      });
    }

    data.department = data.department.trim();
    data.batch = data.batch.trim();
    data.semester = data.semester.trim();
    data.room = data.room.trim();

    // Validate active course and teacher.

    const validation = await validateCourseAndTeacher(data);

    if (validation.error) {
      return res.status(400).json({
        success: false,
        message: validation.error
      });
    }

    // Exclude current routine from conflict checking.

    const conflict = await checkConflict(
      data,
      existing._id
    );

    if (conflict) {
      return res.status(409).json({
        success: false,
        message: conflict
      });
    }

    Object.assign(existing, data);

    await existing.save();

    const populatedRoutine = await populateRoutine(
      Routine.findById(existing._id)
    ).lean();

    return res.status(200).json({
      success: true,
      message: "Routine updated successfully.",
      routine: populatedRoutine
    });

  } catch (error) {
    console.error("Update Routine:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update routine."
    });
  }
};

// ========================================
// 4. DELETE ROUTINE (SOFT DELETE)
// ========================================

export const deleteRoutine = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid routine ID."
      });
    }

    const routine = await Routine.findByIdAndUpdate(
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

    if (!routine) {
      return res.status(404).json({
        success: false,
        message: "Routine not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Routine deactivated successfully."
    });

  } catch (error) {
    console.error("Delete Routine:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to deactivate routine."
    });
  }
};