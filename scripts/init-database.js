const mongoose = require("mongoose");
const MultiplicationTable = require("../models/MultiplicationTable");
require("dotenv").config();

const initializeDatabase = async () => {
  try {
    await mongoose.connect(
      process.env.MONGODB_URI || "mongodb://localhost:27017/multiplication-learning",
      { useNewUrlParser: true, useUnifiedTopology: true }
    );

    console.log("✅ Connected to MongoDB");

    for (let n = 1; n <= 12; n++) {
      let table = await MultiplicationTable.findOne({ number: n });

      if (!table) {
        table = new MultiplicationTable({ number: n });
        console.log(`Table ${n} created`);
      } else {
        console.log(`Table ${n} exists, repairing missing facts if any...`);
        table.facts = []; // clear old facts to avoid duplicates
      }

      // Generate correct multiplication facts
      for (let i = 1; i <= 12; i++) {
        const difficulty = i <= 3 ? "easy" : i <= 6 ? "medium" : "hard";

        table.facts.push({
          multiplier: i,
          result: n * i, // correct multiplication result
          difficulty,
        });
      }

      await table.save();
      console.log(`Table ${n} saved with ${table.facts.length} facts`);
    }

    console.log("✅ All multiplication tables initialized successfully");
    process.exit(0);
  } catch (error) {
    console.error("❌ Error initializing database:", error);
    process.exit(1);
  }
};

initializeDatabase();
