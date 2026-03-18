const logger = require('./logger');

// Global Error Handling Middleware
const errorHandler = (err, req, res, next) => {
    logger.error(`Unhanded Error in route ${req.originalUrl}:`, err);

    // Fallback response for gracefully degraded UI
    res.status(500).json({
        success: false,
        message: 'Internal Server Error. Please try again later.'
    });
};

module.exports = errorHandler;
