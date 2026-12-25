
// =====================================================
// EXPRESS 5 COMPATIBLE MONGODB SANITIZATION
// =====================================================

const sanitizeObject = (value) => {
  if (Array.isArray(value)) {
    return value.map(sanitizeObject);
  }

  if (
    value === null ||
    typeof value !== "object" ||
    value instanceof Date
  ) {
    return value;
  }

  const result = {};

  for (const [key, item] of Object.entries(value)) {
    // Block MongoDB operators and dotted keys
    if (key.startsWith("$") || key.includes(".")) {
      continue;
    }

    result[key] = sanitizeObject(item);
  }

  return result;
};

// =====================================================
// MIDDLEWARE
// =====================================================

const mongoSanitize = (req, res, next) => {
  try {
    if (
      req.body &&
      typeof req.body === "object"
    ) {
      req.body = sanitizeObject(req.body);
    }

    // Do not assign to req.query.
    // Express 5 exposes req.query as a getter.
    // Validate query parameters in controllers.

    next();

  } catch (error) {
    console.error("Sanitization Error:", error.message);

    return res.status(400).json({
      success: false,
      message: "Invalid request data"
    });
  }
};

export default mongoSanitize;
