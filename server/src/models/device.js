import mongoose from 'mongoose';

const deviceSchema = new mongoose.Schema({
  teamId: {
    type: String,
    required: true,
    index: true
  },
  name: {
    type: String,
    required: true
  },
  type: {
    type: String,
    enum: ['device', 'server'],
    required: true
  },
  secretKeyHash: {
    type: String,
    required: true,
    unique: true
  },
  status: {
    type: String,
    enum: ['online', 'offline'],
    default: 'offline'
  },
  lastHeartbeatAt: {
    type: Date
  },
  autoFix: { type: Boolean, default: false },
  metadata: {
    type: Object
  }
});

const Device = mongoose.model('Device', deviceSchema);

export default Device;
