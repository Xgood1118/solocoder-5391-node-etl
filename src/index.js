require('dotenv').config();

const { loadPipelines } = require('./configLoader');
const { Scheduler } = require('./scheduler');
const { createApp } = require('./api/server');

const configPath = process.env.PIPELINES_CONFIG || './config/pipelines.yaml';
const stateDbPath = process.env.STATE_DB || './data/state.db';
const port = parseInt(process.env.PORT, 10) || 3000;

const pipelineConfigs = loadPipelines(configPath);
const scheduler = new Scheduler(pipelineConfigs, stateDbPath);
const app = createApp(scheduler);

const server = app.listen(port, () => {
  console.log(`ETL server listening on port ${port}`);
  console.log(`Loaded ${pipelineConfigs.length} pipeline(s): ${pipelineConfigs.map(p => p.name).join(', ')}`);
  console.log(`Dashboard: http://localhost:${port}/dashboard`);
});

process.on('SIGTERM', () => {
  console.log('Shutting down...');
  scheduler.shutdown();
  server.close();
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('Shutting down...');
  scheduler.shutdown();
  server.close();
  process.exit(0);
});
