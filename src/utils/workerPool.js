const { Worker } = require('worker_threads');

class WorkerPool {
  constructor(poolSize) {
    this.poolSize = poolSize || 4;
    this.workers = [];
    this.taskQueue = [];
    this.taskCallbacks = new Map();
    this.nextTaskId = 0;

    const workerCode = `
      const { parentPort } = require('worker_threads');
      parentPort.on('message', ({ fnString, args, taskId }) => {
        try {
          const fn = new Function('return (' + fnString + ')')();
          const result = fn(...args);
          Promise.resolve(result).then(res => {
            parentPort.postMessage({ taskId, result: res, error: null });
          }).catch(err => {
            parentPort.postMessage({ taskId, result: null, error: err.message });
          });
        } catch (err) {
          parentPort.postMessage({ taskId, result: null, error: err.message });
        }
      });
    `;

    for (let i = 0; i < this.poolSize; i++) {
      const worker = new Worker(workerCode, { eval: true });
      worker.on('message', ({ taskId, result, error }) => {
        const cb = this.taskCallbacks.get(taskId);
        if (cb) {
          this.taskCallbacks.delete(taskId);
          cb(error, result);
        }
        this._processQueue(worker);
      });
      this.workers.push({ worker, busy: false });
    }
  }

  submit(fn, ...args) {
    return new Promise((resolve, reject) => {
      const taskId = this.nextTaskId++;
      const fnString = fn.toString();
      const cb = (error, result) => {
        if (error) reject(new Error(error));
        else resolve(result);
      };

      const available = this.workers.find(w => !w.busy);
      if (available) {
        this._dispatch(available, taskId, fnString, args, cb);
      } else {
        this.taskQueue.push({ taskId, fnString, args, cb });
      }
    });
  }

  _dispatch(workerEntry, taskId, fnString, args, cb) {
    workerEntry.busy = true;
    this.taskCallbacks.set(taskId, cb);
    workerEntry.worker.postMessage({ fnString, args, taskId });
  }

  _processQueue(workerEntry) {
    workerEntry.busy = false;
    if (this.taskQueue.length > 0) {
      const task = this.taskQueue.shift();
      this._dispatch(workerEntry, task.taskId, task.fnString, task.args, task.cb);
    }
  }

  terminate() {
    for (const { worker } of this.workers) {
      worker.terminate();
    }
    this.workers = [];
  }
}

module.exports = { WorkerPool };
