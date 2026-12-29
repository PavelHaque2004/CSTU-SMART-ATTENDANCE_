
import mongoose from "mongoose";

// ========================================
// 404 NOT FOUND HANDLER
// ========================================

const notFound = (req, res, next) => {

  const error = new Error(
    `Route Not Found: ${req.originalUrl}`
  );

  error.statusCode = 404;

  next(error);
};

// ========================================
// GLOBAL ERROR HANDLER
// ========================================

const errorHandler = (err, req, res, next) => {

  // Response already sent
  if (res.headersSent) {
    return next(err);
  }

  let statusCode =
    err.statusCode ||
    err.status ||
    (res.statusCode !== 200 ? res.statusCode : 500);

  let message =
    err.message || "Internal Server Error";

  // =====================================
  // 1. VALIDATE STATUS CODE
  // =====================================

  if (
    !Number.isInteger(statusCode) ||
    statusCode < 400 ||
    statusCode > 599
  ) {
    statusCode = 500;
  }

  // =====================================
  // 2. MONGOOSE CAST ERROR
  // =====================================

  if (err instanceof mongoose.Error.CastError) {

    statusCode = 400;

    message = `Invalid ${err.path}.`;
  }

  // =====================================
  // 3. DUPLICATE KEY ERROR
  // =====================================

  if (err.code === 11000) {

    statusCode = 409;

    const duplicateField = Object.keys(
      err.keyValue || err.keyPattern || {}
    )[0];

    message = duplicateField
      ? `${duplicateField} already exists.`
      : "Duplicate data already exists.";
  }

  // =====================================
  // 4. MONGOOSE VALIDATION ERROR
  // =====================================

  if (err instanceof mongoose.Error.ValidationError) {

    statusCode = 400;

    message = Object.values(err.errors)
      .map((item) => item.message)
      .join(", ");
  }

  // =====================================
  // 5. JSON BODY PARSING ERROR
  // =====================================

  if (
    err.type === "entity.parse.failed" ||
    (
      err instanceof SyntaxError &&
      err.status === 400
    )
  ) {

    statusCode = 400;

    message = "Invalid JSON request body.";
  }

  // =====================================
  // 6. REQUEST BODY TOO LARGE
  // =====================================

  if (err.type === "entity.too.large") {

    statusCode = 413;

    message = "Request body is too large.";
  }

  // =====================================
  // 7. JWT ERROR
  // =====================================

  if (err.name === "JsonWebTokenError") {

    statusCode = 401;

    message = "Invalid authentication token.";
  }

  if (err.name === "TokenExpiredError") {

    statusCode = 401;

    message = "Authentication token expired.";
  }

  if (err.name === "NotBeforeError") {

    statusCode = 401;

    message = "Authentication token is not active yet.";
  }

  // =====================================
  // 8. PRODUCTION ERROR PROTECTION
  // =====================================

  const isProduction =
    process.env.NODE_ENV === "production";

  if (statusCode >= 500) {

    console.error("Server Error:", err);
  }

  if (isProduction && statusCode >= 500) {

    message = "Internal Server Error";
  }

  // =====================================
  // 9. SEND ERROR RESPONSE
  // =====================================

  return res.status(statusCode).json({

    success: false,

    message,

    ...(isProduction
      ? {}
      : {
          stack: err.stack,
          errorName: err.name
        })
  });
};

// ========================================
// EXPORT
// ========================================

export {
  notFound,
  errorHandler
};
