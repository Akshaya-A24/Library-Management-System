const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

const dbDir = path.join(__dirname, 'database');
if (!fs.existsSync(dbDir)) fs.mkdirSync(dbDir, { recursive: true });

const DB_PATH = path.join(dbDir, 'library.db');

const db = new sqlite3.Database(DB_PATH, (err) => {
  if (err) { console.error('DB error:', err.message); }
  else {
    console.log('Connected to SQLite at', DB_PATH);
    db.run('PRAGMA foreign_keys = ON');
  }
});

module.exports = db;
