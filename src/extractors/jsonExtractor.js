const fs = require('fs');
const { BaseExtractor } = require('./base');

class JsonExtractor extends BaseExtractor {
  constructor(config) {
    super(config);
    this.path = config.path;
    this.encoding = config.encoding || 'utf-8';
    this.jsonPath = config.jsonPath || null;
    this.watermark = config.watermark || null;
  }

  _resolvePath(data, path) {
    const parts = path.split('.');
    let current = data;
    for (const part of parts) {
      if (current == null) return null;
      current = current[part];
    }
    return current;
  }

  async *read() {
    const raw = await fs.promises.readFile(this.path, this.encoding);
    let data = JSON.parse(raw);

    if (this.jsonPath) {
      data = this._resolvePath(data, this.jsonPath);
    }

    if (!Array.isArray(data)) {
      throw new Error('Extracted data is not an array');
    }

    for (const record of data) {
      if (this.watermark) {
        const fieldValue = record[this.watermark.field];
        if (fieldValue == null || fieldValue <= this.watermark.value) {
          continue;
        }
      }
      yield record;
    }
  }

  async close() {}
}

module.exports = { JsonExtractor };
