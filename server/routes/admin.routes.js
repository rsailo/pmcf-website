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
const Inventory = require("../models/Inventory");
const Document = require("../models/Document");
const defaultYearStore = require("../utils/defaultYearStore");
const activityYearStore = require("../utils/activityYearStore");
const { normalizeRoleName } = require("../utils/role-utils");

/* MODEL */
const User = require("../models/User");
const HruaituteArchive = require("../models/HruaituteArchive");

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
const ROLE_OPTIONS = ["SuperAdmin", "User"];

function buildHruaituteArchivePayload(userLike) {
  return {
    sourceUserId: userLike?._id,
    term: String(userLike?.term || "").trim(),
    name: String(userLike?.name || "").trim(),
    email: String(userLike?.email || "").trim(),
    designation: String(userLike?.designation || "").trim(),
    phone: String(userLike?.phone || "").trim(),
    hruaituteGroup: String(userLike?.hruaituteGroup || "").trim(),
    hruaitutePosition: String(userLike?.hruaitutePosition || "middle").trim(),
    photo: {
      url: userLike?.photo?.url || "",
      public_id: userLike?.photo?.public_id || "",
    },
  };
}

async function upsertHruaituteArchiveFromUser(userLike, options = {}) {
  const { preserveExistingGroup = false, preserveExistingPosition = true, forceUnassigned = false } = options;
  const payload = buildHruaituteArchivePayload(userLike);
  if (forceUnassigned) {
    payload.hruaituteGroup = "";
  }
  if (!payload.term || !payload.name) return null;

  const filters = [];
  if (payload.sourceUserId) {
    filters.push({ sourceUserId: payload.sourceUserId });
  }
  if (payload.term && payload.email) {
    filters.push({ term: payload.term, email: payload.email });
  }

  const archive = filters.length
    ? await HruaituteArchive.findOne({ $or: filters })
    : null;

  if (!archive) {
    return HruaituteArchive.create(payload);
  }

  archive.sourceUserId = payload.sourceUserId || archive.sourceUserId;
  archive.term = payload.term;
  archive.name = payload.name;
  archive.email = payload.email;
  archive.designation = payload.designation;
  archive.phone = payload.phone;
  if (!preserveExistingGroup || !String(archive.hruaituteGroup || "").trim()) {
    archive.hruaituteGroup = payload.hruaituteGroup;
  }
  if (!preserveExistingPosition || !String(archive.hruaitutePosition || "").trim()) {
    archive.hruaitutePosition = payload.hruaitutePosition || "middle";
  }
  if (payload.photo.url) {
    archive.photo = payload.photo;
  }

  await archive.save();
  return archive;
}

async function syncHruaituteArchiveForTerm(term) {
  const normalizedTerm = String(term || "").trim();
  if (!normalizedTerm) return [];

  const users = await User.find({
    role: { $in: ROLE_OPTIONS },
    term: normalizedTerm,
    excludeFromHruaituteArchive: { $ne: true },
  }).select("name email designation phone term hruaituteGroup photo");

  await Promise.all(
    users.map((user) => upsertHruaituteArchiveFromUser(user, { preserveExistingGroup: true, forceUnassigned: true }))
  );

  return HruaituteArchive.find({ term: normalizedTerm })
    .select("name designation phone term hruaituteGroup hruaitutePosition photo email sourceUserId")
    .sort({ createdAt: -1, name: 1 });
}

async function resolveAdminUserFromRequest(req) {
  if (!req.user?.id) return null;
  return User.findById(req.user.id).select("role permissions");
}

function canAccessHruaituteArchive(user) {
  if (!user) return false;
  const normalizedRole = normalizeRoleName(user.role || "");
  if (normalizedRole === "SuperAdmin" || normalizedRole === "Admin") {
    return true;
  }

  const permissionSet = new Set(Array.isArray(user.permissions) ? user.permissions : []);
  return permissionSet.has("Hruaitute") || permissionSet.has("Admin Dashboard");
}

function canManageArea(user, areaName) {
  if (!user) return false;

  const normalizedRole = normalizeRoleName(user.role || "");
  if (normalizedRole === "SuperAdmin" || normalizedRole === "Admin") {
    return true;
  }

  const permissionSet = new Set(Array.isArray(user.permissions) ? user.permissions : []);
  return permissionSet.has(areaName) || permissionSet.has("Admin Dashboard");
}

function getUploadedActivityFiles(req) {
  if (Array.isArray(req.files)) {
    return req.files;
  }

  if (!req.files || typeof req.files !== "object") {
    return [];
  }

  return [
    ...(Array.isArray(req.files.images) ? req.files.images : []),
    ...(Array.isArray(req.files.image) ? req.files.image : []),
    ...(Array.isArray(req.files.imageInput) ? req.files.imageInput : []),
  ].slice(0, 4);
}

function normalizeHruaituteGroup(value) {
  const normalized = String(value || "").trim().toLowerCase();
  if (["office", "office bearer", "office bearers"].includes(normalized)) {
    return "Office Bearers";
  }
  if (["executive", "executive committee", "executive committee members", "executive members"].includes(normalized)) {
    return "Executive Committee Members";
  }
  return "";
}

function normalizeHruaitutePosition(value) {
  const normalized = String(value || "").trim().toLowerCase();
  if (["left", "middle", "right"].includes(normalized)) {
    return normalized;
  }
  return "middle";
}

router.get("/default-year", auth, async (req, res) => {
  const year = defaultYearStore.getDefaultYear();
  if (year) {
    return res.json({ year });
  }
  res.status(204).send();
});

router.get("/public-default-year", async (req, res) => {
  const year = defaultYearStore.getDefaultYear();
  if (year) {
    return res.json({ year });
  }
  res.status(204).send();
});

router.get("/public-hruaitute", async (req, res) => {
  try {
    const requestedTerm = String(req.query.term || "").trim();
    const defaultTerm = String(defaultYearStore.getDefaultYear() || "").trim();
    const term = requestedTerm || defaultTerm;

    if (!term) {
      return res.status(400).json({ msg: "No year selected" });
    }

    const users = await syncHruaituteArchiveForTerm(term);
    const publicUsers = users.filter((user) => Boolean(normalizeHruaituteGroup(user.hruaituteGroup)));

    res.json({
      term,
      users: publicUsers,
    });
  } catch (err) {
    console.error("PUBLIC HRUAITUTE ERROR:", err);
    res.status(500).json({ msg: "Failed to fetch hruaitute" });
  }
});

router.get("/activity-years", async (req, res) => {
  res.json({ years: activityYearStore.getYears() });
});

router.post(
  "/activity-years",
  auth,
  role("SuperAdmin"),
  async (req, res) => {
    const { year } = req.body;
    if (!year) {
      return res.status(400).json({ msg: "Year is required" });
    }

    const saved = activityYearStore.addYear(year);
    if (!saved) {
      return res.status(500).json({ msg: "Failed to save activity year" });
    }

    res.json({ years: activityYearStore.getYears() });
  }
);

router.delete(
  "/activity-years/:year",
  auth,
  role("SuperAdmin"),
  async (req, res) => {
    const { year } = req.params;
    if (!year) {
      return res.status(400).json({ msg: "Year is required" });
    }

    const saved = activityYearStore.deleteYear(year);
    if (!saved) {
      return res.status(500).json({ msg: "Failed to delete activity year" });
    }

    const usersToDelete = await User.find({ term: String(year) }).select("_id");
    const userIds = usersToDelete.map((user) => user._id);
    if (userIds.length) {
      await HruaituteArchive.updateMany(
        { sourceUserId: { $in: userIds } },
        { $unset: { sourceUserId: 1 } }
      );
    }
    await User.deleteMany({ term: String(year) });

    res.json({ years: activityYearStore.getYears() });
  }
);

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

router.get(
  "/hruaitute",
  auth,
  async (req, res) => {
    try {
      const requestUser = await resolveAdminUserFromRequest(req);
      if (!canAccessHruaituteArchive(requestUser)) {
        return res.status(403).json({ msg: "Forbidden" });
      }

      const requestedTerm = String(req.query.term || "").trim();
      const defaultTerm = String(defaultYearStore.getDefaultYear() || "").trim();
      const term = requestedTerm || defaultTerm;

      if (!term) {
        return res.status(400).json({ msg: "No year selected" });
      }

      const users = await syncHruaituteArchiveForTerm(term);
      res.json({ term, users });
    } catch (err) {
      console.error("ADMIN HRUAITUTE ERROR:", err);
      res.status(500).json({ msg: "Failed to fetch hruaitute archive" });
    }
  }
);

router.put(
  "/hruaitute/:id",
  auth,
  async (req, res) => {
    try {
      const requestUser = await resolveAdminUserFromRequest(req);
      if (!canAccessHruaituteArchive(requestUser)) {
        return res.status(403).json({ msg: "Forbidden" });
      }

      const archive = await HruaituteArchive.findById(req.params.id);
      if (!archive) {
        return res.status(404).json({ msg: "Archived member not found" });
      }

      archive.hruaituteGroup = String(req.body.hruaituteGroup || "").trim();
      archive.hruaitutePosition = normalizeHruaitutePosition(req.body.hruaitutePosition);
      await archive.save();

      if (archive.sourceUserId) {
        await User.findByIdAndUpdate(archive.sourceUserId, {
          hruaituteGroup: archive.hruaituteGroup,
          excludeFromHruaituteArchive: false,
        });
      }

      res.json({
        msg: "Hruaitute member updated successfully",
        user: archive,
      });
    } catch (err) {
      console.error("UPDATE HRUAITUTE ARCHIVE ERROR:", err);
      res.status(500).json({ msg: "Failed to update hruaitute member" });
    }
  }
);

router.delete(
  "/hruaitute/:id",
  auth,
  async (req, res) => {
    try {
      const requestUser = await resolveAdminUserFromRequest(req);
      if (!canAccessHruaituteArchive(requestUser)) {
        return res.status(403).json({ msg: "Forbidden" });
      }

      const archive = await HruaituteArchive.findById(req.params.id);
      if (!archive) {
        return res.status(404).json({ msg: "Archived member not found" });
      }

      if (archive.sourceUserId) {
        await User.findByIdAndUpdate(archive.sourceUserId, {
          hruaituteGroup: "",
          excludeFromHruaituteArchive: true,
        });
      }

      await archive.deleteOne();

      res.json({
        msg: "Hruaitute member deleted permanently",
      });
    } catch (err) {
      console.error("DELETE HRUAITUTE ARCHIVE ERROR:", err);
      res.status(500).json({ msg: "Failed to delete hruaitute member" });
    }
  }
);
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
      const { name, password, designation, term } = req.body;
      const hruaituteGroup = String(req.body.hruaituteGroup || "").trim();
      const phone = String(req.body.phone || "").trim();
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
      const permissionsWithDashboard = Array.from(new Set([...validPermissions, "Admin Dashboard"]));

      const existingUser = await User.findOne({ phone });
      if (existingUser) {
        return res.status(400).json({
          msg: "Phone number already exists"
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
        password: hashedPassword,
        role: finalRole,             // 🔒 ONLY SuperAdmin can create
        designation,               // Chairman / Secretary / Exec
        hruaituteGroup,
        term,
        phone,
        permissions: permissionsWithDashboard,
        photo
      });

      await upsertHruaituteArchiveFromUser(user, { forceUnassigned: true });

      res.status(201).json({
        msg: "User created successfully",
        user: {
          id: user._id,
          name: user.name,
          designation: user.designation,
          hruaituteGroup: user.hruaituteGroup || "",
          term: user.term,
          phone: user.phone || "",
          role: user.role,
          photo: user.photo?.url,
          permissions: user.permissions
        }
      });

    } catch (error) {
      console.error("CREATE USER ERROR:", error);
      if (error?.code === 11000) {
        if (error?.keyPattern?.phone) {
          return res.status(400).json({ msg: "Phone number already exists" });
        }
        if (error?.keyPattern?.email) {
          return res.status(400).json({ msg: "Legacy email index blocked user creation. Please try again." });
        }
      }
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
      const { name, designation, hruaituteGroup, permissions, password, term, phone, role: requestedRole } = req.body;

      const user = await User.findById(id);
      if (!user) {
        return res.status(404).json({ msg: "User not found" });
      }

      const normalizedPhone = String(phone || "").trim();
      if (normalizedPhone && normalizedPhone !== user.phone) {
        const exists = await User.findOne({ phone: normalizedPhone, _id: { $ne: id } });
        if (exists) {
          return res.status(400).json({ msg: "Phone number already exists" });
        }
      }

      if (name) user.name = name;
      if (designation) user.designation = designation;
      user.hruaituteGroup = String(hruaituteGroup || "").trim();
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
      if (normalizedPhone) user.phone = normalizedPhone;
      if (password) user.password = await bcrypt.hash(password, 10);

      await user.save();
      await upsertHruaituteArchiveFromUser(user, { preserveExistingGroup: true, forceUnassigned: true });

      res.json({
        msg: "User updated successfully",
        user: {
          id: user._id,
          name: user.name,
          designation: user.designation,
          hruaituteGroup: user.hruaituteGroup || "",
          term: user.term,
          phone: user.phone || "",
          role: user.role,
          photo: user.photo?.url || null,
          permissions: user.permissions
        }
      });
    } catch (err) {
      console.error("UPDATE USER ERROR:", err);
      if (err?.code === 11000 && err?.keyPattern?.phone) {
        return res.status(400).json({ msg: "Phone number already exists" });
      }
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

      if (user.term) {
        await upsertHruaituteArchiveFromUser(user, { preserveExistingGroup: true });
      }

      await HruaituteArchive.updateMany(
        { sourceUserId: user._id },
        { $unset: { sourceUserId: 1 } }
      );

      await user.deleteOne();

      res.json({ msg: "User deleted successfully" });

    } catch (err) {
      res.status(500).json({ msg: "Failed to delete user" });
    }
  }
);

module.exports = router;

/* =====================================================
   INVENTORY CRUD API
   ===================================================== */
// Get all inventory items
router.get("/inventory", auth, async (req, res) => {
  try {
    const items = await Inventory.find().sort({ createdAt: -1 });
    res.json(items);
  } catch (err) {
    res.status(500).json({ msg: "Failed to fetch inventory" });
  }
});

// Add inventory item (SuperAdmin or user with Inventory permission)
router.post("/inventory", auth, async (req, res) => {
  try {
    const user = req.user;
    const isSuperAdmin = user.role === "SuperAdmin";
    const hasInventoryPerm = (user.permissions || []).includes("Inventory");
    if (!isSuperAdmin && !hasInventoryPerm) {
      return res.status(403).json({ msg: "No permission to add inventory" });
    }
    const item = await Inventory.create(req.body);
    res.status(201).json(item);
  } catch (err) {
    res.status(500).json({ msg: "Failed to add inventory" });
  }
});

// Delete inventory item (SuperAdmin or user with Inventory permission)
router.delete("/inventory/:id", auth, async (req, res) => {
  try {
    const user = req.user;
    const isSuperAdmin = user.role === "SuperAdmin";
    const hasInventoryPerm = (user.permissions || []).includes("Inventory");
    if (!isSuperAdmin && !hasInventoryPerm) {
      return res.status(403).json({ msg: "No permission to delete inventory" });
    }
    const item = await Inventory.findByIdAndDelete(req.params.id);
    if (!item) return res.status(404).json({ msg: "Item not found" });
    res.json({ msg: "Item deleted" });
  } catch (err) {
    res.status(500).json({ msg: "Failed to delete inventory" });
  }
});

// Update inventory item (SuperAdmin or user with Inventory permission)
router.put("/inventory/:id", auth, async (req, res) => {
  try {
    const user = req.user;
    const isSuperAdmin = user.role === "SuperAdmin";
    const hasInventoryPerm = (user.permissions || []).includes("Inventory");
    if (!isSuperAdmin && !hasInventoryPerm) {
      return res.status(403).json({ msg: "No permission to update inventory" });
    }
    const item = await Inventory.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!item) return res.status(404).json({ msg: "Item not found" });
    res.json(item);
  } catch (err) {
    res.status(500).json({ msg: "Failed to update inventory" });
  }
});

/* =====================================================
   CREATE ACTIVITY / UPLOAD IMAGE + SAVE TO MONGODB
   Accessible to SuperAdmin only (adjust middleware as needed)
   ===================================================== */
router.post(
  "/activities",
  auth,
  upload.fields([
    { name: "images", maxCount: 4 },
    { name: "image", maxCount: 4 },
    { name: "imageInput", maxCount: 4 },
  ]),
    async (req, res) => {
      try {
        const requestUser = await resolveAdminUserFromRequest(req);
        if (!canManageArea(requestUser, "Activities")) {
          return res.status(403).json({ msg: "You do not have permission to create activities." });
        }

        const { title, story, date, year } = req.body;
        const authorRole = normalizeRoleName(req.user?.role || "User");

      if (!title) return res.status(400).json({ msg: 'Title is required' });

      let images = [];
      let image = {};
      const requestedCoverImageIndex = Number.parseInt(req.body.coverImageIndex, 10);
      const uploadedFiles = getUploadedActivityFiles(req);

      // Check for duplicate (same title, date, year)
      const duplicate = await Activity.findOne({ title, date, year });
      if (duplicate) {
        return res.status(409).json({ msg: 'Duplicate activity exists for this title, date, and year.' });
      }

      if (uploadedFiles.length) {
        const uploadToCloudinary = (file) =>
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

            stream.end(file.buffer);
          });

        const uploadedImages = await Promise.all(uploadedFiles.map((file) => uploadToCloudinary(file)));
        images = uploadedImages.map((result) => ({
          url: result.secure_url,
          public_id: result.public_id
        }));
        const safeCoverImageIndex = Number.isInteger(requestedCoverImageIndex)
          ? Math.min(Math.max(requestedCoverImageIndex, 0), images.length - 1)
          : 0;
        image = images[safeCoverImageIndex] || {};

        req.body.coverImageIndex = safeCoverImageIndex;
      }

      const activity = await Activity.create({
        title,
        story,
        date,
        year: year ? Number(year) : undefined,
        author: req.user?.name || 'Admin PMCF',
        authorRole,
        image,
        images,
        coverImageIndex: Number.isInteger(Number.parseInt(req.body.coverImageIndex, 10)) ? Number.parseInt(req.body.coverImageIndex, 10) : 0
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
      filter.authorRole = normalizeRoleName(req.query.authorRole);
    }
    if (req.query.year) {
      // Match both string and number year values
      filter.$or = [
        { year: Number(req.query.year) },
        { year: req.query.year },
      ];
    }
    const activities = await Activity.find(filter)
      .sort({ createdAt: -1 })
      .limit(20)
      .select('title story date year author authorRole image createdAt');

    // Debug log: print activities returned to admin panel
    console.log('ADMIN ACTIVITIES RESPONSE:', activities);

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
  upload.fields([
    { name: "images", maxCount: 4 },
    { name: "image", maxCount: 4 },
    { name: "imageInput", maxCount: 4 },
  ]),
  async (req, res) => {
    try {
      const requestUser = await resolveAdminUserFromRequest(req);
      if (!canManageArea(requestUser, "Activities")) {
        return res.status(403).json({ msg: "You do not have permission to update activities." });
      }

      const { id } = req.params;
      const { title, story, date, year } = req.body;
      const requestedCoverImageIndex = Number.parseInt(req.body.coverImageIndex, 10);
      const uploadedFiles = getUploadedActivityFiles(req);

      const activity = await Activity.findById(id);
      if (!activity) return res.status(404).json({ msg: 'Activity not found' });

      const existingImages = Array.isArray(activity.images) && activity.images.length
        ? activity.images.filter((item) => item?.url)
        : (activity.image?.url ? [activity.image] : []);

      // If new images provided, upload and replace old gallery
      if (uploadedFiles.length) {
        const uploadToCloudinary = (file) =>
          new Promise((resolve, reject) => {
            const stream = cloudinary.uploader.upload_stream(
              { folder: 'pmcf_activities', resource_type: 'image' },
              (error, result) => (error ? reject(error) : resolve(result))
            );
            stream.end(file.buffer);
          });

        const uploadedImages = await Promise.all(uploadedFiles.map((file) => uploadToCloudinary(file)));
        const nextImages = uploadedImages.map((result) => ({
          url: result.secure_url,
          public_id: result.public_id
        }));

        const oldPublicIds = Array.from(new Set(existingImages.map((item) => item?.public_id).filter(Boolean)));
        if (oldPublicIds.length) {
          await Promise.all(oldPublicIds.map((publicId) => cloudinary.uploader.destroy(publicId)));
        }

        const safeCoverImageIndex = Number.isInteger(requestedCoverImageIndex)
          ? Math.min(Math.max(requestedCoverImageIndex, 0), nextImages.length - 1)
          : 0;

        activity.images = nextImages;
        activity.coverImageIndex = safeCoverImageIndex;
        activity.image = nextImages[safeCoverImageIndex] || {};
      } else if (existingImages.length) {
        const safeCoverImageIndex = Number.isInteger(requestedCoverImageIndex)
          ? Math.min(Math.max(requestedCoverImageIndex, 0), existingImages.length - 1)
          : Number.isInteger(activity.coverImageIndex)
            ? Math.min(Math.max(activity.coverImageIndex, 0), existingImages.length - 1)
            : 0;

        activity.images = existingImages;
        activity.coverImageIndex = safeCoverImageIndex;
        activity.image = existingImages[safeCoverImageIndex] || existingImages[0] || {};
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
  async (req, res) => {
    try {
      const requestUser = await resolveAdminUserFromRequest(req);
      if (!canManageArea(requestUser, "Activities")) {
        return res.status(403).json({ msg: "You do not have permission to delete activities." });
      }

      const { id } = req.params;
      const activity = await Activity.findById(id);
      if (!activity) return res.status(404).json({ msg: 'Activity not found' });

      const activityImages = Array.isArray(activity.images) && activity.images.length
        ? activity.images
        : (activity.image?.public_id ? [activity.image] : []);
      const publicIds = Array.from(new Set(activityImages.map((item) => item?.public_id).filter(Boolean)));
      if (publicIds.length) {
        await Promise.all(publicIds.map((publicId) => cloudinary.uploader.destroy(publicId)));
      }

      await activity.deleteOne();

      res.json({ msg: 'Activity deleted' });
    } catch (err) {
      console.error('DELETE ACTIVITY ERROR:', err);
      res.status(500).json({ msg: 'Failed to delete activity' });
    }
  }
);

/* =====================================================
   UPLOAD DOCUMENT (ADMIN/SUPERADMIN)
   ===================================================== */
router.post(
  "/documents",
  auth,
  role(["SuperAdmin", "Admin"]),
  upload.single("file"),
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ msg: "No file uploaded" });
      }
      const { title } = req.body;
      if (!title) {
        return res.status(400).json({ msg: "Title is required" });
      }
      // Upload to Cloudinary as raw file
      const uploadToCloudinary = () =>
        new Promise((resolve, reject) => {
          const stream = cloudinary.uploader.upload_stream(
            {
              folder: "pmcf_documents",
              resource_type: "raw"
            },
            (error, result) => {
              if (error) reject(error);
              else resolve(result);
            }
          );
          stream.end(req.file.buffer);
        });
      const result = await uploadToCloudinary();
      const document = await Document.create({
        title,
        url: result.secure_url,
        public_id: result.public_id,
        uploadedBy: req.user._id
      });
      res.status(201).json({ msg: "Document uploaded", document });
    } catch (error) {
      console.error("UPLOAD DOCUMENT ERROR:", error);
      res.status(500).json({ msg: "Server error while uploading document" });
    }
  }
);

/* =====================================================
   DELETE DOCUMENT (ADMIN/SUPERADMIN)
   ===================================================== */
router.delete(
  "/documents/:id",
  auth,
  role(["SuperAdmin", "Admin"]),
  async (req, res) => {
    try {
      const document = await Document.findById(req.params.id);
      if (!document) {
        return res.status(404).json({ msg: "Document not found" });
      }
      // Delete from Cloudinary
      if (document.public_id) {
        await cloudinary.uploader.destroy(document.public_id, { resource_type: "raw" });
      }
      await document.deleteOne();
      res.json({ msg: "Document deleted" });
    } catch (error) {
      console.error("DELETE DOCUMENT ERROR:", error);
      res.status(500).json({ msg: "Server error while deleting document" });
    }
  }
);
