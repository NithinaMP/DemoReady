import mongoose from 'mongoose';

const commandSchema = new mongoose.Schema({
  deviceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Device', required: true },
  action: { type: String, enum: ['switch_hotspot', 'reset_sensor'], required: true },
  status: { type: String, enum: ['pending', 'sent', 'worked', 'failed'], default: 'pending' },
  createdAt: { type: Date, default: Date.now },
  sentAt: Date,
  finishedAt: Date,
});

// Only one unfinished command per device.
commandSchema.index(
  { deviceId: 1 },
  { unique: true, partialFilterExpression: { $or: [{ status: 'pending' }, { status: 'sent' }] } },
);

export const Command = mongoose.model('Command', commandSchema);
