const { CsvExtractor } = require('./csvExtractor');
const { JsonExtractor } = require('./jsonExtractor');

function createExtractor(config) {
  switch (config.type) {
    case 'csv':
      return new CsvExtractor(config);
    case 'json':
      return new JsonExtractor(config);
    default:
      throw new Error(`Unknown extractor type: ${config.type}`);
  }
}

module.exports = { createExtractor };
