import * as postModel from "../models/posts.js";
import postService from "../services/postService.js";
import createHttpError from "../utils/httpError.js";
import * as boardModel from "../models/boards.js";

const getAllPostsByThread = async (req, res, next) => {
  try {
    const posts = await postModel.getPostsByThreadId(req.params.threadId);
    return res.status(200).json({ data: posts });
  } catch (error) {
    return next(error);
  }
};

const createPost = async (req, res, next) => {
  const { message } = req.body;
  const { slug, threadId } = req.params;
  const board = await boardModel.getBoardBySlug(slug);
  const boardId = board.id;

  try {
    const post = await postService.createPost({
      threadId,
      boardId,
      authorIpHash: req.hashedIp,
      message,
      file: req.file,
    });
    return res.status(201).json({ data: post });
  } catch (error) {
    return next(error);
  }
};

const deletePost = async (req, res, next) => {
  try {
    const post = await postModel.deletePost(req.params.postId);
    if (!post) {
      return next(createHttpError(404, "Post not found"));
    }
    return res.status(200).json({ data: { message: "Post deleted" } });
  } catch (error) {
    return next(error);
  }
};

export { getAllPostsByThread, createPost, deletePost };
