const express = require("express");
const { body, validationResult } = require("express-validator");
const User = require("../models/User");
const { auth, requireRole } = require("../middleware/auth");

const router = express.Router();

// @route   GET /api/users/profile
// @desc    Get current user profile
// @access  Private
router.get("/profile", auth, async (req, res) => {
  try {
    res.json({ user: req.user.getPublicProfile() });
  } catch (error) {
    console.error("Get profile error:", error);
    res.status(500).json({ message: "Server error" });
  }
});

// @route   PUT /api/users/profile
// @desc    Update current user's profile
// @access  Private
router.put(
  "/profile",
  [
    auth,
    body("username")
      .optional()
      .isLength({ min: 3, max: 20 })
      .withMessage("Username must be between 3 and 20 characters"),
    body("email")
      .optional()
      .isEmail()
      .withMessage("Please provide a valid email")
      .normalizeEmail(),
    body("profile.favoriteColor")
      .optional()
      .matches(/^#[0-9A-F]{6}$/i)
      .withMessage("Please provide a valid hex color"),
    body("profile.accessibility.fontSize")
      .optional()
      .isIn(["small", "medium", "large"])
      .withMessage("Invalid font size"),
    body("profile.accessibility.highContrast")
      .optional()
      .isBoolean()
      .withMessage("High contrast must be a boolean"),
    body("profile.accessibility.audioEnabled")
      .optional()
      .isBoolean()
      .withMessage("Audio enabled must be a boolean"),
    body("profile.accessibility.backgroundMusic")
      .optional()
      .isBoolean()
      .withMessage("Background music must be a boolean"),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const updates = req.body;
      const allowedUpdates = ["username", "email", "profile"];

      // Check for email uniqueness if changed
      if (updates.email && updates.email !== req.user.email) {
        const existingUser = await User.findOne({ email: updates.email });
        if (existingUser) {
          return res.status(400).json({ message: "Email is already taken" });
        }
      }

      // Check for username uniqueness if changed
      if (updates.username && updates.username !== req.user.username) {
        const existingUser = await User.findOne({ username: updates.username });
        if (existingUser) {
          return res.status(400).json({ message: "Username is already taken" });
        }
      }

      // Apply allowed updates
      Object.keys(updates).forEach((key) => {
        if (allowedUpdates.includes(key)) {
          req.user[key] = updates[key];
        }
      });

      await req.user.save();

      res.json({
        message: "Profile updated successfully",
        user: req.user.getPublicProfile(),
      });
    } catch (error) {
      console.error("Update profile error:", error);
      res.status(500).json({ message: "Server error" });
    }
  }
);

// @route   GET /api/users/children
// @desc    Get active children for current parent/teacher
// @access  Private (Parent/Teacher only)
router.get(
  "/children",
  auth, // Only require auth, not specific role
  async (req, res) => {
    try {
      // Only allow parents and teachers to view children
      if (!["parent", "teacher"].includes(req.user.role)) {
        return res.json({ children: [] }); // Return empty array for child users
      }

      const children = await User.find({
        parentId: req.user._id,
        isActive: true,
      }).select("-password");

      res.json({ children });
    } catch (error) {
      console.error("Get children error:", error);
      res.status(500).json({ message: "Server error" });
    }
  }
);

// @route   GET /api/users/:id
// @desc    Get specific active child user (for parent/teacher)
// @access  Private (Parent/Teacher only)
router.get(
  "/:id",
  [auth, requireRole(["parent", "teacher"])],
  async (req, res) => {
    try {
      const user = await User.findOne({
        _id: req.params.id,
        parentId: req.user._id,
        isActive: true,
      }).select("-password");

      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      res.json({ user });
    } catch (error) {
      console.error("Get user error:", error);
      res.status(500).json({ message: "Server error" });
    }
  }
);

// @route   GET /api/users/parent
// @desc    Get parent information for child users
// @access  Private (Child only)
router.get("/parent", auth, async (req, res) => {
  try {
    if (req.user.role !== "child") {
      return res.status(403).json({ 
        success: false,
        message: "Only child users can access parent information" 
      });
    }

    if (!req.user.parentId) {
      return res.status(404).json({ 
        success: false,
        message: "No parent linked to this account" 
      });
    }

    const parent = await User.findById(req.user.parentId).select("-password -email");

    if (!parent) {
      return res.status(404).json({ 
        success: false,
        message: "Parent not found" 
      });
    }

    res.json({ 
      success: true,
      parent: {
        _id: parent._id,
        username: parent.username,
        uniqueId: parent.uniqueId,
        role: parent.role,
        profile: parent.profile,
        createdAt: parent.createdAt
      }
    });
  } catch (error) {
    console.error("Get parent error:", error);
    res.status(500).json({ 
      success: false,
      message: "Server error" 
    });
  }
});

// @route   POST /api/users/link-parent
// @desc    Link child to parent/teacher using unique ID
// @access  Private (Child only)
router.post("/link-parent", auth, async (req, res) => {
  try {
    if (req.user.role !== "child") {
      return res.status(403).json({ 
        success: false,
        message: "Only child users can link to a parent" 
      });
    }

    const { uniqueId } = req.body;

    if (!uniqueId) {
      return res.status(400).json({ 
        success: false,
        message: "Unique ID is required" 
      });
    }

    // Find parent/teacher by uniqueId
    const parent = await User.findOne({ uniqueId });

    if (!parent || !["parent", "teacher"].includes(parent.role)) {
      return res.status(404).json({ 
        success: false,
        message: "Invalid unique ID. Parent or teacher not found" 
      });
    }

    // Link child to parent
    if (req.user.parentId) {
      return res.status(400).json({ 
        success: false,
        message: "You are already linked to a parent/teacher" 
      });
    }

    req.user.parentId = parent._id;
    req.user.isActive = true; // Activate the child account
    await req.user.save();

    res.json({ 
      success: true,
      message: "Successfully linked to parent/teacher",
      parent: {
        username: parent.username,
        uniqueId: parent.uniqueId,
        role: parent.role
      }
    });
  } catch (error) {
    console.error("Link parent error:", error);
    res.status(500).json({ 
      success: false,
      message: "Server error" 
    });
  }
});

// @route   PUT /api/users/:id/accessibility
// @desc    Update child's accessibility settings
// @access  Private (Parent/Teacher only)
router.put(
  "/:id/accessibility",
  [
    auth,
    requireRole(["parent", "teacher"]),
    body("highContrast")
      .optional()
      .isBoolean()
      .withMessage("High contrast must be a boolean"),
    body("fontSize")
      .optional()
      .isIn(["small", "medium", "large"])
      .withMessage("Invalid font size"),
    body("audioEnabled")
      .optional()
      .isBoolean()
      .withMessage("Audio enabled must be a boolean"),
    body("backgroundMusic")
      .optional()
      .isBoolean()
      .withMessage("Background music must be a boolean"),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const user = await User.findOne({
        _id: req.params.id,
        parentId: req.user._id,
        isActive: true,
      });

      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      const { highContrast, fontSize, audioEnabled, backgroundMusic } = req.body;

      if (highContrast !== undefined) user.profile.accessibility.highContrast = highContrast;
      if (fontSize !== undefined) user.profile.accessibility.fontSize = fontSize;
      if (audioEnabled !== undefined) user.profile.accessibility.audioEnabled = audioEnabled;
      if (backgroundMusic !== undefined) user.profile.accessibility.backgroundMusic = backgroundMusic;

      await user.save();

      res.json({
        message: "Accessibility settings updated successfully",
        user: user.getPublicProfile(),
      });
    } catch (error) {
      console.error("Update accessibility error:", error);
      res.status(500).json({ message: "Server error" });
    }
  }
);

module.exports = router;
