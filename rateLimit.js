const rateLimit = require('express-rate-limit');

// Protect webhook from being spammed (DDoS protection layer)
const webhookRateLimiter = rateLimit({
    windowMs: 1 * 60 * 1000, // 1 minute window
    max: 100, // limit each IP to 100 requests per windowMs
    message: 'Too many requests sent to the webhook, please try again after a minute',
    standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
    legacyHeaders: false, // Disable the `X-RateLimit-*` headers
});

module.exports = webhookRateLimiter;
