
import "dotenv/config";

import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import helmet from "helmet";
import mongoSanitize from "express-mongo-sanitize";
import hpp from "hpp";

// =====================================
// DATABASE
// =====================================

import connectDB from "./config/db.js";

// =====================================
// ROUTES IMPORT
// =====================================

import authRoutes from "./routes/authRoutes.js";
import userRoutes from "./routes/userRoutes.js";

import studentRoutes from "./routes/studentRoutes.js";
import teacherRoutes from "./routes/teacherRoutes.js";
import courseRoutes from "./routes/courseRoutes.js";

import attendanceRoutes from "./routes/attendanceRoutes.js";
import enrollmentRoutes from "./routes/enrollmentRoutes.js";

import analyticsRoutes from "./routes/analyticsRoutes.js";
import routineRoutes from "./routes/routineRoutes.js";

import notificationRoutes from "./routes/notificationRoutes.js";
import reportRoutes from "./routes/reportRoutes.js";
import departmentRoutes from "./routes/departmentRoutes.js";

import qrAttendanceRoutes from "./routes/qrAttendanceRoutes.js";
import attendanceCorrectionRoutes from "./routes/attendanceCorrectionRoutes.js";

import academicBatchRoutes from "./routes/academicBatchRoutes.js";
import curriculumRoutes from "./routes/curriculumRoutes.js";

// =====================================
// ERROR HANDLING
// =====================================

import {
  notFound,
  errorHandler
} from "./middleware/errorHandler.js";

// =====================================
// EXPRESS APP
// =====================================

const app = express();

// =====================================
// BASIC SECURITY
// =====================================

app.disable("x-powered-by");

// Trust proxy only when deployed behind a trusted proxy.
if (process.env.TRUST_PROXY === "1") {
  app.set("trust proxy", 1);
}

// =====================================
// HELMET SECURITY
// =====================================

app.use(
  helmet({
    crossOriginResourcePolicy: {
      policy: "cross-origin"
    }
  })
);

// =====================================
// CORS CONFIGURATION
// =====================================

const allowedOrigins = (
  process.env.CLIENT_URL || "http://localhost:5173"
)
  .split(",")
  .map((origin) => origin.trim().replace(/\/+$/, ""))
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {

      // Allow requests without an Origin header,
      // such as server-to-server or command-line requests.
      if (!origin) {
        return callback(null, true);
      }

      const normalizedOrigin = origin
        .trim()
        .replace(/\/+$/, "");

      if (allowedOrigins.includes(normalizedOrigin)) {
        return callback(null, true);
      }

      const error = new Error("Origin not allowed by CORS");

      error.statusCode = 403;

      return callback(error);
    },

    credentials: true,

    methods: [
      "GET",
      "POST",
      "PUT",
      "PATCH",
      "DELETE",
      "OPTIONS"
    ],

    allowedHeaders: [
      "Content-Type",
      "Authorization"
    ],

    maxAge: 86400
  })
);

// =====================================
// REQUEST BODY PARSING
// =====================================

app.use(
  express.json({
    limit: "20kb",
    strict: true
  })
);

app.use(
  express.urlencoded({
    extended: true,
    limit: "10kb",
    parameterLimit: 100
  })
);

// =====================================
// EXPRESS 5 QUERY COMPATIBILITY
// =====================================

// Express 5 req.query is getter-based.
// Create a writable copy so routes can safely
// modify req.query when needed.

app.use((req, res, next) => {
  try {
    Object.defineProperty(req, "query", {
      value: { ...req.query },
      writable: true,
      configurable: true,
      enumerable: true
    });

    next();

  } catch (error) {
    next(error);
  }
});

// =====================================
// MONGODB INJECTION PROTECTION
// =====================================

app.use(mongoSanitize());

// =====================================
// HTTP PARAMETER POLLUTION PROTECTION
// =====================================

app.use(hpp());

// =====================================
// HOME ROUTE
// =====================================

app.get("/", (req, res) => {
  return res.status(200).json({
    success: true,
    message: "CSTU Smart Attendance API is Running",
    version: "1.0.0"
  });
});

// =====================================
// HEALTH CHECK
// =====================================

app.get("/api/health", (req, res) => {

  const databaseConnected =
    mongoose.connection.readyState === 1;

  return res.status(databaseConnected ? 200 : 503).json({
    success: databaseConnected,

    server: "Running",

    database: databaseConnected
      ? "Connected"
      : "Disconnected",

    timestamp: new Date().toISOString()
  });
});

// =====================================
// API ROUTES
// RATE LIMITING DISABLED AS REQUESTED
// =====================================

app.use("/api/auth", authRoutes);

app.use("/api/admin", userRoutes);

app.use("/api/students", studentRoutes);

app.use("/api/teachers", teacherRoutes);

app.use("/api/courses", courseRoutes);

app.use("/api/attendance", attendanceRoutes);

app.use("/api/enrollments", enrollmentRoutes);

app.use("/api/analytics", analyticsRoutes);

app.use("/api/routines", routineRoutes);

app.use("/api/notifications", notificationRoutes);

app.use("/api/reports", reportRoutes);

app.use("/api/curricula", curriculumRoutes);

app.use("/api/departments", departmentRoutes);

app.use("/api/qr-attendance", qrAttendanceRoutes);

app.use("/api/academic-batches", academicBatchRoutes);

app.use(
  "/api/attendance-corrections",
  attendanceCorrectionRoutes
);

// =====================================
// 404 NOT FOUND HANDLER
// =====================================

app.use(notFound);

// =====================================
// GLOBAL ERROR HANDLER
// =====================================

app.use(errorHandler);

// =====================================
// SERVER STARTUP
// =====================================

const startServer = async () => {

  try {

    // Connect MongoDB before starting HTTP server.
    await connectDB();

    const PORT = Number(process.env.PORT) || 5000;

    const server = app.listen(PORT);

    // =================================
    // SERVER ERROR HANDLING
    // =================================

    server.on("error", (error) => {

      console.error(
        "HTTP Server Error:",
        error.message
      );

      if (error.code === "EADDRINUSE") {
        console.error(
          `Port ${PORT} is already in use.`
        );
      }

      process.exit(1);
    });

    // =================================
    // SERVER LISTENING
    // =================================

    server.on("listening", () => {

      console.log("");

      console.log("==================================");
      console.log(" CSTU SMART ATTENDANCE SYSTEM");
      console.log("==================================");

      console.log(`Server: http://localhost:${PORT}`);

      console.log(
        `Client: ${allowedOrigins.join(", ")}`
      );

      console.log("MongoDB: Connected");

      console.log("----------------------------------");

      console.log("Authentication Routes: Loaded");
      console.log("Admin User Routes: Loaded");
      console.log("Student Routes: Loaded");
      console.log("Teacher Routes: Loaded");
      console.log("Course Routes: Loaded");
      console.log("Attendance Routes: Loaded");
      console.log("QR Attendance Routes: Loaded");
      console.log("Enrollment Routes: Loaded");
      console.log("Analytics Routes: Loaded");
      console.log("Routine Routes: Loaded");
      console.log("Notification Routes: Loaded");
      console.log("Report Routes: Loaded");
      console.log("Attendance Correction Routes: Loaded");
      console.log("Academic Batch Routes: Loaded");
      console.log("Curriculum Routes: Loaded");
      console.log("Department Routes: Loaded");

      console.log("----------------------------------");

      console.log("Helmet Security: Enabled");
      console.log("MongoDB Sanitization: Enabled");
      console.log("HPP Protection: Enabled");
      console.log("CORS Protection: Enabled");

      console.log("API Rate Limiting: Disabled");
      console.log("Login Rate Limiting: Disabled");
      console.log("Registration Rate Limiting: Disabled");

      console.log("==================================");
      console.log("");
    });

    // =================================
    // GRACEFUL SHUTDOWN
    // =================================

    let isShuttingDown = false;

    const shutdown = (signal) => {

      if (isShuttingDown) {
        return;
      }

      isShuttingDown = true;

      console.log(
        `\n${signal} received. Shutting down...`
      );

      const forceShutdownTimer = setTimeout(() => {

        console.error(
          "Graceful shutdown timed out."
        );

        process.exit(1);

      }, 15000);

      forceShutdownTimer.unref();

      server.close(async (serverError) => {

        try {

          if (serverError) {
            throw serverError;
          }

          await mongoose.connection.close();

          console.log(
            "MongoDB connection closed."
          );

          clearTimeout(forceShutdownTimer);

          console.log(
            "Server shutdown completed."
          );

          process.exit(0);

        } catch (error) {

          console.error(
            "Shutdown Error:",
            error.message
          );

          process.exit(1);
        }
      });
    };

    process.once("SIGINT", () => shutdown("SIGINT"));

    process.once("SIGTERM", () => shutdown("SIGTERM"));

  } catch (error) {

    console.error(
      "Server Startup Failed:",
      error.message
    );

    process.exit(1);
  }
};

// =====================================
// START APPLICATION
// =====================================

startServer();

// =====================================
// EXPORT
// =====================================

export default app;
