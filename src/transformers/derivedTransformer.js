const BaseTransformer = require('./base');
const { executeInSandbox } = require('../utils/sandbox');

class DerivedTransformer extends BaseTransformer {
  constructor(config) {
    super(config);
    this.fields = config.fields;
  }

  async transform(record) {
    for (const [fieldName, fnString] of Object.entries(this.fields)) {
      record[fieldName] = executeInSandbox(fnString, { row: record });
    }
    return record;
  }
}

module.exports = DerivedTransformer;
