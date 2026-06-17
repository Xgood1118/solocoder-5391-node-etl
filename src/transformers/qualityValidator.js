const BaseTransformer = require('./base');

class QualityValidator extends BaseTransformer {
  constructor(config) {
    super(config);
    this.requiredFields = config.required_fields || [];
    this.uniqueFields = config.unique_fields || [];
    this.fieldTypes = config.field_types || {};
    this._seen = {};
    this._totalChecked = 0;
    this._passed = 0;
    this._failedByRequired = 0;
    this._failedByUnique = 0;
    this._failedByType = 0;
    this._deadLetters = [];
    for (const field of this.uniqueFields) {
      this._seen[field] = new Set();
    }
  }

  async transform(record) {
    this._totalChecked++;

    for (const field of this.requiredFields) {
      if (record[field] == null || record[field] === '') {
        this._failedByRequired++;
        this._deadLetters.push({ record, reason: `Missing required field: ${field}` });
        return null;
      }
    }

    for (const field of this.uniqueFields) {
      const value = record[field];
      if (this._seen[field].has(value)) {
        this._failedByUnique++;
        this._deadLetters.push({ record, reason: `Duplicate value for unique field: ${field}` });
        return null;
      }
      this._seen[field].add(value);
    }

    for (const [field, expectedType] of Object.entries(this.fieldTypes)) {
      const coerced = this._coerce(record[field], expectedType);
      if (coerced === null && record[field] != null) {
        this._failedByType++;
        this._deadLetters.push({ record, reason: `Type mismatch for field: ${field} (expected ${expectedType})` });
        return null;
      }
      if (coerced !== null) {
        record[field] = coerced;
      }
    }

    this._passed++;
    return record;
  }

  _coerce(value, type) {
    if (value == null) return null;

    switch (type) {
      case 'integer': {
        if (typeof value === 'number' && Number.isInteger(value)) return value;
        const parsed = parseInt(value, 10);
        return isNaN(parsed) ? null : parsed;
      }
      case 'float': {
        if (typeof value === 'number' && !isNaN(value)) return value;
        const parsed = parseFloat(value);
        return isNaN(parsed) ? null : parsed;
      }
      case 'string':
        return String(value);
      case 'boolean': {
        if (typeof value === 'boolean') return value;
        if (value === 'true' || value === '1' || value === 1) return true;
        if (value === 'false' || value === '0' || value === 0) return false;
        return null;
      }
      default:
        return value;
    }
  }

  getReport() {
    return {
      totalChecked: this._totalChecked,
      passed: this._passed,
      failedByRequired: this._failedByRequired,
      failedByUnique: this._failedByUnique,
      failedByType: this._failedByType,
    };
  }

  getDeadLetters() {
    return this._deadLetters;
  }
}

module.exports = QualityValidator;
