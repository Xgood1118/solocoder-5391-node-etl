const fs = require('fs');
const { parse } = require('csv-parse');
const { BaseExtractor } = require('./base');

class CsvExtractor extends BaseExtractor {
  constructor(config) {
    super(config);
    this.path = config.path;
    this.encoding = config.encoding || 'utf-8';
    this.delimiter = config.delimiter || ',';
    this.quote = config.quote || '"';
    this.headers = config.headers || null;
    this.watermark = config.watermark || null;
  }

  async *read() {
    const parserOptions = {
      delimiter: this.delimiter,
      quote: this.quote,
      relax_column_count: true,
      skip_empty_lines: true,
      bom: true,
    };

    if (this.headers) {
      parserOptions.columns = this.headers;
    } else {
      parserOptions.columns = true;
    }

    const stream = fs.createReadStream(this.path, { encoding: this.encoding });
    const parser = stream.pipe(parse(parserOptions));

    for await (const record of parser) {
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

module.exports = { CsvExtractor };
