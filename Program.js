const mongoose = require('mongoose');

const ProgramSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true
    },
    requiredScore: {
        type: Number,
        required: true
    },
    fees: {
        type: Number,
        required: true
    },
    description: {
        type: String,
        trim: true
    },
    tags: {
        type: [String],
        default: []
    }
}, { timestamps: true });

// Create a text index on name, description, and tags to enable semantic-like fuzzy search using $text
ProgramSchema.index({ name: 'text', description: 'text', tags: 'text' });

module.exports = mongoose.model('Program', ProgramSchema);
