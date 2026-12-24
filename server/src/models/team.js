import mongoose from 'mongoose';

const teamSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true, maxlength: 60 },
  passwordHash: { type: String, required: true },
});

export const Team = mongoose.model('Team', teamSchema);
