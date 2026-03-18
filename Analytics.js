const mongoose = require('mongoose');

const AnalyticsSchema = new mongoose.Schema({
    facebookId: { type: String, required: true },
    userMessage: { type: String, required: true },
    botResponse: { type: String, required: true },
    source: { type: String, enum: ['RULE', 'AI', 'FALLBACK'], required: true },
    responseTimeMs: { type: Number, required: true }
}, { timestamps: true });

module.exports = mongoose.model('Analytics', AnalyticsSchema);
