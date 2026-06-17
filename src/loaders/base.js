class BaseLoader {
  constructor(config) {
    this.config = config;
  }

  async write(records) {
    throw new Error('write() must be implemented by subclass');
  }

  async flush() {
    throw new Error('flush() must be implemented by subclass');
  }
}

module.exports = BaseLoader;
