import { z } from 'zod';

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    PORT: z.coerce
      .number()
      .int('PORT must be an integer')
      .min(1, 'PORT must be between 1 and 65535')
      .max(65535, 'PORT must be between 1 and 65535')
      .default(5000),
    CORS_ORIGIN: z.string().trim().min(1).default('http://localhost:5173'),
    DATABASE_URL: z
      .string('DATABASE_URL is required')
      .trim()
      .min(1, 'DATABASE_URL cannot be empty'),
    REDIS_URL: z.string().trim().min(1).optional(),
    JWT_SECRET: z
      .string('JWT_SECRET is required')
      .trim()
      .min(16, 'JWT_SECRET must be at least 16 characters long'),
    JWT_REFRESH_SECRET: z
      .string()
      .trim()
      .min(16, 'JWT_REFRESH_SECRET must be at least 16 characters long')
      .optional(),
    JWT_EXPIRES_IN: z.string().trim().min(1).default('1d'),
    JWT_REFRESH_EXPIRES_IN: z.string().trim().min(1).default('7d'),
    IMAGE_STORAGE_PROVIDER: z
      .enum(['local', 'cloudinary', 'blob'])
      .default('local'),
    LOCAL_UPLOAD_DIR: z.string().trim().min(1).default('uploads'),
    CLOUDINARY_CLOUD_NAME: z.string().trim().optional(),
    CLOUDINARY_API_KEY: z.string().trim().optional(),
    CLOUDINARY_API_SECRET: z.string().trim().optional(),
    CLOUDINARY_FOLDER: z.string().trim().min(1).default('billet'),
  })
  .superRefine((data, ctx) => {
    if (data.IMAGE_STORAGE_PROVIDER === 'cloudinary') {
      if (!data.CLOUDINARY_CLOUD_NAME) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['CLOUDINARY_CLOUD_NAME'],
          message:
            'CLOUDINARY_CLOUD_NAME is required when IMAGE_STORAGE_PROVIDER is cloudinary',
        });
      }
      if (!data.CLOUDINARY_API_KEY) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['CLOUDINARY_API_KEY'],
          message:
            'CLOUDINARY_API_KEY is required when IMAGE_STORAGE_PROVIDER is cloudinary',
        });
      }
      if (!data.CLOUDINARY_API_SECRET) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['CLOUDINARY_API_SECRET'],
          message:
            'CLOUDINARY_API_SECRET is required when IMAGE_STORAGE_PROVIDER is cloudinary',
        });
      }
    }
  });

export type EnvConfig = z.infer<typeof envSchema>;

export function validateEnv(rawEnv: NodeJS.ProcessEnv): EnvConfig {
  const parsed = envSchema.safeParse(rawEnv);

  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${issues}`);
  }

  return parsed.data;
}
