const mongoose = require('mongoose');
const multer = require('multer');
const ApiError = require('../lib/apiError');

const toApiError = (error) => {
  if (error instanceof ApiError) return error;
  if (error instanceof mongoose.Error.ValidationError || error instanceof mongoose.Error.CastError) {
    return ApiError.badRequest('Invalid request');
  }
  if (error instanceof multer.MulterError) {
    return ApiError.badRequest(error.code === 'LIMIT_FILE_SIZE' ? 'The file is too large' : 'Invalid upload');
  }
  if (error.code === 11000) return ApiError.conflict('This already exists');
  if (error.type === 'entity.parse.failed') return ApiError.badRequest('The request is not valid JSON');
  if (error.type === 'entity.too.large') return new ApiError(413, 'too_large', 'The request is too large');
  return new ApiError(500, 'internal_error', 'Something went wrong on our side');
};

const notFound = () => {
  throw ApiError.notFound();
};

// Express only treats functions with four arguments as error handlers.
const errorHandler = (error, req, res, next) => {
  if (res.headersSent) return next(error);
  const { status, code, message, details } = toApiError(error);
  if (status >= 500) req.log.error({ err: error }, 'Request failed');
  res.status(status).json({ error: { code, message, details, requestId: req.id } });
};

module.exports = { notFound, errorHandler };
