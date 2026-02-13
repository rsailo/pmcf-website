const express = require("express");
const router = express.Router();
const bcrypt = require("bcrypt");

/* MIDDLEWARE */
const auth = require("../middleware/auth");
const role = require("../middleware/role");
const upload = require("../middleware/upload");

/* CONFIG */
const cloudinary = require("../config/cloudinary");
const Activity = require("../models/Activity");
const defaultYearStore = require("../utils/defaultYearStore");

/* MODEL */
const User = require("../models/User");

const ACCESS_OPTIONS = [
  "Admin Dashboard",
  "Members",
  "Activities",
  "Calendar",
  "Finance Tracer",
  "Documents",
  "Hruaitute",
  "Inventory",
  "Read Only"
];

router.get("/default-year", auth, async (req, res) => {
  const year = defaultYearStore.getDefaultYear();
  if (year) {
    return res.json({ year });
  }
  res.status(204).send();
});

router.post(
  "/default-year",
  auth,
  role("SuperAdmin"),
  async (req, res) => {
    const { year } = req.body;
    if (!year) {
      return res.status(400).json({ msg: "Year is required" });
    }
    const saved = defaultYearStore.setDefaultYear(year);
    if (!saved) {
      return res.status(500).json({ msg: "Failed to update default year" });
    }
    res.json({ year });
  }
);
const ROLE_OPTIONS = ["SuperAdmin", "User"];

/* =====================================================
   CREATE USER (SUPERADMIN ONLY) + CLOUDINARY IMAGE
   ===================================================== */
router.post(
  "/create-user",
  auth,
  role("SuperAdmin"),
  upload.single("photo"),
  async (req, res) => {
    try {
      const { name, email, password, designation, term } = req.body;
      const phone = req.body.phone;
      const requestedRole = String(req.body.role || "").trim();
      let permissions = [];
      if (req.body.permissions) {
        try {
          permissions = JSON.parse(req.body.permissions);
        } catch (err) {
          permissions = [];
        }
      }

      const validPermissions = Array.isArray(permissions)
        ? permissions.filter((perm) => ACCESS_OPTIONS.includes(perm))
        : [];
      const matchedRole = ROLE_OPTIONS.find((allowed) => allowed.toLowerCase() === requestedRole.toLowerCase());
      const finalRole = matchedRole || "User";
      const permissionsWithDashboard = Array.from(
        new Set([...validPermissions, "Admin Dashboard"])
      );

      /* -------- VALIDATION -------- */
      if (!name || !email || !password || !designation || !term || !phone || !validPermissions.length) {
        return res.status(400).json({
          msg: "Name, email, password, designation, term, phone and at least one access area are required"
        });
      }

      const existingUser = await User.findOne({ email });
      if (existingUser) {
        return res.status(400).json({
          msg: "Email already exists"
        });
      }

      /* -------- CLOUDINARY UPLOAD -------- */
      let photo = {};

      if (req.file) {
        const uploadToCloudinary = () =>
          new Promise((resolve, reject) => {
            const stream = cloudinary.uploader.upload_stream(
              {
                folder: "pmcf_users",
                resource_type: "image"
              },
              (error, result) => {
                if (error) reject(error);
                else resolve(result);
              }
            );

            stream.end(req.file.buffer);
          });

        const result = await uploadToCloudinary();

        photo = {
          url: result.secure_url,
          public_id: result.public_id
        };
      }

      /* -------- PASSWORD HASH -------- */
      const hashedPassword = await bcrypt.hash(password, 10);

      /* -------- CREATE USER -------- */
      const user = await User.create({
        name,
        email,
        password: hashedPassword,
        role: finalRole,             // 🔒 ONLY SuperAdmin can create
        designation,               // Chairman / Secretary / Exec
        term,
        phone,
        permissions: permissionsWithDashboard,
        photo
      });

      res.status(201).json({
        msg: "User created successfully",
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          designation: user.designation,
          term: user.term,
          phone: user.phone || "",
          role: user.role,
          photo: user.photo?.url,
          permissions: user.permissions
        }
      });

    } catch (error) {
      console.error("CREATE USER ERROR:", error);
      res.status(500).json({
        msg: "Server error while creating user"
      });
    }
  }
);

/* =====================================================
   GET ALL USERS (SUPERADMIN ONLY)
   ===================================================== */
router.get(
  "/users",
  auth,
  role("SuperAdmin"),
  async (req, res) => {
    try {
      const { term } = req.query;
      const query = { role: { $in: ROLE_OPTIONS } };
      if (term) query.term = term;

      const users = await User.find(query)
        .select("-password")
        .sort({ createdAt: -1 });

      res.json(users);
    } catch (err) {
      res.status(500).json({ msg: "Failed to fetch users" });
    }
  }
);

/* =====================================================
   UPDATE USER (SUPERADMIN ONLY)
   ===================================================== */
router.put(
  "/users/:id",
  auth,
  role("SuperAdmin"),
  async (req, res) => {
    try {
      const { id } = req.params;
      const { name, email, designation, permissions, password, term, phone, role: requestedRole } = req.body;

      const user = await User.findById(id);
      if (!user) {
        return res.status(404).json({ msg: "User not found" });
      }

      if (email && email !== user.email) {
        const exists = await User.findOne({ email, _id: { $ne: id } });
        if (exists) {
          return res.status(400).json({ msg: "Email already exists" });
        }
        user.email = email;
      }

      if (name) user.name = name;
      if (designation) user.designation = designation;
      if (permissions) {
        try {
          const parsed = JSON.parse(permissions);
          if (Array.isArray(parsed)) {
            const filtered = parsed.filter((perm) => ACCESS_OPTIONS.includes(perm));
            user.permissions = Array.from(new Set([...filtered, "Admin Dashboard"]));
          }
        } catch (err) {
          // invalid permissions payload – ignore
        }
      }
      if (term) user.term = term;
      if (requestedRole) {
        const normalizedRequested = String(requestedRole).trim();
        const matched = ROLE_OPTIONS.find((allowed) => allowed.toLowerCase() === normalizedRequested.toLowerCase());
        if (matched) {
          user.role = matched;
        }
      }
      if (phone) user.phone = phone;
      if (password) user.password = await bcrypt.hash(password, 10);

      await user.save();

      res.json({
        msg: "User updated successfully",
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          designation: user.designation,
          term: user.term,
          phone: user.phone || "",
          role: user.role,
          photo: user.photo?.url || null,
          permissions: user.permissions
        }
      });
    } catch (err) {
      console.error("UPDATE USER ERROR:", err);
      res.status(500).json({ msg: "Failed to update user" });
    }
  }
);

/* =====================================================
   DELETE USER + DELETE CLOUDINARY IMAGE (SUPERADMIN)
   ===================================================== */
router.delete(
  "/users/:id",
  auth,
  role("SuperAdmin"),
  async (req, res) => {
    try {
      const user = await User.findById(req.params.id);
      if (!user) {
        return res.status(404).json({ msg: "User not found" });
      }

      /* DELETE IMAGE FROM CLOUDINARY */
      if (user.photo && user.photo.public_id) {
        await cloudinary.uploader.destroy(user.photo.public_id);
      }

      await user.deleteOne();

      res.json({ msg: "User deleted successfully" });

    } catch (err) {
      res.status(500).json({ msg: "Failed to delete user" });
    }
  }
);

module.exports = router;

/* =====================================================
   CREATE ACTIVITY / UPLOAD IMAGE + SAVE TO MONGODB
   Accessible to SuperAdmin only (adjust middleware as needed)
   ===================================================== */
router.post(
  "/activities",
  auth,
  role(["SuperAdmin","Admin"]),
  upload.single("image"),
    async (req, res) => {
      try {
        const { title, story, date, year } = req.body;
        const authorRole = req.user?.role || "User";

      if (!title) return res.status(400).json({ msg: 'Title is required' });

      let image = {};

      if (req.file) {
        const uploadToCloudinary = () =>
          new Promise((resolve, reject) => {
            const stream = cloudinary.uploader.upload_stream(
              {
                folder: "pmcf_activities",
                resource_type: "image"
              },
              (error, result) => {
                if (error) reject(error);
                else resolve(result);
              }
            );

            stream.end(req.file.buffer);
          });

        const result = await uploadToCloudinary();

        image = {
          url: result.secure_url,
          public_id: result.public_id
        };
      }

      const activity = await Activity.create({
        title,
        story,
        date,
        year: year ? Number(year) : undefined,
        author: req.user?.name || 'Admin PMCF',
        authorRole,
        image
      });

      res.status(201).json({ msg: 'Activity created', activity });
    } catch (err) {
      console.error('CREATE ACTIVITY ERROR:', err);
      res.status(500).json({ msg: 'Failed to create activity' });
    }
  }
);

/* =====================================================
   PUBLIC: GET RECENT ACTIVITIES
   ===================================================== */
router.get("/activities", async (req, res) => {
  try {
    const filter = {};
    if (req.query.authorRole) {
      filter.authorRole = String(req.query.authorRole);
    }
    if (req.query.year) {
      filter.year = Number(req.query.year);
    }
      const activities = await Activity.find(filter)
        .sort({ createdAt: -1 })
        .limit(20)
        .select('title story date year author authorRole image createdAt');

    res.json(activities);
  } catch (err) {
    res.status(500).json({ msg: 'Failed to fetch activities' });
  }
});

/* =====================================================
   GET SINGLE ACTIVITY BY ID
   ===================================================== */
router.get("/activities/:id", async (req, res) => {
  try {
    const activity = await Activity.findById(req.params.id);
    if (!activity) return res.status(404).json({ msg: 'Activity not found' });
    res.json(activity);
  } catch (err) {
    console.error('GET ACTIVITY ERROR:', err);
    res.status(500).json({ msg: 'Failed to fetch activity' });
  }
});

/* =====================================================
   UPDATE ACTIVITY (title/story/date/year and optional image)
   ===================================================== */
router.put(
  "/activities/:id",
  auth,
  role(["SuperAdmin","Admin"]),
  upload.single("image"),
  async (req, res) => {
    try {
      const { id } = req.params;
      const { title, story, date, year } = req.body;

      const activity = await Activity.findById(id);
      if (!activity) return res.status(404).json({ msg: 'Activity not found' });

      // If new image provided, upload and remove old
      if (req.file) {
        // upload
        const uploadToCloudinary = () =>
          new Promise((resolve, reject) => {
            const stream = cloudinary.uploader.upload_stream(
              { folder: 'pmcf_activities', resource_type: 'image' },
              (error, result) => (error ? reject(error) : resolve(result))
            );
            stream.end(req.file.buffer);
          });

        const result = await uploadToCloudinary();

        // delete old image if exists
        if (activity.image && activity.image.public_id) {
          await cloudinary.uploader.destroy(activity.image.public_id);
        }

        activity.image = { url: result.secure_url, public_id: result.public_id };
      }

      if (title !== undefined) activity.title = title;
      if (story !== undefined) activity.story = story;
      if (date !== undefined) activity.date = date;
      if (year !== undefined) activity.year = year ? Number(year) : undefined;

      await activity.save();

      res.json({ msg: 'Activity updated', activity });
    } catch (err) {
      console.error('UPDATE ACTIVITY ERROR:', err);
      res.status(500).json({ msg: 'Failed to update activity' });
    }
  }
);

/* =====================================================
   DELETE ACTIVITY + CLOUDINARY IMAGE
   ===================================================== */
router.delete(
  "/activities/:id",
  auth,
  role(["SuperAdmin","Admin"]),
  async (req, res) => {
    try {
      const { id } = req.params;
      const activity = await Activity.findById(id);
      if (!activity) return res.status(404).json({ msg: 'Activity not found' });

      if (activity.image && activity.image.public_id) {
        await cloudinary.uploader.destroy(activity.image.public_id);
      }

      await activity.deleteOne();

      res.json({ msg: 'Activity deleted' });
    } catch (err) {
      console.error('DELETE ACTIVITY ERROR:', err);
      res.status(500).json({ msg: 'Failed to delete activity' });
    }
  }
);
