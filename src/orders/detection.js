// Detección de inicio/cierre de pedidos por keywords (ver config/orders.js).
const {
    STRONG_PATTERNS,
    MEDIUM_PATTERNS,
    CLOSE_PATTERNS,
    START_THRESHOLD
} = require('../../config/orders');

// Minúsculas, sin acentos y con espacios colapsados: las listas de keywords
// se escriben sobre este texto normalizado.
function normalize(text) {
    return String(text || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
}

function scoreMessage(text) {
    const normalized = normalize(text);
    if (!normalized) return 0;

    let score = 0;
    for (const pattern of STRONG_PATTERNS) {
        if (pattern.test(normalized)) score += 2;
    }
    for (const pattern of MEDIUM_PATTERNS) {
        if (pattern.test(normalized)) score += 1;
    }
    return score;
}

function isOrderStart(text) {
    return scoreMessage(text) >= START_THRESHOLD;
}

function isOrderClose(text) {
    const normalized = normalize(text);
    if (!normalized) return false;
    return CLOSE_PATTERNS.some((pattern) => pattern.test(normalized));
}

module.exports = { normalize, scoreMessage, isOrderStart, isOrderClose };
