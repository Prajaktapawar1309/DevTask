function notFoundHandler(req, res, next) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  let statusCode = Number.isInteger(error.statusCode) ? error.statusCode : 500;
  let message = statusCode >= 500 ? "An unexpected server error occurred." : error.message;

  if (error.code === 11000) {
    statusCode = 409;
    message = "A record with that value already exists.";
  } else if (error.name === "ValidationError" || error.name === "CastError") {
    statusCode = 400;
    message = error.name === "ValidationError" ? "The submitted data is invalid." : "A supplied identifier is invalid.";
  }

  if (statusCode >= 500) {
    console.error(error);
  }

  return res.status(statusCode).json({
    success: false,
    message,
  });
}

module.exports = { notFoundHandler, errorHandler };
