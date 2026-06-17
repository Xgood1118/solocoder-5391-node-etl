const BaseTransformer = require('./base');
const { executeInSandbox } = require('../utils/sandbox');

class FilterTransformer extends BaseTransformer {
  constructor(config) {
    super(config);
    this.rule = config.rule;
  }

  async transform(record) {
    const result = executeInSandbox(this.rule, { row: record });
    if (!result) {
      return null;
    }
    return record;
  }
}

module.exports = FilterTransformer;
