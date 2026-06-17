const express = require('express');

function createRouter(scheduler) {
  const router = express.Router();

  router.get('/pipelines', (req, res) => {
    const pipelines = scheduler.getAllPipelines().map(p => ({
      name: p.name,
      status: p.status,
      currentRunId: p.currentRunId,
    }));
    res.json(pipelines);
  });

  router.post('/pipelines/:name/run', async (req, res) => {
    const { name } = req.params;
    const pipeline = scheduler.getPipeline(name);
    if (!pipeline) {
      return res.status(404).json({ error: `Pipeline not found: ${name}` });
    }

    if (scheduler.runningJobs.has(name)) {
      return res.status(409).json({ error: `Pipeline ${name} is already running` });
    }

    scheduler.runPipeline(name).catch(() => {});
    res.json({ message: `Pipeline ${name} started`, runId: pipeline.currentRunId });
  });

  router.get('/pipelines/:name/status', (req, res) => {
    const status = scheduler.getPipelineStatus(req.params.name);
    if (!status) {
      return res.status(404).json({ error: `Pipeline not found: ${req.params.name}` });
    }
    res.json(status);
  });

  router.get('/pipelines/:name/history', (req, res) => {
    const limit = parseInt(req.query.limit, 10) || 10;
    const history = scheduler.getRunHistory(req.params.name, limit);
    res.json(history);
  });

  router.get('/pipelines/:name/quality', (req, res) => {
    const pipeline = scheduler.getPipeline(req.params.name);
    if (!pipeline) {
      return res.status(404).json({ error: `Pipeline not found: ${req.params.name}` });
    }
    const qv = pipeline._lastQualityValidator;
    if (!qv) {
      return res.json({ message: 'No quality validator configured or no run yet' });
    }
    res.json(qv.getReport());
  });

  router.get('/dead-letters', (req, res) => {
    const limit = parseInt(req.query.limit, 10) || 100;
    const pipelineName = req.query.pipeline || null;
    const letters = scheduler.getDeadLetters(pipelineName, limit);
    res.json(letters);
  });

  router.get('/events', (req, res) => {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    });

    res.write(`data: ${JSON.stringify({ event: 'connected' })}\n\n`);

    for (const [, pipeline] of scheduler.pipelines) {
      pipeline.addSSEClient(res);
    }

    req.on('close', () => {
      for (const [, pipeline] of scheduler.pipelines) {
        pipeline.sseClients = pipeline.sseClients.filter(c => c !== res);
      }
    });
  });

  return router;
}

module.exports = { createRouter };
