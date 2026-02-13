const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const cloudinary = require('../config/cloudinary');

// GET /api/health
// Returns simple JSON indicating MongoDB and Cloudinary connectivity
router.get('/', async (req, res) => {
  const result = { mongo: {}, cloudinary: {} };

  // MongoDB status
  try {
    const state = mongoose.connection.readyState; // 0 disconnected,1 connected,2 connecting,3 disconnecting
    result.mongo = { readyState: state, connected: state === 1 };
  } catch (err) {
    result.mongo = { connected: false, error: String(err) };
  }

  // Cloudinary credentials test: try a lightweight API call
  try {
    // Request a tiny list of resources; this will fail if credentials invalid
    const info = await new Promise((resolve, reject) => {
      cloudinary.api.resources({ max_results: 1 }, (error, result) => {
        if (error) return reject(error);
        resolve(result);
      });
    });

    result.cloudinary = { ok: true, resourcesReturned: Array.isArray(info.resources) ? info.resources.length : 0 };
  } catch (err) {
    result.cloudinary = { ok: false, error: String(err) };
  }

  res.json(result);
});

module.exports = router;
