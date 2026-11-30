import { beforeEach, describe, expect, it, vi } from "vitest";
import validateBoard from "../../middleware/validateBoard.js";

describe("validateBoard", () => {
  let req, res, next;

  beforeEach(() => {
    req = { body: { slug: "test", name: "Test board", description: "Description", theme: "default" } };
    res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    next = vi.fn();
  });

  it.each([
    ["slug", undefined, "Invalid slug"],
    ["slug", "", "Invalid slug"],
    ["slug", 12, "Invalid slug"],
    ["slug", "a", "Invalid slug"],
    ["slug", "a".repeat(11), "Invalid slug"],
    ["name", undefined, "Invalid name"],
    ["name", "", "Invalid name"],
    ["name", 12, "Invalid name"],
    ["name", "a", "Name is too short"],
    ["name", "a".repeat(101), "Name is too long"],
    ["description", undefined, "Invalid description"],
    ["description", "", "Invalid description"],
    ["description", 12, "Invalid description"],
    ["description", "a".repeat(256), "Invalid description"],
    ["bump_limit", null, "Invalid bump_limit"],
    ["bump_limit", "1", "Invalid bump_limit"],
    ["bump_limit", 1.5, "Invalid bump_limit"],
    ["bump_limit", -1, "Invalid bump_limit"],
    ["max_threads", null, "Invalid max_threads"],
    ["max_threads", "1", "Invalid max_threads"],
    ["max_threads", 1.5, "Invalid max_threads"],
    ["max_threads", -1, "Invalid max_threads"],
    ["theme", undefined, "Invalid theme"],
    ["theme", "", "Invalid theme"],
    ["theme", 12, "Invalid theme"],
    ["theme", "a", "Invalid theme"],
    ["theme", "a".repeat(101), "Invalid theme"],
  ])("rejects %s = %j with %s", (field, value, error) => {
    req.body[field] = value;

    validateBoard(req, res, next);

    expect(res.status).toHaveBeenCalledExactlyOnceWith(400);
    expect(res.json).toHaveBeenCalledExactlyOnceWith({ error });
    expect(next).not.toHaveBeenCalled();
  });

  it.each([
    {},
    { slug: "ab", name: "ab", description: "a", theme: "ab", bump_limit: 0, max_threads: 0 },
    { slug: "a".repeat(10), name: "a".repeat(100), description: "a".repeat(255), theme: "a".repeat(100), bump_limit: 500, max_threads: 100 },
  ])("accepts valid values and boundaries: %j", (fields) => {
    Object.assign(req.body, fields);
    const originalBody = { ...req.body };

    validateBoard(req, res, next);

    expect(next).toHaveBeenCalledExactlyOnceWith();
    expect(res.status).not.toHaveBeenCalled();
    expect(res.json).not.toHaveBeenCalled();
    expect(req.body).toEqual(originalBody);
  });
});
