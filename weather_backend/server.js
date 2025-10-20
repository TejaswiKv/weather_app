const express = require('express');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const path = require('path');

const app = express();
const PORT = 3000;

// Middleware
app.use(cors());
app.use(express.json());

// SQLite Database Setup
const dbPath = path.join(__dirname, 'weather.db');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('❌ Error opening database:', err.message);
  } else {
    console.log('✅ Connected to SQLite database');
  }
});

// Create users table
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`, (err) => {
    if (err) {
      console.error('❌ Error creating users table:', err.message);
    } else {
      console.log('✅ Users table ready');
    }
  });

  // Create weather_searches table (optional - for search history)
  db.run(`CREATE TABLE IF NOT EXISTS weather_searches (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    city TEXT NOT NULL,
    temperature INTEGER,
    description TEXT,
    searched_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users (id)
  )`, (err) => {
    if (err) {
      console.error('❌ Error creating weather_searches table:', err.message);
    } else {
      console.log('✅ Weather searches table ready');
    }
  });
});

// Test route
app.get('/', (req, res) => {
  res.json({ 
    message: 'Weather Backend with SQLite Database!',
    database: 'SQLite',
    status: 'Running'
  });
});

// Get all users (for testing)
app.get('/api/users', (req, res) => {
  db.all("SELECT id, name, email, created_at FROM users", (err, rows) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    res.json({ users: rows });
  });
});

// User Registration
app.post('/api/register', async (req, res) => {
  try {
    const { email, password, name } = req.body;

    // Validation
    if (!email || !password || !name) {
      return res.status(400).json({
        success: false,
        message: 'All fields are required'
      });
    }

    // Check if user already exists
    db.get("SELECT * FROM users WHERE email = ?", [email], async (err, row) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({
          success: false,
          message: 'Database error'
        });
      }
      
      if (row) {
        return res.status(400).json({
          success: false,
          message: 'User already exists with this email'
        });
      }

      // Hash password
      const hashedPassword = await bcrypt.hash(password, 10);
      
      // Insert new user
      db.run(
        "INSERT INTO users (name, email, password) VALUES (?, ?, ?)", 
        [name, email, hashedPassword], 
        function(err) {
          if (err) {
            console.error('Insert error:', err);
            return res.status(500).json({
              success: false,
              message: 'Registration failed'
            });
          }
          
          console.log('✅ New user registered:', email);
          res.status(201).json({ 
            success: true, 
            message: 'User registered successfully',
            user: { 
              id: this.lastID, 
              email: email, 
              name: name 
            }
          });
        }
      );
    });

  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Login
app.post('/api/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    // Validation
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required'
      });
    }

    db.get("SELECT * FROM users WHERE email = ?", [email], async (err, row) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({
          success: false,
          message: 'Database error'
        });
      }
      
      if (!row) {
        return res.status(401).json({
          success: false,
          message: 'Invalid email or password'
        });
      }

      // Check password
      const isPasswordValid = await bcrypt.compare(password, row.password);
      if (!isPasswordValid) {
        return res.status(401).json({
          success: false,
          message: 'Invalid email or password'
        });
      }

      console.log('✅ User logged in:', email);
      res.json({ 
        success: true, 
        message: 'Login successful',
        user: { 
          id: row.id, 
          email: row.email, 
          name: row.name 
        }
      });
    });

  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Save weather search (optional)
app.post('/api/weather-search', (req, res) => {
  const { userId, city, temperature, description } = req.body;
  
  db.run(
    "INSERT INTO weather_searches (user_id, city, temperature, description) VALUES (?, ?, ?, ?)",
    [userId, city, temperature, description],
    function(err) {
      if (err) {
        console.error('Error saving search:', err);
        return res.status(500).json({ success: false, message: 'Failed to save search' });
      }
      res.json({ success: true, message: 'Search saved' });
    }
  );
});

// Get user's search history
app.get('/api/weather-history/:userId', (req, res) => {
  const userId = req.params.userId;
  
  db.all(
    "SELECT city, temperature, description, searched_at FROM weather_searches WHERE user_id = ? ORDER BY searched_at DESC LIMIT 10",
    [userId],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      res.json({ searches: rows });
    }
  );
});

// Weather endpoint
app.get('/api/weather/:city', async (req, res) => {
  try {
    let city = req.params.city;
    
    if (!city) {
      return res.status(400).json({ 
        error: 'City name is required' 
      });
    }

    // Clean the city name
    city = city.split(',')[0].trim();

    console.log('🌤 Fetching weather for:', city);
    
    // Generate realistic mock weather data
    const weatherDescriptions = ['Sunny', 'Partly Cloudy', 'Clear', 'Haze', 'Cloudy', 'Light Rain'];
    const randomDesc = weatherDescriptions[Math.floor(Math.random() * weatherDescriptions.length)];
    
    const mockWeatherData = {
      city: city.charAt(0).toUpperCase() + city.slice(1),
      country: 'IN',
      temperature: Math.floor(Math.random() * 15) + 25, // 25-40°C
      feels_like: Math.floor(Math.random() * 15) + 28,
      description: randomDesc,
      humidity: Math.floor(Math.random() * 30) + 50, // 50-80%
      windSpeed: (Math.random() * 5 + 2).toFixed(1), // 2-7 m/s
      pressure: Math.floor(Math.random() * 100) + 1000, // 1000-1100 hPa
      icon: '01d'
    };

    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 800));
    
    console.log('✅ Weather data for:', city, '-', mockWeatherData.temperature + '°C', mockWeatherData.description);
    res.json(mockWeatherData);

  } catch (error) {
    console.error('❌ Weather error:', error);
    res.status(500).json({ 
      error: 'Weather service temporarily unavailable. Please try again.'
    });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`🗄️  SQLite Database: weather.db`);
  console.log(`👤 User registration & login enabled`);
  console.log(`📍 Try registering new users!`);
  console.log(`📊 Database file: ${dbPath}`);
});

// Close database connection when app stops
process.on('SIGINT', () => {
  db.close((err) => {
    if (err) {
      console.error('Error closing database:', err.message);
    } else {
      console.log('Database connection closed');
    }
    process.exit(0);
  });
});