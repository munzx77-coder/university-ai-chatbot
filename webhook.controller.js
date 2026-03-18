const { handleIncomingMessage } = require('./message.controller');
const logger = require('../middlewares/logger');

// Facebook verification token
const VERIFY_TOKEN = process.env.FB_VERIFY_TOKEN;

/**
 * Validates webhook subscription request from Facebook
 * GET /webhook
 */
const verifyWebhook = (req, res) => {
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];

    if (mode && token) {
        if (mode === 'subscribe' && token === VERIFY_TOKEN) {
            logger.info('Facebook Webhook Verified.');
            res.status(200).send(challenge);
        } else {
            res.sendStatus(403);
        }
    } else {
        res.sendStatus(400);
    }
};

/**
 * Handles incoming events from Facebook Webhook
 * POST /webhook
 */
const receiveMessage = async (req, res) => {
    try {
        const body = req.body;

        // Check if event is from a page subscription
        if (body.object === 'page') {
            // Acknowledge receipt first to prevent timeout logic from FB
            res.status(200).send('EVENT_RECEIVED');

            // Iterate over each entry
            for (let entry of body.entry) {
                // Iterate over each messaging event
                const webhookEvent = entry.messaging[0];

                // If user sends a text message
                if (webhookEvent.message && webhookEvent.message.text) {
                    const senderId = webhookEvent.sender.id;
                    const messageText = webhookEvent.message.text;

                    // Asynchronous processing (not blocking the 200 OK)
                    await handleIncomingMessage(senderId, messageText);
                }
            }
        } else {
            res.sendStatus(404);
        }
    } catch (error) {
        // Since we already sent 200, we simply log it here or catch inside
        logger.error('Error in Webhook POST controller:', error);
    }
};

module.exports = {
    verifyWebhook,
    receiveMessage
};
