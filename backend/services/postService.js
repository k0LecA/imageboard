import * as postModel from "../models/posts.js";
import * as storageService from "./storageService.js";

const uploadOptionalFile = async (file) =>
  file ? storageService.uploadFile(file) : undefined;

const discardUploadedFile = async (uploadedFile) => {
  if (!uploadedFile) return;

  try {
    await storageService.deleteFile(uploadedFile.s3Key);
  } catch (cleanupError) {
    console.error("Failed to remove uploaded file after post creation failed:", cleanupError);
  }
};

const createPost = async ({ file, ...postData }) => {
  const uploadedFile = await uploadOptionalFile(file);

  try {
    return await postModel.createPost({ ...postData, file: uploadedFile });
  } catch (error) {
    await discardUploadedFile(uploadedFile);
    throw error;
  }
};

export default { createPost };
