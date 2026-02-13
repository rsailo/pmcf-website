const mongoose = require('mongoose');

const activitySchema = new mongoose.Schema({
  title: { type: String, required: true },
  story: { type: String, default: '' },
  date: { type: String },
  year: { type: Number },
  author: { type: String, default: 'Admin PMCF' },
  authorRole: { type: String, enum: ['SuperAdmin', 'Admin', 'User'], default: 'SuperAdmin' },
  image: {
    url: String,
    public_id: String
  }
}, { timestamps: true });

// simple index for faster queries
activitySchema.index({ createdAt: -1 });

module.exports = mongoose.model('Activity', activitySchema);
