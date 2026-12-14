/** An error whose message is safe to show to the user. */
class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }

  static badRequest = (message, details) => new ApiError(400, 'bad_request', message, details);
  static unauthorized = (message = 'Please log in') => new ApiError(401, 'unauthorized', message);
  static forbidden = (message = 'You do not have access to this') => new ApiError(403, 'forbidden', message);
  static notFound = (what = 'Page') => new ApiError(404, 'not_found', `${what} not found`);
  static conflict = (message) => new ApiError(409, 'conflict', message);
}

module.exports = ApiError;
