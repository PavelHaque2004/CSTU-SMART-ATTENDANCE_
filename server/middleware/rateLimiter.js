
// =====================================
// RATE LIMITER DISABLED
// =====================================

// Rate limiting is disabled as requested.
// All requests will pass through.

const disabledLimiter = (req, res, next) => {
  next();
};

// =====================================
// EXPORTS
// =====================================

export const apiLimiter = disabledLimiter;

export const loginLimiter = disabledLimiter;

export const registrationLimiter = disabledLimiter;
