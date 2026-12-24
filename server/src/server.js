import mongoose from 'mongoose';
import { createApp } from './app.js';
import { startOfflineMonitor } from './services/monitor.js';
import './models/index.js';

const port = process.env.PORT || 5000;

try {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is missing from the environment');
  await mongoose.connect(process.env.MONGODB_URI);
  createApp().listen(port, () => console.log(`Server running on port ${port}`));
  startOfflineMonitor();
} catch (error) {
  console.error('Could not start server:', error.message);
  process.exit(1);
}
