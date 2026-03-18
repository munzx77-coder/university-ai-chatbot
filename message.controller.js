const { sendMessage } = require('../services/facebook.service');
const { searchKnowledgeBase, detectIntent } = require('../services/rag.service');
const { askLocalAI } = require('../services/ai.service');
const User = require('../database/models/User');
const Analytics = require('../database/models/Analytics');
const logger = require('../middlewares/logger');
const NodeCache = require('node-cache');
const crypto = require('crypto');

// Memory Cache: Store frequent answers to save AI processing time
// TTL is 10 minutes (600 seconds)
const responseCache = new NodeCache({ stdTTL: 600, checkperiod: 120 });

// Helper to log analytics
const logAnalytics = async (facebookId, userMessage, botResponse, source, startTime) => {
    try {
        const responseTimeMs = Date.now() - startTime;
        await Analytics.create({
            facebookId,
            userMessage,
            botResponse,
            source,
            responseTimeMs
        });
    } catch (err) {
        logger.error('Failed to log analytics:', err);
    }
};

/**
 * Handles incoming messages from Facebook Messenger
 */
const handleIncomingMessage = async (senderId, messageText) => {
    const startTime = Date.now();
    try {
        logger.info(`Received message from ${senderId}: ${messageText}`);

        // 1. State Tracking (Find or Initialize User)
        let user = await User.findOne({ facebookId: senderId });
        if (!user) {
            user = new User({ facebookId: senderId, lastState: 'NONE', conversationHistory: [] });
            await user.save();
        }

        // Example flow 1: State-based conversation overrides general queries
        if (user.lastState === 'REGISTERING') {
            const botReply = "عظيم! يرجى إرسال معدلك من فضلك لنرى ما هي الأقسام المتاحة لك.";
            await sendMessage(senderId, botReply);
            user.lastState = 'WAITING_FOR_SCORE';
            await user.save();
            await logAnalytics(senderId, messageText, botReply, 'RULE', startTime);
            return;
        }

        if (user.lastState === 'WAITING_FOR_SCORE') {
            const score = parseInt(messageText, 10);
            if (!isNaN(score)) {
                user.lastState = 'NONE';
                await user.save();
                
                let botReply = '';
                if (score >= 85) {
                    botReply = `معدلك رائع! يمكنك التقديم على "هندسة حاسبات". هل أرسل لك التفاصيل؟`;
                } else {
                    botReply = `هناك أقسام متعددة تناسبك، مثل "إدارة أعمال".`;
                }
                await sendMessage(senderId, botReply);
                await logAnalytics(senderId, messageText, botReply, 'RULE', startTime);
                return;
            }
        }

        // Example flow 2: Trigger state change based on keywords
        if (messageText.includes("تسجيل") || messageText.includes("اريد اسجل")) {
            user.lastState = 'REGISTERING';
            await user.save();
            const botReply = "أهلاً بك في قسم التسجيل. هل تريد معلومات عن الأقسام أو تريد البدء باحتساب معدلك للقبول؟ (اكتب 'معدلي' أو 'اقسام')";
            await sendMessage(senderId, botReply);
            await logAnalytics(senderId, messageText, botReply, 'RULE', startTime);
            return;
        }

        // --- Core Flow: Smart Decision Engine (Intent + RAG + LLM) ---
        // 1. Detect Intent first
        const intent = detectIntent(messageText);
        logger.info(`Detected Intent: ${intent}`);

        // 2. Search KB with intent context
        logger.info(`Searching facts in KB for: ${messageText}`);
        const ragResult = await searchKnowledgeBase(messageText, intent);
        const context = ragResult.context;
        const deterministicData = ragResult.deterministicData;

        logger.info(`Proceeding to AI with context and history...`);
        // We pass the last 5 messages as history to keep the context window optimal
        const recentHistory = user.conversationHistory.slice(-5);
        
        // --- HYBRID RESPONSE BUILDER ---
        // Instead of asking AI to build everything from scratch, if we have deterministic data, 
        // we feed it to AI just to format it nicely in conversation tone, heavily reducing hallucinations.
        
        let finalPromptContext = context;
        if (deterministicData.length > 0) {
            let pureFacts = deterministicData.map(d => d.data).join('\n');
            finalPromptContext = `المعلومات المؤكدة للإجابة:\n${pureFacts}\n\nسياق إضافي:\n${context}`;
            logger.info("Using Structured Hybrid Data for AI prompt.");
        }

        // Use cache exclusively for the AI generation part based on prompt
        const cacheHash = crypto.createHash('md5').update(messageText + finalPromptContext + JSON.stringify(recentHistory)).digest("hex");
        let aiResponse = responseCache.get(cacheHash);
        
        if (aiResponse) {
            logger.info("Serving response from AI Cache");
            await logAnalytics(senderId, messageText, aiResponse, 'AI_CACHE', startTime);
        } else {
            aiResponse = await askLocalAI(messageText, finalPromptContext, recentHistory);
            responseCache.set(cacheHash, aiResponse);
            await logAnalytics(senderId, messageText, aiResponse, 'AI_HYBRID', startTime);
        }

        await sendMessage(senderId, aiResponse);

        // Update User Conversation History
        user.conversationHistory.push({ role: 'user', content: messageText });
        user.conversationHistory.push({ role: 'assistant', content: aiResponse });
        
        // Keep only last 10 messages max in DB to prevent bloating document size
        if (user.conversationHistory.length > 10) {
            user.conversationHistory = user.conversationHistory.slice(-10);
        }
        await user.save();

    } catch (error) {
        logger.error(`Error handling message for ${senderId}:`, error);
        const fallbackMsg = "عذراً، أواجه مشكلة تقنية حالياً في تلقي رسالتك، يرجى المحاولة بعد قليل.";
        await sendMessage(senderId, fallbackMsg);
        await logAnalytics(senderId, messageText, fallbackMsg, 'FALLBACK', startTime);
    }
};

module.exports = {
    handleIncomingMessage
};
