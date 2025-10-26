#!/usr/bin/env node

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

console.log('🚀 Setting up Multiplication Learning App...\n');

// Check if Node.js is installed
try {
  const nodeVersion = execSync('node --version', { encoding: 'utf8' }).trim();
  console.log(`✅ Node.js version: ${nodeVersion}`);
} catch (error) {
  console.error('❌ Node.js is not installed. Please install Node.js first.');
  process.exit(1);
}

// Check if MongoDB is running
try {
  execSync('mongosh --eval "db.runCommand({ping: 1})" --quiet', { encoding: 'utf8' });
  console.log('✅ MongoDB is running');
} catch (error) {
  console.warn('⚠️  MongoDB is not running. Please start MongoDB before running the app.');
}

// Install server dependencies
console.log('\n📦 Installing server dependencies...');
try {
  execSync('npm install', { stdio: 'inherit' });
  console.log('✅ Server dependencies installed');
} catch (error) {
  console.error('❌ Failed to install server dependencies');
  process.exit(1);
}

// Install client dependencies
console.log('\n📦 Installing client dependencies...');
try {
  execSync('cd client && npm install', { stdio: 'inherit' });
  console.log('✅ Client dependencies installed');
} catch (error) {
  console.error('❌ Failed to install client dependencies');
  process.exit(1);
}

// Create .env file if it doesn't exist
const envPath = path.join(__dirname, '.env');
if (!fs.existsSync(envPath)) {
  console.log('\n📝 Creating .env file...');
  const envContent = `NODE_ENV=development
PORT=5000
MONGODB_URI=mongodb://localhost:27017/multiplication-learning
JWT_SECRET=your_jwt_secret_key_here_make_it_strong_and_secure_change_this_in_production
CLIENT_URL=http://localhost:3000
REACT_APP_API_URL=http://localhost:5000`;
  
  fs.writeFileSync(envPath, envContent);
  console.log('✅ .env file created');
  console.log('⚠️  Please update the JWT_SECRET in .env file for production use');
} else {
  console.log('✅ .env file already exists');
}

// Initialize database
console.log('\n🗄️  Initializing database...');
try {
  execSync('npm run init-db', { stdio: 'inherit' });
  console.log('✅ Database initialized');
} catch (error) {
  console.error('❌ Failed to initialize database');
  console.log('You can run "npm run init-db" manually later');
}

console.log('\n🎉 Setup completed successfully!');
console.log('\n📋 Next steps:');
console.log('1. Update the JWT_SECRET in .env file');
console.log('2. Start the server: npm run dev');
console.log('3. Start the client: npm run client');
console.log('4. Open http://localhost:3000 in your browser');
console.log('\n🔧 Available scripts:');
console.log('- npm run dev: Start server in development mode');
console.log('- npm run client: Start React client');
console.log('- npm run build: Build for production');
console.log('- npm run init-db: Initialize database');
