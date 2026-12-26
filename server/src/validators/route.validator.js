import mongoose from 'mongoose';
import { z } from 'zod';
import { validateUpstreamUrl } from '../utils/ssrfGuard.js';

export const ALLOWED_FAULT_STATUS_CODES = [408, 429, 500, 502, 503, 504];

export const faultConfigZodSchema = z.object({
  latencyMs: z.coerce.number().int().min(0).max(10000).default(0),
  jitterMs: z.coerce.number().int().min(0).max(5000).default(0),
  failureRate: z.coerce.number().min(0).max(100).default(0),
  failureStatusCode: z.coerce
    .number()
    .int()
    .refine((code) => ALLOWED_FAULT_STATUS_CODES.includes(code), {
      message: `failureStatusCode must be one of ${ALLOWED_FAULT_STATUS_CODES.join(', ')}`,
    })
    .default(503),
  corruptJsonRate: z.coerce.number().min(0).max(100).default(0),
  rateLimitPerMinute: z.coerce.number().int().min(0).max(1000).default(0),
});

const targetUrlZod = z
  .string()
  .trim()
  .min(1, 'targetUrl is required')
  .superRefine((val, ctx) => {
    const check = validateUpstreamUrl(val);
    if (!check.valid) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: check.reason,
      });
    }
  });

export const createRouteSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2, 'Route name must be at least 2 characters').max(80),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .regex(
        /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
        'Slug must be lowercase kebab-case (letters, numbers, hyphens, e.g. payments-api)'
      )
      .max(50),
    targetUrl: targetUrlZod,
    description: z.string().trim().max(280).optional().default(''),
    isActive: z.boolean().optional().default(true),
    chaosEnabled: z.boolean().optional().default(true),
    faultConfig: faultConfigZodSchema.optional().default({}),
  }),
});

export const updateRouteSchema = z.object({
  params: z.object({
    id: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
      message: 'Invalid route ObjectId format',
    }),
  }),
  body: z
    .object({
      name: z.string().trim().min(2).max(80).optional(),
      targetUrl: targetUrlZod.optional(),
      description: z.string().trim().max(280).optional(),
      isActive: z.boolean().optional(),
      chaosEnabled: z.boolean().optional(),
      faultConfig: faultConfigZodSchema.partial().optional(),
    })
    .refine((obj) => Object.keys(obj).length > 0, {
      message: 'At least one field must be provided for update',
    }),
});

export const objectIdParamSchema = z.object({
  params: z.object({
    id: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
      message: 'Invalid route ObjectId format',
    }),
  }),
});

export const burstSimulatorSchema = z.object({
  body: z.object({
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .min(1, 'Target route slug is required'),
    requestCount: z.coerce.number().int().min(1).max(30).default(12),
    concurrency: z.coerce.number().int().min(1).max(10).default(4),
    maxRetries: z.coerce.number().int().min(0).max(3).default(0),
    clientTimeoutMs: z.coerce.number().int().min(250).max(12000).default(4000),
    rejectCorruptedJson: z.boolean().optional().default(true),
    experimentTag: z.string().trim().max(40).optional().default('burst-sim'),
  }),
});
