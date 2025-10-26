const express = require("express");
const router = express.Router();
const { body, validationResult } = require("express-validator");
const QuizResult = require("../models/QuizResult");
const MultiplicationTable = require("../models/MultiplicationTable");
const Progress = require("../models/Progress");
const { auth } = require("../middleware/auth");

// Submit quiz results
router.post("/submit", auth, async (req, res) => {
  try {
    const {
      tableNumber,
      quizType,
      questions,
      score,
      totalQuestions,
      correctAnswers,
      totalTimeSpent,
      difficulty,
    } = req.body;

    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const quizResult = new QuizResult({
      userId: req.user.id,
      tableNumber,
      quizType,
      questions,
      score,
      totalQuestions,
      correctAnswers,
      timeSpent: totalTimeSpent,
      difficulty,
    });

    await quizResult.save();

    let progress = await Progress.findOne({ userId: req.user.id, tableNumber });
    if (!progress) progress = new Progress({ userId: req.user.id, tableNumber });

    progress.addQuizResult({
      score,
      totalQuestions,
      correctAnswers,
      timeSpent: totalTimeSpent,
      difficulty,
      starsEarned: quizResult.starsEarned,
    });

    await progress.save();

    res.json({ message: "Quiz results saved successfully", quizResult });
  } catch (error) {
    console.error("Error submitting quiz:", error);
    res.status(500).json({ message: "Server error" });
  }
});

// Get quiz results
router.get("/results", auth, async (req, res) => {
  try {
    const { tableNumber, limit = 10 } = req.query;
    const query = { userId: req.user.id };
    if (tableNumber) query.tableNumber = parseInt(tableNumber);

    const results = await QuizResult.find(query)
      .sort({ completedAt: -1 })
      .limit(parseInt(limit));

    res.json({ results });
  } catch (error) {
    console.error("Error fetching quiz results:", error);
    res.status(500).json({ message: "Server error" });
  }
});

// Generate quiz questions
router.get("/generate", auth, async (req, res) => {
  try {
    let { tableNumber, difficulty = "mixed", count = 10 } = req.query;
    const questionCount = Math.max(parseInt(count) || 10, 1);

    // Fetch multiplication table
    const table = await MultiplicationTable.findOne({ number: tableNumber });
    if (!table) return res.status(404).json({ message: "Table not found" });

    // Filter facts by difficulty if specified
    let facts = table.facts;
    if (difficulty !== "mixed") {
      facts = table.facts.filter((f) => f.difficulty === difficulty);
    }

    // Shuffle and select requested number of questions
    const shuffled = [...facts];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    const selectedQuestions = shuffled.slice(0, Math.min(questionCount, shuffled.length));

    // Generate multiple-choice options
    const quizQuestions = selectedQuestions.map((fact) => {
      const correctAnswer = fact.result;
      const wrongAnswers = generateWrongAnswers(correctAnswer, fact.multiplier);
      const options = [correctAnswer, ...wrongAnswers].sort(() => Math.random() - 0.5);

      return {
        question: `${fact.multiplier} × ${tableNumber} = ?`,
        correctAnswer,
        options,
        difficulty: fact.difficulty,
      };
    });

    res.json({ questions: quizQuestions });
  } catch (error) {
    console.error("Error generating quiz:", error);
    res.status(500).json({ message: "Failed to generate quiz" });
  }
});

// Quiz statistics
router.get("/stats", auth, async (req, res) => {
  try {
    const { tableNumber, timeframe = "30" } = req.query;
    const query = { userId: req.user.id };
    if (tableNumber) query.tableNumber = parseInt(tableNumber);

    const daysAgo = new Date();
    daysAgo.setDate(daysAgo.getDate() - parseInt(timeframe));
    query.completedAt = { $gte: daysAgo };

    const stats = await QuizResult.aggregate([
      { $match: query },
      {
        $group: {
          _id: null,
          totalQuizzes: { $sum: 1 },
          averageScore: { $avg: "$score" },
          totalTimeSpent: { $sum: "$timeSpent" },
          totalStars: { $sum: "$starsEarned" },
        },
      },
    ]);

    const result = stats[0] || { totalQuizzes: 0, averageScore: 0, totalTimeSpent: 0, totalStars: 0 };
    res.json({ stats: result });
  } catch (error) {
    console.error("Error fetching quiz stats:", error);
    res.status(500).json({ message: "Server error" });
  }
});

// Generate wrong answers for multiple-choice
function generateWrongAnswers(correctAnswer, multiplier) {
  const wrongAnswers = new Set();
  const variations = [
    correctAnswer + 1,
    correctAnswer - 1,
    correctAnswer + multiplier,
    correctAnswer - multiplier,
    correctAnswer + 2,
    correctAnswer - 2,
  ];
  variations.forEach((a) => a > 0 && a !== correctAnswer && wrongAnswers.add(a));

  while (wrongAnswers.size < 3) {
    const rand = Math.floor(Math.random() * 144) + 1;
    if (rand !== correctAnswer) wrongAnswers.add(rand);
  }

  return Array.from(wrongAnswers).slice(0, 3);
}

module.exports = router;
