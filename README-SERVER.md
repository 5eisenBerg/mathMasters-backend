# Multiplication Learning App

A comprehensive MERN stack application designed to help autistic children learn multiplication tables through interactive and accessible learning experiences.

## 🌟 Features

### For Children
- **Interactive Learning**: Multiple quiz types (multiple choice, drag & drop, fill in the blank, audio quizzes)
- **Progress Tracking**: Visual progress indicators and achievement badges
- **Accessibility Options**: High contrast mode, adjustable font sizes, audio support
- **Gamification**: Star rewards, streaks, and unlockable themes/mascots
- **Parent/Teacher Linking**: Safe account linking with parental oversight

### For Parents & Teachers
- **Dashboard**: Monitor child progress and performance analytics
- **Account Management**: Activate child accounts and manage accessibility settings
- **Progress Reports**: Detailed analytics and performance trends
- **Child Management**: Link multiple children to parent/teacher accounts

### Technical Features
- **Secure Authentication**: JWT-based authentication with role-based access control
- **Responsive Design**: Mobile-first design with Tailwind CSS
- **Real-time Updates**: Live progress tracking and instant feedback
- **Data Persistence**: MongoDB for reliable data storage
- **API Security**: Rate limiting, CORS protection, and input validation

## 🚀 Quick Start

### Prerequisites
- Node.js (v14 or higher)
- MongoDB (v4.4 or higher)
- npm or yarn

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd multiplication-learning-app
   ```

2. **Run the setup script**
   ```bash
   npm run setup
   ```
   This will:
   - Install all dependencies
   - Create environment configuration
   - Initialize the database
   - Set up multiplication tables

3. **Start the application**
   ```bash
   # Start the server (in one terminal)
   npm run dev
   
   # Start the client (in another terminal)
   npm run client
   ```

4. **Access the application**
   - Open http://localhost:3000 in your browser
   - Server runs on http://localhost:5000

## 📁 Project Structure

```
multiplication-learning-app/
├── client/                 # React frontend
│   ├── src/
│   │   ├── components/    # Reusable UI components
│   │   ├── contexts/      # React contexts (Auth, Accessibility)
│   │   ├── pages/         # Page components
│   │   └── utils/         # Utility functions
├── models/                # MongoDB models
├── routes/                # Express routes
├── middleware/            # Custom middleware
├── scripts/              # Database initialization scripts
└── server.js             # Express server
```

## 🔧 Configuration

### Environment Variables

Create a `.env` file in the root directory:

```env
NODE_ENV=development
PORT=5000
MONGODB_URI=mongodb://localhost:27017/multiplication-learning
JWT_SECRET=your_secure_jwt_secret_here
CLIENT_URL=http://localhost:3000
REACT_APP_API_URL=http://localhost:5000
```

### Database Setup

The application automatically initializes multiplication tables (1-12) with:
- Correct multiplication facts
- Difficulty levels (easy, medium, hard)
- Multiple variations for practice

## 🎯 User Roles

### Child (Student)
- Learn multiplication tables through interactive quizzes
- Track personal progress and earn rewards
- Access accessibility features
- Requires parent/teacher activation

### Parent
- Monitor child progress and performance
- Activate child accounts
- Manage accessibility settings
- View detailed analytics

### Teacher
- Manage multiple children
- Access comprehensive analytics
- Initialize database tables
- Monitor class performance

## 🔐 Authentication Flow

1. **Registration**: Users register with role selection
2. **Child Activation**: Child accounts require parent/teacher activation
3. **Login**: JWT token-based authentication
4. **Role-based Access**: Different features based on user role

## 📊 API Endpoints

### Authentication
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `GET /api/auth/me` - Get current user
- `POST /api/auth/activate-account` - Activate child account

### Tables
- `GET /api/tables` - Get all multiplication tables
- `GET /api/tables/:number` - Get specific table
- `GET /api/tables/:number/facts` - Get table facts

### Quiz
- `POST /api/quiz/submit` - Submit quiz results
- `GET /api/quiz/generate` - Generate quiz questions
- `GET /api/quiz/results` - Get quiz results
- `GET /api/quiz/stats` - Get quiz statistics

### Progress
- `GET /api/progress` - Get user progress
- `GET /api/progress/:tableNumber` - Get table progress
- `GET /api/progress/analytics` - Get detailed analytics

## 🛠️ Development

### Available Scripts

```bash
npm run dev          # Start server in development mode
npm run client       # Start React client
npm run build        # Build for production
npm run init-db      # Initialize database
npm run setup        # Complete setup process
```

### Code Structure

- **Frontend**: React with TypeScript, Tailwind CSS
- **Backend**: Node.js with Express
- **Database**: MongoDB with Mongoose
- **Authentication**: JWT tokens
- **Validation**: Express-validator

## 🔒 Security Features

- **Password Hashing**: bcryptjs for secure password storage
- **JWT Tokens**: Secure authentication tokens
- **Rate Limiting**: API rate limiting to prevent abuse
- **Input Validation**: Comprehensive input validation
- **CORS Protection**: Configured CORS policies
- **Helmet**: Security headers

## 🎨 Accessibility Features

- **High Contrast Mode**: Better visibility for users with visual impairments
- **Font Size Options**: Small, medium, large font sizes
- **Audio Support**: Audio-enabled quizzes and feedback
- **Keyboard Navigation**: Full keyboard accessibility
- **Screen Reader Support**: ARIA labels and semantic HTML

## 📱 Responsive Design

- Mobile-first approach
- Tablet and desktop optimized
- Touch-friendly interface
- Adaptive layouts

## 🚀 Deployment

### Heroku Deployment

1. Create a Heroku app
2. Set environment variables
3. Deploy using Git

```bash
git push heroku main
```

### Environment Variables for Production

```env
NODE_ENV=production
MONGODB_URI=your_production_mongodb_uri
JWT_SECRET=your_secure_production_jwt_secret
CLIENT_URL=https://your-app.herokuapp.com
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🆘 Support

For support and questions:
- Create an issue in the repository
- Contact the development team

## 🔄 Updates

### Recent Changes
- Fixed authentication flow for child users
- Improved error handling and validation
- Enhanced security middleware
- Added comprehensive setup script
- Fixed database initialization logic

### Planned Features
- Advanced analytics dashboard
- Custom quiz creation
- Multi-language support
- Offline mode support
- Advanced accessibility features

---

**Built with ❤️ for autistic children and their families**