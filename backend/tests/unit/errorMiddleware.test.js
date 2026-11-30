import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import multer from "multer";
import errorHandler from "../../middleware/errorMiddleware.js";

describe("errorHandler", () => {
  let res, next, log;

  beforeEach(() => {
    res = { status: vi.fn().mockReturnThis(), json: vi.fn().mockReturnValue("response") };
    next = vi.fn();
    log = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => vi.restoreAllMocks());

  it.each([undefined, "400", 400.5, NaN, Infinity, 500, 503])(
    "hides internal errors and logs them (statusCode: %s)",
    (statusCode) => {
      const error = Object.assign(new Error("private database details"), { statusCode });
      const expectedStatus = Number.isInteger(statusCode) ? statusCode : 500;

      expect(errorHandler(error, {}, res, next)).toBe("response");

      expect(res.status).toHaveBeenCalledExactlyOnceWith(expectedStatus);
      expect(res.json).toHaveBeenCalledExactlyOnceWith({ error: "Internal server error" });
      expect(log).toHaveBeenCalledExactlyOnceWith(error);
      expect(next).not.toHaveBeenCalled();
    },
  );

  it.each([400, 401, 403, 404, 409, 413, 415, 499])("preserves client error %i", (statusCode) => {
    const error = Object.assign(new Error("Request rejected"), { statusCode });

    errorHandler(error, {}, res, next);

    expect(res.status).toHaveBeenCalledExactlyOnceWith(statusCode);
    expect(res.json).toHaveBeenCalledExactlyOnceWith({ error: error.message });
    expect(log).not.toHaveBeenCalled();
    expect(next).not.toHaveBeenCalled();
  });

  it.each([
    ["LIMIT_FILE_SIZE", 413],
    ["LIMIT_FILE_COUNT", 400],
    ["LIMIT_UNEXPECTED_FILE", 400],
    ["LIMIT_FIELD_COUNT", 400],
    ["UNKNOWN_CODE", 400],
  ])("maps Multer %s to %i, overriding statusCode", (code, status) => {
    const error = new multer.MulterError(code);
    error.statusCode = 503;

    errorHandler(error, {}, res, next);

    expect(res.status).toHaveBeenCalledExactlyOnceWith(status);
    expect(res.json).toHaveBeenCalledExactlyOnceWith({ error: error.message });
    expect(log).not.toHaveBeenCalled();
    expect(next).not.toHaveBeenCalled();
  });
});
