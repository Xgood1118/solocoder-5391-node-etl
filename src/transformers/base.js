class BaseTransformer {
  constructor(config) {
    this.config = config;
  }

  async transform(record) {
    throw new Error('transform() must be implemented by subclass');
  }

  async flush() {}
}

module.exports = BaseTransformer;
