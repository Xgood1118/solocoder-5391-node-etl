const fs = require('fs');
const path = require('path');
const BaseLoader = require('./base');

class JsonFileLoader extends BaseLoader {
  constructor(config) {
    super(config);
    this.records = [];
  }

  async write(records) {
    this.records.push(...records);
  }

  async flush() {
    const dir = path.dirname(this.config.path);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(this.config.path, JSON.stringify(this.records, null, 2));
  }
}

module.exports = JsonFileLoader;
