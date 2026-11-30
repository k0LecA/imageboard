import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../models/posts.js", () => ({ createPost: vi.fn() }));
vi.mock("../../models/boards.js", () => ({ getBoardBySlug: vi.fn() }));
vi.mock("../../services/storageService.js", () => ({ uploadFile: vi.fn(), deleteFile: vi.fn() }));

import * as postModel from "../../models/posts.js";
import { getBoardBySlug } from "../../models/boards.js";
import * as storageService from "../../services/storageService.js";
import { createPost } from "../../controllers/posts.js";

describe("createPost", () => {
  const uploadedFile = { s3Key: "object-key", originalName: "image.png", size: 10, mimeType: "image/png" };
  let req, res, next, post;

  beforeEach(() => {
    vi.resetAllMocks();
    req = { body: { message: "Message" }, params: { slug: "test", threadId: "9007199254740993" }, hashedIp: "server-ip-hash" };
    res = { status: vi.fn().mockReturnThis(), json: vi.fn().mockReturnValue("response") };
    next = vi.fn();
    post = { id: "7", message: req.body.message };
    getBoardBySlug.mockResolvedValue({ id: 42 });
    postModel.createPost.mockResolvedValue(post);
    storageService.uploadFile.mockResolvedValue(uploadedFile);
  });

  afterEach(() => vi.restoreAllMocks());

  it.each([false, true])("creates a post (has file: %s)", async (hasFile) => {
    // Client-supplied IDs and hashes must not replace server-resolved values.
    Object.assign(req.body, { boardId: 999, authorIpHash: "client-hash" });
    if (hasFile) req.file = { buffer: Buffer.from("image") };

    await expect(createPost(req, res, next)).resolves.toBe("response");

    expect(getBoardBySlug).toHaveBeenCalledExactlyOnceWith("test");
    expect(postModel.createPost).toHaveBeenCalledExactlyOnceWith({
      threadId: req.params.threadId,
      boardId: 42,
      authorIpHash: req.hashedIp,
      message: req.body.message,
      file: hasFile ? uploadedFile : undefined,
    });
    if (hasFile) {
      expect(storageService.uploadFile).toHaveBeenCalledExactlyOnceWith(req.file);
      expect(storageService.uploadFile.mock.invocationCallOrder[0]).toBeLessThan(postModel.createPost.mock.invocationCallOrder[0]);
    } else {
      expect(storageService.uploadFile).not.toHaveBeenCalled();
    }
    expect(res.status).toHaveBeenCalledExactlyOnceWith(201);
    expect(res.json).toHaveBeenCalledExactlyOnceWith({ data: post });
    expect(storageService.deleteFile).not.toHaveBeenCalled();
    expect(next).not.toHaveBeenCalled();
  });

  it("forwards an upload failure without creating a post or deleting a file", async () => {
    req.file = { buffer: Buffer.from("image") };
    const error = new Error("upload failed");
    storageService.uploadFile.mockRejectedValue(error);

    await createPost(req, res, next);

    expect(next).toHaveBeenCalledExactlyOnceWith(error);
    expect(postModel.createPost).not.toHaveBeenCalled();
    expect(storageService.deleteFile).not.toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
    expect(res.json).not.toHaveBeenCalled();
  });

  it.each([false, true])("forwards a model failure and cleans up only an uploaded file (has file: %s)", async (hasFile) => {
    if (hasFile) req.file = { buffer: Buffer.from("image") };
    const error = new Error("post creation failed");
    postModel.createPost.mockRejectedValue(error);

    await createPost(req, res, next);

    if (hasFile) {
      expect(storageService.deleteFile).toHaveBeenCalledExactlyOnceWith(uploadedFile.s3Key);
      expect(storageService.deleteFile.mock.invocationCallOrder[0]).toBeLessThan(next.mock.invocationCallOrder[0]);
    } else {
      expect(storageService.deleteFile).not.toHaveBeenCalled();
    }
    expect(next).toHaveBeenCalledExactlyOnceWith(error);
    expect(res.status).not.toHaveBeenCalled();
    expect(res.json).not.toHaveBeenCalled();
  });

  it("logs a cleanup failure while forwarding the original creation error", async () => {
    req.file = { buffer: Buffer.from("image") };
    const error = new Error("post creation failed");
    const cleanupError = new Error("cleanup failed");
    postModel.createPost.mockRejectedValue(error);
    storageService.deleteFile.mockRejectedValue(cleanupError);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    await createPost(req, res, next);

    expect(storageService.deleteFile).toHaveBeenCalledExactlyOnceWith(uploadedFile.s3Key);
    expect(log).toHaveBeenCalledExactlyOnceWith("Failed to remove uploaded file after post creation failed:", cleanupError);
    expect(next).toHaveBeenCalledExactlyOnceWith(error);
    expect(res.status).not.toHaveBeenCalled();
    expect(res.json).not.toHaveBeenCalled();
  });

  it("rejects a board lookup failure occurring before the controller's try block", async () => {
    const error = new Error("board lookup failed");
    getBoardBySlug.mockRejectedValue(error);

    await expect(createPost(req, res, next)).rejects.toBe(error);

    expect(postModel.createPost).not.toHaveBeenCalled();
    expect(storageService.uploadFile).not.toHaveBeenCalled();
    expect(storageService.deleteFile).not.toHaveBeenCalled();
    expect(next).not.toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
  });
});
