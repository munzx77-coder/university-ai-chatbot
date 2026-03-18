const axios = require('axios');
const logger = require('../middlewares/logger');

const PAGE_ACCESS_TOKEN = process.env.FB_PAGE_ACCESS_TOKEN;

/**
 * Sends a message back to the user via Facebook Send API
 * @param {string} recipientId The sender's Facebook PSID
 * @param {string} text The message text to send
 */
const sendMessage = async (recipientId, text) => {
    try {
        const payload = {
            recipient: { id: recipientId },
            message: { text }
        };

        const response = await axios.post(
            `https://graph.facebook.com/v19.0/me/messages?access_token=${PAGE_ACCESS_TOKEN}`,
            payload,
            {
                headers: { 'Content-Type': 'application/json' }
            }
        );

        logger.info(`Message sent successfully to ${recipientId}`);
        return response.data;
    } catch (error) {
        logger.error(`Failed to send message to ${recipientId}:`, error.response ? error.response.data : error.message);
        throw error; // Let the caller handle the fallback
    }
};

module.exports = {
    sendMessage
};
