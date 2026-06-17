class BaseExtractor {
  constructor(config) {
    this.config = config;
  }

  async *read() {
    throw new Error('read() must be implemented by subclass');
  }

  async close() {}
}

module.exports = { BaseExtractor };
