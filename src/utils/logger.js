const fs = require('fs');
const path = require('path');

function createLogger(pipelineName, runId) {
  const logDir = path.join('logs', pipelineName);
  fs.mkdirSync(logDir, { recursive: true });
  const logFile = path.join(logDir, `${runId}.log`);

  function write(level, message, meta = {}) {
    const entry = {
      timestamp: new Date().toISOString(),
      level,
      pipelineName,
      runId,
      message,
      ...meta,
    };
    const line = JSON.stringify(entry) + '\n';
    fs.appendFileSync(logFile, line, 'utf8');
    const consoleFn = level === 'error' ? console.error : level === 'warn' ? console.warn : console.info;
    consoleFn(line.trim());
  }

  return {
    info(message, meta) { write('info', message, meta); },
    warn(message, meta) { write('warn', message, meta); },
    error(message, meta) { write('error', message, meta); },
  };
}

module.exports = { createLogger };
