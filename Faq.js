const mongoose = require('mongoose');

const FaqSchema = new mongoose.Schema({
    question: {
        type: String,
        required: true,
        unique: true,
        trim: true
    },
    answer: {
        type: String,
        required: true,
        trim: true
    },
    tags: {
        type: [String],
        default: []
    }
}, { timestamps: true });

// Create a text index on question and tags to enable similarity matching
FaqSchema.index({ question: 'text', tags: 'text' });

module.exports = mongoose.model('Faq', FaqSchema);
