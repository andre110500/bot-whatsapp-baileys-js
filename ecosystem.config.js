const fs = require('fs');
const path = require('path');

// Node 20 a nivel proyecto (devDependency node-win-x64). PM2 lo usa como
// intérprete para que Baileys (que exige Node 20+) corra con la versión
// correcta aunque el Node global sea 18. En plataformas donde no existe el
// binario local (ej. servidor Linux) se cae a `node` global.
const localNode = path.join(
  __dirname,
  'node_modules',
  'node-win-x64',
  'bin',
  process.platform === 'win32' ? 'node.exe' : 'node',
);

module.exports = {
  apps: [
    {
      name: 'whatsapp-bot-baileys',
      script: path.join(__dirname, 'index.js'),
      cwd: __dirname,
      interpreter: fs.existsSync(localNode) ? localNode : 'node',
      exec_mode: 'fork',
      autorestart: true,
      max_restarts: 10,
      restart_delay: 3000,
      // Watchdog "de mantenimiento": la conexión de Baileys puede quedar muda
      // (proceso vivo, socket sin recibir mensajes) sin emitir desconexión, y
      // PM2 no puede detectar eso. Un reinicio programado cada 6 horas renueva
      // la sesión y corta esos estados a medias.
      cron_restart: '0 */6 * * *',
      // Da hasta 10s para que el aviso de apagado salga por Telegram antes
      // de que PM2 lo mate con SIGKILL (default 1.6s, muy corto).
      kill_timeout: 10000,
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
    },
    {
      name: 'whatsapp-bot-logs-ui',
      script: path.join(__dirname, 'logs-viewer', 'server.js'),
      cwd: __dirname,
      interpreter: fs.existsSync(localNode) ? localNode : 'node',
      exec_mode: 'fork',
      autorestart: true,
      max_restarts: 10,
      restart_delay: 3000,
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      env: {
        LOGS_UI_HOST: process.env.LOGS_UI_HOST || '127.0.0.1',
        LOGS_UI_PORT: process.env.LOGS_UI_PORT || '9888',
      },
    },
    {
      name: 'whatsapp-bot-apagado-monitor',
      script: path.join(__dirname, 'monitor.js'),
      cwd: __dirname,
      interpreter: fs.existsSync(localNode) ? localNode : 'node',
      exec_mode: 'fork',
      autorestart: true,
      max_restarts: 10,
      restart_delay: 3000,
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
    },
    {
      name: 'whatsapp-bot-telegram-control',
      script: path.join(__dirname, 'src', 'telegram-control', 'run.js'),
      cwd: __dirname,
      interpreter: fs.existsSync(localNode) ? localNode : 'node',
      exec_mode: 'fork',
      autorestart: true,
      max_restarts: 10,
      restart_delay: 3000,
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
    },
  ],
};
