// Comandos del chat propio ("yo -> yo"): /pedidos, /pedido <n>, /cerrar <n>,
// /descartar <n> y /ayuda. Devuelve el texto de respuesta (o null si el
// mensaje no es un comando), así se puede testear sin WhatsApp.
const store = require('./store');

const HELP_TEXT = [
    '🤖 Comandos de pedidos:',
    '/pedidos - cuántos pedidos activos hay',
    '/pedido <n> - detalle de un pedido',
    '/cerrar <n> - cerrar un pedido',
    '/descartar <n> - descartar un pedido (cancelado o abandonado)'
].join('\n');

function formatAge(ms) {
    const minutes = Math.max(0, Math.floor(ms / 60000));
    if (minutes < 60) return `${minutes} min`;
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    return rest ? `${hours} h ${rest} min` : `${hours} h`;
}

function shortText(text, max = 40) {
    const value = String(text || '').replace(/\s+/g, ' ').trim();
    if (!value) return 'sin texto';
    return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

function formatList(now) {
    const open = store.listOpen();
    if (!open.length) return '📋 No hay pedidos activos.';

    const lines = [`📋 Pedidos activos: ${open.length}`];
    open.forEach((order, index) => {
        const who = order.pushName || order.contactInfo || 'sin nombre';
        lines.push(
            `${index + 1}) #${order.id} · ${who} · hace ${formatAge(now - order.lastActivityAt)} · "${shortText(order.lastMessage)}"`
        );
    });
    return lines.join('\n');
}

function formatDetail(order, now) {
    if (!order) return '⚠️ No existe ese pedido.';
    const lines = [
        `🧾 Pedido #${order.id}`,
        `Estado: ${order.status}`,
        `Cliente: ${order.pushName || order.contactInfo || 'sin nombre'}`,
        `Abierto: hace ${formatAge(now - order.openedAt)}`,
        `Última actividad: hace ${formatAge(now - order.lastActivityAt)}`,
        `Mensajes: ${order.messageCount}`,
        `Último: "${shortText(order.lastMessage, 80)}"`
    ];
    if (order.closedAt) lines.push(`Cerrado: hace ${formatAge(now - order.closedAt)}`);
    return lines.join('\n');
}

function execute(text, now = Date.now()) {
    const trimmed = String(text || '').trim();
    if (!trimmed.startsWith('/')) return null;

    const [command, argument] = trimmed.slice(1).split(/\s+/);
    switch ((command || '').toLowerCase()) {
        case 'pedidos':
            return formatList(now);

        case 'pedido': {
            if (!argument) return '⚠️ Uso: /pedido <n>';
            return formatDetail(store.getById(argument), now);
        }

        case 'cerrar': {
            if (!argument) return '⚠️ Uso: /cerrar <n>';
            const closed = store.closeOrder(argument, 'closed', now);
            return closed ? `✅ Pedido #${closed.id} cerrado.` : `⚠️ No existe el pedido #${argument} o ya está cerrado.`;
        }

        case 'descartar': {
            if (!argument) return '⚠️ Uso: /descartar <n>';
            const discarded = store.closeOrder(argument, 'discarded', now);
            return discarded ? `🗑️ Pedido #${discarded.id} descartado.` : `⚠️ No existe el pedido #${argument} o ya está cerrado.`;
        }

        case 'ayuda':
        case 'help':
            return HELP_TEXT;

        default:
            return `❓ Comando no reconocido: /${command}\n\n${HELP_TEXT}`;
    }
}

module.exports = { execute, formatList, formatDetail, formatAge, shortText, HELP_TEXT };
