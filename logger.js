const morgan = require('morgan');

// Using Morgan for HTTP request logging
// We can customize the format depending on needs
const requestLogger = morgan(':method :url :status :res[content-length] - :response-time ms');

// Simple custom logger function to log specific actions with timestamps
const info = (message, meta = {}) => {
    console.log(`[INFO] [${new Date().toISOString()}] ${message}`, meta);
};

const error = (message, errorObj) => {
    console.error(`[ERROR] [${new Date().toISOString()}] ${message}`, errorObj);
};

// Log AI decisions specifically
const aiInteraction = (prompt, response, durationMs) => {
    console.log(`[AI_LOG] [${new Date().toISOString()}] Response generated in ${durationMs}ms`);
    // NOTE: Prompt and Response might be huge, so logging them directly might overload logs in production. 
    // Usually logged to a file or monitoring system.
};

module.exports = {
    requestLogger,
    info,
    error,
    aiInteraction
};
