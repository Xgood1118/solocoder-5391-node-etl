const BaseTransformer = require('./base');
const { executeInSandbox } = require('../utils/sandbox');

class FieldMapTransformer extends BaseTransformer {
  constructor(config) {
    super(config);
    this.mapping = config.mapping;
  }

  async transform(record) {
    const result = {};
    for (const [targetField, sourceSpec] of Object.entries(this.mapping)) {
      if (typeof sourceSpec === 'string' && sourceSpec.includes('=>')) {
        result[targetField] = executeInSandbox(sourceSpec, { row: record });
      } else {
        result[targetField] = record[sourceSpec];
      }
    }
    return result;
  }
}

module.exports = FieldMapTransformer;
