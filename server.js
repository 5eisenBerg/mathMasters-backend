const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const path = require("path");
require("dotenv").config();

const app = express();
app.set("trust proxy", 1); // Trust first proxy if behind one

// ==========================
// 🔒 Security Middleware
// ==========================
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
}));

app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:3000",
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// ==========================
// ⚙️ Rate Limiting
// ==========================
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  standardHeaders: true,
  legacyHeaders: false,
});
app.use(limiter);

// ==========================
// 🧩 Body Parsing
// ==========================
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

// ==========================
// 🗄️ MongoDB Connection
// ==========================
mongoose
  .connect(
    process.env.MONGODB_URI ||
      "mongodb+srv://Heisenberg:Saymyname%407@mathmasters.ow3oocu.mongodb.net/multiplication-learning?retryWrites=true&w=majority",
    {
      useNewUrlParser: true,
      useUnifiedTopology: true,
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    }
  )
  .then(() => {
    console.log("✅ MongoDB connected successfully");
    console.log("📊 Database ready for operations");
  })
  .catch((err) => {
    console.error("❌ MongoDB connection error:", err);
    process.exit(1);
  });

// Handle MongoDB connection events
mongoose.connection.on('connected', () => {
  console.log('🔗 Mongoose connected to MongoDB Atlas');
});

mongoose.connection.on('error', (err) => {
  console.error('❌ Mongoose connection error:', err);
});

mongoose.connection.on('disconnected', () => {
  console.log('⚠️ Mongoose disconnected from MongoDB');
});

// ==========================
// 🛣️ Routes
// ==========================
app.use("/api/auth", require("./routes/auth"));
app.use("/api/users", require("./routes/users"));
app.use("/api/tables", require("./routes/tables"));
app.use("/api/quiz", require("./routes/quiz"));
app.use("/api/progress", require("./routes/progress"));

// ==========================
// ⚠️ Error Handling Middleware (must come after routes)
// ==========================
app.use((err, req, res, next) => {
  console.error("❌ Error occurred:", err);
  console.error("Error stack:", err.stack);
  
  // Handle specific error types
  if (err.name === 'ValidationError') {
    return res.status(400).json({ 
      success: false,
      message: "Validation error", 
      errors: Object.values(err.errors).map(e => e.message) 
    });
  }
  
  if (err.name === 'CastError') {
    return res.status(400).json({ 
      success: false,
      message: "Invalid ID format" 
    });
  }
  
  if (err.code === 11000) {
    return res.status(400).json({ 
      success: false,
      message: "Duplicate field value" 
    });
  }
  
  res.status(500).json({ 
    success: false,
    message: process.env.NODE_ENV === 'production' ? "Something went wrong!" : err.message 
  });
});

// ==========================
// 🚫 404 Handler for API routes
// ==========================
app.use("/api/*", (req, res) => {
  res.status(404).json({ success: false, message: "API route not found" });
});

// ==========================
// 🌐 Serve React Build (Production)
// ==========================
if (process.env.NODE_ENV === "production") {
  app.use(express.static(path.join(__dirname, "..", "client", "build")));

  // Serve index.html on all unmatched routes for React Router
  app.get("*", (req, res) => {
    res.sendFile(path.resolve(__dirname, "..", "client", "build", "index.html"));
  });
}

// ==========================
// 🚀 Server Startup with Auto Port Fallback
// ==========================
const PORT = parseInt(process.env.PORT, 10) || 5000;

const startServer = (port) => {
  const server = app.listen(port, () => {
    console.log(`✅ Server running on port ${port}`);
  });

  server.on("error", (err) => {
    if (err.code === "EADDRINUSE") {
      const newPort = port + 1;
      console.warn(`⚠️ Port ${port} is in use. Retrying on port ${newPort}...`);
      startServer(newPort);
    } else {
      console.error("❌ Server startup error:", err);
    }
  });
};

startServer(PORT);
