const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

class StateManager {
  constructor(dbPath) {
    this.dbPath = dbPath;
    this.db = null;
  }

  init() {
    const dir = path.dirname(this.dbPath);
    fs.mkdirSync(dir, { recursive: true });
    this.db = new Database(this.dbPath);
    this.db.pragma('journal_mode = WAL');

    this.db.exec(`
      CREATE TABLE IF NOT EXISTS pipeline_state (
        name TEXT PRIMARY KEY,
        status TEXT,
        last_run_id TEXT,
        updated_at TEXT
      )
    `);

    this.db.exec(`
      CREATE TABLE IF NOT EXISTS watermarks (
        pipeline_name TEXT,
        field_name TEXT,
        value TEXT,
        updated_at TEXT,
        PRIMARY KEY (pipeline_name, field_name)
      )
    `);

    this.db.exec(`
      CREATE TABLE IF NOT EXISTS checkpoints (
        pipeline_name TEXT,
        run_id TEXT,
        last_index INTEGER,
        updated_at TEXT,
        PRIMARY KEY (pipeline_name, run_id)
      )
    `);

    this.db.exec(`
      CREATE TABLE IF NOT EXISTS run_history (
        pipeline_name TEXT,
        run_id TEXT,
        status TEXT,
        started_at TEXT,
        finished_at TEXT,
        total INTEGER,
        success INTEGER,
        failed INTEGER,
        skipped INTEGER,
        duration_ms INTEGER
      )
    `);

    this.db.exec(`
      CREATE TABLE IF NOT EXISTS dead_letters (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        pipeline_name TEXT,
        run_id TEXT,
        record_data TEXT,
        error_message TEXT,
        created_at TEXT
      )
    `);

    return this;
  }

  getPipelineState(name) {
    return this.db.prepare('SELECT * FROM pipeline_state WHERE name = ?').get(name);
  }

  setPipelineState(name, status, runId) {
    const now = new Date().toISOString();
    this.db.prepare(`
      INSERT INTO pipeline_state (name, status, last_run_id, updated_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(name) DO UPDATE SET status = excluded.status, last_run_id = excluded.last_run_id, updated_at = excluded.updated_at
    `).run(name, status, runId, now);
  }

  getWatermark(name, field) {
    return this.db.prepare('SELECT * FROM watermarks WHERE pipeline_name = ? AND field_name = ?').get(name, field);
  }

  setWatermark(name, field, value) {
    const now = new Date().toISOString();
    this.db.prepare(`
      INSERT INTO watermarks (pipeline_name, field_name, value, updated_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(pipeline_name, field_name) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
    `).run(name, field, String(value), now);
  }

  getCheckpoint(name, runId) {
    return this.db.prepare('SELECT * FROM checkpoints WHERE pipeline_name = ? AND run_id = ?').get(name, runId);
  }

  setCheckpoint(name, runId, lastIndex) {
    const now = new Date().toISOString();
    this.db.prepare(`
      INSERT INTO checkpoints (pipeline_name, run_id, last_index, updated_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(pipeline_name, run_id) DO UPDATE SET last_index = excluded.last_index, updated_at = excluded.updated_at
    `).run(name, runId, lastIndex, now);
  }

  clearCheckpoint(name, runId) {
    this.db.prepare('DELETE FROM checkpoints WHERE pipeline_name = ? AND run_id = ?').run(name, runId);
  }

  addRunHistory(record) {
    this.db.prepare(`
      INSERT INTO run_history (pipeline_name, run_id, status, started_at, finished_at, total, success, failed, skipped, duration_ms)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      record.pipelineName, record.runId, record.status,
      record.startedAt, record.finishedAt,
      record.total, record.success, record.failed, record.skipped, record.durationMs
    );
  }

  getRunHistory(name, limit = 10) {
    return this.db.prepare(
      'SELECT * FROM run_history WHERE pipeline_name = ? ORDER BY started_at DESC LIMIT ?'
    ).all(name, limit);
  }

  addDeadLetter(pipelineName, runId, recordData, errorMessage) {
    const now = new Date().toISOString();
    this.db.prepare(`
      INSERT INTO dead_letters (pipeline_name, run_id, record_data, error_message, created_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(pipelineName, runId, JSON.stringify(recordData), errorMessage, now);
  }

  getDeadLetters(name, limit = 100) {
    return this.db.prepare(
      'SELECT * FROM dead_letters WHERE pipeline_name = ? ORDER BY created_at DESC LIMIT ?'
    ).all(name, limit);
  }

  getAllDeadLetters(limit = 100) {
    return this.db.prepare(
      'SELECT * FROM dead_letters ORDER BY created_at DESC LIMIT ?'
    ).all(limit);
  }

  close() {
    if (this.db) {
      this.db.close();
      this.db = null;
    }
  }
}

module.exports = { StateManager };
