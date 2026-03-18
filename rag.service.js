const Faq = require('../database/models/Faq');
const Program = require('../database/models/Program');
const logger = require('../middlewares/logger');

/**
 * 1. Intent Classification
 * Prevents unnecessary RAG lookups if we know exactly what the user wants generically.
 */
const detectIntent = (text) => {
    const query = text.toLowerCase();
    if (query.includes("رسوم") || query.includes("قسط") || query.includes("تكلفة") || query.includes("فلوس") || query.includes("بكم")) return "fees";
    if (query.includes("معدل") || query.includes("قبول") || query.includes("درجة") || query.includes("شكد يقبل")) return "admission";
    if (query.includes("وين") || query.includes("موقع") || query.includes("مكان") || query.includes("عنوان")) return "location";
    if (query.includes("اريد اسجل") || query.includes("تقديم") || query.includes("شلون اقدم")) return "registration";
    return "general";
};

/**
 * 2. Scoring System for Ranking
 * Gives weight to exact name matches vs tag matches vs description matches.
 */
const scoreResult = (item, query) => {
    let score = 0;
    const q = query.toLowerCase();

    // Scoring for Programs
    if (item.name) {
        if (q.includes(item.name.toLowerCase())) score += 3;
        if (item.tags && item.tags.some(tag => q.includes(tag.toLowerCase()))) score += 2;
        if (item.description && item.description.toLowerCase().includes(q)) score += 1;
    } 
    // Scoring for FAQs
    else if (item.question) {
        if (q.includes(item.question.toLowerCase())) score += 3;
        if (item.tags && item.tags.some(tag => q.includes(tag.toLowerCase()))) score += 2;
        if (item.answer && item.answer.toLowerCase().includes(q)) score += 1;
    }

    // Default to the MongoDB $text textScore if available and no exact regex logic matches perfectly
    if (score === 0 && item._doc.score) {
        score = item._doc.score;
    }

    return score;
};

/**
 * 3. Smart Knowledge Base Search
 * Fetches, Scores, Sorts, and Limits Context.
 * @param {string} query The user's message/query
 * @param {string} intent The detected intent to potentially filter results
 * @returns {Promise<Object>} Object containing compiled context string and raw deterministic data
 */
const searchKnowledgeBase = async (query, intent) => {
    try {
        let results = [];

        // Fetch from DB using Text Index
        const faqResults = await Faq.find(
            { $text: { $search: query } },
            { score: { $meta: "textScore" } }
        ).limit(5);

        const programResults = await Program.find(
            { $text: { $search: query } },
            { score: { $meta: "textScore" } }
        ).limit(5);

        results = [...faqResults, ...programResults];

        // If no text index matches directly, fallback to regex search with tags
        if (results.length === 0) {
            const words = query.split(/\s+/).filter(w => w.length > 2);
            if (words.length > 0) {
                const regex = new RegExp(words.join('|'), 'i');
                const regexFaqs = await Faq.find({ 
                    $or: [ { question: { $regex: regex } }, { tags: { $in: [regex] } } ] 
                }).limit(5);
                
                const regexProgs = await Program.find({ 
                    $or: [ { name: { $regex: regex } }, { tags: { $in: [regex] } } ] 
                }).limit(5);

                results = [...regexFaqs, ...regexProgs];
            }
        }

        // Apply Scoring, Sort, and Limit to Top 2
        const topResults = results
            .map(item => ({ item, score: scoreResult(item, query) }))
            .filter(scoredObj => scoredObj.score > 0) // Only keep items with actual relevance
            .sort((a, b) => b.score - a.score)
            .slice(0, 2)
            .map(scoredObj => scoredObj.item);

        let contextChunks = [];
        let deterministicData = []; // Pure data format for Hybrid Responses

        topResults.forEach(item => {
            if (item.question) {
                contextChunks.push(`سؤال شائع: ${item.question} | إجابة: ${item.answer}`);
                deterministicData.push({ type: 'faq', data: item.answer });
            } else if (item.name) {
                // If intent is strictly specific, give strict data
                if (intent === 'fees') {
                    contextChunks.push(`تخصص: ${item.name} | الرسوم: ${item.fees}`);
                    deterministicData.push({ type: 'program', data: `تكلفة القسط لقسم ${item.name} هي ${item.fees} دينار عراقي.` });
                } else if (intent === 'admission') {
                    contextChunks.push(`تخصص: ${item.name} | المعدل المطلوب: ${item.requiredScore}`);
                    deterministicData.push({ type: 'program', data: `المعدل المطلوب للقبول في قسم ${item.name} هو ${item.requiredScore}.` });
                } else {
                    contextChunks.push(`تخصص: ${item.name} | المعدل المطلوب: ${item.requiredScore} | الرسوم: ${item.fees} | تفاصيل: ${item.description || "غير متوفر"}`);
                    deterministicData.push({ type: 'program', data: `قسم ${item.name}: المعدل المطلوب ${item.requiredScore} والرسوم ${item.fees}. الوصف: ${item.description}`});
                }
            }
        });

        const compiledContext = contextChunks.join('\n');
        logger.info(`RAG Found ${topResults.length} high-fidelity matches. Context Length: ${compiledContext.length}`);
        
        return { 
            context: compiledContext, 
            deterministicData: deterministicData 
        };

    } catch (error) {
        logger.error('Error querying RAG knowledge base:', error);
        return { context: "", deterministicData: [] };
    }
};

module.exports = {
    detectIntent,
    scoreResult,
    searchKnowledgeBase
};
