require('dotenv').config();
const express = require('express');
const connectDB = require('./database/connection');
const logger = require('./middlewares/logger');
const rateLimiter = require('./middlewares/rateLimit');
const verifySignature = require('./middlewares/verifySignature');
const errorHandler = require('./middlewares/errorHandler');
const webhookRoutes = require('./routes/webhook.routes');

const app = express();
const PORT = process.env.PORT || 3000;

// Connect to MongoDB
connectDB();

// Middlewares
// Facebook requires raw body to verify the signature
app.use(express.json({ verify: verifySignature })); 
app.use(logger.requestLogger); // Log incoming requests
app.use('/webhook', rateLimiter); // Apply rate limiting to webhook routes

// Routes
app.use('/webhook', webhookRoutes);

// Global Error Handler (must be the last middleware)
app.use(errorHandler);

app.listen(PORT, () => {
    logger.info(`Server is running on port ${PORT}`);
});
