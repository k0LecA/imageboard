import multer from "multer";

const resolveStatus = (error) => {
  if (error instanceof multer.MulterError) {
    return error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
  }

  return Number.isInteger(error.statusCode)
    ? error.statusCode
    : 500;
};

const errorHandler = (error, req, res, _next) => {
  const status = resolveStatus(error);
  const isServerError = status >= 500;

  if (isServerError) {
    console.error(error);
  }

  return res.status(status).json({
    error: isServerError
      ? "Internal server error"
      : error.message
  });
};

export default errorHandler;