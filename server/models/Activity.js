const mongoose = require('mongoose');

const activitySchema = new mongoose.Schema({
  title: { type: String, required: true },
  story: { type: String, default: '' },
  date: { type: String },
  year: { type: String },
  author: { type: String, default: 'Admin PMCF' },
  authorRole: { type: String, enum: ['SuperAdmin', 'Admin', 'User'], default: 'SuperAdmin' },
  image: {
    url: String,
    public_id: String
  },
  images: {
    type: [{
      url: String,
      public_id: String
    }],
    default: []
  },
  coverImageIndex: {
    type: Number,
    default: 0
  }
}, { timestamps: true });


// simple index for faster queries
activitySchema.index({ createdAt: -1 });

// Unique compound index to prevent duplicate activities (title, date, year)
activitySchema.index({ title: 1, date: 1, year: 1 }, { unique: true });

module.exports = mongoose.model('Activity', activitySchema);
