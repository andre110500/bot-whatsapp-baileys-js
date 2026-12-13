// Gestión de pedidos por chat: detecta inicio/cierre, avisa si quedan sin
// actividad y responde comandos en el chat propio ("yo -> yo").
//
// Módulo aislado: no toca la lógica del bot. Se engancha con bindSocket(sock)
// desde src/baileys/index.js y escucha los mismos eventos de Baileys.
const state = require('../../state');
const clock = require('../../clock');
const logger = require('../../logger');
const {
    getMessageBody,
    getMessageType,
    getMessageTimestampSeconds,
    OLD_MESSAGE_MAX_AGE_MS
} = require('../utils/messages');
const { ALERT_AFTER_MS, ALERT_CHECK_INTERVAL_MS } = require('../../config/orders');
const detection = require('./detection');
const store = require('./store');
const commands = require('./commands');

const log = logger.child('orders');

let alertTimer = null;

function bareJid(jid) {
    return String(jid || '').split('@')[0].split(':')[0];
}

function isGroupOrStatus(chatId) {
    return !chatId || chatId.endsWith('@g.us') || chatId === 'status@broadcast';
}

// Chat "yo -> yo": puede venir por número (PN) o por LID según el dispositivo.
function isSelfChat(chatId) {
    const me = state.sock && state.sock.user;
    if (!me) return false;
    if (bareJid(chatId) === bareJid(me.id)) return true;
    return !!(me.lid && bareJid(chatId) === bareJid(me.lid));
}

// Destino de avisos y respuestas: el propio número, sin sufijo de dispositivo
// (mismo criterio que usa el order-relay).
function selfJid() {
    const me = state.sock && state.sock.user;
    if (!me || !me.id) return null;
    const [user, domain] = me.id.split('@');
    return `${user.split(':')[0]}@${domain}`;
}

async function sendToSelf(text) {
    const jid = selfJid();
    if (!jid || !state.sock) return;
    await state.sock.sendMessage(jid, { text });
}

// Al reconectar, Baileys puede entregar mensajes viejos del historial.
function isOldMessage(message) {
    const timestampSec = getMessageTimestampSeconds(message.messageTimestamp);
    if (!Number.isFinite(timestampSec)) return false;
    return clock.nowMs() - timestampSec * 1000 > OLD_MESSAGE_MAX_AGE_MS;
}

async function handleMessage(message) {
    const chatId = message && message.key && message.key.remoteJid;
    if (!chatId || isGroupOrStatus(chatId)) return;
    if (isOldMessage(message)) return;

    const body = getMessageBody(message) || '';
    const type = getMessageType(message);
    const now = clock.nowMs();
    const fromMe = !!(message.key && message.key.fromMe);

    // Comandos en el chat propio: /pedidos, /cerrar, etc.
    if (isSelfChat(chatId)) {
        if (fromMe && body.trim().startsWith('/')) {
            const reply = commands.execute(body, now);
            if (reply) await sendToSelf(reply);
        }
        return;
    }

    const order = store.getOpenByChat(chatId);
    if (order) {
        if (fromMe && detection.isOrderClose(body)) {
            store.closeOrder(order.id, 'closed', now);
            log.info('order_closed_by_message', { orderId: order.id, chatId });
        } else {
            store.touchOrder(order, { text: body || `[${type}]`, now });
        }
        return;
    }

    if (fromMe) return;
    if (!detection.isOrderStart(body)) return;

    const opened = store.openOrder({
        chatId,
        pushName: message.pushName || null,
        contactInfo: bareJid(chatId),
        text: body,
        now
    });
    log.info('order_opened', { orderId: opened.id, chatId, score: detection.scoreMessage(body) });
}

// Aviso único por período de silencio: si llega actividad nueva, alertedAt se
// resetea y vuelve a avisar a los 30 min.
async function checkAlerts() {
    const now = clock.nowMs();
    for (const order of store.listOpen()) {
        if (order.alertedAt) continue;
        if (now - order.lastActivityAt < ALERT_AFTER_MS) continue;

        store.markAlerted(order, now);
        try {
            await sendToSelf(
                `⏰ Pedido #${order.id} (${order.pushName || order.contactInfo || 'sin nombre'}) sin actividad hace 30 min.\n` +
                `Último mensaje: "${order.lastMessage || ''}"\n` +
                `Usá /cerrar ${order.id} o /descartar ${order.id}.`
            );
        } catch (error) {
            log.warn('order_alert_send_error', { error: error.message });
        }
    }
}

function startAlerts() {
    if (alertTimer) return;
    alertTimer = setInterval(() => {
        checkAlerts().catch((error) => log.warn('order_alert_error', { error: error.message }));
    }, ALERT_CHECK_INTERVAL_MS);
    if (alertTimer.unref) alertTimer.unref();
}

// Único punto de enganche con el bot: se llama desde bindSocketEvents.
function bindSocket(sock) {
    if (!sock) return;
    sock.ev.on('messages.upsert', ({ messages }) => {
        for (const message of messages || []) {
            handleMessage(message).catch((error) => log.warn('order_message_error', { error: error.message }));
        }
    });
    startAlerts();
}

module.exports = { bindSocket, handleMessage, checkAlerts, isSelfChat, isGroupOrStatus, selfJid };
