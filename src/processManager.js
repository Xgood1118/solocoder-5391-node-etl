const { fork } = require('child_process');
const path = require('path');

class ProcessManager {
  constructor() {
    this.workers = new Map();
  }

  spawnWorker(pipelineName, pipelineConfig, stateDbPath) {
    const workerPath = path.join(__dirname, 'worker.js');
    const child = fork(workerPath, [], {
      env: {
        ...process.env,
        PIPELINE_NAME: pipelineName,
        PIPELINE_CONFIG: JSON.stringify(pipelineConfig),
        STATE_DB: stateDbPath,
      },
    });

    let missedHeartbeats = 0;
    const maxMissed = 3;

    const heartbeatInterval = setInterval(() => {
      child.send({ type: 'heartbeat' });
    }, 10000);

    const heartbeatCheck = setInterval(() => {
      missedHeartbeats++;
      if (missedHeartbeats >= maxMissed) {
        console.error(`Worker for ${pipelineName} missed ${maxMissed} heartbeats, killing...`);
        child.kill('SIGTERM');
        clearInterval(heartbeatInterval);
        clearInterval(heartbeatCheck);
        this.workers.delete(pipelineName);
      }
    }, 15000);

    child.on('message', (msg) => {
      if (msg.type === 'heartbeat_ack') {
        missedHeartbeats = 0;
      }
    });

    child.on('exit', (code) => {
      clearInterval(heartbeatInterval);
      clearInterval(heartbeatCheck);
      this.workers.delete(pipelineName);
      console.log(`Worker for ${pipelineName} exited with code ${code}`);
    });

    this.workers.set(pipelineName, { child, heartbeatInterval, heartbeatCheck });
    return child;
  }

  killWorker(pipelineName) {
    const worker = this.workers.get(pipelineName);
    if (worker) {
      clearInterval(worker.heartbeatInterval);
      clearInterval(worker.heartbeatCheck);
      worker.child.kill('SIGTERM');
      this.workers.delete(pipelineName);
    }
  }

  shutdown() {
    for (const [name] of this.workers) {
      this.killWorker(name);
    }
  }
}

module.exports = { ProcessManager };
