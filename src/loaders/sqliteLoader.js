const path = require('path');
const fs = require('fs');
const BaseLoader = require('./base');

class SqliteLoader extends BaseLoader {
  constructor(config) {
    super(config);
    this.dbPath = config.dbPath;
    this.tableName = config.tableName;
    this.createTable = config.createTable !== false;
    this.primaryKey = config.primaryKey || null;
    this.db = null;
    this.tableCreated = false;
  }

  _ensureDb() {
    if (!this.db) {
      const dir = path.dirname(this.dbPath);
      fs.mkdirSync(dir, { recursive: true });
      const Database = require('better-sqlite3');
      this.db = new Database(this.dbPath);
    }
  }

  _ensureTable(record) {
    if (!this.createTable || this.tableCreated) return;

    const keys = Object.keys(record);
    const pkList = Array.isArray(this.primaryKey) ? this.primaryKey
      : typeof this.primaryKey === 'string' ? [this.primaryKey]
      : [];

    const columns = keys.map((key) => {
      const isPk = pkList.includes(key);
      return `"${key}" ${isPk ? 'TEXT PRIMARY KEY' : 'TEXT'}`;
    });

    const sql = `CREATE TABLE IF NOT EXISTS "${this.tableName}" (${columns.join(', ')})`;
    this.db.exec(sql);
    this.tableCreated = true;
  }

  async write(records) {
    if (records.length === 0) return;

    this._ensureDb();
    this._ensureTable(records[0]);

    const keys = Object.keys(records[0]);
    const placeholders = keys.map(() => '?').join(', ');
    const columns = keys.map((k) => `"${k}"`).join(', ');
    const sql = `INSERT OR REPLACE INTO "${this.tableName}" (${columns}) VALUES (${placeholders})`;

    const insert = this.db.prepare(sql);
    const transaction = this.db.transaction((rows) => {
      for (const row of rows) {
        const values = keys.map((k) => row[k] !== undefined ? String(row[k] ?? '') : null);
        insert.run(...values);
      }
    });

    transaction(records);
  }

  async flush() {
    if (this.db) {
      this.db.close();
      this.db = null;
    }
  }
}

module.exports = SqliteLoader;
