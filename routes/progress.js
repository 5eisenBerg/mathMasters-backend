const express = require("express");
const { body, validationResult } = require("express-validator");
const Progress = require("../models/Progress");
const QuizResult = require("../models/QuizResult");
const { auth, requireRole } = require("../middleware/auth");

const router = express.Router();

// @route   GET /api/progress
// @desc    Get user's overall progress
// @access  Private
router.get("/", auth, async (req, res) => {
  try {
    console.log("Getting progress for user:", req.user.id);

    const overallProgress = await Progress.getOverallProgress(req.user.id);
    console.log("Overall progress:", overallProgress);

    // Get individual table progress
    const tableProgress = await Progress.find({ userId: req.user.id }).sort({
      tableNumber: 1,
    });
    console.log("Table progress:", tableProgress);

    // If no progress exists, return default values
    if (!overallProgress || tableProgress.length === 0) {
      console.log("No progress found, returning default values");
      const defaultProgress = {
        totalTables: 12,
        masteredTables: 0,
        learningTables: 0,
        practicingTables: 0,
        notStartedTables: 12,
        totalStars: 0,
        totalTimeSpent: 0,
        averageScore: 0,
      };

      res.json({
        overall: defaultProgress,
        tables: [],
      });
      return;
    }

    res.json({
      overall: overallProgress,
      tables: tableProgress,
    });
  } catch (error) {
    console.error("Get progress error:", error);
    res.status(500).json({ message: "Server error" });
  }
});

// @route   GET /api/progress/:tableNumber
// @desc    Get progress for specific table
// @access  Private
router.get("/:tableNumber", auth, async (req, res) => {
  try {
    const tableNumber = parseInt(req.params.tableNumber);

    if (isNaN(tableNumber) || tableNumber < 1 || tableNumber > 12) {
      return res.status(400).json({ message: "Invalid table number" });
    }

    let progress = await Progress.findOne({
      userId: req.user.id,
      tableNumber,
    });

    if (!progress) {
      progress = new Progress({
        userId: req.user.id,
        tableNumber,
      });
      await progress.save();
    }

    // Get recent quiz results for this table
    const recentResults = await QuizResult.find({
      userId: req.user.id,
      tableNumber,
    })
      .sort({ completedAt: -1 })
      .limit(5);

    res.json({
      progress,
      recentResults,
    });
  } catch (error) {
    console.error("Get table progress error:", error);
    res.status(500).json({ message: "Server error" });
  }
});

// @route   GET /api/progress/children/:childId
// @desc    Get child's progress (for parents/teachers)
// @access  Private (Parent/Teacher only)
router.get(
  "/children/:childId",
  [auth, requireRole(["parent", "teacher"])],
  async (req, res) => {
    try {
      const childId = req.params.childId;

      // Verify the child belongs to the parent/teacher
      const User = require("../models/User");
      const child = await User.findOne({
        _id: childId,
        parentId: req.user.id,
        isActive: true,
      });

      if (!child) {
        return res.status(404).json({ message: "Child not found" });
      }

      const overallProgress = await Progress.getOverallProgress(childId);
      const tableProgress = await Progress.find({ userId: childId }).sort({
        tableNumber: 1,
      });

      res.json({
        child: child.getPublicProfile(),
        overall: overallProgress,
        tables: tableProgress,
      });
    } catch (error) {
      console.error("Get child progress error:", error);
      res.status(500).json({ message: "Server error" });
    }
  }
);

// @route   GET /api/progress/analytics
// @desc    Get detailed analytics for user
// @access  Private
router.get("/analytics", auth, async (req, res) => {
  try {
    console.log("Analytics request for user:", req.user.id);
    const { days = 30 } = req.query;

    // Get progress data
    const overallProgress = await Progress.getOverallProgress(req.user.id);
    console.log("Analytics - Overall progress:", overallProgress);

    // Get recent quiz results
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(days));

    const recentResults = await QuizResult.find({
      userId: req.user.id,
      completedAt: { $gte: startDate },
    }).sort({ completedAt: -1 });

    console.log("Analytics - Recent results:", recentResults.length);

    // Calculate daily activity
    const dailyActivity = {};
    recentResults.forEach((result) => {
      const date = result.completedAt.toISOString().split("T")[0];
      if (!dailyActivity[date]) {
        dailyActivity[date] = {
          date,
          quizzes: 0,
          totalScore: 0,
          totalStars: 0,
          timeSpent: 0,
        };
      }
      dailyActivity[date].quizzes += 1;
      dailyActivity[date].totalScore += result.score;
      dailyActivity[date].totalStars += result.starsEarned;
      dailyActivity[date].timeSpent += result.timeSpent;
    });

    // Convert to array and calculate averages
    const dailyActivityArray = Object.values(dailyActivity).map((day) => ({
      ...day,
      averageScore: Math.round(day.totalScore / day.quizzes),
    }));

    // Calculate performance trends
    const performanceTrend = calculatePerformanceTrend(recentResults);

    // Calculate strengths and weaknesses
    const strengths = await calculateStrengthsAndWeaknesses(req.user.id);

    res.json({
      overall: overallProgress || {
        totalTables: 12,
        masteredTables: 0,
        learningTables: 0,
        practicingTables: 0,
        notStartedTables: 12,
        totalStars: 0,
        totalTimeSpent: 0,
        averageScore: 0,
      },
      dailyActivity: dailyActivityArray,
      performanceTrend: performanceTrend || { trend: "stable", change: 0 },
      strengths: strengths || { strengths: [], weaknesses: [] },
      recentActivity: recentResults.slice(0, 10),
    });
  } catch (error) {
    console.error("Get analytics error:", error);
    res.status(500).json({ message: "Server error" });
  }
});

// @route   POST /api/progress/reset
// @desc    Reset progress for a specific table
// @access  Private
router.post(
  "/reset",
  [
    auth,
    body("tableNumber")
      .isInt({ min: 1, max: 12 })
      .withMessage("Table number must be between 1 and 12"),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { tableNumber } = req.body;

      // Reset progress
      await Progress.findOneAndUpdate(
        { userId: req.user.id, tableNumber },
        {
          masteryLevel: "not_started",
          totalAttempts: 0,
          correctAttempts: 0,
          averageScore: 0,
          bestScore: 0,
          timeSpent: 0,
          lastPracticed: null,
          streak: 0,
          starsEarned: 0,
          badges: [],
          difficultyProgress: {
            easy: { attempts: 0, correct: 0, averageScore: 0 },
            medium: { attempts: 0, correct: 0, averageScore: 0 },
            hard: { attempts: 0, correct: 0, averageScore: 0 },
          },
        },
        { upsert: true }
      );

      res.json({ message: "Progress reset successfully" });
    } catch (error) {
      console.error("Reset progress error:", error);
      res.status(500).json({ message: "Server error" });
    }
  }
);

// Helper function to calculate performance trend
function calculatePerformanceTrend(results) {
  if (results.length < 2) {
    return { trend: "stable", change: 0 };
  }

  const recent = results.slice(0, Math.ceil(results.length / 2));
  const older = results.slice(Math.ceil(results.length / 2));

  const recentAvg = recent.reduce((sum, r) => sum + r.score, 0) / recent.length;
  const olderAvg = older.reduce((sum, r) => sum + r.score, 0) / older.length;

  const change = Math.round(recentAvg - olderAvg);

  let trend = "stable";
  if (change > 5) trend = "improving";
  else if (change < -5) trend = "declining";

  return { trend, change };
}

// Helper function to calculate strengths and weaknesses
async function calculateStrengthsAndWeaknesses(userId) {
  const progress = await Progress.find({ userId }).sort({ averageScore: -1 });

  const strengths = progress
    .filter((p) => p.averageScore >= 80)
    .map((p) => ({ table: p.tableNumber, score: p.averageScore }))
    .slice(0, 3);

  const weaknesses = progress
    .filter((p) => p.averageScore < 60)
    .map((p) => ({ table: p.tableNumber, score: p.averageScore }))
    .slice(0, 3);

  return { strengths, weaknesses };
}

module.exports = router;
