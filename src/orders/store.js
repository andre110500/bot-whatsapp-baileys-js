// Persistencia de pedidos en runtime-data/orders.json (escritura atómica).
// Misma idea que src/conversation: estado en un JSON simple, sin dependencias.
const fs = require('fs');
const path = require('path');
const logger = require('../../logger');
const { CLOSED_RETENTION_MS } = require('../../config/orders');

const log = logger.child('orders');

// ORDERS_STORE_FILE permite apuntar a otro archivo (tests / entornos).
const STORE_FILE = process.env.ORDERS_STORE_FILE
    ? path.resolve(process.env.ORDERS_STORE_FILE)
    : path.join(__dirname, '..', '..', 'runtime-data', 'orders.json');

let data = { nextId: 1, orders: [] };
let loaded = false;

function load() {
    if (loaded) return;
    loaded = true;
    try {
        if (!fs.existsSync(STORE_FILE)) return;
        const parsed = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8'));
        if (parsed && Array.isArray(parsed.orders)) {
            data = { nextId: Number(parsed.nextId) || 1, orders: parsed.orders };
        }
    } catch (error) {
        log.error('orders_state_load_error', { error: error.message });
    }
}

function save() {
    try {
        fs.mkdirSync(path.dirname(STORE_FILE), { recursive: true });
        const temporaryFile = `${STORE_FILE}.tmp`;
        fs.writeFileSync(temporaryFile, JSON.stringify(data, null, 2), 'utf8');
        fs.renameSync(temporaryFile, STORE_FILE);
    } catch (error) {
        log.error('orders_state_save_error', { error: error.message });
    }
}

// Descarta pedidos cerrados viejos para que el archivo no crezca sin límite.
function prune(now) {
    const cutoff = now - CLOSED_RETENTION_MS;
    data.orders = data.orders.filter(
        (order) => order.status === 'open' || (order.closedAt || 0) >= cutoff
    );
}

function getOpenByChat(chatId) {
    load();
    return data.orders.find((order) => order.status === 'open' && order.chatId === chatId) || null;
}

function openOrder({ chatId, pushName, contactInfo, text, now }) {
    load();
    const existing = getOpenByChat(chatId);
    if (existing) return existing;

    const order = {
        id: data.nextId++,
        chatId,
        pushName: pushName || null,
        contactInfo: contactInfo || null,
        status: 'open', // open | closed | discarded
        openedAt: now,
        lastActivityAt: now,
        alertedAt: null,
        lastMessage: text || null,
        messageCount: 1,
        closedAt: null
    };

    data.orders.push(order);
    prune(now);
    save();
    return order;
}

function touchOrder(order, { text, now }) {
    if (!order) return order;
    order.lastActivityAt = now;
    order.alertedAt = null;
    order.messageCount = (order.messageCount || 0) + 1;
    if (text) order.lastMessage = text;
    save();
    return order;
}

function closeOrder(id, status = 'closed', now = Date.now()) {
    load();
    const order = data.orders.find((item) => item.id === Number(id));
    if (!order || order.status !== 'open') return null;

    order.status = status;
    order.closedAt = now;
    save();
    return order;
}

function markAlerted(order, now) {
    if (!order) return;
    order.alertedAt = now;
    save();
}

function listOpen() {
    load();
    return data.orders
        .filter((order) => order.status === 'open')
        .sort((a, b) => a.openedAt - b.openedAt);
}

function getById(id) {
    load();
    return data.orders.find((order) => order.id === Number(id)) || null;
}

module.exports = {
    STORE_FILE,
    openOrder,
    touchOrder,
    closeOrder,
    markAlerted,
    getOpenByChat,
    listOpen,
    getById,
    save
};
