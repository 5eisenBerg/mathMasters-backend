const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema(
  {
    uniqueId: {
      type: String,
      unique: true,
      sparse: true, // Allows null values but ensures uniqueness when present
    },
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      minlength: 3,
      maxlength: 20,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    password: {
      type: String,
      required: true,
      minlength: 6,
    },
    role: {
      type: String,
      enum: ["child", "parent", "teacher"],
      default: "child",
    },
    profile: {
      avatar: {
        type: String,
        default: "default-avatar.png",
      },
      favoriteColor: {
        type: String,
        default: "#4F46E5",
      },
      accessibility: {
        highContrast: {
          type: Boolean,
          default: false,
        },
        fontSize: {
          type: String,
          enum: ["small", "medium", "large"],
          default: "medium",
        },
        audioEnabled: {
          type: Boolean,
          default: true,
        },
        backgroundMusic: {
          type: Boolean,
          default: true,
        },
      },
    },
    progress: {
      currentStreak: {
        type: Number,
        default: 0,
      },
      longestStreak: {
        type: Number,
        default: 0,
      },
      totalStars: {
        type: Number,
        default: 0,
      },
      badges: [
        {
          type: String,
          enum: [
            "first_quiz",
            "streak_7",
            "streak_30",
            "perfect_score",
            "speed_demon",
            "persistent_learner",
          ],
        },
      ],
      unlockedThemes: [
        {
          type: String,
          default: "default",
        },
      ],
      unlockedMascots: [
        {
          type: String,
          default: "friendly-owl",
        },
      ],
    },
    parentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: function () {
        return this.role === "child" && this.isActive === true;
      },
    },
    isActive: {
      type: Boolean,
      default: function () {
        return this.role !== "child";
      },
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    verificationToken: {
      type: String,
      default: null,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Generate unique ID for parents and teachers
userSchema.methods.generateUniqueId = function() {
  const prefix = this.role === 'parent' ? 'P' : this.role === 'teacher' ? 'T' : '';
  const randomNum = Math.floor(100000 + Math.random() * 900000); // 6-digit number
  return `${prefix}${randomNum}`;
};

// Hash password before saving
userSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();

  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// Generate unique ID for parents and teachers before saving
userSchema.pre("save", async function (next) {
  if ((this.role === 'parent' || this.role === 'teacher') && !this.uniqueId) {
    let uniqueId;
    let isUnique = false;
    
    while (!isUnique) {
      uniqueId = this.generateUniqueId();
      const existingUser = await this.constructor.findOne({ uniqueId });
      if (!existingUser) {
        isUnique = true;
      }
    }
    
    this.uniqueId = uniqueId;
  }
  
  next();
});

// Compare password method
userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// Get public profile (without sensitive data)
userSchema.methods.getPublicProfile = function () {
  const userObject = this.toObject();
  delete userObject.password;
  delete userObject.verificationToken;
  return userObject;
};

// Method to activate child account
userSchema.methods.activateChildAccount = async function (parentId) {
  if (this.role !== "child") {
    throw new Error("Only child accounts can be activated with a parent");
  }

  this.parentId = parentId;
  this.isActive = true;
  this.isVerified = true;
  return this.save();
};

// Static method to find active users
userSchema.statics.findActiveUsers = function () {
  return this.find({ isActive: true });
};

module.exports = mongoose.model("User", userSchema);
