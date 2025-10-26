const express = require("express");
const jwt = require("jsonwebtoken");
const { body, validationResult } = require("express-validator");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const { auth } = require("../middleware/auth");

const router = express.Router();

/* ------------------------------------
   🔐 JWT Token Generator
------------------------------------ */
const generateToken = (userId) => {
  try {
    return jwt.sign({ userId }, process.env.JWT_SECRET || "fallback_secret", {
      expiresIn: "7d",
    });
  } catch (error) {
    console.error("❌ Token generation error:", error);
    throw error;
  }
};

/* ------------------------------------
   🧩 Input Validations
------------------------------------ */
const registerValidation = [
  body("username")
    .trim()
    .isLength({ min: 3, max: 20 })
    .withMessage("Username must be between 3 and 20 characters")
    .matches(/^[a-zA-Z0-9_]+$/)
    .withMessage("Username can only contain letters, numbers, and underscores"),
  body("email")
    .trim()
    .isEmail()
    .withMessage("Please provide a valid email")
    .normalizeEmail(),
  body("password")
    .isLength({ min: 6 })
    .withMessage("Password must be at least 6 characters long"),
  body("role")
    .optional()
    .isIn(["child", "parent", "teacher"])
    .withMessage("Invalid role"),
  body("parentId").optional().isMongoId().withMessage("Invalid parent ID"),
];

const loginValidation = [
  body("email")
    .trim()
    .isEmail()
    .withMessage("Please provide a valid email")
    .normalizeEmail(),
  body("password").notEmpty().withMessage("Password is required"),
  body("parentTeacherId")
    .optional()
    .custom((value, { req }) => {
      // This will be validated later based on user role
      return true;
    }),
];

const activationValidation = [
  body("userId").notEmpty().isMongoId().withMessage("Valid userId is required"),
];

/* ------------------------------------
   🧾 Register
------------------------------------ */
router.post("/register", registerValidation, async (req, res) => {
  try {
    console.log("🟢 Registration attempt received");
    console.log("Request body:", JSON.stringify({
      ...req.body,
      password: "[REDACTED]",
    }));

    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      console.log("⚠️ Validation errors:", errors.array());
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: errors.array(),
      });
    }

    const { username, email, password, role = "child", parentId } = req.body;
    const normalizedEmail = email.toLowerCase();
    const normalizedUsername = username.toLowerCase();

    // Check existing email
    const existingEmail = await User.findOne({ email: normalizedEmail });
    if (existingEmail) {
      return res
        .status(400)
        .json({ success: false, message: "Email already registered" });
    }

    // Check existing username
    const existingUsername = await User.findOne({
      username: normalizedUsername,
    });
    if (existingUsername) {
      return res
        .status(400)
        .json({ success: false, message: "Username already taken" });
    }

    // Validate parentId for child accounts
    if (role === "child" && parentId) {
      const parent = await User.findById(parentId);
      if (!parent || !["parent", "teacher"].includes(parent.role)) {
        return res
          .status(400)
          .json({ success: false, message: "Invalid parent or teacher ID" });
      }
    }

    // Create user (password will be hashed by User model pre-save hook)
    const user = new User({
      username: normalizedUsername,
      email: normalizedEmail,
      password: password, // Will be hashed by pre-save hook
      role,
      parentId: role === "child" ? parentId : undefined,
      isActive: role !== "child",
    });

    await user.save();
    console.log("✅ User saved successfully:", user._id);

    const token = generateToken(user._id);

    res.status(201).json({
      success: true,
      message:
        role === "child"
          ? "Account created. Please link with parent/teacher to activate."
          : "User registered successfully",
      token,
      user: user.getPublicProfile(),
    });
  } catch (error) {
    console.error("❌ Registration error:", error);
    res.status(500).json({
      success: false,
      message: "Server error during registration",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
});

/* ------------------------------------
   🔐 Login (Updated with child parentTeacherId)
------------------------------------ */
router.post("/login", loginValidation, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: errors.array(),
      });
    }

    const { email, password, parentTeacherId } = req.body;
    const normalizedEmail = email.toLowerCase();

    console.log("🟡 Login attempt:", { email: normalizedEmail });

    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      console.log("❌ No user found with email:", normalizedEmail);
      return res
        .status(400)
        .json({ success: false, message: "Invalid email or password" });
    }

    // Compare password
    const isMatch = await bcrypt.compare(password, user.password);
    console.log("🔍 Password comparison:", {
      userId: user._id,
      passwordEntered: password,
      storedHashStart: user.password.substring(0, 7),
      isMatch,
      passwordLength: password.length,
      storedPasswordLength: user.password.length,
    });

    if (!isMatch) {
      console.log("❌ Incorrect password for user:", normalizedEmail);
      return res
        .status(400)
        .json({ success: false, message: "Invalid email or password" });
    }

    // Additional checks for child users
    if (user.role === "child") {
      // parentTeacherId must be provided
      if (!parentTeacherId) {
        return res.status(400).json({
          success: false,
          message: "Parent or teacher ID is required for child login",
        });
      }

      // Look up parent/teacher by uniqueId first, then by _id
      let parent = await User.findOne({ uniqueId: parentTeacherId });
      if (!parent) {
        parent = await User.findById(parentTeacherId);
      }
      
      if (!parent || !["parent", "teacher"].includes(parent.role)) {
        return res.status(400).json({
          success: false,
          message: "Invalid parent or teacher ID provided",
        });
      }

      // Link child to parent/teacher if not linked yet
      if (!user.parentId) {
        user.parentId = parent._id;
        user.isActive = true; // Activate child account
        await user.save();
      } else {
        // Verify linked parent/teacher matches provided ID
        if (user.parentId.toString() !== parent._id.toString()) {
          return res.status(403).json({
            success: false,
            message: "Child account not linked with this parent/teacher",
          });
        }
      }
    } else if (user.role === "parent" || user.role === "teacher") {
      // For parent/teacher roles, parentTeacherId should be empty or not provided
      // This is the normal login flow for non-child users
      console.log("✅ Parent/Teacher login successful for:", normalizedEmail);
    }

    // Handle inactive account
    if (!user.isActive) {
      console.log("⚠️ Inactive user attempted login:", normalizedEmail);
      return res.status(403).json({
        success: false,
        message: "Account is not active. Please verify with parent/teacher.",
        requiresActivation: true,
        userId: user._id,
      });
    }

    // Generate new token
    const token = generateToken(user._id);
    user.lastLoginAt = new Date();
    await user.save();

    res.json({
      success: true,
      message: "Login successful",
      token,
      user: user.getPublicProfile(),
    });
  } catch (error) {
    console.error("❌ Login error:", error);
    res.status(500).json({
      success: false,
      message: "Server error during login",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
});

/* ------------------------------------
   🧩 Activate Child Account
------------------------------------ */
router.post(
  "/activate-account",
  auth,
  activationValidation,
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: "Validation failed",
          errors: errors.array(),
        });
      }

      if (!["parent", "teacher"].includes(req.user.role)) {
        return res
          .status(403)
          .json({
            success: false,
            message: "Only parents/teachers can activate accounts",
          });
      }

      const { userId } = req.body;
      const child = await User.findById(userId);
      if (!child)
        return res
          .status(404)
          .json({ success: false, message: "User not found" });
      if (child.role !== "child")
        return res
          .status(400)
          .json({
            success: false,
            message: "Only child accounts can be activated",
          });

      child.isActive = true;
      if (!child.parentId) child.parentId = req.user._id;
      await child.save();

      res.json({
        success: true,
        message: "Account activated successfully",
        user: child.getPublicProfile(),
      });
    } catch (error) {
      console.error("❌ Account activation error:", error);
      res
        .status(500)
        .json({
          success: false,
          message: "Server error during activation",
          error: error.message,
        });
    }
  }
);

/* ------------------------------------
   💤 Fetch Inactive Accounts
------------------------------------ */
router.get("/inactive-accounts", auth, async (req, res) => {
  try {
    if (!["parent", "teacher"].includes(req.user.role)) {
      return res
        .status(403)
        .json({ success: false, message: "Unauthorized access" });
    }

    let pending;
    if (req.user.role === "parent") {
      pending = await User.find({
        parentId: req.user._id,
        role: "child",
        isActive: false,
      }).select("-password");
    } else {
      pending = await User.find({ role: "child", isActive: false }).select(
        "-password"
      );
    }

    res.json({ success: true, users: pending });
  } catch (error) {
    console.error("❌ Fetch inactive accounts error:", error);
    res
      .status(500)
      .json({ success: false, message: "Server error", error: error.message });
  }
});

/* ------------------------------------
   👤 Get Current User
------------------------------------ */
router.get("/me", auth, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user)
      return res
        .status(404)
        .json({ success: false, message: "User not found" });
    res.json({ success: true, user: user.getPublicProfile() });
  } catch (error) {
    console.error("❌ Get user error:", error);
    res
      .status(500)
      .json({ success: false, message: "Server error", error: error.message });
  }
});

/* ------------------------------------
   🆔 Get Unique ID for Parents/Teachers
------------------------------------ */
router.get("/unique-id", auth, async (req, res) => {
  try {
    if (!["parent", "teacher"].includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "Only parents and teachers have unique IDs",
      });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    res.json({
      success: true,
      uniqueId: user.uniqueId,
      role: user.role,
      username: user.username,
    });
  } catch (error) {
    console.error("❌ Get unique ID error:", error);
    res
      .status(500)
      .json({ success: false, message: "Server error", error: error.message });
  }
});

/* ------------------------------------
   🔄 Refresh Token
------------------------------------ */
router.post("/refresh", auth, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user || !user.isActive) {
      return res
        .status(401)
        .json({ success: false, message: "User not found or inactive" });
    }
    const token = generateToken(user._id);
    res.json({ success: true, token });
  } catch (error) {
    console.error("❌ Token refresh error:", error);
    res
      .status(500)
      .json({ success: false, message: "Server error", error: error.message });
  }
});

module.exports = router;
