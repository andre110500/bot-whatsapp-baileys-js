// Recargo por transferencia: el valor se lee del env del bot
// (TRANSFER_SURCHARGE). No hay valores hardcodeados ni fallbacks.
function getTransferSurcharge() {
    return Number(process.env.TRANSFER_SURCHARGE);
}

function getTransferSurchargePercent() {
    return Math.round(getTransferSurcharge() * 100);
}

module.exports = { getTransferSurcharge, getTransferSurchargePercent };
