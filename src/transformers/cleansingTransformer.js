const BaseTransformer = require('./base');
const { parseDate } = require('../utils/dateParser');
const { parseNumber } = require('../utils/numberParser');

class CleansingTransformer extends BaseTransformer {
  constructor(config) {
    super(config);
    this.rules = config.rules;
  }

  async transform(record) {
    for (const [field, operations] of Object.entries(this.rules)) {
      for (const op of operations) {
        record[field] = this._applyOperation(record[field], op);
      }
    }
    return record;
  }

  _applyOperation(value, operation) {
    switch (operation) {
      case 'trim':
        return typeof value === 'string' ? value.trim() : value;
      case 'lowercase':
        return typeof value === 'string' ? value.toLowerCase() : value;
      case 'uppercase':
        return typeof value === 'string' ? value.toUpperCase() : value;
      case 'nullToEmpty':
        return value == null ? '' : value;
      case 'emptyToNull':
        return value === '' ? null : value;
      case 'stripWhitespace':
        return typeof value === 'string' ? value.replace(/\s+/g, '') : value;
      case 'parseDate':
        return parseDate(value);
      case 'parseNumber':
        return parseNumber(value);
      default:
        return value;
    }
  }
}

module.exports = CleansingTransformer;
