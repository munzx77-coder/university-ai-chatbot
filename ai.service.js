const axios = require('axios');
const logger = require('../middlewares/logger');

const OLLAMA_URL = process.env.OLLAMA_API_URL || 'http://localhost:11434/api/generate';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'mistral'; // Switched to mistral or keep llama3 based on environment

const SYSTEM_PROMPT = `
أنت مساعد رسمي لكلية صدر العراق.
- اعتمد بشكل أساسي ومطلق على "المعلومات المؤكدة للإجابة" إذا وجدت، وقم بصياغتها بشكل ودّي واحترافي.
- استخدم "سياق إضافي" فقط إذا لزم الأمر.
- لا تخمن أبداً ولا تضف معلومات غير موجودة في النص المرفق.
- إذا لم تجد الإجابة بشكل واضح ومباشر في السياق، قل حرفياً: "عذراً، يرجى مراجعة إدارة الكلية للحصول على معلومات أدق."
- أجب بشكل مختصر جداً، واضح، وبلهجة احترافية.
`;

/**
 * Call the local Ollama AI to generate a response safely.
 * @param {string} userMessage The actual question from the user
 * @param {string} context Knowledge base context fetched from RAG
 * @param {Array} history Array of previous messages [{role, content}]
 * @returns {Promise<string>} Text response
 */
const askLocalAI = async (userMessage, context = '', history = []) => {
    const startTime = Date.now();
    
    // Format history
    let historyText = '';
    if (history.length > 0) {
        historyText = "المحادثات السابقة:\n" + history.map(h => `${h.role === 'user' ? 'الطالب' : 'الجامعة'}: ${h.content}`).join('\n') + "\n\n";
    }

    // Combining prompt + Context + History
    const prompt = `
سياق المعلومات:
${context || 'لا يوجد سياق محدد حالياً.'}

${historyText}سؤال المستخدم الحالي: 
${userMessage}
`;

    try {
        // We set a strict timeout to ensure the bot doesn't hang
        const response = await axios.post(OLLAMA_URL, {
            model: OLLAMA_MODEL,
            prompt: prompt,
            system: SYSTEM_PROMPT,
            stream: false
        }, { timeout: 15000 }); // 15-second timeout

        const responseText = response.data.response;
        const duration = Date.now() - startTime;
        
        logger.aiInteraction(prompt, responseText, duration);
        
        return responseText.trim();
    } catch (error) {
        logger.error('Error connecting to Ollama Local AI:', error.message);
        // Fallback gracefully 
        return "عذراً، النظام يواجه ضغطاً حالياً. يرجى المحاولة في وقت لاحق أو مراجعة القسم المختص في الجامعة.";
    }
};

module.exports = {
    askLocalAI
};
