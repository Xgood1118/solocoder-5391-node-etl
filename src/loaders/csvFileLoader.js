const fs = require('fs');
const path = require('path');
const { stringify } = require('csv-stringify');
const BaseLoader = require('./base');

class CsvFileLoader extends BaseLoader {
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

    if (this.records.length === 0) {
      fs.writeFileSync(this.config.path, '');
      return;
    }

    const headers = Object.keys(this.records[0]);

    return new Promise((resolve, reject) => {
      stringify(this.records, { header: true, columns: headers }, (err, output) => {
        if (err) return reject(err);
        fs.writeFileSync(this.config.path, output);
        resolve();
      });
    });
  }
}

module.exports = CsvFileLoader;
