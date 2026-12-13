// Configuración de la gestión de pedidos (módulo src/orders).
//
// Las keywords se sacaron de los mensajes reales de los logs del bot:
// "quiero 1 kg", "te pido medio kilo", "cuánto el 1/4?", "me pasás los
// sabores y precio", "mandame helado de banana split", "haces envíos?", etc.
// Los textos se normalizan (minúsculas, sin acentos) antes de comparar.

module.exports = {
    // Un mensaje abre un pedido si suma al menos este puntaje.
    // Señal fuerte = 2 puntos, señal media = 1 punto.
    START_THRESHOLD: 2,

    // Señales que por sí solas alcanzan para abrir un pedido.
    STRONG_PATTERNS: [
        /\b(quiero|queria|quisiera)\b/,
        /\b(pido|pedir|pedido|pedidos)\b/,
        /\b(precio|precios)\b/,
        /\b(cuanto|cuantos|cuanta)\b/,
        /\b(helado|helados)\b/,
        /\b(sabores?|gustos?)\b/,
        /\b(kg|kilos?|kilogramos?)\b/,
        /\b(medio kilo|un cuarto|1\/4|1\/2)\b/,
        /\b(mandas?|mandame|pasas?|pasame|me llevas|llevas)\b/,
        /\b(envios?|delivery)\b/,
        /\b(disponibles?|stock)\b/
    ],

    // Señales que refuerzan (productos, cantidades, formas de pago).
    MEDIUM_PATTERNS: [
        /\b(granizado|dulce de leche|bombon|banana split|frutilla|chocolate|limon|oreo|flan|cielo|americana|tramontana|kinder|durazno|crema)\b/,
        /\b(cucurucho|tarro|unidades?|bochas?)\b/,
        /\b(tenes|tienen|hay)\b/,
        /\b(efectivo|transferencia|alias|debito|mercado pago|tarjeta)\b/,
        /(\$|ars)\s*\d/,
        /\b\d+\s*(kg|kilos?|unidades?)\b/
    ],

    // Mensajes del dueño que cierran el pedido del chat.
    // Es el mismo trigger que la despedida automática (src/handlers/outgoing.js):
    // /ah[ií]\s+(va( el deli)?|sali[oó]|sale)/i
    CLOSE_PATTERNS: [
        /\bahi\s+(va|sale|salio)\b/
    ],

    // Alerta si un pedido abierto lleva este tiempo sin actividad (una sola vez
    // por período de silencio; si hay actividad nueva, se vuelve a armar).
    ALERT_AFTER_MS: 30 * 60 * 1000,
    ALERT_CHECK_INTERVAL_MS: 60 * 1000,

    // Los pedidos cerrados/descartados se purgan después de esto.
    CLOSED_RETENTION_MS: 7 * 24 * 60 * 60 * 1000
};
