import { z } from "zod";

export const normalizedEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Enter a valid email address.")
  .max(254, "Email address is too long.");

export const passwordSchema = z
  .string()
  .min(12, "Use at least 12 characters.")
  .max(128, "Password must be 128 characters or fewer.");

export const passwordSignInSchema = z.object({
  email: normalizedEmailSchema,
  password: z.string().min(1).max(128),
  remember: z.boolean().default(false),
});

export const passwordRegistrationSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Enter your name.")
      .max(80, "Name must be 80 characters or fewer."),
    email: normalizedEmailSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
    remember: z.boolean().default(false),
  })
  .refine(({ password, confirmPassword }) => password === confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

export const passwordUpdateSchema = z
  .object({
    currentPassword: z.string().max(128).optional(),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine(({ password, confirmPassword }) => password === confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });
