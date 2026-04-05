require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");
const multer = require("multer");

const connectDB = require("./config/db");
const cloudinary = require('./config/cloudinary');

// routes
const authRoutes = require("./routes/auth.routes");
const adminRoutes = require("./routes/admin.routes");
const memberRoutes = require("./routes/member.routes");
const calendarRoutes = require("./routes/calendar.routes");
const healthRoutes = require("./routes/health.routes");

const app = express();

/* ================= MIDDLEWARE ================= */
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use("/api/member", memberRoutes);

/* ================= DATABASE ================= */
connectDB();

// Check Cloudinary credentials at startup and log result
(async function checkCloudinary(){
  try {
    await new Promise((resolve, reject) => {
      cloudinary.api.resources({ max_results: 1 }, (error, result) => {
        if (error) return reject(error);
        resolve(result);
      });
    });
    console.log('Cloudinary connected');
  } catch (err) {
    console.error('Cloudinary check failed:', err.message || err);
  }
})();

/* ================= API ROUTES ================= */
app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/calendar", calendarRoutes);
app.use("/api/health", healthRoutes);

/* ================= FRONTEND ================= */
app.use(express.static(path.join(__dirname, "../client")));

// default page → index.html
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "../client/index.html"));
});

app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({ msg: "Uploaded file is too large. Maximum size is 10MB." });
    }
    return res.status(400).json({ msg: err.message || "Upload failed." });
  }

  if (err) {
    if (String(err.message || "").includes("Only images allowed")) {
      return res.status(400).json({ msg: "Only image files are allowed." });
    }
    return res.status(500).json({ msg: err.message || "Server error" });
  }

  next();
});

/* ================= SERVER ================= */
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`✅ Server running on port ${PORT}`);
});
