/**
 * Typed error envelope. Every API failure goes through ApiError so the response
 * shape is consistent: { error: { code, message, details? } }.
 */
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
  static badRequest(code: string, msg: string, details?: unknown) { return new ApiError(400, code, msg, details); }
  static unauthorized(code = 'UNAUTHORIZED', msg = 'Authentication required') { return new ApiError(401, code, msg); }
  static forbidden(code = 'FORBIDDEN', msg = 'Insufficient permissions') { return new ApiError(403, code, msg); }
  static notFound(code = 'NOT_FOUND', msg = 'Resource not found') { return new ApiError(404, code, msg); }
  static conflict(code: string, msg: string) { return new ApiError(409, code, msg); }
  static tooMany(code = 'RATE_LIMITED', msg = 'Too many requests') { return new ApiError(429, code, msg); }
}
