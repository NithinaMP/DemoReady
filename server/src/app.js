import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import express from 'express';
import mongoose from 'mongoose';
import authRouter from './auth-routes.js';
import router from './routes.js';

const dist = fileURLToPath(new URL('../../client/dist', import.meta.url));

export function createApp() {
  const app = express();
  // Behind Render's proxy, use the visitor's address for the login limit.
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '10kb' }));

  app.get('/api/health', (req, res) => {
    const connected = mongoose.connection.readyState === 1;
    res.status(connected ? 200 : 503).json({ server: 'ok', database: connected ? 'connected' : 'disconnected' });
  });

  app.use('/api/auth', authRouter);
  app.use('/api', router);

  // In production the same server also serves the built React app.
  if (existsSync(dist)) {
    app.use(express.static(dist));
    app.get('/', (req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  app.use((req, res) => res.status(404).json({ error: 'Not found' }));

  // Central error handler. Express 5 sends rejected async handlers here.
  app.use((error, req, res, next) => {
    if (error.name === 'ValidationError' || error.name === 'CastError') {
      return res.status(400).json({ error: error.message });
    }
    if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
    console.error(error);
    res.status(500).json({ error: 'Something went wrong' });
  });

  return app;
}
