const multer = require("multer");

const MAX_UPLOAD_SIZE = 10 * 1024 * 1024;

const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: { fileSize: MAX_UPLOAD_SIZE },
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith("image/")) {
      cb(new Error("Only images allowed"), false);
    }
    cb(null, true);
  }
});

upload.MAX_UPLOAD_SIZE = MAX_UPLOAD_SIZE;

module.exports = upload;
