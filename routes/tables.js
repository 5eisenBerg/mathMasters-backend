const express = require("express");
const MultiplicationTable = require("../models/MultiplicationTable");
const { auth } = require("../middleware/auth");

const router = express.Router();

// @route   GET /api/tables
// @desc    Get all multiplication tables
// @access  Private
router.get("/", auth, async (req, res) => {
  try {
    const tables = await MultiplicationTable.find({ isActive: true }).sort({
      number: 1,
    });

    res.json({ tables });
  } catch (error) {
    console.error("Get tables error:", error);
    res.status(500).json({ message: "Server error" });
  }
});

// @route   GET /api/tables/:number
// @desc    Get specific multiplication table
// @access  Private
router.get("/:number", auth, async (req, res) => {
  try {
    const tableNumber = parseInt(req.params.number);

    if (isNaN(tableNumber) || tableNumber < 1 || tableNumber > 12) {
      return res.status(400).json({ message: "Invalid table number" });
    }

    let table = await MultiplicationTable.findOne({
      number: tableNumber,
      isActive: true,
    });

    // Create table if it doesn't exist
    if (!table) {
      console.log(`Creating table ${tableNumber} with facts...`);
      table = new MultiplicationTable({ number: tableNumber });
      
      // Generate all facts for the table
      for (let i = 1; i <= 12; i++) {
        const difficulty = i <= 3 ? "easy" : i <= 6 ? "medium" : "hard";
        table.facts.push({
          multiplier: i,
          result: tableNumber * i,
          difficulty,
        });
      }
      
      await table.save();
      console.log(`Table ${tableNumber} created with ${table.facts.length} facts`);
    }

    res.json({ table });
  } catch (error) {
    console.error("Get table error:", error);
    res.status(500).json({ message: "Server error" });
  }
});

// @route   GET /api/tables/:number/facts
// @desc    Get facts for a specific table
// @access  Private
router.get("/:number/facts", auth, async (req, res) => {
  try {
    const tableNumber = parseInt(req.params.number);
    const { difficulty, limit } = req.query;

    if (isNaN(tableNumber) || tableNumber < 1 || tableNumber > 12) {
      return res.status(400).json({ message: "Invalid table number" });
    }

    let table = await MultiplicationTable.findOne({
      number: tableNumber,
      isActive: true,
    });

    if (!table) {
      console.log(`Creating table ${tableNumber} with facts...`);
      table = new MultiplicationTable({ number: tableNumber });
      
      // Generate all facts for the table
      for (let i = 1; i <= 12; i++) {
        const difficultyLevel = i <= 3 ? "easy" : i <= 6 ? "medium" : "hard";
        table.facts.push({
          multiplier: i,
          result: tableNumber * i,
          difficulty: difficultyLevel,
        });
      }
      
      await table.save();
      console.log(`Table ${tableNumber} created with ${table.facts.length} facts`);
    }

    let facts = table.facts;

    // Filter by difficulty if specified
    if (difficulty && ["easy", "medium", "hard"].includes(difficulty)) {
      facts = facts.filter((fact) => fact.difficulty === difficulty);
    }

    // Limit results if specified
    if (limit) {
      const limitNum = parseInt(limit);
      if (!isNaN(limitNum) && limitNum > 0) {
        facts = facts.slice(0, limitNum);
      }
    }

    res.json({ facts });
  } catch (error) {
    console.error("Get facts error:", error);
    res.status(500).json({ message: "Server error" });
  }
});

// @route   GET /api/tables/:number/random-fact
// @desc    Get a random fact from a specific table
// @access  Private
router.get("/:number/random-fact", auth, async (req, res) => {
  try {
    const tableNumber = parseInt(req.params.number);
    const { difficulty } = req.query;

    if (isNaN(tableNumber) || tableNumber < 1 || tableNumber > 12) {
      return res.status(400).json({ message: "Invalid table number" });
    }

    let table = await MultiplicationTable.findOne({
      number: tableNumber,
      isActive: true,
    });

    if (!table) {
      console.log(`Creating table ${tableNumber} with facts...`);
      table = new MultiplicationTable({ number: tableNumber });
      
      // Generate all facts for the table
      for (let i = 1; i <= 12; i++) {
        const difficultyLevel = i <= 3 ? "easy" : i <= 6 ? "medium" : "hard";
        table.facts.push({
          multiplier: i,
          result: tableNumber * i,
          difficulty: difficultyLevel,
        });
      }
      
      await table.save();
      console.log(`Table ${tableNumber} created with ${table.facts.length} facts`);
    }

    let facts = table.facts;

    // Filter by difficulty if specified
    if (difficulty && ["easy", "medium", "hard"].includes(difficulty)) {
      facts = facts.filter((fact) => fact.difficulty === difficulty);
    }

    if (facts.length === 0) {
      return res
        .status(404)
        .json({ message: "No facts found for the specified criteria" });
    }

    const randomFact = facts[Math.floor(Math.random() * facts.length)];

    res.json({ fact: randomFact });
  } catch (error) {
    console.error("Get random fact error:", error);
    res.status(500).json({ message: "Server error" });
  }
});

// @route   POST /api/tables/initialize
// @desc    Initialize all multiplication tables (admin only)
// @access  Private
router.post("/initialize", auth, async (req, res) => {
  try {
    // Check if user is admin (you might want to add an admin role)
    if (req.user.role !== "teacher") {
      return res.status(403).json({ message: "Access denied" });
    }

    const tables = [];

    // Create tables 1-12
    for (let i = 1; i <= 12; i++) {
      let table = await MultiplicationTable.findOne({ number: i });

      if (!table) {
        table = new MultiplicationTable({ number: i });
        await table.save();
        tables.push(table);
      }
    }

    res.json({
      message: "Tables initialized successfully",
      tablesCreated: tables.length,
    });
  } catch (error) {
    console.error("Initialize tables error:", error);
    res.status(500).json({ message: "Server error" });
  }
});

module.exports = router;



