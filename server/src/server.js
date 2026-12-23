import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import './models/index.js';

const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => {
  const database = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
  res.json({ server: 'ok', database });
});

const port = process.env.PORT || 5000;

try {
  await mongoose.connect(process.env.MONGODB_URI);
  app.listen(port, () => console.log(`Server running on port ${port}`));
} catch (error) {
  console.error('Could not start server:', error.message);
  process.exit(1);
}