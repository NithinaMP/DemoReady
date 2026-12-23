import mongoose from 'mongoose';

const incidentSchema = new mongoose.Schema({
  deviceId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Device',
    required: true,
    
  },
  openedAt: {
    type: Date,
    default: Date.now
  },
  closedAt: {
    type: Date
  },
  status: {
    type: String,
    enum: ['open', 'claimed', 'resolved'],
    default: 'open'
  },
  claimedBy: {
    type: String
  },
  claimedAt: {
    type: Date
  },
  resolvedBy: {
    type: String
  },
  resolvedAt: {
    type: Date
  },
  cause: {
    type: String,
    enum: ['wifi', 'power', 'restart', 'stuck_sensor', 'unknown']
  },
  evidence: {
    type: Object
  }
});

// One active incident per device: at most one record where status is 'open' OR 'claimed'.
incidentSchema.index({ deviceId: 1 }, {
  unique: true,
  partialFilterExpression: { $or: [{ status: 'open' }, { status: 'claimed' }] }
});

const Incident = mongoose.model('Incident', incidentSchema);

export default Incident;
