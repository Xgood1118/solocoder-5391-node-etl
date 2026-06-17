const http = require('http');
const https = require('https');
const BaseLoader = require('./base');

class HttpLoader extends BaseLoader {
  constructor(config) {
    super(config);
    this.url = config.url;
    this.method = config.method || 'POST';
    this.headers = config.headers || {};
    this.batchSize = config.batchSize || 50;
    this.successCount = 0;
    this.failureCount = 0;
  }

  async write(records) {
    for (let i = 0; i < records.length; i += this.batchSize) {
      const batch = records.slice(i, i + this.batchSize);
      await this._sendBatch(batch);
    }
  }

  async flush() {}

  _sendBatch(batch) {
    return new Promise((resolve, reject) => {
      const parsedUrl = new URL(this.url);
      const mod = parsedUrl.protocol === 'https:' ? https : http;

      const body = JSON.stringify(batch);

      const options = {
        hostname: parsedUrl.hostname,
        port: parsedUrl.port,
        path: parsedUrl.pathname + parsedUrl.search,
        method: this.method,
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body),
          ...this.headers,
        },
      };

      const req = mod.request(options, (res) => {
        let data = '';
        res.on('data', (chunk) => { data += chunk; });
        res.on('end', () => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            this.successCount++;
            resolve();
          } else {
            this.failureCount++;
            reject(new Error(`HTTP ${res.statusCode}: ${data}`));
          }
        });
      });

      req.on('error', (err) => {
        this.failureCount++;
        reject(err);
      });

      req.write(body);
      req.end();
    });
  }
}

module.exports = HttpLoader;
