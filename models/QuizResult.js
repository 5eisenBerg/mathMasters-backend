const mongoose = require("mongoose");

const quizResultSchema = new mongoose.Schema(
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
    quizType: {
      type: String,
      enum: ["multiple_choice", "drag_drop", "fill_blank", "audio_quiz"],
      required: true,
    },
    questions: [
      {
        question: {
          type: String,
          required: true,
        },
        correctAnswer: {
          type: Number,
          required: true,
        },
        userAnswer: {
          type: Number,
          required: true,
        },
        isCorrect: {
          type: Boolean,
          required: true,
        },
        timeSpent: {
          type: Number, // in seconds
          default: 0,
        },
        hintsUsed: {
          type: Number,
          default: 0,
        },
      },
    ],
    score: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    totalQuestions: {
      type: Number,
      required: true,
    },
    correctAnswers: {
      type: Number,
      required: true,
    },
    timeSpent: {
      type: Number, // total time in seconds
      required: true,
    },
    starsEarned: {
      type: Number,
      default: 0,
      min: 0,
      max: 3,
    },
    difficulty: {
      type: String,
      enum: ["easy", "medium", "hard"],
      required: true,
    },
    completedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Calculate score and stars
quizResultSchema.pre("save", function (next) {
  this.correctAnswers = this.questions.filter((q) => q.isCorrect).length;
  this.score = Math.round((this.correctAnswers / this.totalQuestions) * 100);

  // Calculate stars based on score
  if (this.score >= 90) {
    this.starsEarned = 3;
  } else if (this.score >= 70) {
    this.starsEarned = 2;
  } else if (this.score >= 50) {
    this.starsEarned = 1;
  } else {
    this.starsEarned = 0;
  }

  next();
});

// Get average score for a user
quizResultSchema.statics.getAverageScore = async function (
  userId,
  tableNumber = null
) {
  const query = { userId };
  if (tableNumber) query.tableNumber = tableNumber;

  const results = await this.find(query);
  if (results.length === 0) return 0;

  const totalScore = results.reduce((sum, result) => sum + result.score, 0);
  return Math.round(totalScore / results.length);
};

// Get recent performance
quizResultSchema.statics.getRecentPerformance = async function (
  userId,
  days = 7
) {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);

  return await this.find({
    userId,
    completedAt: { $gte: startDate },
  }).sort({ completedAt: -1 });
};

module.exports = mongoose.model("QuizResult", quizResultSchema);
