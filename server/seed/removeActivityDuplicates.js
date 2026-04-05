require("dotenv").config();
const mongoose = require("mongoose");

(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  const Activity = mongoose.model(
    "Activity",
    new mongoose.Schema({
      title: String,
      date: String,
      year: String
    }, { strict: false })
  );

  // Find duplicates by title, date, year
  const duplicates = await Activity.aggregate([
    {
      $group: {
        _id: { title: "$title", date: "$date", year: "$year" },
        ids: { $addToSet: "$_id" },
        count: { $sum: 1 }
      }
    },
    { $match: { count: { $gt: 1 } } }
  ]);

  let totalDeleted = 0;
  for (const doc of duplicates) {
    // Keep one, delete the rest
    doc.ids.shift();
    const res = await Activity.deleteMany({ _id: { $in: doc.ids } });
    totalDeleted += res.deletedCount;
  }

  // Recreate the unique index
  await Activity.collection.createIndex({ title: 1, date: 1, year: 1 }, { unique: true });

  console.log(`Removed ${totalDeleted} duplicate activities and recreated unique index.`);
  process.exit();
})();
