import { z } from "zod";

const boardSchema = z.object({
  slug: z.string("Invalid slug")
    .min(2, "Invalid slug")
    .max(10, "Invalid slug"),

  name: z.string("Invalid name")
    .min(1, "Invalid name")
    .min(2, "Name is too short")
    .max(100, "Name is too long"),

  description: z.string("Invalid description")
    .min(1, "Invalid description")
    .max(255, "Invalid description"),

  bump_limit: z.number("Invalid bump_limit")
    .refine(Number.isInteger, "Invalid bump_limit")
    .nonnegative("Invalid bump_limit")
    .optional(),

  max_threads: z.number("Invalid max_threads")
    .refine(Number.isInteger, "Invalid max_threads")
    .nonnegative("Invalid max_threads")
    .optional(),

  theme: z.string("Invalid theme")
    .min(2, "Invalid theme")
    .max(100, "Invalid theme"),
});

const validateBoard = (req, res, next) => {
  const result = boardSchema.safeParse(req.body);

  if (!result.success) {
    return res.status(400).json({
      error: result.error.issues[0].message,
    });
  }

  next();
};

export default validateBoard;