import mongoose from 'mongoose';

const telemetryLogSchema = new mongoose.Schema(
  {
    routeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProxyRoute',
      required: true,
      index: true,
    },
    routeSlug: {
      type: String,
      required: true,
      index: true,
    },
    method: {
      type: String,
      required: true,
      uppercase: true,
    },
    pathSuffix: {
      type: String,
      default: '/',
    },
    targetUrlResolved: {
      type: String,
      required: true,
    },
    outcome: {
      type: String,
      required: true,
      enum: ['PASSED', 'FAULT_ERROR', 'FAULT_CORRUPTED', 'FAULT_RATE_LIMIT', 'UPSTREAM_ERROR'],
      index: true,
    },
    statusCode: {
      type: Number,
      required: true,
    },
    injectedLatencyMs: {
      type: Number,
      default: 0,
    },
    upstreamLatencyMs: {
      type: Number,
      default: 0,
    },
    totalDurationMs: {
      type: Number,
      required: true,
    },
    faultDetails: {
      type: String,
      default: 'Healthy upstream pass-through',
    },
    responsePreview: {
      type: String,
      default: '',
    },
    experimentTag: {
      type: String,
      default: 'live',
      index: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

telemetryLogSchema.index({ routeId: 1, createdAt: -1 });
telemetryLogSchema.index({ createdAt: -1 });

export const TelemetryLog = mongoose.model('TelemetryLog', telemetryLogSchema);
