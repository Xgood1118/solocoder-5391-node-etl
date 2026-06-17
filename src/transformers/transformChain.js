class TransformChain {
  constructor(transformers) {
    this.transformers = transformers;
  }

  async process(record) {
    let current = record;
    for (const transformer of this.transformers) {
      current = await transformer.transform(current);
      if (current === null) {
        return null;
      }
    }
    return current;
  }

  async flush() {
    for (const transformer of this.transformers) {
      await transformer.flush();
    }
  }
}

module.exports = TransformChain;
