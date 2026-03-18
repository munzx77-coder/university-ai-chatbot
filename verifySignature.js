const crypto = require('crypto');
const logger = require('./logger');

const APP_SECRET = process.env.FB_APP_SECRET;

/**
 * Verifies the X-Hub-Signature-256 header sent by Facebook
 * Ensures the payload is authentically from Meta.
 */
const verifySignature = (req, res, buf) => {
    const signature = req.headers['x-hub-signature-256'];

    if (!signature) {
        logger.error('No X-Hub-Signature-256 found on request');
        throw new Error('No signature found');
    }

    if (!APP_SECRET) {
        logger.error('FB_APP_SECRET is not defined. Cannot verify signature.');
        throw new Error('Missing APP Secret');
    }

    const elements = signature.split('=');
    const signatureHash = elements[1];

    const expectedHash = crypto
        .createHmac('sha256', APP_SECRET)
        .update(buf)
        .digest('hex');

    if (signatureHash !== expectedHash) {
        logger.error('Signature validation failed');
        throw new Error('Invalid signature');
    }
    
    // Valid signature, proceed
};

module.exports = verifySignature;
