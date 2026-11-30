import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../models/moderators.js", () => ({}));
vi.mock("../../models/sessions.js", () => ({ getSessionById: vi.fn() }));
vi.mock("bcryptjs", () => ({ default: { compare: vi.fn() } }));

import { getSessionById } from "../../models/sessions.js";
import bcrypt from "bcryptjs";
import { validateSession } from "../../services/authService.js";

describe("validateSession", () => {
  const now = new Date("2026-11-30T12:00:00Z");
  const sessionId = "12345678-abcd-abcd-abcd-123456789abc";
  const secret = "ab".repeat(32);
  const token = `${sessionId}.${secret}`;
  let session;

  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(now);
    session = {
      id: sessionId,
      moderator_id: "42",
      expires_at: new Date(now.getTime() + 1),
      token_hash: Buffer.from("stored-bcrypt-hash", "utf8"),
    };
    getSessionById.mockResolvedValue(session);
    bcrypt.compare.mockResolvedValue(true);
  });

  afterEach(() => vi.useRealTimers());

  it.each([
    undefined, null, 123, {}, [], "", "missing-separator",
    `.${secret}`, `${sessionId}.`, `invalid-uuid.${secret}`,
    `${sessionId}.${"a".repeat(63)}`, `${sessionId}.${"a".repeat(65)}`,
    `${sessionId}.${"g".repeat(64)}`, `${token}.extra`,
  ])("rejects malformed token %j without looking up a session", async (invalidToken) => {
    await expect(validateSession({ token: invalidToken })).resolves.toBeNull();
    expect(getSessionById).not.toHaveBeenCalled();
    expect(bcrypt.compare).not.toHaveBeenCalled();
  });

  it("returns null for a missing session", async () => {
    getSessionById.mockResolvedValue(undefined);

    await expect(validateSession({ token })).resolves.toBeNull();

    expect(getSessionById).toHaveBeenCalledExactlyOnceWith(sessionId);
    expect(bcrypt.compare).not.toHaveBeenCalled();
  });

  it.each(["invalid-date", new Date(now.getTime() - 1), now])(
    "rejects an invalid or expired date %s before comparing the secret",
    async (expiresAt) => {
      session.expires_at = expiresAt;

      await expect(validateSession({ token })).resolves.toBeNull();

      expect(bcrypt.compare).not.toHaveBeenCalled();
    },
  );

  it.each([undefined, null, 123, {}])("rejects non-string stored hash %j", async (hash) => {
    session.token_hash = hash;

    await expect(validateSession({ token })).resolves.toBeNull();

    expect(bcrypt.compare).not.toHaveBeenCalled();
  });

  it.each(["stored-bcrypt-hash", Buffer.from("stored-bcrypt-hash", "utf8")])(
    "returns the original session after comparing the secret with a string or BYTEA hash",
    async (hash) => {
      session.token_hash = hash;

      await expect(validateSession({ token })).resolves.toBe(session);

      expect(getSessionById).toHaveBeenCalledExactlyOnceWith(sessionId);
      expect(bcrypt.compare).toHaveBeenCalledExactlyOnceWith(secret, "stored-bcrypt-hash");
    },
  );

  it("accepts uppercase hexadecimal token components", async () => {
    await expect(validateSession({ token: token.toUpperCase() })).resolves.toBe(session);
    expect(getSessionById).toHaveBeenCalledExactlyOnceWith(sessionId.toUpperCase());
    expect(bcrypt.compare).toHaveBeenCalledExactlyOnceWith(secret.toUpperCase(), "stored-bcrypt-hash");
  });

  it("returns null when the secret does not match", async () => {
    bcrypt.compare.mockResolvedValue(false);

    await expect(validateSession({ token })).resolves.toBeNull();

    expect(bcrypt.compare).toHaveBeenCalledExactlyOnceWith(secret, "stored-bcrypt-hash");
  });

  it("propagates a session lookup failure without comparing the secret", async () => {
    const error = new Error("lookup failed");
    getSessionById.mockRejectedValue(error);

    await expect(validateSession({ token })).rejects.toBe(error);
    expect(bcrypt.compare).not.toHaveBeenCalled();
  });

  it("propagates a bcrypt failure", async () => {
    const error = new Error("comparison failed");
    bcrypt.compare.mockRejectedValue(error);

    await expect(validateSession({ token })).rejects.toBe(error);
  });
});
