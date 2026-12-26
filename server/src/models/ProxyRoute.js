import mongoose from 'mongoose';

const faultConfigSchema = new mongoose.Schema(
  {
    latencyMs: {
      type: Number,
      default: 0,
      min: 0,
      max: 10000,
    },
    jitterMs: {
      type: Number,
      default: 0,
      min: 0,
      max: 5000,
    },
    failureRate: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    failureStatusCode: {
      type: Number,
      default: 503,
      enum: [408, 429, 500, 502, 503, 504],
    },
    corruptJsonRate: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    rateLimitPerMinute: {
      type: Number,
      default: 0,
      min: 0,
      max: 1000,
    },
  },
  { _id: false }
);

const proxyRouteSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    },
    targetUrl: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: 280,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    chaosEnabled: {
      type: Boolean,
      default: true,
    },
    faultConfig: {
      type: faultConfigSchema,
      default: () => ({}),
    },
  },
  {
    timestamps: true,
  }
);

export const ProxyRoute = mongoose.model('ProxyRoute', proxyRouteSchema);
