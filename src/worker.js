const { Pipeline } = require('./scheduler/pipeline');
const { StateManager } = require('./utils/stateManager');

const pipelineConfig = JSON.parse(process.env.PIPELINE_CONFIG);
const pipelineName = process.env.PIPELINE_NAME;
const stateDbPath = process.env.STATE_DB;

const stateManager = new StateManager(stateDbPath).init();
const pipeline = new Pipeline(pipelineConfig, stateManager);

process.on('message', (msg) => {
  if (msg.type === 'heartbeat') {
    process.send({ type: 'heartbeat_ack' });
  }
});

pipeline.run()
  .then(() => {
    stateManager.close();
    process.exit(0);
  })
  .catch((err) => {
    console.error(`Worker pipeline failed: ${err.message}`);
    stateManager.close();
    process.exit(1);
  });
