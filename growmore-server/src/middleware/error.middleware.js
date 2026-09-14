const ApiError = require('../utils/ApiError');
const env = require('../config/env');

const notFound = (req, res, next) => {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
};

const normalize = (err) => {
  if (err instanceof ApiError) {
    return err;
  }

  if (err.name === 'ValidationError' && err.errors) {
    const details = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    return ApiError.badRequest('Validation failed', details);
  }

  if (err.name === 'CastError') {
    return ApiError.badRequest(`Invalid value for field '${err.path}'`);
  }

  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    return ApiError.conflict(`An account with that ${field} already exists`);
  }

  if (err.name === 'JsonWebTokenError') {
    return ApiError.unauthorized('Invalid authentication token');
  }

  if (err.name === 'TokenExpiredError') {
    return ApiError.unauthorized('Authentication token has expired');
  }

  return new ApiError(err.statusCode || 500, err.message || 'Internal server error');
};

const errorHandler = (err, req, res, next) => {
  const error = normalize(err);

  if (error.statusCode >= 500) {
    console.error(`[${req.method} ${req.originalUrl}]`, err);
  }

  const payload = { success: false, message: error.message };

  if (error.details) {
    payload.errors = error.details;
  }

  if (!env.isProduction && error.statusCode >= 500) {
    payload.stack = err.stack;
  }

  res.status(error.statusCode).json(payload);
};

module.exports = { notFound, errorHandler };