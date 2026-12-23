import mongoose from 'mongoose';

const heartbeatSchema = new mongoose.Schema({
  deviceId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Device',
    required: true,
    index: true
  },
  receivedAt: {
    type: Date,
    default: Date.now,
  },
  wifiSignal: {
    type: Number,
    min: -100,
    max: 0
  },
  batteryVoltage: {
    type: Number,
    min: 0,
    max: 5
  },
  freeMemory: {
    type: Number
  },
  uptime: {
    type: Number
  },
  restartReason: {
    type: String
  },
  sensorValue: {
    type: Number
  }
});

// TTL index: auto-delete heartbeats after 7 days (604800 seconds)
heartbeatSchema.index({ receivedAt: 1 }, { expireAfterSeconds: 604800 });

const Heartbeat = mongoose.model('Heartbeat', heartbeatSchema);

export default Heartbeat;
