const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const { createExtractor } = require('../extractors');
const { createTransformChain } = require('../transformers');
const { createLoader } = require('../loaders');
const { createLogger } = require('../utils/logger');
const { StateManager } = require('../utils/stateManager');
const QualityValidator = require('../transformers/qualityValidator');

const BATCH_SIZE = parseInt(process.env.BATCH_SIZE, 10) || 100;

class Pipeline {
  constructor(config, stateManager, workerPool) {
    this.name = config.name;
    this.config = config;
    this.stateManager = stateManager;
    this.workerPool = workerPool;
    this.status = 'idle';
    this.currentRunId = null;
    this.abortController = null;
    this.sseClients = [];
    this.lastQualityReport = null;
  }

  async run() {
    const runId = uuidv4().slice(0, 8);
    this.currentRunId = runId;
    this.status = 'running';
    this.abortController = new AbortController();

    const logger = createLogger(this.name, runId);
    const startedAt = new Date().toISOString();

    this.stateManager.setPipelineState(this.name, 'running', runId);

    let total = 0;
    let success = 0;
    let failed = 0;
    let skipped = 0;

    let maxIncrementalValue = null;

    try {
      const sourceConfig = { ...this.config.source };
      if (this.config.incremental && this.config.incremental.field) {
        const wm = this.stateManager.getWatermark(this.name, this.config.incremental.field);
        if (wm) {
          sourceConfig.watermark = {
            field: this.config.incremental.field,
            value: wm.value,
          };
        }
      }

      const extractor = createExtractor(sourceConfig);
      const transformConfigs = this.config.transforms || [];
      if (this.config.quality) {
        transformConfigs.push({ type: 'quality', ...this.config.quality });
      }
      const transformChain = createTransformChain(transformConfigs);
      const loader = createLoader(this.config.sink);

      const checkpoint = this.stateManager.getCheckpoint(this.name, runId);
      let startIndex = checkpoint ? checkpoint.last_index + 1 : 0;

      let batch = [];
      let recordIndex = -1;

      const incrementalField = this.config.incremental?.field || null;

      logger.info('Pipeline started', { startIndex });

      for await (const rawRecord of extractor.read()) {
        recordIndex++;

        if (this.abortController.signal.aborted) {
          logger.warn('Pipeline aborted');
          break;
        }

        if (recordIndex < startIndex) {
          continue;
        }

        total++;

        if (incrementalField && rawRecord[incrementalField] != null) {
          const val = rawRecord[incrementalField];
          if (maxIncrementalValue === null || val > maxIncrementalValue) {
            maxIncrementalValue = val;
          }
        }

        try {
          const transformed = await transformChain.process(rawRecord);
          if (transformed === null) {
            skipped++;
            continue;
          }
          batch.push(transformed);
          success++;
        } catch (err) {
          failed++;
          logger.error('Record transform failed', { recordIndex, error: err.message });
          this._writeDeadLetter(this.name, runId, rawRecord, err.message);
        }

        if (batch.length >= BATCH_SIZE) {
          await loader.write(batch);
          this.stateManager.setCheckpoint(this.name, runId, recordIndex);
          this._emitSSE({ event: 'progress', pipelineName: this.name, runId, processed: total, success, failed, skipped });
          batch = [];
        }
      }

      if (batch.length > 0) {
        await loader.write(batch);
        this.stateManager.setCheckpoint(this.name, runId, recordIndex);
      }

      await loader.flush();
      await transformChain.flush();
      await extractor.close();

      const qualityValidator = transformChain.transformers.find(t => t instanceof QualityValidator);
      if (qualityValidator) {
        const qReport = qualityValidator.getReport();
        this.lastQualityReport = qReport;
        logger.info('Quality report', qReport);
        for (const dl of qualityValidator.getDeadLetters()) {
          this._writeDeadLetter(this.name, runId, dl.record, dl.reason);
        }
      }

      if (incrementalField && maxIncrementalValue !== null) {
        this.stateManager.setWatermark(this.name, incrementalField, maxIncrementalValue);
        logger.info('Watermark updated', { field: incrementalField, value: maxIncrementalValue });
      }

      this.stateManager.clearCheckpoint(this.name, runId);

      this.status = 'success';
      this.stateManager.setPipelineState(this.name, 'success', runId);
      logger.info('Pipeline completed', { total, success, failed, skipped });

    } catch (err) {
      this.status = 'failed';
      this.stateManager.setPipelineState(this.name, 'failed', runId);
      this.stateManager.clearCheckpoint(this.name, runId);
      logger.error('Pipeline failed', { error: err.message, stack: err.stack });
      throw err;
    } finally {
      const finishedAt = new Date().toISOString();
      const durationMs = new Date(finishedAt) - new Date(startedAt);
      this.stateManager.addRunHistory({
        pipelineName: this.name,
        runId,
        status: this.status,
        startedAt,
        finishedAt,
        total,
        success,
        failed,
        skipped,
        durationMs,
      });

      this._emitSSE({ event: 'complete', pipelineName: this.name, runId, status: this.status, total, success, failed, skipped, durationMs });
      this.currentRunId = null;
    }
  }

  abort() {
    if (this.abortController) {
      this.abortController.abort();
    }
  }

  _writeDeadLetter(pipelineName, runId, record, errorMessage) {
    this.stateManager.addDeadLetter(pipelineName, runId, record, errorMessage);

    const dlDir = path.join('dead_letters', pipelineName);
    fs.mkdirSync(dlDir, { recursive: true });
    const dlFile = path.join(dlDir, `${runId}.jsonl`);
    const entry = {
      timestamp: new Date().toISOString(),
      pipelineName,
      runId,
      record,
      error: errorMessage,
    };
    fs.appendFileSync(dlFile, JSON.stringify(entry) + '\n', 'utf8');
  }

  addSSEClient(res) {
    this.sseClients.push(res);
    res.on('close', () => {
      this.sseClients = this.sseClients.filter(c => c !== res);
    });
  }

  _emitSSE(data) {
    for (const client of this.sseClients) {
      try {
        client.write(`data: ${JSON.stringify(data)}\n\n`);
      } catch (_) {}
    }
  }
}

module.exports = { Pipeline };
