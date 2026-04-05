const mongoose = require("mongoose");
const User = require("../models/User");

async function cleanupLegacyUserIndexes() {
  const indexes = await User.collection.indexes();
  const legacyEmailIndex = indexes.find((index) => index.name === "email_1");

  if (legacyEmailIndex && legacyEmailIndex.unique && !legacyEmailIndex.sparse) {
    await User.collection.dropIndex("email_1");
    console.log("Dropped legacy users.email_1 index");
  }
}

module.exports = async () => {
  const uri = process.env.MONGO_URI || 'mongodb+srv://pmcf:pmcf%40123@cluster0.xexaibs.mongodb.net/pmcf?appName=Cluster0';
  await mongoose.connect(uri);
  await cleanupLegacyUserIndexes();
  console.log("MongoDB Atlas connected");
};
