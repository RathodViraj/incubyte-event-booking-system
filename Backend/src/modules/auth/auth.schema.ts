import { z } from 'zod';

export const registerSchema = z.object({
  name: z
    .string('Name is required')
    .trim()
    .min(1, 'Name is required')
    .max(100, 'Name must be at most 100 characters'),
  email: z
    .string('Email is required')
    .trim()
    .email('Invalid email format')
    .max(255, 'Email must be at most 255 characters')
    .transform((value) => value.toLowerCase()),
  password: z
    .string('Password is required')
    .min(8, 'Password must be at least 8 characters long')
    .max(128, 'Password must be at most 128 characters')
    .refine(
      (value) => value.trim().length > 0,
      'Password cannot be whitespace only'
    ),
});

export const loginSchema = z.object({
  email: z
    .string('Email is required')
    .trim()
    .email('Invalid email format')
    .max(255, 'Email must be at most 255 characters')
    .transform((value) => value.toLowerCase()),
  password: z
    .string('Password is required')
    .min(1, 'Password is required')
    .max(128, 'Password must be at most 128 characters'),
});

export const refreshTokenSchema = z.object({
  refreshToken: z
    .string('Refresh token is required')
    .trim()
    .min(1, 'Refresh token is required'),
});

export const logoutSchema = z
  .object({
    refreshToken: z.string().trim().min(1).optional(),
  })
  .optional()
  .default({});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;
export type LogoutInput = z.infer<typeof logoutSchema>;
