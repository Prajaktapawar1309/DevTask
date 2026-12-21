const mongoose = require("mongoose");

async function connectDatabase() {
  const { MONGO_URI } = process.env;

  if (!MONGO_URI) {
    throw new Error("MONGO_URI is required. Copy .env.example to .env and configure MongoDB.");
  }

  await mongoose.connect(MONGO_URI, {
    serverSelectionTimeoutMS: 10000,
  });

  console.log("Connected to MongoDB.");
}

module.exports = connectDatabase;
