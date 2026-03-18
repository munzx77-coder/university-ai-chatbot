const mongoose = require('mongoose');

// Supported states: NONE, ASKING_PROGRAM, REGISTERING
const UserSchema = new mongoose.Schema({
    facebookId: {
        type: String,
        required: true,
        unique: true
    },
    lastState: {
        type: String,
        default: 'NONE'
    },
    contextData: {
        type: Object, // Specific payload context (e.g. tracking what program they are looking at)
        default: {}
    },
    conversationHistory: {
        type: Array, // Expected: [{ role: 'user' | 'assistant', content: String }]
        default: []
    }
}, { timestamps: true });

module.exports = mongoose.model('User', UserSchema);
