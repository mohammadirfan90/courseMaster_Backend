// validation schemas for authentication

const { z } = require("zod");

const email = z
  .string()
  .trim()
  .toLowerCase()
  .email("Enter a valid email address");

const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters"),
  email,
  password: z.string().min(6, "Password must be at least 6 characters"),
  adminKey: z.string().optional(), // Optional admin registration key
});

const loginSchema = z.object({
  email,
  password: z.string().min(1, "Password is required"),
});

module.exports = { registerSchema, loginSchema };
