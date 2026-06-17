const FieldMapTransformer = require('./fieldMapTransformer');
const FilterTransformer = require('./filterTransformer');
const DerivedTransformer = require('./derivedTransformer');
const CleansingTransformer = require('./cleansingTransformer');
const QualityValidator = require('./qualityValidator');
const TransformChain = require('./transformChain');

const TYPE_MAP = {
  fieldMap: FieldMapTransformer,
  filter: FilterTransformer,
  derived: DerivedTransformer,
  cleansing: CleansingTransformer,
  quality: QualityValidator,
};

function createTransformer(config) {
  const TransformerClass = TYPE_MAP[config.type];
  if (!TransformerClass) {
    throw new Error(`Unknown transformer type: ${config.type}`);
  }
  return new TransformerClass(config);
}

function createTransformChain(configs) {
  const transformers = configs.map(createTransformer);
  return new TransformChain(transformers);
}

module.exports = {
  createTransformer,
  createTransformChain,
  TransformChain,
};
