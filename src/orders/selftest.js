// Test aislado del módulo de pedidos: no necesita WhatsApp ni el bot corriendo.
// Correr con: node src/orders/selftest.js
process.env.LOG_LEVEL = 'ERROR';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const tmpFile = path.join(os.tmpdir(), `orders-selftest-${process.pid}.json`);
process.env.ORDERS_STORE_FILE = tmpFile;

const detection = require('./detection');
const store = require('./store');
const commands = require('./commands');

let checks = 0;
function check(condition, label) {
    assert.ok(condition, label);
    checks++;
    console.log(`PASS ${label}`);
}

// 1) Abre pedido con mensajes reales de los logs
const orderMessages = [
    'Hola q precio el 1/4?',
    '1/2 kilo',
    'Hola mandame helado americana , banana split,chocolate bombon',
    'Hola buenas noches, quería pedir un 1/2 kg',
    'Te puedo pedir un kilo',
    'Un kilo de helado',
    'Haces envios??',
    'Me llevas un 1/4'
];
orderMessages.forEach((text) => check(detection.isOrderStart(text), `abre pedido: ${text}`));

// 2) No abre con charla normal
const chatMessages = ['Gracias', 'Ok no ay problema', 'Dale', 'Hola q tal', 'Estoy yendo', 'Jajjaj'];
chatMessages.forEach((text) => check(!detection.isOrderStart(text), `no abre pedido: ${text}`));

// 3) Cierre (mismo trigger que la despedida automática)
['ahí va', 'ahi va el deli', 'Ahi salió', 'ahí sale'].forEach((text) =>
    check(detection.isOrderClose(text), `cierra pedido: ${text}`)
);
['hola', 'gracias', 'dale', 'ahí está'].forEach((text) =>
    check(!detection.isOrderClose(text), `no cierra pedido: ${text}`)
);

// 4) Store: alta, no duplicado, actividad y persistencia
const first = store.openOrder({ chatId: '111@lid', pushName: 'María', contactInfo: '111', text: 'quiero 1 kg', now: 1000 });
check(store.listOpen().length === 1, 'abre un pedido');
const repeated = store.openOrder({ chatId: '111@lid', pushName: 'María', contactInfo: '111', text: 'otro', now: 2000 });
check(repeated.id === first.id, 'no duplica pedido en el mismo chat');
store.touchOrder(first, { text: 'dale 2 kg', now: 3000 });
check(first.lastActivityAt === 3000 && first.messageCount === 2, 'actualiza actividad');
const saved = JSON.parse(fs.readFileSync(tmpFile, 'utf8'));
check(saved.orders.length === 1 && saved.orders[0].id === first.id, 'persiste en disco');

// 5) Comandos
const second = store.openOrder({ chatId: '222@lid', pushName: 'Juan', contactInfo: '222', text: 'un kilo', now: 4000 });
check(commands.execute('/pedidos', 5000).includes('Pedidos activos: 2'), '/pedidos cuenta activos');
check(commands.execute(`/pedido ${second.id}`, 5000).includes('Juan'), '/pedido muestra detalle');
check(commands.execute(`/cerrar ${second.id}`, 5000).includes('cerrado'), '/cerrar cierra');
check(store.listOpen().length === 1, 'queda 1 pedido activo');
check(commands.execute('hola', 5000) === null, 'texto normal no es comando');
check(commands.execute('/ayuda', 5000).includes('/pedidos'), '/ayuda lista comandos');

fs.rmSync(tmpFile, { force: true });
console.log(`\n${checks} checks OK`);
