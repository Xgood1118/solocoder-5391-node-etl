const express = require('express');
const { authMiddleware } = require('./auth');
const { createRouter } = require('./routes');

function createApp(scheduler) {
  const app = express();
  app.use(express.json());
  app.use(authMiddleware);
  app.use('/api', createRouter(scheduler));

  app.get('/dashboard', (req, res) => {
    res.setHeader('Content-Type', 'text/html');
    res.send(dashboardHTML());
  });

  return app;
}

function dashboardHTML() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>ETL Dashboard</title>
<style>
  * { margin:0; padding:0; box-sizing:border-box; }
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background:#0f172a; color:#e2e8f0; padding:24px; }
  h1 { font-size:24px; margin-bottom:20px; color:#38bdf8; }
  .card { background:#1e293b; border-radius:12px; padding:20px; margin-bottom:16px; border:1px solid #334155; }
  .card h2 { font-size:16px; color:#94a3b8; margin-bottom:12px; }
  .status { display:inline-block; padding:4px 12px; border-radius:20px; font-size:12px; font-weight:600; }
  .status-running { background:#0ea5e9; color:#0f172a; }
  .status-success { background:#22c55e; color:#0f172a; }
  .status-failed { background:#ef4444; color:#fff; }
  .status-idle { background:#475569; color:#e2e8f0; }
  .status-retrying { background:#f59e0b; color:#0f172a; }
  table { width:100%; border-collapse:collapse; }
  th,td { text-align:left; padding:10px 12px; border-bottom:1px solid #334155; font-size:14px; }
  th { color:#64748b; font-size:12px; text-transform:uppercase; }
  .btn { padding:6px 16px; border-radius:8px; border:none; cursor:pointer; font-size:13px; font-weight:500; }
  .btn-run { background:#22c55e; color:#0f172a; }
  .btn-run:hover { background:#16a34a; }
  .progress-bar { height:6px; background:#334155; border-radius:3px; overflow:hidden; margin-top:8px; }
  .progress-fill { height:100%; background:#0ea5e9; border-radius:3px; transition:width 0.3s; }
  #log { background:#0f172a; border:1px solid #334155; border-radius:8px; padding:12px; font-family:monospace; font-size:12px; max-height:300px; overflow-y:auto; margin-top:16px; }
  .log-entry { padding:2px 0; border-bottom:1px solid #1e293b; }
</style>
</head>
<body>
<h1>ETL Pipeline Dashboard</h1>
<div id="pipelines" class="card"><h2>Pipelines</h2><table><thead><tr><th>Name</th><th>Status</th><th>Progress</th><th>Action</th></tr></thead><tbody id="pipeline-body"></tbody></table></div>
<div id="log"></div>
<script>
  const pipelineStates = {};
  const evtSource = new EventSource('/api/events');

  function render() {
    const tbody = document.getElementById('pipeline-body');
    tbody.innerHTML = '';
    for (const [name, state] of Object.entries(pipelineStates)) {
      const tr = document.createElement('tr');
      const statusClass = 'status-' + (state.status || 'idle');
      const progress = state.total > 0 ? Math.round((state.success / state.total) * 100) : 0;
      tr.innerHTML = '<td>' + name + '</td>' +
        '<td><span class="status ' + statusClass + '">' + (state.status || 'idle') + '</span></td>' +
        '<td><div class="progress-bar"><div class="progress-fill" style="width:' + progress + '%"></div></div>' +
        '<small>' + (state.success || 0) + '/' + (state.total || 0) + '</small></td>' +
        '<td><button class="btn btn-run" onclick="runPipeline(\\'' + name + '\\')">Run</button></td>';
      tbody.appendChild(tr);
    }
  }

  function runPipeline(name) {
    fetch('/api/pipelines/' + name + '/run', { method: 'POST' });
  }

  function addLog(msg) {
    const log = document.getElementById('log');
    const div = document.createElement('div');
    div.className = 'log-entry';
    div.textContent = new Date().toISOString().slice(11,19) + ' ' + msg;
    log.prepend(div);
    if (log.children.length > 100) log.removeChild(log.lastChild);
  }

  evtSource.onmessage = function(e) {
    const data = JSON.parse(e.data);
    if (data.event === 'connected') return;
    const name = data.pipelineName;
    if (!pipelineStates[name]) pipelineStates[name] = { status: 'idle' };
    if (data.status) pipelineStates[name].status = data.status;
    if (data.total !== undefined) {
      pipelineStates[name].total = data.total;
      pipelineStates[name].success = data.success;
      pipelineStates[name].failed = data.failed;
      pipelineStates[name].skipped = data.skipped;
    }
    render();
    addLog(name + ': ' + data.event + (data.status ? ' (' + data.status + ')' : '') +
      (data.total !== undefined ? ' ' + data.success + '/' + data.total : ''));
  };

  fetch('/api/pipelines').then(r => r.json()).then(list => {
    list.forEach(p => { pipelineStates[p.name] = { status: p.status }; });
    render();
  });
</script>
</body>
</html>`;
}

module.exports = { createApp };
