import ApiError from "../utils/ApiError.utils.js"

// 404 handler for unmatched routes
export const notFound = (req, res, next) => {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

// Central error handler - must be registered last
// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, req, res, next) => {
  const statusCode = err.statusCode || 500;

  const response = {
    success: false,
    message: err.message || 'Internal Server Error',
  };

  if (err.details) response.details = err.details;

  // Postgres-specific error hints
  if (err.code === '23505') {
    response.message = 'Duplicate value violates a unique constraint';
    return res.status(409).json(response);
  }
  
  if (err.code === '23503') {
    response.message = 'Referenced record does not exist (foreign key violation)';
    return res.status(400).json(response);
  }

  if (err.code === '23514') {
    response.message = 'Value violates a check constraint';
    return res.status(400).json(response);
  }

  if (process.env.NODE_ENV !== 'production' && statusCode === 500) {
    console.error(err);
    response.stack = err.stack;
  }

  res.status(statusCode).json(response);
}

export default { notFound, errorHandler };