const cloudinary = require("cloudinary").v2;

// support either CLOUDINARY_* or the shorter CLOUD_* env names
const cloudName = process.env.CLOUDINARY_NAME || process.env.CLOUD_NAME;
const apiKey = process.env.CLOUDINARY_KEY || process.env.CLOUD_API_KEY;
const apiSecret = process.env.CLOUDINARY_SECRET || process.env.CLOUD_API_SECRET;

cloudinary.config({
  cloud_name: cloudName,
  api_key: apiKey,
  api_secret: apiSecret
});

if (!cloudName || !apiKey || !apiSecret) {
  console.warn('Cloudinary not fully configured. Missing:', {
    cloud_name: !!cloudName,
    api_key: !!apiKey,
    api_secret: !!apiSecret
  });
}

module.exports = cloudinary;
