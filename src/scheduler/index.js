const cron = require('node-cron');
const chokidar = require('chokidar');
const { Pipeline } = require('./pipeline');
const { StateManager } = require('../utils/stateManager');
const { WorkerPool } = require('../utils/workerPool');

class Scheduler {
  constructor(pipelineConfigs, stateDbPath) {
    this.stateManager = new StateManager(stateDbPath).init();
    this.pipelines = new Map();
    this.cronTasks = [];
    this.watchers = [];
    this.runningJobs = new Map();

    const poolSize = parseInt(process.env.WORKER_POOL_SIZE, 10) || 0;
    this.workerPool = poolSize > 0 ? new WorkerPool(poolSize) : null;

    for (const config of pipelineConfigs) {
      const pipeline = new Pipeline(config, this.stateManager, this.workerPool);
      this.pipelines.set(config.name, pipeline);

      if (config.schedule) {
        this._setupSchedule(pipeline, config.schedule);
      }
    }
  }

  _setupSchedule(pipeline, scheduleConfig) {
    if (scheduleConfig.type === 'cron') {
      if (cron.validate(scheduleConfig.expression)) {
        const task = cron.schedule(scheduleConfig.expression, () => {
          this.runPipeline(pipeline.name);
        }, { scheduled: true });
        this.cronTasks.push(task);
      }
    } else if (scheduleConfig.type === 'watch') {
      const watchPath = scheduleConfig.path;
      if (watchPath) {
        const watcher = chokidar.watch(watchPath, { ignoreInitial: true });
        watcher.on('change', () => {
          this.runPipeline(pipeline.name);
        });
        this.watchers.push(watcher);
      }
    }
  }

  async runPipeline(name) {
    const pipeline = this.pipelines.get(name);
    if (!pipeline) {
      throw new Error(`Pipeline not found: ${name}`);
    }

    if (this.runningJobs.has(name)) {
      return this.runningJobs.get(name);
    }

    const config = pipeline.config;
    const maxAttempts = config.retry?.maxAttempts || 1;
    const interval = config.retry?.interval || 60000;

    const runPromise = this._runWithRetry(pipeline, maxAttempts, interval);
    this.runningJobs.set(name, runPromise);

    try {
      await runPromise;
    } finally {
      this.runningJobs.delete(name);
    }
  }

  async _runWithRetry(pipeline, maxAttempts, interval) {
    let lastError;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        await pipeline.run();
        return;
      } catch (err) {
        lastError = err;
        if (attempt < maxAttempts) {
          pipeline.status = 'retrying';
          await new Promise(resolve => setTimeout(resolve, interval));
        }
      }
    }
    pipeline.status = 'failed';
    throw lastError;
  }

  getPipeline(name) {
    return this.pipelines.get(name);
  }

  getAllPipelines() {
    return Array.from(this.pipelines.values());
  }

  getPipelineStatus(name) {
    const pipeline = this.pipelines.get(name);
    if (!pipeline) return null;
    const state = this.stateManager.getPipelineState(name);
    return {
      name: pipeline.name,
      status: pipeline.status,
      currentRunId: pipeline.currentRunId,
      lastRunId: state?.last_run_id || null,
      lastStatus: state?.status || null,
      updatedAt: state?.updated_at || null,
    };
  }

  getRunHistory(name, limit) {
    return this.stateManager.getRunHistory(name, limit);
  }

  getDeadLetters(name, limit) {
    if (name) {
      return this.stateManager.getDeadLetters(name, limit);
    }
    return this.stateManager.getAllDeadLetters(limit);
  }

  getQualityReport(name) {
    const pipeline = this.pipelines.get(name);
    if (!pipeline) return null;
    return pipeline.lastQualityReport;
  }

  shutdown() {
    for (const task of this.cronTasks) {
      task.stop();
    }
    for (const watcher of this.watchers) {
      watcher.close();
    }
    for (const [name] of this.runningJobs) {
      const pipeline = this.pipelines.get(name);
      if (pipeline) pipeline.abort();
    }
    if (this.workerPool) this.workerPool.terminate();
    this.stateManager.close();
  }
}

module.exports = { Scheduler };
