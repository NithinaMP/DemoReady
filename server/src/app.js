import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import router from './routes.js';

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '10kb' }));

  app.get('/api/health', (req, res) => {
    const database = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
    res.json({ server: 'ok', database });
  });

  app.use('/api', router);

  app.use((req, res) => res.status(404).json({ error: 'Not found' }));

  // Central error handler. Express 5 sends rejected async handlers here.
  app.use((error, req, res, next) => {
    if (error.name === 'ValidationError' || error.name === 'CastError') {
      return res.status(400).json({ error: error.message });
    }
    if (error.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Invalid JSON' });
    }
    console.error(error);
    res.status(500).json({ error: 'Something went wrong' });
  });

  return app;
}
