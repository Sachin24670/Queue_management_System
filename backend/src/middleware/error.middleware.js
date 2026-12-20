export const notFound = (req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
};

export const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  console.error("Request failed", {
    name: err.name,
    code: err.code,
    method: req.method,
  });

  if (err.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "A record with this information already exists",
    });
  }

  if (err.name === "ValidationError") {
    return res.status(400).json({
      success: false,
      message: "Invalid request data",
    });
  }

  if (err.name === "CastError") {
    return res.status(400).json({
      success: false,
      message: "Invalid resource ID",
    });
  }

  const candidateStatusCode = err.statusCode || err.status;
  const statusCode =
    Number.isInteger(candidateStatusCode) &&
    candidateStatusCode >= 400 &&
    candidateStatusCode < 600
      ? candidateStatusCode
      : 500;
  const isClientError = statusCode >= 400 && statusCode < 500;

  res.status(statusCode).json({
    success: false,
    message: isClientError
      ? "Request could not be processed"
      : "Internal server error",
  });
};
