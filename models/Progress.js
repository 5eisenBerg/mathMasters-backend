const mongoose = require("mongoose");

const progressSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    tableNumber: {
      type: Number,
      required: true,
      min: 1,
      max: 12,
    },
    masteryLevel: {
      type: String,
      enum: ["not_started", "learning", "practicing", "mastered"],
      default: "not_started",
    },
    totalAttempts: {
      type: Number,
      default: 0,
    },
    correctAttempts: {
      type: Number,
      default: 0,
    },
    averageScore: {
      type: Number,
      default: 0,
    },
    bestScore: {
      type: Number,
      default: 0,
    },
    timeSpent: {
      type: Number, // in minutes
      default: 0,
    },
    lastPracticed: {
      type: Date,
      default: null,
    },
    streak: {
      type: Number,
      default: 0,
    },
    starsEarned: {
      type: Number,
      default: 0,
    },
    badges: [
      {
        type: String,
        enum: [
          "first_attempt",
          "improvement",
          "consistency",
          "speed",
          "accuracy",
          "mastery",
        ],
      },
    ],
    difficultyProgress: {
      easy: {
        attempts: { type: Number, default: 0 },
        correct: { type: Number, default: 0 },
        averageScore: { type: Number, default: 0 },
      },
      medium: {
        attempts: { type: Number, default: 0 },
        correct: { type: Number, default: 0 },
        averageScore: { type: Number, default: 0 },
      },
      hard: {
        attempts: { type: Number, default: 0 },
        correct: { type: Number, default: 0 },
        averageScore: { type: Number, default: 0 },
      },
    },
  },
  {
    timestamps: true,
  }
);

// Update mastery level based on performance
progressSchema.methods.updateMasteryLevel = function () {
  const accuracy =
    this.totalAttempts > 0 ? this.correctAttempts / this.totalAttempts : 0;

  if (this.totalAttempts === 0) {
    this.masteryLevel = "not_started";
  } else if (accuracy < 0.3) {
    this.masteryLevel = "learning";
  } else if (accuracy < 0.8) {
    this.masteryLevel = "practicing";
  } else {
    this.masteryLevel = "mastered";
  }
};

// Add quiz result to progress
progressSchema.methods.addQuizResult = function (quizResult) {
  this.totalAttempts += 1;
  this.correctAttempts += quizResult.correctAnswers;
  this.averageScore = Math.round(
    (this.averageScore * (this.totalAttempts - 1) + quizResult.score) /
      this.totalAttempts
  );

  if (quizResult.score > this.bestScore) {
    this.bestScore = quizResult.score;
  }

  this.timeSpent += Math.round(quizResult.timeSpent / 60); // Convert to minutes
  this.lastPracticed = new Date();

  // Update difficulty-specific progress
  const difficulty = quizResult.difficulty;
  this.difficultyProgress[difficulty].attempts += 1;
  this.difficultyProgress[difficulty].correct += quizResult.correctAnswers;
  this.difficultyProgress[difficulty].averageScore = Math.round(
    (this.difficultyProgress[difficulty].averageScore *
      (this.difficultyProgress[difficulty].attempts - 1) +
      quizResult.score) /
      this.difficultyProgress[difficulty].attempts
  );

  // Update mastery level
  this.updateMasteryLevel();

  // Award stars
  this.starsEarned += quizResult.starsEarned;

  // Check for badges
  this.checkBadges();
};

// Check and award badges
progressSchema.methods.checkBadges = function () {
  const badges = [];

  if (this.totalAttempts === 1 && !this.badges.includes("first_attempt")) {
    badges.push("first_attempt");
  }

  if (
    this.averageScore > 70 &&
    this.totalAttempts >= 5 &&
    !this.badges.includes("improvement")
  ) {
    badges.push("improvement");
  }

  if (this.streak >= 3 && !this.badges.includes("consistency")) {
    badges.push("consistency");
  }

  if (this.bestScore >= 95 && !this.badges.includes("accuracy")) {
    badges.push("accuracy");
  }

  if (this.masteryLevel === "mastered" && !this.badges.includes("mastery")) {
    badges.push("mastery");
  }

  this.badges = [...new Set([...this.badges, ...badges])];
};

// Get overall progress summary
progressSchema.statics.getOverallProgress = async function (userId) {
  const progress = await this.find({ userId });

  const summary = {
    totalTables: 12,
    masteredTables: progress.filter((p) => p.masteryLevel === "mastered")
      .length,
    learningTables: progress.filter((p) => p.masteryLevel === "learning")
      .length,
    practicingTables: progress.filter((p) => p.masteryLevel === "practicing")
      .length,
    notStartedTables: progress.filter((p) => p.masteryLevel === "not_started")
      .length,
    totalStars: progress.reduce((sum, p) => sum + p.starsEarned, 0),
    totalTimeSpent: progress.reduce((sum, p) => sum + p.timeSpent, 0),
    averageScore:
      progress.length > 0
        ? Math.round(
            progress.reduce((sum, p) => sum + p.averageScore, 0) /
              progress.length
          )
        : 0,
  };

  return summary;
};

module.exports = mongoose.model("Progress", progressSchema);



