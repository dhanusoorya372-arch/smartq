class AppError extends Error {
  constructor(message, statusCode = 500) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
  }
}

function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, _req, res, _next) {
  if (err.code === 11000) {
    const key = Object.keys(err.keyPattern || err.keyValue || {})[0] || 'field';
    if (err.message && err.message.includes('unique_active_doctor_slot')) {
      return res.status(409).json({
        success: false,
        message: 'This time slot has just been booked. Please select another available slot.',
      });
    }
    if (err.message && err.message.includes('unique_doctor_daily_token')) {
      return res.status(409).json({
        success: false,
        message: 'Token collision occurred. Please retry your booking.',
      });
    }
    return res.status(409).json({
      success: false,
      message: `A record with this ${key} already exists.`,
    });
  }

  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({
      success: false,
      message: messages[0] || 'Validation failed',
      errors: messages,
    });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({
      success: false,
      message: `Invalid ${err.path || 'identifier'}.`,
    });
  }

  const statusCode = err.statusCode || 500;
  if (statusCode >= 500) {
    console.error('[ERROR]', err);
  }

  res.status(statusCode).json({
    success: false,
    message: err.isOperational ? err.message : 'An unexpected server error occurred.',
  });
}

function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

module.exports = { AppError, notFoundHandler, errorHandler, asyncHandler };
