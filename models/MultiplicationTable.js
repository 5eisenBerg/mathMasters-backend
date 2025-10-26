const mongoose = require("mongoose");

const multiplicationTableSchema = new mongoose.Schema(
  {
    number: {
      type: Number,
      required: true,
      min: 1,
      max: 12,
    },
    facts: [
      {
        multiplier: {
          type: Number,
          required: true,
          min: 1,
          max: 12,
        },
        result: {
          type: Number,
          required: true,
        },
        difficulty: {
          type: String,
          enum: ["easy", "medium", "hard"],
          default: "easy",
        },
      },
    ],
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

/**
 * 🧠 Pre-save hook:
 * Ensures all 12 multipliers exist and allows multiple variations per multiplier.
 */
multiplicationTableSchema.pre("save", function (next) {
  const existingMultipliers = this.facts.map((f) => f.multiplier);
  for (let i = 1; i <= 12; i++) {
    if (!existingMultipliers.includes(i)) {
      const difficulty = i <= 3 ? "easy" : i <= 6 ? "medium" : "hard";

      // Create correct multiplication fact
      this.facts.push({
        multiplier: i,
        result: i * this.number, // correct multiplication result
        difficulty,
      });
    }
  }
  next();
});

/**
 * 🎯 Determine difficulty level
 */
multiplicationTableSchema.methods.getDifficultyLevel = function (multiplier) {
  if (multiplier <= 3) return "easy";
  if (multiplier <= 6) return "medium";
  return "hard";
};

/**
 * 🔢 Single random fact
 */
multiplicationTableSchema.methods.getRandomFact = function () {
  if (!this.facts.length) return null;
  const index = Math.floor(Math.random() * this.facts.length);
  return this.facts[index];
};

/**
 * 🎲 Multiple random facts (no duplicates)
 */
multiplicationTableSchema.methods.getRandomFacts = function (count) {
  const available = this.facts.length;
  const n = Math.min(Math.max(parseInt(count) || 1, 1), available);

  const shuffled = [...this.facts];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  return shuffled.slice(0, n);
};

/**
 * 🎚️ Random facts filtered by difficulty
 */
multiplicationTableSchema.methods.getFactsByDifficulty = function (
  difficulty,
  count
) {
  const filtered = this.facts.filter((f) => f.difficulty === difficulty);
  const available = filtered.length;
  const n = Math.min(Math.max(parseInt(count) || available, 1), available);

  const shuffled = [...filtered];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  return shuffled.slice(0, n);
};

module.exports = mongoose.model("MultiplicationTable", multiplicationTableSchema);
