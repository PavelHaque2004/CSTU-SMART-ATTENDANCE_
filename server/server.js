import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import mongoose from "mongoose";
import helmet from "helmet";
import mongoSanitize from "express-mongo-sanitize";
import hpp from "hpp";

// =====================================
// ENVIRONMENT
// =====================================

dotenv.config();

// =====================================
// DATABASE
// =====================================

import connectDB from "./config/db.js";

// =====================================
// RATE LIMITER
// =====================================

import { apiLimiter } from "./middleware/rateLimiter.js";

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

// Set this only when deployed behind a trusted proxy.
if (process.env.TRUST_PROXY === "1") {
  app.set("trust proxy", 1);
}

// =====================================
// HELMET SECURITY HEADERS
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
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests without an Origin header.
      if (!origin) {
        return callback(null, true);
      }

      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(
        new Error("Origin not allowed by CORS")
      );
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

// Express 5 uses a getter for req.query.
// Create a writable own property so that
// express-mongo-sanitize can sanitize it.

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
  res.status(200).json({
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

  res.status(databaseConnected ? 200 : 503).json({
    success: databaseConnected,

    server: "Running",

    database: databaseConnected
      ? "Connected"
      : "Disconnected",

    timestamp: new Date().toISOString()
  });
});

// =====================================
// GENERAL API RATE LIMITER
// =====================================

app.use("/api", apiLimiter);

// =====================================
// API ROUTES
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

app.use("/api/departments", departmentRoutes);

app.use("/api/qr-attendance", qrAttendanceRoutes);

app.use(
  "/api/attendance-corrections",
  attendanceCorrectionRoutes
);

// =====================================
// NOT FOUND HANDLER
// =====================================

app.use(notFound);

// =====================================
// GLOBAL ERROR HANDLER
// =====================================

app.use(errorHandler);

// =====================================
// START SERVER
// =====================================

const startServer = async () => {
  try {
    // Connect MongoDB first.
    await connectDB();

    const PORT = process.env.PORT || 5000;

    const server = app.listen(PORT, () => {
      console.log("");

      console.log("==================================");
      console.log(" CSTU SMART ATTENDANCE SYSTEM");
      console.log("==================================");

      console.log(`Server: http://localhost:${PORT}`);

      console.log(
        `Client: ${allowedOrigins.join(", ")}`
      );

      console.log("MongoDB: Connected");
      console.log("Authentication: Loaded");
      console.log("Admin User Routes: Loaded");
      console.log("Student Routes: Loaded");
      console.log("Teacher Routes: Loaded");
      console.log("Course Routes: Loaded");
      console.log("Attendance Routes: Loaded");
      console.log("QR Attendance Routes: Loaded");
      console.log("Analytics Routes: Loaded");
      console.log("Notification Routes: Loaded");
      console.log("Attendance Correction: Loaded");

      console.log("Helmet Security: Enabled");
      console.log("MongoDB Sanitization: Enabled");
      console.log("HPP Protection: Enabled");
      console.log("API Rate Limiting: Enabled");
      console.log("CORS Protection: Enabled");

      console.log("==================================");
      console.log("");
    });

    // =====================================
    // GRACEFUL SHUTDOWN
    // =====================================

    const shutdown = (signal) => {
      console.log(
        `\n${signal} received. Shutting down...`
      );

      server.close(async () => {
        try {
          await mongoose.connection.close();

          console.log("MongoDB connection closed.");

          process.exit(0);
        } catch (error) {
          console.error(
            "Shutdown error:",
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

export default app;